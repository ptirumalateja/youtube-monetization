"""Text layer for The shots nobody remembers (Inter white + Lora Italic gold). Hook over the first clank, a quiet attempt counter
through the time-lapse, and the end lines: They saw the moment. / He remembers every attempt.   python3 overlay.py still IN.jpg T OUT.jpg META"""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); FD = os.path.join(HERE, '..', 'slow-light-dark-common', 'fonts')
TL = json.load(open(os.path.join(HERE, 'timeline.json'))); W, H = 1080, 1920; META = None
WHITE, GOLD, DIM = (248, 244, 236), (240, 196, 120), (210, 205, 196)
_F = {}
def F(kind, s):
    if (kind, s) not in _F: _F[(kind, s)] = ImageFont.truetype(os.path.join(FD, {'sans': 'Inter-Medium.otf', 'semi': 'Inter-SemiBold.otf', 'ital': 'Lora_500Medium_Italic.ttf'}[kind]), s)
    return _F[(kind, s)]
def clamp(x, a=0.0, b=1.0): return min(b, max(a, x))
def sstep(a, b, x): s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s)
def load_meta(p):
    global META; META = json.load(open(p))
def fm(t): fr = META['frames']; return fr[min(len(fr) - 1, max(0, round(t * TL['fps'])))]
def attempts(t):   # what the counter says: the real shots at first, then the years compress into thousands
    n = fm(t)['shots']; f0, f1 = TL['lapse'][0], TL['fill'][1]
    if t < f0: return max(1, n)
    u = clamp((t - f0) / (f1 - f0)); return int(round(6 + (9999 - 6) * (math.exp(4.2 * u) - 1) / (math.exp(4.2) - 1)))
def draw(img, t):
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
    img = img.convert('RGBA'); mask = Image.new('L', (W, H), 0); lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); md, ld = ImageDraw.Draw(mask), ImageDraw.Draw(lay)
    def put(text, f, xy, col, a):
        if a > 0: md.text(xy, text, font=f, fill=int(255 * a), anchor='ma'); ld.text(xy, text, font=f, fill=col + (int(255 * a),), anchor='ma')
    fade = lambda c: sstep(c[0], c[0] + 0.3, t) * (1 - sstep(c[1] - 0.3, c[1], t))
    put('Nobody remembers', F('sans', 62), (W / 2, 280), WHITE, fade(TL['capA']))
    put('the shots he missed.', F('ital', 74), (W / 2, 356), GOLD, fade(TL['capA']) * sstep(TL['capA'][0] + 0.2, TL['capA'][0] + 0.5, t))
    # the counter
    fin = TL['final'] + TL['finalFlight']; ac = sstep(1.2, 1.6, t) * (1 - sstep(fin + 0.8, fin + 1.2, t))
    if ac > 0:
        n = 10000 if t >= TL['final'] else attempts(t); last = t >= TL['final']
        put(f'attempt {n:,}', F('semi', 44 if not last else 54), (W / 2, 1600), GOLD if last else DIM, ac * (0.9 if not last else 1))
    put('They saw the moment.', F('sans', 58), (W / 2, 280), WHITE, fade(TL['capC']))
    put('He remembers every attempt.', F('ital', 66), (W / 2, 356), GOLD, fade(TL['capD']))
    put('FOLLOW @SLOWLIGHTTV', F('semi', 32), (W / 2, 466), (255, 255, 255), 0.9 * sstep(TL['card'], TL['card'] + 0.4, t))
    halo = mask.filter(ImageFilter.GaussianBlur(12)).point(lambda v: int(v * 0.85))
    img.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 3), Image.new('L', (W, H), 3), Image.new('L', (W, H), 6), halo))); img.alpha_composite(lay)
    wm = Image.new('RGBA', (W, H), (0, 0, 0, 0)); wd = ImageDraw.Draw(wm); wf = F('semi', 22); xx = W / 2 - (sum(wd.textlength(ch, font=wf) for ch in 'SLOW LIGHT') + 81) / 2
    for ch in 'SLOW LIGHT': wd.text((xx, 1836), ch, font=wf, fill=(255, 255, 255, 80)); xx += wd.textlength(ch, font=wf) + 9
    img.alpha_composite(wm); return img.convert('RGB')
if __name__ == '__main__' and sys.argv[1] == 'still':
    load_meta(sys.argv[5]); draw(Image.open(sys.argv[2]), float(sys.argv[3])).save(sys.argv[4], quality=94)
