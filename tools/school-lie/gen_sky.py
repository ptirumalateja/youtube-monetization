"""Bake assets/sky.jpg: the Milky Way all round us, in galactic coordinates (equirect, longitude 0 = Galactic Centre
at the image centre, longitude increasing to the left, latitude up).

Structure comes from Solar System Scope's 8k_stars_milky_way.jpg (CC BY 4.0, credit Solar System Scope), which is too
dark and 8-bit (it posterises when lifted). So: blur away the steps, lift it with a soft curve, grade it warm at the
centre and blue-white along the arms, add our own fine cloud texture and the photo's own stars on top, and keep a
textured deep-blue floor so no part of the sky is flat black (Facebook reads dark flat edges as borders).

    curl -L -o mw8k.jpg https://media.githubusercontent.com/media/alsbury/earth-threejs/1c3359675c008c8eb91016ebc72e2ad7b4154c76/8k_stars_milky_way.jpg
    python3 gen_sky.py mw8k.jpg   ->  assets/sky.jpg  (8192 x 4096)
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src = sys.argv[1] if len(sys.argv) > 1 else 'mw8k.jpg'
W, H = 8192, 4096
im = Image.open(src).convert('RGB').resize((W, H), Image.LANCZOS)
rgb = np.asarray(im, dtype=np.float32) / 255.0
L = rgb.mean(axis=2)

def _box(a, r, axis):
    r = max(1, int(round(r)))
    c = np.cumsum(np.pad(a, [(r + 1, r) if k == axis else (0, 0) for k in range(2)], mode='edge'), axis=axis, dtype=np.float64)
    n = a.shape[axis]
    hi = np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis); lo = np.take(c, np.arange(0, n), axis=axis)
    return ((hi - lo) / (2 * r + 1)).astype(np.float32)

def blur(a, sigma):
    r = sigma * 0.87                                        # three box passes ~ a Gaussian of this sigma
    for _ in range(3):
        a = _box(_box(a, r, 0), r, 1)
    return a

s3 = blur(L, 9.0)                                          # wide enough to melt the source's 8-bit steps and mask edges
s40 = blur(L, 40.0)
stars = np.clip((L - blur(L, 1.6)) * 7.0, 0, 1)            # the photo's point sources

# fine procedural clouds (value noise octaves, upsampled), so the lifted band is not smooth plastic
rng = np.random.default_rng(7)
def octave(n):   # periodic in longitude, so there is no seam at the anticentre (l = 180 deg)
    g = rng.random((n // 2, n)).astype(np.float32); g = np.concatenate([g[:, -2:], g, g[:, :3]], axis=1)
    cell = W / n; big = np.asarray(Image.fromarray(g, mode='F').resize((int(round(cell * (n + 5))), H), Image.BICUBIC), dtype=np.float32)
    o = int(round(cell * 2)); return big[:, o:o + W]
fbm = sum(octave(n) * a for n, a in [(64, 0.5), (256, 0.25), (1024, 0.15), (4096, 0.1)])
fbm = (fbm - fbm.mean()) / fbm.std()

band = np.clip((s3 - 0.010) / 0.08, 0, 1) ** 1.1                  # 0..1 brightness of the Milky Way
glow = np.clip((s40 - 0.008) / 0.04, 0, 1) ** 1.2                    # wide soft halo round the band
band = np.clip(band * (0.82 + 0.2 * fbm), 0, 1.3)

lon = (0.5 - (np.arange(W) + 0.5) / W) * 360.0             # degrees, + to the left
lat = (0.5 - (np.arange(H) + 0.5) / H) * 180.0
LON, LAT = np.meshgrid(lon, lat)
fbm2 = sum(octave(n) * a for n, a in [(128, 0.5), (512, 0.3), (2048, 0.2)]); fbm2 = (fbm2 - fbm2.mean()) / fbm2.std()
# our own continuous band all the way round (the photo's band fades away from the centre), with a wavy dark dust lane
width = 4.5 + 4.0 * np.exp(-(LON / 70.0) ** 2)
lane = np.exp(-((LAT - 0.8 * np.sin(np.radians(LON) * 3) - 0.3 * fbm2) / (0.9 + 0.6 * np.exp(-(LON / 50.0) ** 2))) ** 2) * np.clip(0.55 + 0.35 * fbm2, 0, 1)
pb = np.exp(-(LAT / width) ** 2) * (0.42 + 0.33 * np.cos(np.radians(LON) / 2) ** 2) * np.clip(0.75 + 0.45 * fbm, 0.1, 1.6)
pb += np.exp(-(LAT / (width * 2.6)) ** 2) * 0.12 * np.clip(0.8 + 0.4 * fbm2, 0, 2)
band = np.maximum(band, pb) * (1 - 0.65 * lane)
warm = np.exp(-(LON / 55.0) ** 2) * np.exp(-(LAT / 18.0) ** 2)

blue = np.array([0.70, 0.80, 1.00], np.float32)
cream = np.array([1.00, 0.78, 0.50], np.float32)
dust = np.array([0.55, 0.42, 0.33], np.float32)
bandcol = blue * (1 - warm[..., None]) + cream * warm[..., None]
# mid-brightness parts of the band read as brown dust, the bright cores as starlight
mid = np.clip(1 - np.abs(band - 0.35) / 0.35, 0, 1)[..., None]
bandcol = bandcol * (1 - 0.45 * mid) + dust * 0.45 * mid

floor = np.array([0.040, 0.055, 0.110], np.float32) * (1 + 0.18 * np.clip(fbm, -2, 2))[..., None]
out = floor + bandcol * (band[..., None] * 1.25) + np.array([0.20, 0.22, 0.32], np.float32) * glow[..., None] * 0.35
out += stars[..., None] * np.array([1.0, 0.97, 0.92], np.float32)
out = 1 - np.exp(-out * 1.15)                               # soft shoulder, no clipping
Image.fromarray((np.clip(out, 0, 1) ** (1 / 1.05) * 255).astype(np.uint8)).save('assets/sky.jpg', quality=92)
print('assets/sky.jpg', out.mean(), np.percentile(out, [5, 50, 95]))
