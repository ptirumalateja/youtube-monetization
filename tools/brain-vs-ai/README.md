# Brain vs AI (Slow Light remake of the "Your brain vs AI. Not even close." reel)

36 s, 1080x1920, 30 fps, text + SFX only (no music, no voice), same beats as the ref.

- `gen_gyri.py`: Gray-Scott labyrinth -> `assets/gyri.png` (16-bit height in R/G) used for the brain folds.
- `scene.js` / `index.html`: Canvas 2D scenes + text timeline (`SC`, `TEXT`). `window.capture(t)` renders time t.
- `render.cjs`: `node render.cjs stills 1.5,8` or `FROM=0 TO=270 node render.cjs frames` (run 4 workers, ~2 min total).
- `mix.py`: SFX-only mix from `../sfxlib/` -> `output/sfx_raw.wav`.

Build: frames -> `ffmpeg -framerate 30 -i output/frames/f%04d.jpg ... silent.mp4`, then mux `sfx_raw.wav` with `loudnorm=I=-14:TP=-1.5`.
