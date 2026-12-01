"""Text layer for 9.58 (Inter white + Lora Italic gold). A real-time race clock that freezes gold at 9.58, BOLT over his head,
then: Everyone saw 9.58 seconds. / Nobody saw the 10 years before it.   python3 overlay.py still IN.jpg T OUT.jpg META"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); FD = os.path.join(HERE, '..', 'slow-light-dark-common', 'fonts')
TL = json.load(open(os.path.join(HERE, 'timeline.json'))); W, H = 1080, 1920; META = None
WHITE, GOLD, DIM = (248, 244, 236), (240, 196, 120), (214, 210, 200)
_F = {}
def F(kind, s):
    if (kind, s) not in _F: _F[(kind, s)] = ImageFont.truetype(os.path.join(FD, {'sans': 'Inter-Medium.otf', 'semi': 'Inter-SemiBold.otf', 'ital': 'Lora_500Medium_Italic.ttf'}[kind]), s)
    return _F[(kind, s)]
def clamp(x, a=0.0, b=1.0): return min(b, max(a, x))
def sstep(a, b, x): s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s)
def load_meta(p):
    global META; META = json.load(open(p))
def fm(t): fr = META['frames']; return fr[min(len(fr) - 1, max(0, round(t * TL['fps'])))]
def draw(img, t):
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
    img = img.convert('RGBA'); mask = Image.new('L', (W, H), 0); lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); md, ld = ImageDraw.Draw(mask), ImageDraw.Draw(lay)
    def put(text, f, xy, col, a, anchor='ma'):
        if a > 0: md.text(xy, text, font=f, fill=int(255 * a), anchor=anchor); ld.text(xy, text, font=f, fill=col + (int(255 * a),), anchor=anchor)
    fade = lambda c: sstep(c[0], c[0] + 0.3, t) * (1 - sstep(c[1] - 0.3, c[1], t))
    put('The fastest 100 m ever run.', F('sans', 58), (W / 2, 290), WHITE, fade(TL['capA']))
    put('In real time.', F('ital', 70), (W / 2, 290), GOLD, fade(TL['capB']))
    # the clock: runs from the gun, freezes gold at 9.58
    g, fin, cut = TL['gun'], TL['gun'] + 9.58, TL['shots'][3]
    ac = sstep(0.15, 0.4, t) * (1 - sstep(cut + 0.2, cut + 0.6, t))
    if ac > 0:
        done = t >= fin; v = 9.58 if done else max(0.0, t - g); pop = 1 + 0.18 * (1 - sstep(fin, fin + 0.35, t)) if done else 1
        put(f'{v:.2f}', F('semi', int(132 * pop)), (W / 2, 372), GOLD if done else WHITE, ac)
        put('World record · Berlin 2009', F('sans', 36), (W / 2, 540), DIM, ac * sstep(fin + 0.3, fin + 0.7, t))
    # BOLT over his head while he runs
    m = fm(t); x, y, vis = m['bolt']; ab = (1 - sstep(fin + 0.4, fin + 0.8, t)) * sstep(g + 0.6, g + 1.0, t) * (1 if m['shot'] < 3 else 0)
    if vis and ab > 0 and y * H > 660: put('BOLT', F('semi', 46), (min(max(x * W, 90), W - 90), y * H - 70), GOLD, ab)
    # the reveal
    put('Everyone saw 9.58 seconds.', F('sans', 56), (W / 2, 290), WHITE, fade(TL['capC']))
    put('Nobody saw the 10 years before it.', F('ital', 60), (W / 2, 368), GOLD, fade(TL['capD']))
    put('FOLLOW @SLOWLIGHTTV', F('semi', 34), (W / 2, 476), (255, 255, 255), 0.9 * sstep(TL['card'], TL['card'] + 0.4, t))
    halo = mask.filter(ImageFilter.GaussianBlur(12)).point(lambda v: int(v * 0.85))
    img.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 3), Image.new('L', (W, H), 3), Image.new('L', (W, H), 6), halo))); img.alpha_composite(lay)
    wm = Image.new('RGBA', (W, H), (0, 0, 0, 0)); wd = ImageDraw.Draw(wm); wf = F('semi', 22); xx = W / 2 - (sum(wd.textlength(ch, font=wf) for ch in 'SLOW LIGHT') + 81) / 2
    for ch in 'SLOW LIGHT': wd.text((xx, 1836), ch, font=wf, fill=(255, 255, 255, 80)); xx += wd.textlength(ch, font=wf) + 9
    img.alpha_composite(wm); return img.convert('RGB')
if __name__ == '__main__' and sys.argv[1] == 'still':
    load_meta(sys.argv[5]); draw(Image.open(sys.argv[2]), float(sys.argv[3])).save(sys.argv[4], quality=94)
