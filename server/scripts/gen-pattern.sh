#!/usr/bin/env sh
# Regenerates testdata/pattern.h264, the video the fake agent loops (P09).
# 1280x800, 30 fps, H.264 Baseline, no B-frames, a keyframe every 60 frames, 10 seconds, Annex B.
# The result is committed; run this only to change it. Requires ffmpeg with libx264.
set -eu
cd "$(dirname "$0")/.."
ffmpeg -y -hide_banner -loglevel error \
  -f lavfi -i "testsrc2=size=1280x800:rate=30:duration=10" \
  -c:v libx264 -profile:v baseline -level 3.1 -pix_fmt yuv420p \
  -bf 0 -g 60 -keyint_min 60 -sc_threshold 0 -b:v 1200k -maxrate 1500k -bufsize 3000k \
  -x264-params "repeat-headers=1:aud=0" \
  -bsf:v h264_mp4toannexb -f h264 testdata/pattern.h264
