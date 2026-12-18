package fakeagent

import (
	"bytes"
	"context"
	_ "embed" // the looped test pattern
	"errors"
	"io"
	"time"

	"github.com/pion/webrtc/v4"
	"github.com/pion/webrtc/v4/pkg/media"
	"github.com/pion/webrtc/v4/pkg/media/h264reader"
)

// pattern is server/testdata/pattern.h264 (scripts/gen-pattern.sh): 1280x800, 30 fps, Baseline, GOP 60.
// The copy next to this file is what go:embed can see; a test keeps the two identical.
//
//go:embed pattern.h264
var pattern []byte

const (
	frameRate    = 30
	h264Fmtp     = "level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42e01f"
	videoWidth   = 1280
	videoHeight  = 800
	startCodeLen = 4
)

var startCode = []byte{0, 0, 0, 1}

// splitFrames cuts the Annex B stream into access units: parameter sets and SEI travel with the
// slice that follows them, so a keyframe sample holds SPS, PPS and the IDR slice.
func splitFrames(stream []byte) ([][]byte, error) {
	r, err := h264reader.NewReader(bytes.NewReader(stream))
	if err != nil {
		return nil, err //nolint:wrapcheck // internal helper
	}
	var frames [][]byte
	var cur []byte
	for {
		nal, err := r.NextNAL()
		if errors.Is(err, io.EOF) {
			break
		}
		if err != nil {
			return nil, err //nolint:wrapcheck // internal helper
		}
		cur = append(cur, startCode...)
		cur = append(cur, nal.Data...)
		switch nal.UnitType {
		case h264reader.NalUnitTypeCodedSliceNonIdr, h264reader.NalUnitTypeCodedSliceIdr:
			frames = append(frames, cur)
			cur = nil
		}
	}
	if len(frames) == 0 {
		return nil, errors.New("no frames in the pattern")
	}
	return frames, nil
}

// playPattern writes the pattern to track at 30 fps, forever, until ctx ends.
func playPattern(ctx context.Context, track *webrtc.TrackLocalStaticSample) error {
	frames, err := splitFrames(pattern)
	if err != nil {
		return err
	}
	tick := time.NewTicker(time.Second / frameRate)
	defer tick.Stop()
	for i := 0; ; i = (i + 1) % len(frames) {
		select {
		case <-ctx.Done():
			return nil
		case <-tick.C:
		}
		if err := track.WriteSample(media.Sample{Data: frames[i], Duration: time.Second / frameRate}); err != nil {
			if errors.Is(err, io.ErrClosedPipe) {
				return nil
			}
			return err //nolint:wrapcheck // the caller logs it
		}
	}
}
