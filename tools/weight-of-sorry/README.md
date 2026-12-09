# The Weight of Sorry (Slow Light, 9 s)

Full rebuild of "Sorry Is 5 Letters" (tools/sorry-five-letters on branch claude/project-thread-bcntm0) on Teja's 9 s storyboard:
bronze SORRY crashes onto him (hit at 0.15 s) -> he strains to lift it while she walks away -> DAY 1/5/30: it grows, crushes him
to all fours, slides off and becomes a 3 m wall -> he pushes, light leaks through, it shrinks back to five small letters ->
he walks to her, she stops and turns, hands meet. Text: THE LONGER / YOU WAIT… -> THE HEAVIER / IT GETS. -> BUT IT'S STILL /
JUST FIVE LETTERS. -> SAY IT BEFORE / SILENCE DOES. All text at y 310-560. No CTA footer.

three.js r170 (vendor/), extruded Inter Display Black letters (inter-black.typeface.json from make_font.cjs), bloom, PCF shadows.

    node render.cjs --stills /tmp/ws/s 0,1,3,5,6.3,8.9
    node render.cjs --events /tmp/ws && python3 sound.py /tmp/ws/events.json /tmp/ws/mix.wav
    for w in 0 1 2 3; do node render.cjs --frames /tmp/ws/frames $w 4 & done; wait     # ~40 s
    ffmpeg -framerate 30 -i /tmp/ws/frames/f%05d.jpg -i /tmp/ws/mix.wav -c:v libx264 -crf 17 -pix_fmt yuv420p -c:a aac -af loudnorm=I=-14:TP=-1.5 -shortest out.mp4

Sound = SFX only (sfx/ from the old reel + synthesised metal ring, rumble, one piano-note sting). No music bed.
