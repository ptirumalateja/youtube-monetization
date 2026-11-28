#!/bin/sh
# frames (output/frames/f0000.jpg ...) + output/sound.wav -> share encode with sound, and a silent copy (Teja adds trending audio in-app)
#   sh build.sh [version]   (default v2)
# Sound is normalised to -14 LUFS with a 2-pass loudnorm first (a plain gain + limiter does not hit the target).
set -e
V=${1:-v2}
cd "$(dirname "$0")/output"
M=$(ffmpeg -hide_banner -i sound.wav -af loudnorm=I=-14:TP=-3:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { echo "$M" | grep "\"$1\"" | sed 's/.*: "\(.*\)".*/\1/'; }
ffmpeg -y -hide_banner -loglevel warning -i sound.wav -af "loudnorm=I=-14:TP=-3:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true" -ar 48000 sound_norm.wav
ffmpeg -y -hide_banner -loglevel warning -framerate 30 -i frames/f%04d.jpg -i sound_norm.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -ar 48000 -t 30 -movflags +faststart biggest-lie-school-$V.mp4
ffmpeg -y -hide_banner -loglevel warning -i biggest-lie-school-$V.mp4 -an -c:v copy -movflags +faststart biggest-lie-school-${V}_silent.mp4
ls -la biggest-lie-school-$V*.mp4
