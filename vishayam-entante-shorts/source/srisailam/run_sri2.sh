#!/bin/bash
cd "$(dirname "$0")"
run(){ n=$1; a=$2; b=$3; rm -rf sframes/$n; ENGINE=engine_sri.html node render.js sri_map.json sframes/$n 24 $a $b > slog_$n.txt 2>&1; ffmpeg -v error -y -framerate 24 -i sframes/$n/f%05d.jpg -c:v libx264 -crf 14 -pix_fmt yuv420p ../sri/src/map_$n.mp4; echo done $n >> s2_done.txt; }
rm -f s2_done.txt
run a2 4 7.9; run b 20 23.5
echo ALLDONE >> s2_done.txt
