package fakeagent

import (
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"sync/atomic"

	rdeskv1 "github.com/quocthinhlk/rdesk/server/gen/proto/rdesk/v1"
)

// Limits of the file channel (docs/PROTOCOL.md 1.4 and 2.9).
const (
	maxChunk     = 60 << 10
	window       = 16 // chunks in flight
	maxListing   = 500
	partSuffix   = ".part"
	maxNameBytes = 255
)

var transferIDRe = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)

// fsError is a TransferError waiting to be sent.
type fsError struct{ code, msg string }

func (e *fsError) Error() string { return e.code + ": " + e.msg }

func fsErr(code, msg string) *fsError { return &fsError{code: code, msg: msg} }

// fileService confines every path to one directory, the sandbox.
//
// Paths are relative to the sandbox ("" and "." are its root) or absolute OS paths inside it. Anything
// that leaves it is refused with permission_denied: "..", an absolute path elsewhere, and a symlink whose
// target is elsewhere (checked on the resolved path, so a link in the middle of a path counts too).
// A race between the check and the open is not defended against; the sandbox is a test directory.
type fileService struct {
	root     string // as given, absolute
	realRoot string // with symlinks resolved
}

func newFileService(dir string) (*fileService, error) {
	abs, err := filepath.Abs(dir)
	if err != nil {
		return nil, fmt.Errorf("sandbox path: %w", err)
	}
	if err := os.MkdirAll(abs, 0o700); err != nil {
		return nil, fmt.Errorf("create sandbox: %w", err)
	}
	resolved, err := filepath.EvalSymlinks(abs)
	if err != nil {
		return nil, fmt.Errorf("resolve sandbox: %w", err)
	}
	return &fileService{root: abs, realRoot: resolved}, nil
}

func within(root, p string) bool {
	rel, err := filepath.Rel(root, p)
	if err != nil {
		return false
	}
	return rel != ".." && !strings.HasPrefix(rel, ".."+string(filepath.Separator)) && !filepath.IsAbs(rel)
}

// evalExisting resolves symlinks in the longest existing prefix of p and appends the rest.
func evalExisting(p string) string {
	if r, err := filepath.EvalSymlinks(p); err == nil {
		return r
	}
	dir, base := filepath.Split(filepath.Clean(p))
	if dir == "" || dir == p {
		return p
	}
	return filepath.Join(evalExisting(filepath.Clean(dir)), base)
}

// resolve maps a requested path to a resolved path inside the sandbox.
func (f *fileService) resolve(p string) (string, *fsError) {
	if strings.ContainsRune(p, 0) {
		return "", fsErr("permission_denied", "invalid path")
	}
	var abs string
	if filepath.IsAbs(p) {
		abs = filepath.Clean(p)
	} else {
		abs = filepath.Join(f.root, p) // Join cleans, so ".." is resolved before the check
	}
	if !within(f.root, abs) && !within(f.realRoot, abs) {
		return "", fsErr("permission_denied", "path is outside the sandbox")
	}
	resolved := evalExisting(abs)
	if !within(f.realRoot, resolved) {
		return "", fsErr("permission_denied", "path is outside the sandbox")
	}
	// Links inside the sandbox are refused too, whatever they point at. This also covers what
	// EvalSymlinks does not follow, such as Windows junctions.
	base := f.root
	if !within(f.root, abs) {
		base = f.realRoot
	}
	if hasLink(base, abs) {
		return "", fsErr("permission_denied", "path goes through a link")
	}
	return resolved, nil
}

// hasLink reports whether a component of p below root is a symlink or another reparse point.
func hasLink(root, p string) bool {
	rel, err := filepath.Rel(root, p)
	if err != nil || rel == "." {
		return false
	}
	cur := root
	for _, part := range strings.Split(rel, string(filepath.Separator)) {
		cur = filepath.Join(cur, part)
		st, err := os.Lstat(cur)
		if err != nil {
			return false // the rest does not exist yet
		}
		if st.Mode()&(os.ModeSymlink|os.ModeIrregular) != 0 {
			return true
		}
	}
	return false
}

func validName(n string) bool {
	return n != "" && n != "." && n != ".." && len(n) <= maxNameBytes && !strings.ContainsAny(n, "/\\\x00") &&
		!strings.HasSuffix(n, partSuffix)
}

func isPart(name string) bool {
	return strings.HasPrefix(name, ".") && strings.HasSuffix(name, partSuffix)
}

