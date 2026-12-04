#!/usr/bin/env bash
# Generates the audio batch fixtures in tests/fixtures/audio. Needs ffmpeg and macOS `say`.
# Run from the repo root: bash scripts/fixtures/audio.sh
set -euo pipefail
OUT="tests/fixtures/audio"
mkdir -p "$OUT"
FF="ffmpeg -hide_banner -loglevel error -y"

# 440 Hz sine, 2 seconds, mono 44.1 kHz, in every input format.
$FF -f lavfi -i "sine=frequency=440:duration=2:sample_rate=44100" -af "volume=0.5" -c:a pcm_s16le "$OUT/tone-440.wav"
$FF -i "$OUT/tone-440.wav" -c:a libmp3lame -b:a 128k "$OUT/tone-440.mp3"
$FF -i "$OUT/tone-440.wav" -c:a aac -b:a 128k "$OUT/tone-440.m4a"
$FF -i "$OUT/tone-440.wav" -c:a libopus -b:a 96k "$OUT/tone-440.ogg"
$FF -i "$OUT/tone-440.wav" -c:a flac "$OUT/tone-440.flac"

# Stereo 1 kHz left, 500 Hz right, 3 seconds at 48 kHz.
$FF -f lavfi -i "sine=frequency=1000:duration=3:sample_rate=48000" -f lavfi -i "sine=frequency=500:duration=3:sample_rate=48000" \
  -filter_complex "[0:a][1:a]join=inputs=2:channel_layout=stereo,volume=0.5" -c:a pcm_s16le "$OUT/stereo-3s.wav"

# Quiet 220 Hz tone at about -26 dBFS peak (volume 0.05), 2 seconds.
$FF -f lavfi -i "sine=frequency=220:duration=2:sample_rate=44100" -af "volume=0.05" -c:a pcm_s16le "$OUT/quiet-220.wav"

# One second of 880 Hz for merge tests.
$FF -f lavfi -i "sine=frequency=880:duration=1:sample_rate=44100" -af "volume=0.5" -c:a pcm_s16le "$OUT/tone-880-1s.wav"

# Click track at 120 BPM: 8 seconds, a 20 ms 1 kHz click on every beat.
$FF -f lavfi -i "sine=frequency=1000:sample_rate=44100:duration=8" \
  -af "volume='if(lt(mod(t,0.5),0.02),0.8,0)':eval=frame" -c:a pcm_s16le "$OUT/click-120bpm.wav"
$FF -i "$OUT/click-120bpm.wav" -c:a libmp3lame -b:a 128k "$OUT/click-120bpm.mp3"
# 95 BPM click track (8 s) to check a non-round tempo.
$FF -f lavfi -i "sine=frequency=1000:sample_rate=44100:duration=10" \
  -af "volume='if(lt(mod(t,60/95),0.02),0.8,0)':eval=frame" -c:a pcm_s16le "$OUT/click-95bpm.wav"

# Short spoken sample for transcription.
TMP="$(mktemp -d)"
say -v Samantha -o "$TMP/speech.aiff" "The quick brown fox jumps over the lazy dog. Thank you for listening to this test recording." 2>/dev/null \
  || say -o "$TMP/speech.aiff" "The quick brown fox jumps over the lazy dog. Thank you for listening to this test recording."
$FF -i "$TMP/speech.aiff" -ac 1 -ar 22050 -c:a libmp3lame -b:a 48k "$OUT/speech.mp3"
rm -rf "$TMP"

# Corrupt files: random bytes with the right extension.
for ext in wav mp3 m4a ogg flac; do head -c 4096 /dev/urandom > "$OUT/corrupt.$ext"; done
printf 'This is not audio.\n' > "$OUT/not-audio.txt"

ls -la "$OUT"
