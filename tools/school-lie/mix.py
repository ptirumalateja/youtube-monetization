"""SFX-only sound for the school-lie reel (no music: Teja adds trending audio in-app). Samples from tools/sfxlib.
    python3 mix.py  ->  output/sound.wav (30 s, 48 kHz stereo)
Each event is placed by the sample's loudest moment (peak) so hits land on the picture beat."""
import subprocess, numpy as np, os
LIB = os.path.join(os.path.dirname(__file__), '..', 'sfxlib')
SR, DUR = 48000, 30.0
def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(LIB, name), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).reshape(-1, 2).copy()
def peak_time(a):
    env = np.convolve(np.abs(a).mean(1), np.ones(2400) / 2400, 'same'); return env.argmax() / SR
mix = np.zeros((int(SR * DUR), 2), np.float32)
def place(name, at, gain, seg=None, pre=None, post=None, fade=0.25):
    a = load(name)
    if seg: a = a[int(seg[0] * SR):int(seg[1] * SR)]
    pk = peak_time(a)
    s0 = 0 if pre is None else max(0, int((pk - pre) * SR)); s1 = len(a) if post is None else min(len(a), int((pk + post) * SR))
    a = a[s0:s1].copy(); pk -= s0 / SR
    n = len(a); f = min(n // 3, int(fade * SR)); a[:min(n, 240)] *= np.linspace(0, 1, min(n, 240))[:, None]
    if f > 0: a[-f:] *= np.linspace(1, 0, f)[:, None]
    start = int((at - pk) * SR)
    if start < 0: a = a[-start:]; start = 0
    end = min(len(mix), start + len(a)); mix[start:end] += a[:end - start] * gain
# bed: soft space wind all the way through (texture only, no tones)
w = load('22331__sleepcircle__wind.ogg')[:int(SR * DUR)]; w = np.pad(w, ((0, max(0, len(mix) - len(w))), (0, 0)))[:len(mix)]
mix += w * 0.22
place('722633__chakong__cinematic-braaam.wav', 0.3, 0.75, pre=0.35, post=2.6, fade=1.2)        # the hook hit
place('735062__gammagool__fast-warp-in.wav', 7.12, 0.55)                                         # loading appears
place('849772__mikiko850__electric-sparks.wav', 8.2, 2.2, pre=1.1, post=0.7, fade=0.4)          # the bar charging
place('115555__vartioh__synth_jet.wav', 8.85, 0.5, pre=1.4, post=0.5, fade=0.3)
place('752034__bachsambora__sci-fi-gateway.wav', 8.92, 0.75)                                     # COMPLETE
place('814046__qubodup__explosion-from-another-dimension.wav', 9.58, 0.7, post=2.8, fade=1.5)   # the reveal
place('649445__audiopapkin__cinematic-woosh-sfx-015.wav', 11.1, 0.6, pre=1.2, post=1.0)          # push in
place('850262__cvltiv8r__orbiting-plasma-burst-and-trail-fx.wav', 12.3, 0.85, pre=0.9, post=1.6, fade=0.8)   # skim the Sun
place('276871__lucabia__sword-in-air.wav', 13.35, 1.6, pre=0.6, post=0.8)                       # swing out
place('238375__stewdio2003__cp_subby_whoosh.aiff', 15.1, 0.65, pre=1.0, post=1.2)
place('175183__tomlija__5-everyday-whooshes.wav', 21.0, 0.6, seg=(16.8, 19.4))                   # swoop round the Sun
place('649445__audiopapkin__cinematic-woosh-sfx-015.wav', 23.5, 0.8, pre=1.4, post=1.6, fade=0.8)   # pull out to the galaxy
place('814047__qubodup__fantasy-implosion.wav', 24.25, 0.7, post=2.0, fade=1.2)                  # Sagittarius A*
place('768664__berkup__portal-gate-opening.wav', 26.7, 0.55, pre=0.6, post=2.4, fade=1.0)        # the lap
place('735062__gammagool__fast-warp-in.wav', 29.4, 0.45)
# gentle limiter
pk = np.abs(mix).max(); mix = np.tanh(mix / max(pk, 1e-6) * 1.6) / np.tanh(1.6) * 0.89
mix[-int(0.25 * SR):] *= np.linspace(1, 0, int(0.25 * SR))[:, None]
os.makedirs('output', exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', 'output/sound.wav'],
               input=mix.astype(np.float32).tobytes(), check=True)
print('output/sound.wav', len(mix) / SR, 's')