func mapOSError(err error) *fsError {
	switch {
	case errors.Is(err, os.ErrNotExist):
		return fsErr("not_found", "no such file or directory")
	case errors.Is(err, os.ErrPermission):
		return fsErr("permission_denied", "permission denied")
	case errors.Is(err, os.ErrExist):
		return fsErr("exists", "already exists")
	default:
		return fsErr("internal", "I/O error")
	}
}

func hashFile(path string) ([]byte, error) {
	f, err := os.Open(path) //nolint:gosec // already resolved inside the sandbox
	if err != nil {
		return nil, err //nolint:wrapcheck // mapped by the caller
	}
	defer func() { _ = f.Close() }()
	h := sha256.New()
	if _, err := io.Copy(h, f); err != nil {
		return nil, err //nolint:wrapcheck // mapped by the caller
	}
	return h.Sum(nil), nil
}

// list returns the entries of a directory in the sandbox.
func (f *fileService) list(p string) ([]*rdeskv1.DirEntry, *fsError) {
	resolved, e := f.resolve(p)
	if e != nil {
		return nil, e
	}
	ents, err := os.ReadDir(resolved)
	if err != nil {
		return nil, mapOSError(err)
	}
	var out []*rdeskv1.DirEntry
	for _, d := range ents {
		if isPart(d.Name()) {
			continue
		}
		info, err := d.Info()
		if err != nil {
			continue
		}
		out = append(out, &rdeskv1.DirEntry{
			Name: d.Name(), IsDir: d.IsDir(), Size: uint64(max(info.Size(), 0)), MtimeMs: info.ModTime().UnixMilli(), //nolint:gosec // clamped
		})
		if len(out) == maxListing {
			break
		}
	}
	return out, nil
}

// upload is a transfer from the viewer into the sandbox. Bytes land in .<id>.part until the checksum matches.
type upload struct {
	file    *os.File
	part    string
	final   string
	size    uint64
	written uint64
}

// download is a transfer from the sandbox to the viewer.
type download struct {
	cancel context.CancelFunc
	acked  atomic.Uint64
	ackCh  chan struct{}
}

// transfers holds the transfers of one session. Handle is called from the file channel's reader, one
// message at a time; downloads stream from their own goroutines.
type transfers struct {
	ctx context.Context
	fs  *fileService
	log *slog.Logger

	mu        sync.Mutex
	uploads   map[string]*upload
	downloads map[string]*download
}

func newTransfers(ctx context.Context, fs *fileService, log *slog.Logger) *transfers {
	return &transfers{ctx: ctx, fs: fs, log: log, uploads: map[string]*upload{}, downloads: map[string]*download{}}
}

// closeAll stops the transfers of an ended session. Partial uploads stay for a resume.
func (t *transfers) closeAll() {
	t.mu.Lock()
	defer t.mu.Unlock()
	for _, u := range t.uploads {
		_ = u.file.Close()
	}
	for _, d := range t.downloads {
		d.cancel()
	}
	t.uploads, t.downloads = map[string]*upload{}, map[string]*download{}
}

type sendFn func(*rdeskv1.FileMessage)

func sendError(send sendFn, id string, e *fsError) {
	send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_TransferError{TransferError: &rdeskv1.TransferError{
		TransferId: id, Code: e.code, Message: e.msg}}})
}

// handle processes one FileMessage.
func (t *transfers) handle(send sendFn, m *rdeskv1.FileMessage) {
	switch p := m.Payload.(type) {
	case *rdeskv1.FileMessage_ListDir:
		ents, e := t.fs.list(p.ListDir.Path)
		if e != nil {
			sendError(send, p.ListDir.RequestId, e)
			return
		}
		send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_DirListing{DirListing: &rdeskv1.DirListing{
			RequestId: p.ListDir.RequestId, Path: p.ListDir.Path, Entries: ents}}})
	case *rdeskv1.FileMessage_UploadStart:
		t.startUpload(send, p.UploadStart)
	case *rdeskv1.FileMessage_Chunk:
		t.chunk(send, p.Chunk)
	case *rdeskv1.FileMessage_TransferComplete:
		t.completeUpload(send, p.TransferComplete)
	case *rdeskv1.FileMessage_DownloadRequest:
		t.startDownload(send, p.DownloadRequest)
	case *rdeskv1.FileMessage_ChunkAck:
		t.mu.Lock()
		d := t.downloads[p.ChunkAck.TransferId]
		t.mu.Unlock()
		if d != nil {
			for {
				cur := d.acked.Load()
				if p.ChunkAck.Offset <= cur || d.acked.CompareAndSwap(cur, p.ChunkAck.Offset) {
					break
				}
			}
			select {
			case d.ackCh <- struct{}{}:
			default:
			}
		}
	case *rdeskv1.FileMessage_TransferCancel:
		t.cancel(p.TransferCancel.TransferId)
	}
}

