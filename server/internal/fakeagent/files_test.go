package fakeagent

import (
	"crypto/rand"
	"crypto/sha256"
	"os"
	"os/exec"
	"path/filepath"
	"testing"

	"bytes"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
)

func newFS(t *testing.T) (*fileService, string) {
	t.Helper()
	dir := t.TempDir()
	fs, err := newFileService(filepath.Join(dir, "sandbox"))
	if err != nil {
		t.Fatal(err)
	}
	return fs, dir
}

func TestPatternCopyMatchesTestdata(t *testing.T) {
	want, err := os.ReadFile("../../testdata/pattern.h264")
	if err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(want, pattern) {
		t.Fatal("internal/fakeagent/pattern.h264 differs from testdata/pattern.h264; copy it again")
	}
	frames, err := splitFrames(pattern)
	if err != nil || len(frames) != 300 {
		t.Fatalf("frames %d, err %v", len(frames), err)
	}
}

func TestPathsStayInsideTheSandbox(t *testing.T) {
	fs, outer := newFS(t)
	if err := os.WriteFile(filepath.Join(outer, "secret.txt"), []byte("s"), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(fs.root, "ok.txt"), []byte("ok"), 0o600); err != nil {
		t.Fatal(err)
	}
	denied := []string{
		"../secret.txt", "..", "a/../../secret.txt", filepath.Join(outer, "secret.txt"), outer,
		"sub/../../sandbox2", "x\x00y",
	}
	for _, p := range denied {
		if _, e := fs.resolve(p); e == nil || e.code != "permission_denied" {
			t.Errorf("%q resolved: %v", p, e)
		}
	}
	for _, p := range []string{"", ".", "ok.txt", "./ok.txt", filepath.Join(fs.root, "ok.txt"), "new/dir/file"} {
		if _, e := fs.resolve(p); e != nil {
			t.Errorf("%q refused: %v", p, e)
		}
	}
}

func TestSymlinkOutOfTheSandboxIsRefused(t *testing.T) {
	fs, outer := newFS(t)
	if err := os.WriteFile(filepath.Join(outer, "secret.txt"), []byte("s"), 0o600); err != nil {
		t.Fatal(err)
	}
	paths := []string{"link", "link/secret.txt", "link/new.txt"}
	if err := os.Symlink(outer, filepath.Join(fs.root, "link")); err != nil {
		// Windows without the symlink privilege: a directory junction escapes the same way.
		out, jerr := exec.Command("cmd", "/c", "mklink", "/J", filepath.Join(fs.root, "link"), outer).CombinedOutput() //nolint:gosec // test-controlled paths
		if jerr != nil {
			t.Skipf("cannot create symlinks or junctions here: %v %s", err, out)
		}
	} else {
		if err := os.Symlink(filepath.Join(outer, "secret.txt"), filepath.Join(fs.root, "filelink")); err != nil {
			t.Fatal(err)
		}
		paths = append(paths, "filelink")
	}
	for _, p := range paths {
		if _, e := fs.resolve(p); e == nil || e.code != "permission_denied" {
			t.Errorf("%q resolved through a symlink: %v", p, e)
		}
	}
}

// harness runs messages through transfers and collects the replies.
type harness struct {
	t     *testing.T
	x     *transfers
	reply chan *rdeskv1.FileMessage
}

func newHarness(t *testing.T, fs *fileService) *harness {
	t.Helper()
	h := &harness{t: t, x: newTransfers(t.Context(), fs, nil), reply: make(chan *rdeskv1.FileMessage, 1024)}
	t.Cleanup(h.x.closeAll) // Windows cannot delete open files
	return h
}

func (h *harness) send(m *rdeskv1.FileMessage) {
	h.x.handle(func(r *rdeskv1.FileMessage) { h.reply <- r }, m)
}

func (h *harness) next() *rdeskv1.FileMessage {
	h.t.Helper()
	select {
	case r := <-h.reply:
		return r
	default:
		h.t.Fatal("no reply")
		return nil
	}
}

func (h *harness) expectError(code string) {
	h.t.Helper()
	if e := h.next().GetTransferError(); e == nil || e.Code != code {
		h.t.Fatalf("want error %s, got %v", code, e)
	}
}

func upStart(id, name string, size int, dir string) *rdeskv1.FileMessage {
	return &rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_UploadStart{UploadStart: &rdeskv1.UploadStart{
		TransferId: id, Name: name, Size: uint64(size), DestDir: dir}}} //nolint:gosec // test sizes are small //nolint:gosec // test sizes are small
}

func chunk(id string, off int, data []byte) *rdeskv1.FileMessage {
	return &rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_Chunk{Chunk: &rdeskv1.Chunk{TransferId: id, Offset: uint64(off), Data: data}}} //nolint:gosec // test offsets are small
}

