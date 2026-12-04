#!/usr/bin/env bash
# Generates the small test videos for the video batch (tests/fixtures/video). Needs ffmpeg.
# Run from the repo root: bash scripts/fixtures/video.sh
set -euo pipefail
OUT="tests/fixtures/video"
mkdir -p "$OUT"
FF="ffmpeg -hide_banner -loglevel error -y"
SRC="testsrc2=size=320x180:rate=30:duration=3"
AUD="sine=frequency=440:sample_rate=48000:duration=3"

# H.264 + AAC in MP4 (3 s, 320x180, 30 fps, stereo).
$FF -f lavfi -i "$SRC" -f lavfi -i "$AUD" -c:v libx264 -preset veryfast -crf 28 -pix_fmt yuv420p -g 30 \
  -c:a aac -b:a 64k -ac 2 -shortest -movflags +faststart "$OUT/sample.mp4"
# VP9 + Opus in WebM.
$FF -f lavfi -i "$SRC" -f lavfi -i "$AUD" -c:v libvpx-vp9 -b:v 200k -deadline realtime -cpu-used 8 -g 30 \
  -c:a libopus -b:a 48k -ac 2 -shortest "$OUT/sample.webm"
# H.264 + AAC in a QuickTime MOV.
$FF -f lavfi -i "$SRC" -f lavfi -i "$AUD" -c:v libx264 -preset veryfast -crf 28 -pix_fmt yuv420p -g 30 \
  -c:a aac -b:a 64k -ac 2 -shortest -f mov "$OUT/sample.mov"
# A second clip with a different size and frame rate (for merging), 2 s, 640x360, 25 fps.
$FF -f lavfi -i "testsrc2=size=640x360:rate=25:duration=2" -f lavfi -i "sine=frequency=660:sample_rate=44100:duration=2" \
  -c:v libx264 -preset veryfast -crf 30 -pix_fmt yuv420p -g 25 -c:a aac -b:a 64k -ac 1 -shortest "$OUT/clip-640.mp4"
# Video without an audio track.
$FF -f lavfi -i "testsrc2=size=320x180:rate=30:duration=2" -c:v libx264 -preset veryfast -crf 30 -pix_fmt yuv420p "$OUT/silent.mp4"
# Phone style portrait clip: stored landscape with a 90 degree rotation flag.
$FF -f lavfi -i "testsrc2=size=320x180:rate=30:duration=2" -f lavfi -i "sine=frequency=330:sample_rate=48000:duration=2" \
  -c:v libx264 -preset veryfast -crf 30 -pix_fmt yuv420p -c:a aac -b:a 48k -shortest "$OUT/tmp-rot.mp4"
$FF -display_rotation:v:0 -90 -i "$OUT/tmp-rot.mp4" -c copy "$OUT/rotated.mp4"
rm "$OUT/tmp-rot.mp4"
# Animated GIF, 2 s, 160x90, 10 fps.
$FF -f lavfi -i "testsrc2=size=160x90:rate=10:duration=2" -vf "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse" -loop 0 "$OUT/sample.gif"
# AVI with MPEG-4 Part 2 video and MP3 audio (the legacy path through ffmpeg.wasm).
$FF -f lavfi -i "testsrc2=size=320x180:rate=25:duration=2" -f lavfi -i "sine=frequency=440:sample_rate=44100:duration=2" \
  -c:v mpeg4 -q:v 8 -c:a libmp3lame -b:a 64k -shortest "$OUT/sample.avi"

# Subtitles.
cat > "$OUT/subs.srt" <<'SRT'
1
00:00:00,200 --> 00:00:01,400
Hello from fnrow

2
00:00:01,600 --> 00:00:02,800
Second line, <i>in italics</i>
SRT
cat > "$OUT/subs.vtt" <<'VTT'
WEBVTT

00:00.200 --> 00:01.400 line:80%
Hello from fnrow

00:01.600 --> 00:02.800
Second line
VTT

# Corrupt files: random bytes with the right extension.
for ext in mp4 webm mov gif avi; do head -c 4096 /dev/urandom > "$OUT/corrupt.$ext"; done
printf '\x00\x01\x02 not a subtitle file \xff\xfe' > "$OUT/corrupt.srt"
ls -la "$OUT"
