"""Text layer for Planet Trip (all numbers from trips.json; the clock uses the same time-lapse curve as scene.js).

Title (Inter white + Lora Italic gold), a running clock, each destination's name, and its travel time in gold once its
rocket lands. End card: light does the Neptune trip in about 4 hours; we would need 8.4 years. All text below y 270.

  python3 overlay.py still IN.jpg T OUT.jpg       overlay one frame (compose.py imports draw())
"""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
TR = json.load(open(os.path.join(HERE, 'trips.json')))
W, H = 1080, 1920
WHITE, GOLD, DIM = (246, 242, 234), (240, 196, 120), (200, 206, 222)
_F = {}
def F(kind, size):
    k = (kind, size)
    if k not in _F: _F[k] = ImageFont.truetype(os.path.join(HERE, 'fonts', {'sans': 'Inter-Medium.otf', 'semi': 'Inter-SemiBold.otf', 'ital': 'Lora_500Medium_Italic.ttf'}[kind]), size)
    return _F[k]
def clamp(x, a=0.0, b=1.0): return min(b, max(a, x))
def sstep(a, b, x): s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s)
HMAX, KX = TR['rows'][-1]['hours'], 9
def hours_at(t): u = clamp((t - TR['launch']) / (TR['end'] - TR['launch'])); return HMAX * (math.exp(KX * u) - 1) / (math.exp(KX) - 1)
def arrive_at(h): return TR['launch'] + (TR['end'] - TR['launch']) * math.log(1 + h / HMAX * (math.exp(KX) - 1)) / KX
def fmt(h, final=False):
    if h < 48: return f'{h:.1f} hours' if final else f'{h:.0f} hours'
    d = h / 24
    if d < 730: return f'{d:.0f} days'
    y = d / 365.25; return f'{y:.1f} years' if not (final and abs(y - round(y)) < 0.05) else f'{round(y)} years'
DIAM = {'moon': 42, 'venus': 72, 'mars': 56, 'mercury': 46, 'jupiter': 136, 'saturn': 112, 'uranus': 90, 'neptune': 88}

def draw(img, t):
    img = img.convert('RGBA'); mask = Image.new('L', (W, H), 0); lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    md, ld = ImageDraw.Draw(mask), ImageDraw.Draw(lay)
    def put(text, f, xy, col, a, anchor='ma'):
        if a <= 0: return
        md.text(xy, text, font=f, fill=int(255 * a), anchor=anchor); ld.text(xy, text, font=f, fill=col + (int(255 * a),), anchor=anchor)
    card = sstep(TR['card'], TR['card'] + 0.5, t)
    a0 = sstep(0.1, 0.5, t) * (1 - card)
    put('How long to fly from Earth', F('sans', 58), (W / 2, 290), WHITE, a0)
    put('to each planet?', F('ital', 66), (W / 2, 362), GOLD, a0 * sstep(0.35, 0.75, t))
    # the clock
    h = hours_at(t); ac = sstep(TR['launch'] - 0.5, TR['launch'], t)
    put('travel time', F('sans', 26), (W / 2, 470), DIM, 0.75 * ac)
    put(fmt(h, final=t >= TR['end']) if t >= TR['launch'] else '0 hours', F('semi', 64), (W / 2, 505), WHITE, ac)
    # rows: name above the route on the right, and the time in gold once the rocket lands
    for i, r in enumerate(TR['rows']):
        y = TR['rowTop'] + i * TR['rowPitch']; ar = clamp((t - TR['rowsIn'][0] - i * 0.08) / 0.4)
        xr = TR['xPlanet'] - DIAM[r['n']] / 2 - (78 if r['n'] == 'saturn' else 24)
        put(r['label'], F('sans', 28), (xr, y - 46), DIM, 0.85 * ar, 'rs')
        da = t - arrive_at(r['hours'])
        if da > 0:
            pop = 1 + 0.25 * (1 - sstep(0, 0.25, da))
            put(fmt(r['hours'], final=True), F('ital', int(36 * pop)), (xr, y + 16), GOLD, sstep(0, 0.15, da), 'ra')
    # end card
    if card > 0:
        put('Light makes the trip', F('sans', 58), (W / 2, 290), WHITE, card)
        put('to Neptune in 4 hours.', F('sans', 58), (W / 2, 362), WHITE, card)
        put("We'd need 8.4 years.", F('ital', 66), (W / 2, 1752), GOLD, sstep(TR['card'] + 0.6, TR['card'] + 1.0, t))
        put('FOLLOW @SLOWLIGHTTV', F('semi', 30), (W / 2, 1838), WHITE, 0.85 * sstep(TR['card'] + 1.2, TR['card'] + 1.6, t))
    halo = mask.filter(ImageFilter.GaussianBlur(12)).point(lambda v: int(v * 0.8))
    img.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 4), Image.new('L', (W, H), 6), Image.new('L', (W, H), 12), halo)))
    img.alpha_composite(lay)
    # watermark, small, low (rows fill the middle of the frame)
    wm = Image.new('RGBA', (W, H), (0, 0, 0, 0)); wd = ImageDraw.Draw(wm); wf = F('semi', 22); txt = 'SLOW LIGHT'
    x = W / 2 - (sum(wd.textlength(c, font=wf) for c in txt) + 9 * 9) / 2
    for c in txt: wd.text((x, 1890 - 30), c, font=wf, fill=(255, 255, 255, int(90 * (1 - card)))); x += wd.textlength(c, font=wf) + 9
    img.alpha_composite(wm)
    return img.convert('RGB')

if __name__ == '__main__' and sys.argv[1] == 'still':
    draw(Image.open(sys.argv[2]), float(sys.argv[3])).save(sys.argv[4], quality=94)
