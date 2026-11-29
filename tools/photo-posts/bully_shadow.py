"""Photo post: The Bully's Shadow. A notebook-page sketch: a big laughing stick figure stands over a small one curled on
the floor; a lamp throws the bully's shadow on the wall, and the shadow is a small kid curled up crying, the same pose as
the victim. "Look at his shadow." / "Most bullies were hurt first. That explains it. It doesn't excuse it."

  python3 bully_shadow.py OUT.png

1080x1350 (4:5), drawn at 2x. Same paper and hand-drawn line as same_size_sketch.py; handwriting Caveat (fonts/, OFL).
"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
S = 2; W, H = 1080 * S, 1350 * S
R = np.random.default_rng(21)
INK, RED, GRAPHITE = (28, 27, 30), (196, 44, 40), (70, 70, 76)
hand = lambda s, b=False: ImageFont.truetype(os.path.join(HERE, 'fonts', 'Caveat_700Bold.ttf' if b else 'Caveat_600SemiBold.ttf'), int(s * S))

# ---- paper
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
paper = np.zeros((H, W, 3), np.float32) + np.array([236, 231, 219], np.float32)
paper += R.normal(0, 4.5, (H, W, 1)).astype(np.float32)
blot = Image.fromarray((R.random((H // 40, W // 40)) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)
paper += (np.asarray(blot, np.float32)[..., None] - 128) * 0.05
paper *= (1 - 0.16 * ((xx / W - 0.4) ** 2 + (yy / H - 0.4) ** 2) * 2.2)[..., None]
img = Image.fromarray(np.clip(paper, 0, 255).astype(np.uint8)).convert('RGBA')
d0 = ImageDraw.Draw(img)
for y in range(int(150 * S), H, int(54 * S)): d0.line([(0, y), (W, y + R.normal(0, 1))], fill=(150, 175, 205, 60), width=S)
d0.line([(96 * S, 0), (97 * S, H)], fill=(215, 120, 120, 70), width=S)

ink = Image.new('RGBA', (W, H), (0, 0, 0, 0)); di = ImageDraw.Draw(ink)
def wob(p0, p1, w=3.0, a=235, passes=2, amp=1.6, col=INK, dr=None):
    dr = dr or di; (x0, y0), (x1, y1) = p0, p1; L = math.hypot(x1 - x0, y1 - y0); n = max(2, int(L / (14 * S)))
    nx, ny = -(y1 - y0) / (L + 1e-6), (x1 - x0) / (L + 1e-6)
    for k in range(passes):
        bow = R.normal(0, L * 0.006); off = R.normal(0, 1.2 * S, 2) * (k > 0); pts = []
        for i in range(n + 1):
            u = i / n; j = R.normal(0, amp * S * 0.35)
            pts.append((x0 + (x1 - x0) * u + nx * (bow * math.sin(math.pi * u) + j) + off[0], y0 + (y1 - y0) * u + ny * (bow * math.sin(math.pi * u) + j) + off[1]))
        dr.line(pts, fill=col + (int(a * (0.85 if k else 1)),), width=max(1, int(w * S * (0.75 if k else 1))), joint='curve')
def circle(c, r, w=3.4, dr=None, col=INK):
    dr = dr or di; pts = [(c[0] + r * math.cos(t) * (1 + 0.04 * math.sin(3 * t)), c[1] + r * math.sin(t) * (1 + 0.04 * math.sin(3 * t))) for t in np.linspace(-0.3, 2 * math.pi + 0.15, 48)]
    dr.line(pts, fill=col + (240,), width=int(w * S), joint='curve')
def arc(c, r, a0, a1, w=2.6, dr=None, col=INK):
    dr = dr or di; dr.line([(c[0] + r * math.cos(t), c[1] + r * math.sin(t)) for t in np.linspace(a0, a1, 16)], fill=col + (235,), width=int(w * S), joint='curve')

# ---- room: floor line, wall corner, a lamp on the left
FLOOR = 1010 * S
wob((70 * S, FLOOR), (1010 * S, FLOOR + 4 * S), 3.0)
wob((140 * S, 360 * S), (140 * S, FLOOR), 2.0, 160)            # the far left wall edge
lamp = (190 * S, 470 * S)                                       # a bare bulb hanging on a cord
wob((lamp[0], 380 * S), (lamp[0], lamp[1] - 26 * S), 2.0)
circle(lamp, 24 * S, 3.0)
for a in np.linspace(-0.9, 0.9, 7):                              # little pencil rays
    wob((lamp[0] + 34 * S * math.cos(a), lamp[1] + 34 * S * math.sin(a)), (lamp[0] + 58 * S * math.cos(a), lamp[1] + 58 * S * math.sin(a)), 1.6, 170, 1)

# ---- the curled-up kid (the victim, and, big, the shadow): sitting, knees up, arms round the shins, head bowed onto them
def curled_pts(x, y, s):
    k = lambda dx, dy: (x + dx * S * s, y - dy * S * s)
    return dict(hip=k(0, 12), knee=k(72, 100), foot=k(100, 4), neck=k(24, 118), sh=k(28, 108), hand=k(86, 62), head=k(60, 140), r=30 * S * s)
def curled(dr, x, y, s, w=3.4, col=INK, face=True):
    P = curled_pts(x, y, s)
    wob(P['hip'], P['neck'], w, dr=dr, col=col); wob(P['hip'], P['knee'], w, dr=dr, col=col); wob(P['knee'], P['foot'], w, dr=dr, col=col)
    wob(P['sh'], P['hand'], w * 0.9, dr=dr, col=col)
    circle(P['head'], P['r'], w, dr=dr, col=col)
    if face:
        h = P['head']
        for ex in (2, 16): dr.ellipse([h[0] + ex * S * s - 3 * S * s, h[1] - 2 * S * s, h[0] + ex * S * s + 3 * S * s, h[1] + 4 * S * s], fill=col + (240,))
        arc((h[0] + 10 * S * s, h[1] + 22 * S * s), 8 * S * s, math.pi * 1.15, math.pi * 1.85, 2.2 * s, dr=dr, col=col)
        wob((h[0] + 20 * S * s, h[1] + 6 * S * s), (h[0] + 21 * S * s, h[1] + 16 * S * s), 1.6 * s, 200, 1, dr=dr, col=(60, 110, 200))
    return P
def curled_mask(x, y, s, w):
    """The same stick drawing as a thick silhouette: a stick figure casts a stick shadow."""
    m = Image.new('L', (W, H), 0); md = ImageDraw.Draw(m); P = curled_pts(x, y, s)
    for p, q in [(P['hip'], P['neck']), (P['hip'], P['knee']), (P['knee'], P['foot']), (P['sh'], P['hand'])]:
        md.line([p, q], fill=255, width=int(w)); [md.ellipse([c[0] - w / 2, c[1] - w / 2, c[0] + w / 2, c[1] + w / 2], fill=255) for c in (p, q)]
    h = P['head']; r = P['r'] + w * 0.15; md.ellipse([h[0] - r, h[1] - r, h[0] + r, h[1] + r], fill=255)
    return m.filter(ImageFilter.GaussianBlur(4 * S))

# ---- the shadow on the wall: a big curled-up stick kid in soft pencil shading
sx, sy, ss = 600 * S, FLOOR - 6 * S, 2.7
mask = curled_mask(sx, sy, ss, 30 * S)
hatch = Image.new('L', (W, H), 0); hd = ImageDraw.Draw(hatch)
for k in range(-H, W, int(7 * S)):                               # one direction of loose pencil strokes, slightly uneven
    o = R.normal(0, 2 * S); hd.line([(k + o, H), (k + H + o, 0)], fill=int(R.uniform(150, 220)), width=int(R.uniform(1.6, 2.8) * S))
tone = np.asarray(mask, np.float32) / 255 * (0.45 + 0.55 * np.asarray(hatch.filter(ImageFilter.GaussianBlur(0.8 * S)), np.float32) / 255)
sh = Image.new('RGBA', (W, H), GRAPHITE + (0,)); sh.putalpha(Image.fromarray((tone * 190).astype(np.uint8)))
img.alpha_composite(sh)
# the shadow's floor strip, joining it to the bully's feet
fs = Image.new('L', (W, H), 0); ImageDraw.Draw(fs).polygon([(470 * S, FLOOR + 2 * S), (610 * S, FLOOR - 6 * S), (680 * S, FLOOR + 4 * S), (520 * S, FLOOR + 14 * S)], fill=120)
fsl = Image.new('RGBA', (W, H), GRAPHITE + (0,)); fsl.putalpha(fs.filter(ImageFilter.GaussianBlur(4 * S))); img.alpha_composite(fsl)
# the shadow's sad face, faint, so the twist lands on a second look
P = curled_pts(sx, sy, ss); h = P['head']; fd = ImageDraw.Draw(img)
for ex in (2, 16): fd.ellipse([h[0] + ex * S * ss - 4 * S * ss, h[1] - 3 * S * ss, h[0] + ex * S * ss + 4 * S * ss, h[1] + 5 * S * ss], fill=(40, 40, 46, 150))
fd.line([(h[0] + (10 + 8 * math.cos(t)) * S * ss, h[1] + (22 + 8 * math.sin(t)) * S * ss) for t in np.linspace(math.pi * 1.15, math.pi * 1.85, 14)], fill=(40, 40, 46, 150), width=int(3 * S * ss / 2), joint='curve')

# ---- the bully: tall stick figure, arms up, laughing
bx, by = 490 * S, FLOOR
hip = (bx, by - 230 * S); neck = (bx, by - 430 * S); head = (bx + 4 * S, by - 490 * S)
wob(hip, neck, 5.0); wob(hip, (bx - 70 * S, by), 5.0); wob(hip, (bx + 62 * S, by), 5.0)
wob((bx, by - 400 * S), (bx - 120 * S, by - 560 * S), 4.6); wob((bx, by - 400 * S), (bx + 120 * S, by - 565 * S), 4.6)
circle(head, 58 * S, 5.0)
for ex in (-20, 20): arc((head[0] + ex * S, head[1] - 6 * S), 11 * S, math.pi * 1.1, math.pi * 1.9, 3.0)   # squeezed laughing eyes
di.chord([head[0] - 26 * S, head[1] - 4 * S, head[0] + 26 * S, head[1] + 40 * S], 0, 180, fill=INK + (235,))  # open laughing mouth
d1 = ImageDraw.Draw(ink)
d1.text((head[0] + 80 * S, head[1] - 90 * S), 'HA HA', font=hand(48, True), fill=INK + (220,), anchor='mm')
# ---- the victim, small, on the floor in front
curled(di, 210 * S, FLOOR - 4 * S, 1.15, 3.6)

img.alpha_composite(ink.filter(ImageFilter.GaussianBlur(0.6 * S)))
tl = Image.new('RGBA', (W, H), (0, 0, 0, 0))
def write(text, f, x, y, col=INK, rot=0.0, anchor='mm'):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(lay).text((x, y), text, font=f, fill=col + (238,), anchor=anchor)
    tl.alpha_composite(lay.rotate(rot, center=(x, y), resample=Image.BICUBIC) if rot else lay)
write('Look at his shadow.', hand(96, True), W / 2, 170 * S, rot=0.8)
# a red pen arrow from the title to the shadow
ar = ImageDraw.Draw(tl); pts = [(800 * S, 225 * S), (900 * S, 300 * S), (930 * S, 420 * S), (910 * S, 560 * S)]
ar.line(pts, fill=RED + (220,), width=int(4 * S), joint='curve'); ar.polygon([(906 * S, 590 * S), (886 * S, 548 * S), (928 * S, 552 * S)], fill=RED + (220,))
write('Most bullies were hurt first.', hand(66, True), W / 2, 1105 * S, rot=-0.5)
write('That explains it.', hand(62), W / 2, 1185 * S, rot=-0.4)
write("It doesn't excuse it.", hand(62), W / 2, 1255 * S, col=RED, rot=-0.4)
img.alpha_composite(tl.filter(ImageFilter.GaussianBlur(0.4 * S)))
ImageDraw.Draw(img).text((W - 50 * S, H - 30 * S), '— slow light', font=hand(34), fill=(90, 88, 92, 200), anchor='rm')
img.convert('RGB').resize((W // S, H // S), Image.LANCZOS).save(sys.argv[1]); print('ok')
