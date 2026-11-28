#!/bin/sh
# frames (output/frames/f0000.jpg ...) + output/sound.wav -> share encode with sound, and a silent copy (Teja adds trending audio in-app)
set -e
cd "$(dirname "$0")/output"
ffmpeg -y -hide_banner -loglevel warning -framerate 30 -i frames/f%04d.jpg -i sound.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -af "volume=2.3dB,alimiter=limit=0.84:level=false" -c:a aac -b:a 192k -ar 48000 -t 30 -movflags +faststart biggest-lie-school-v1.mp4
ffmpeg -y -hide_banner -loglevel warning -i biggest-lie-school-v1.mp4 -an -c:v copy -movflags +faststart biggest-lie-school-v1_silent.mp4
ls -la biggest-lie-school-v1*.mp4