func TestUploadResumesFromThePartFile(t *testing.T) {
	fs, _ := newFS(t)
	h := newHarness(t, fs)
	data := make([]byte, 3*maxChunk+123)
	_, _ = rand.Read(data)
	sum := sha256.Sum256(data)

	h.send(upStart("t1", "big.bin", len(data), ""))
	if r := h.next().GetUploadReady(); r == nil || r.Offset != 0 {
		t.Fatalf("ready %v", r)
	}
	h.send(chunk("t1", 0, data[:maxChunk]))
	h.send(chunk("t1", maxChunk, data[maxChunk:2*maxChunk]))
	for range 2 {
		_ = h.next().GetChunkAck()
	}
	h.x.closeAll() // the connection drops

	h = newHarness(t, fs)
	h.send(upStart("t1", "big.bin", len(data), ""))
	r := h.next().GetUploadReady()
	if r == nil || r.Offset != 2*maxChunk {
		t.Fatalf("resume offset %v, want %d", r, 2*maxChunk)
	}
	h.send(chunk("t1", 5, data[:10])) // wrong offset
	h.expectError("offset_mismatch")
	h.send(chunk("t1", 2*maxChunk, data[2*maxChunk:3*maxChunk]))
	h.send(chunk("t1", 3*maxChunk, data[3*maxChunk:]))
	_, _ = h.next(), h.next()
	h.send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_TransferComplete{TransferComplete: &rdeskv1.TransferComplete{TransferId: "t1", Sha256: sum[:]}}})
	if c := h.next().GetTransferComplete(); c == nil || !bytes.Equal(c.Sha256, sum[:]) {
		t.Fatal("no TransferComplete")
	}
	got, err := os.ReadFile(filepath.Join(fs.root, "big.bin"))
	if err != nil || !bytes.Equal(got, data) {
		t.Fatalf("file differs: %v", err)
	}
	if _, err := os.Stat(filepath.Join(fs.root, ".t1.part")); !os.IsNotExist(err) {
		t.Fatal("the .part file is still there")
	}
}

func TestUploadRefusals(t *testing.T) {
	fs, outer := newFS(t)
	h := newHarness(t, fs)
	for name, msg := range map[string]*rdeskv1.FileMessage{
		"traversal in the name": upStart("a", "../evil", 1, ""),
		"separator in the name": upStart("a", "d/evil", 1, ""),
		"dest outside":          upStart("a", "evil", 1, ".."),
		"absolute dest":         upStart("a", "evil", 1, outer),
		"bad id":                upStart("../a", "evil", 1, ""),
	} {
		h.send(msg)
		if e := h.next().GetTransferError(); e == nil {
			t.Errorf("%s accepted", name)
		}
	}
	if _, err := os.Stat(filepath.Join(outer, "evil")); err == nil {
		t.Fatal("a file was written outside the sandbox")
	}

	h.send(upStart("c", "dup.txt", 1, ""))
	_ = h.next()
	h.send(chunk("c", 0, []byte("x")))
	_ = h.next()
	bad := sha256.Sum256([]byte("other"))
	h.send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_TransferComplete{TransferComplete: &rdeskv1.TransferComplete{TransferId: "c", Sha256: bad[:]}}})
	h.expectError("checksum_mismatch")
	if _, err := os.Stat(filepath.Join(fs.root, "dup.txt")); err == nil {
		t.Fatal("a file with a wrong checksum was published")
	}

	if err := os.WriteFile(filepath.Join(fs.root, "there.txt"), []byte("x"), 0o600); err != nil {
		t.Fatal(err)
	}
	h.send(upStart("d", "there.txt", 1, ""))
	h.expectError("exists")
	h.send(upStart("e", "n.bin", maxChunk+1, ""))
	_ = h.next()
	h.send(chunk("e", 0, make([]byte, maxChunk+1)))
	h.expectError("chunk_too_large")
}

func TestDownloadWithOffsetAndChecksum(t *testing.T) {
	fs, outer := newFS(t)
	data := make([]byte, 5*maxChunk+7)
	_, _ = rand.Read(data)
	if err := os.WriteFile(filepath.Join(fs.root, "d.bin"), data, 0o600); err != nil {
		t.Fatal(err)
	}
	sum := sha256.Sum256(data)
	h := newHarness(t, fs)

	req := func(path string, off int) *rdeskv1.FileMessage {
		return &rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_DownloadRequest{DownloadRequest: &rdeskv1.DownloadRequest{
			TransferId: "dl", Path: path, Offset: uint64(off)}}} //nolint:gosec // test offsets are small
	}
	h.send(req("../x", 0))
	h.expectError("permission_denied")
	h.send(req(filepath.Join(outer, "x"), 0))
	h.expectError("permission_denied")
	h.send(req("nope", 0))
	h.expectError("not_found")
	h.send(req("d.bin", len(data)+1))
	h.expectError("offset_mismatch")

	const from = 2*maxChunk + 100
	h.send(req("d.bin", from))
	if s := h.next().GetDownloadStart(); s == nil || s.Size != uint64(len(data)) || s.Name != "d.bin" {
		t.Fatalf("start %v", s)
	}
	var got []byte
	for {
		m := <-h.reply
		if c := m.GetChunk(); c != nil {
			if c.Offset != uint64(from+len(got)) {
				t.Fatalf("chunk at %d, want %d", c.Offset, from+len(got))
			}
			got = append(got, c.Data...)
			h.send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_ChunkAck{ChunkAck: &rdeskv1.ChunkAck{TransferId: "dl", Offset: uint64(from + len(got))}}})
			continue
		}
		c := m.GetTransferComplete()
		if c == nil || !bytes.Equal(c.Sha256, sum[:]) {
			t.Fatalf("end of download: %v", m)
		}
		break
	}
	if !bytes.Equal(got, data[from:]) {
		t.Fatal("downloaded bytes differ")
	}
}

func TestListDirHidesPartFilesAndConfines(t *testing.T) {
	fs, _ := newFS(t)
	for _, n := range []string{"a.txt", ".x.part"} {
		if err := os.WriteFile(filepath.Join(fs.root, n), []byte("1"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	ents, e := fs.list("")
	if e != nil || len(ents) != 1 || ents[0].Name != "a.txt" {
		t.Fatalf("%v %v", ents, e)
	}
	if _, e := fs.list(".."); e == nil || e.code != "permission_denied" {
		t.Fatalf("list ..: %v", e)
	}
}
