# The Biggest Lie School Told You (Slow Light, 30 s)

Teja's reference reel's beats (gold title, a low cinematic pass along the row of planets craning up as the orbits draw in (Teja: no flat school diagram), NOW LOADING bar -> COMPLETE, reveal from above, skim past the Sun, swing to the side view, close swoop) on the Not a Vortex engine (true galactic-frame paths at 230 km/s, ecliptic 60.2 deg to the galaxy), ending with a pull-out to the Milky Way, Sagittarius A* and one 230-million-year lap.
Forked from `tools/not-a-vortex` (branch `claude/project-thread-k71kjg`); see that README for the engine (Kepler orbits, IAU poles, ribbon paths, galaxy plate).

```sh
npm ci
curl -L -o mw8k.jpg <url in gen_sky.py> && python3 gen_sky.py mw8k.jpg   # assets/sky.jpg, the Milky Way all round
node render.cjs --stills                                                  # review stills + fact checks (TIMES=1,2)
RENDER_W=1080 FROM=0 TO=300 node render.cjs                               # frames (run 3 ranges in parallel)
python3 mix.py                                                            # output/sound.wav, SFX only from ../sfxlib
```
Changes from Not a Vortex: `KEYS` camera keyframes (Catmull-Rom, camera placed relative to the Sun, f/s/u frame tied to the Sun's motion); sky sphere from `assets/sky.jpg` in galactic coordinates; warm Sun halo; planets 1.3x; thicker trails; the planets start in one row (textbook picture, `?align=` deg); loading bar and gold Playfair title drawn on the 2D overlay; galaxy layer only from 23 s (`T_OUT`). Credits: Milky Way from Solar System Scope (CC BY 4.0).