func (t *transfers) cancel(id string) {
	t.mu.Lock()
	u, d := t.uploads[id], t.downloads[id]
	delete(t.uploads, id)
	delete(t.downloads, id)
	t.mu.Unlock()
	if u != nil {
		_ = u.file.Close()
		_ = os.Remove(u.part)
	}
	if d != nil {
		d.cancel()
	}
}

func (t *transfers) startUpload(send sendFn, m *rdeskv1.UploadStart) {
	if !transferIDRe.MatchString(m.TransferId) {
		sendError(send, m.TransferId, fsErr("internal", "invalid transfer id"))
		return
	}
	if !validName(m.Name) {
		sendError(send, m.TransferId, fsErr("permission_denied", "invalid file name"))
		return
	}
	dir, e := t.fs.resolve(m.DestDir)
	if e != nil {
		sendError(send, m.TransferId, e)
		return
	}
	if st, err := os.Stat(dir); err != nil || !st.IsDir() {
		sendError(send, m.TransferId, fsErr("not_found", "destination is not a directory"))
		return
	}
	final, e := t.fs.resolve(filepath.Join(dir, m.Name))
	if e != nil {
		sendError(send, m.TransferId, e)
		return
	}
	if _, err := os.Lstat(final); err == nil {
		sendError(send, m.TransferId, fsErr("exists", "a file with that name exists"))
		return
	}
	part, e := t.fs.resolve(filepath.Join(dir, "."+m.TransferId+partSuffix))
	if e != nil {
		sendError(send, m.TransferId, e)
		return
	}

	t.mu.Lock()
	if old := t.uploads[m.TransferId]; old != nil { // the viewer restarts a transfer it still has open
		_ = old.file.Close()
		delete(t.uploads, m.TransferId)
	}
	t.mu.Unlock()

	f, err := os.OpenFile(part, os.O_RDWR|os.O_CREATE, 0o600) //nolint:gosec // resolved inside the sandbox
	if err != nil {
		sendError(send, m.TransferId, mapOSError(err))
		return
	}
	st, err := f.Stat()
	if err != nil {
		_ = f.Close()
		sendError(send, m.TransferId, mapOSError(err))
		return
	}
	off := uint64(st.Size()) //nolint:gosec // never negative
	if off > m.Size {        // a leftover of another file with the same id: start over
		if err := f.Truncate(0); err != nil {
			_ = f.Close()
			sendError(send, m.TransferId, mapOSError(err))
			return
		}
		off = 0
	}
	t.mu.Lock()
	t.uploads[m.TransferId] = &upload{file: f, part: part, final: final, size: m.Size, written: off}
	t.mu.Unlock()
	send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_UploadReady{UploadReady: &rdeskv1.UploadReady{TransferId: m.TransferId, Offset: off}}})
}

func (t *transfers) chunk(send sendFn, c *rdeskv1.Chunk) {
	t.mu.Lock()
	u := t.uploads[c.TransferId]
	t.mu.Unlock()
	switch {
	case u == nil:
		sendError(send, c.TransferId, fsErr("not_found", "no such upload"))
	case len(c.Data) > maxChunk:
		sendError(send, c.TransferId, fsErr("chunk_too_large", "chunk over 60 KiB"))
	case c.Offset != u.written || u.written+uint64(len(c.Data)) > u.size:
		sendError(send, c.TransferId, fsErr("offset_mismatch", "unexpected offset"))
	default:
		if _, err := u.file.WriteAt(c.Data, int64(c.Offset)); err != nil { //nolint:gosec // bounded by size
			e := mapOSError(err)
			if strings.Contains(strings.ToLower(err.Error()), "space") {
				e = fsErr("no_space", "no space left")
			}
			sendError(send, c.TransferId, e)
			return
		}
		u.written += uint64(len(c.Data))
		send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_ChunkAck{ChunkAck: &rdeskv1.ChunkAck{TransferId: c.TransferId, Offset: u.written}}})
	}
}

