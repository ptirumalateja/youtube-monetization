# Don't Wait Too Long (Slow Light, 9 s)

Replaces the Weight of Sorry bronze-letter version (Teja, 9 Dec: too busy, "start over simpler").
One continuous shot from behind a park bench at sunset: two people sit apart, he reaches along the backrest and pulls back,
she glances at him, stands and walks down the path toward the sun; day turns to night, five street lamps click on, he stays;
he stands and reaches out, but she is a tiny figure under the farthest lamp. Text: YOU CAN ALWAYS SAY SORRY. ->
BUT YOU CAN'T CONTROL WHEN THEY STOP WAITING. -> Sometimes, silence becomes the answer. -> DON'T WAIT TOO LONG.

Canvas 2D (scene.html), Playwright render.cjs, SFX-only sound.py (sfx/ clips + synthesised lamp click and crickets).

    node render.cjs --events /tmp/sw && python3 sound.py /tmp/sw/events.json /tmp/sw/mix.wav
    for w in 0 1 2 3; do node render.cjs --frames /tmp/sw/frames $w 4 & done; wait
    ffmpeg -framerate 30 -i /tmp/sw/frames/f%05d.jpg -i /tmp/sw/mix.wav -c:v libx264 -crf 17 -pix_fmt yuv420p -c:a aac -af loudnorm=I=-16:TP=-1.5 -shortest out.mp4
