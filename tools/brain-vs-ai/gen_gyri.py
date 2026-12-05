# Gray-Scott labyrinth -> brain gyri height map (assets/gyri.png, 1200x960 brain units)
import numpy as np
from PIL import Image, ImageFilter
rng = np.random.default_rng(5)
h, w = 270, 336
U = np.ones((h, w)); V = np.zeros((h, w))
for _ in range(60):
    y, x = rng.integers(0, h), rng.integers(0, w); U[y-3:y+3, x-3:x+3] = .5; V[y-3:y+3, x-3:x+3] = .25
V += rng.random((h, w)) * .02
Du, Dv, F, k = .16, .08, .029, .057
lap = lambda Z: (np.roll(Z, 1, 0) + np.roll(Z, -1, 0) + np.roll(Z, 1, 1) + np.roll(Z, -1, 1) - 4 * Z)
for i in range(16000):
    uvv = U * V * V
    U += Du * lap(U) - uvv + F * (1 - U)
    V += Dv * lap(V) + uvv - (F + k) * V
v = (V - V.min()) / (V.max() - V.min())
# upsample in float, store 16-bit as R (high byte) + G (low byte) so normals don't band
big = np.asarray(Image.fromarray(v.astype(np.float32), mode='F').resize((1200, 960), Image.BICUBIC))
q = (np.clip(big, 0, 1) * 65535).astype(np.uint16)
rgb = np.stack([(q >> 8).astype(np.uint8), (q & 255).astype(np.uint8), np.zeros_like(q, np.uint8)], -1)
Image.fromarray(rgb, 'RGB').save('assets/gyri.png'); print('ok', v.mean())
