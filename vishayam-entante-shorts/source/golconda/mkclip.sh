#!/bin/bash
# mkclip <photo> <out> <xfrac> [extra vf]
f=$1; o=$2; x=$3; ex=${4:-null}
ffmpeg -v error -y -loop 1 -i photos/$f -t 7 -r 24 -vf "scale=-2:1920:flags=lanczos,crop=1080:1920:(in_w-1080)*$x:0,$ex,format=yuv420p" -c:v libx264 -crf 16 src/$o.mp4 && echo "ok $o"
