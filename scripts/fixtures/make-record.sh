#!/usr/bin/env bash
# Generates the make-record batch fixtures (tests/fixtures/make-record). Needs ffmpeg.
# Run from the repo root: bash scripts/fixtures/make-record.sh
set -euo pipefail
OUT="tests/fixtures/make-record"
mkdir -p "$OUT"
# A 256x128 sprite sheet: 4 columns by 2 rows of 64x64 frames (a test pattern), for the split mode.
ffmpeg -hide_banner -loglevel error -y -f lavfi -i "testsrc2=size=256x128" -frames:v 1 "$OUT/sheet-4x2.png"