func (t *transfers) completeUpload(send sendFn, m *rdeskv1.TransferComplete) {
	t.mu.Lock()
	u := t.uploads[m.TransferId]
	delete(t.uploads, m.TransferId)
	t.mu.Unlock()
	if u == nil {
		sendError(send, m.TransferId, fsErr("not_found", "no such upload"))
		return
	}
	_ = u.file.Close()
	if u.written != u.size {
		sendError(send, m.TransferId, fsErr("offset_mismatch", "upload is incomplete"))
		return
	}
	sum, err := hashFile(u.part)
	if err != nil {
		sendError(send, m.TransferId, mapOSError(err))
		return
	}
	if string(sum) != string(m.Sha256) {
		_ = os.Remove(u.part)
		sendError(send, m.TransferId, fsErr("checksum_mismatch", "SHA-256 differs"))
		return
	}
	if _, err := os.Lstat(u.final); err == nil {
		sendError(send, m.TransferId, fsErr("exists", "a file with that name exists"))
		return
	}
	if err := os.Rename(u.part, u.final); err != nil {
		sendError(send, m.TransferId, mapOSError(err))
		return
	}
	send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_TransferComplete{TransferComplete: &rdeskv1.TransferComplete{
		TransferId: m.TransferId, Sha256: sum}}})
}

func (t *transfers) startDownload(send sendFn, m *rdeskv1.DownloadRequest) {
	if !transferIDRe.MatchString(m.TransferId) {
		sendError(send, m.TransferId, fsErr("internal", "invalid transfer id"))
		return
	}
	resolved, e := t.fs.resolve(m.Path)
	if e != nil {
		sendError(send, m.TransferId, e)
		return
	}
	st, err := os.Stat(resolved)
	if err != nil {
		sendError(send, m.TransferId, mapOSError(err))
		return
	}
	if st.IsDir() {
		sendError(send, m.TransferId, fsErr("not_found", "is a directory"))
		return
	}
	size := uint64(st.Size()) //nolint:gosec // never negative
	if m.Offset > size {
		sendError(send, m.TransferId, fsErr("offset_mismatch", "offset is past the end"))
		return
	}
	ctx, cancel := context.WithCancel(t.ctx)
	d := &download{cancel: cancel, ackCh: make(chan struct{}, 1)}
	d.acked.Store(m.Offset)
	t.mu.Lock()
	if old := t.downloads[m.TransferId]; old != nil {
		old.cancel()
	}
	t.downloads[m.TransferId] = d
	t.mu.Unlock()

	send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_DownloadStart{DownloadStart: &rdeskv1.DownloadStart{
		TransferId: m.TransferId, Name: filepath.Base(resolved), Size: size}}})
	go t.stream(ctx, send, d, m.TransferId, resolved, m.Offset, size)
}

// stream sends the file from offset with at most window chunks unacknowledged, then the SHA-256 of
// the whole file.
func (t *transfers) stream(ctx context.Context, send sendFn, d *download, id, path string, offset, size uint64) {
	defer func() {
		t.mu.Lock()
		if t.downloads[id] == d {
			delete(t.downloads, id)
		}
		t.mu.Unlock()
	}()
	f, err := os.Open(path) //nolint:gosec // resolved inside the sandbox
	if err != nil {
		sendError(send, id, mapOSError(err))
		return
	}
	defer func() { _ = f.Close() }()
	buf := make([]byte, maxChunk)
	for offset < size {
		for offset-d.acked.Load() >= window*maxChunk {
			select {
			case <-ctx.Done():
				return
			case <-d.ackCh:
			}
		}
		if ctx.Err() != nil {
			return
		}
		n, err := f.ReadAt(buf, int64(offset)) //nolint:gosec // bounded by size
		if n == 0 && err != nil {
			sendError(send, id, mapOSError(err))
			return
		}
		data := make([]byte, n)
		copy(data, buf[:n])
		send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_Chunk{Chunk: &rdeskv1.Chunk{TransferId: id, Offset: offset, Data: data}}})
		offset += uint64(n) //nolint:gosec // n is a byte count, never negative
	}
	sum, err := hashFile(path)
	if err != nil {
		sendError(send, id, mapOSError(err))
		return
	}
	send(&rdeskv1.FileMessage{Payload: &rdeskv1.FileMessage_TransferComplete{TransferComplete: &rdeskv1.TransferComplete{TransferId: id, Sha256: sum}}})
}
