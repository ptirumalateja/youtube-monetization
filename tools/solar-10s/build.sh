#!/bin/sh
# output/<clip>/frames + output/<clip>/sound.wav -> share encode (-14 LUFS, 2-pass loudnorm) and a silent copy
#   sh build.sh A v1   |   sh build.sh B v1
set -e
C=${1:-B}; V=${2:-v1}; N=$(case $C in A) echo solar-drift;; R1) echo solar-drift;; *) echo solar-push-in;; esac)
cd "$(dirname "$0")"; python3 mix.py "$C"; cd output/$C
M=$(ffmpeg -hide_banner -i sound.wav -af loudnorm=I=-14:TP=-2:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { echo "$M" | grep "\"$1\"" | sed 's/.*: "\(.*\)".*/\1/'; }
ffmpeg -y -hide_banner -loglevel warning -i sound.wav -af "loudnorm=I=-14:TP=-2:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true" -ar 48000 sound_norm.wav
ffmpeg -y -hide_banner -loglevel warning -framerate 30 -i frames/f%04d.jpg -i sound_norm.wav -map 0:v -map 1:a -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -ar 48000 -t 10 -movflags +faststart $N-$V.mp4
ffmpeg -y -hide_banner -loglevel warning -i $N-$V.mp4 -an -c:v copy -movflags +faststart ${N}-${V}_silent.mp4
ls -la $N-$V*.mp4
