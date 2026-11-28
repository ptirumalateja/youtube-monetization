#!/bin/bash
cd "$(dirname "$0")"
run(){ i=$1; a=$2; b=$3; rm -rf gframes/w$i; ENGINE=engine_gol.html node render.js gol_map.json gframes/w$i 24 $a $b > glog_w$i.txt 2>&1; ffmpeg -v error -y -framerate 24 -i gframes/w$i/f%05d.jpg -c:v libx264 -crf 14 -pix_fmt yuv420p ../golconda/src/map_w$i.mp4; echo done w$i >> g_done.txt; }
rm -f g_done.txt
(run 0 0 4.9) & (run 1 31.8 38.9) & wait
echo ALLDONE >> g_done.txt
