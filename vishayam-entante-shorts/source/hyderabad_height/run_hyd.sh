#!/bin/bash
cd "$(dirname "$0")"
run(){ n=$1; a=$2; b=$3; rm -rf hframes/$n; ENGINE=engine_hyd.html node render.js hyd_map.json hframes/$n 24 $a $b > hlog_$n.txt 2>&1; ffmpeg -v error -y -framerate 24 -i hframes/$n/f%05d.jpg -c:v libx264 -crf 14 -pix_fmt yuv420p ../hydh/src/map_$n.mp4; echo done $n $(ls hframes/$n | wc -l) >> h_done.txt; }
rm -f h_done.txt
run a1 0 5.7; run a2 5.7 11.3; run b 20 23.6
echo ALLDONE >> h_done.txt
