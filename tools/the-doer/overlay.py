"""Text layer for The Doer (Inter Medium white + Lora Italic gold; labels and live counters over each shooter's head from meta.json).
Captions: (clank, no text) Two players. Same court. / One waits for the perfect shot. One just shoots. / Different futures. / 1..20 years ... end: They call it generational talent. / He calls it 20 years of never skipping practice.
All text below y 270.   python3 overlay.py still IN.jpg T OUT.jpg META"""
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
def year_at(t):   # 1..20, accelerating (shared with mix.py)
    y0, y1 = TL['years']; u = clamp((t - y0) / (y1 - 0.3 - y0)); return max(1, min(20, 1 + int(19 * u ** 0.6 + 1e-6)))
def load_meta(p):
    global META; META = json.load(open(p))
def fm(t): fr = META['frames']; return fr[min(len(fr) - 1, max(0, round(t * TL['fps'])))]
def draw(img, t):
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
    img = img.convert('RGBA'); mask = Image.new('L', (W, H), 0); lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); md, ld = ImageDraw.Draw(mask), ImageDraw.Draw(lay)
    def put(text, f, xy, col, a, anchor='ma'):
        if a > 0: md.text(xy, text, font=f, fill=int(255 * a), anchor=anchor); ld.text(xy, text, font=f, fill=col + (int(255 * a),), anchor=anchor)
    fade = lambda c: sstep(c[0], c[0] + 0.3, t) * (1 - sstep(c[1] - 0.3, c[1], t))
    # hook: no text over the clank; then the setup, then the contrast in two lines
    put('Two players. Same court.', F('sans', 62), (W / 2, 290), WHITE, fade(TL['capT']))
    put('One waits for the perfect shot.', F('sans', 56), (W / 2, 290), WHITE, fade(TL['capA']))
    put('One just shoots.', F('ital', 70), (W / 2, 366), GOLD, fade(TL['capB']))
    put('Different futures.', F('ital', 70), (W / 2, 290), GOLD, fade(TL['capC']))
    # the years roll past (one tick per year in the mix)
    y0, y1 = TL['years']; ay = sstep(y0, y0 + 0.15, t) * (1 - sstep(y1 - 0.15, y1, t))
    if ay > 0:
        n = year_at(t); put(f"{n} year{'s' if n != 1 else ''}", F('semi', 84), (W / 2, 280), WHITE, ay)
    put('The doer, 20 years later.', F('ital', 66), (W / 2, 290), GOLD, fade(TL['capD']))
    c = TL['card']; card = sstep(c, c + 0.4, t)
    # his real career number (NBA 3-pointers made), rolling up as he shoots, then held: 4,000+
    s0, s1 = TL['stat']; ast = sstep(s0, s0 + 0.3, t) * (1 - sstep(s1 - 0.3, s1, t))
    if ast > 0:
        u = sstep(s0, s1 - 0.7, t); n = int(4000 * u ** 0.8)
        put(TL['statText'] if u >= 0.999 else f'{n:,}', F('semi', 120), (W / 2, 392), GOLD, ast)
        put('3-pointers made in the NBA', F('sans', 40), (W / 2, 530), WHITE, ast * sstep(s0 + 0.2, s0 + 0.5, t))
    put('They call it generational talent.', F('sans', 54), (W / 2, 290), WHITE, card)
    put('He calls it 20 years\u2026', F('ital', 64), (W / 2, 374), GOLD, sstep(c + 0.9, c + 1.3, t))
    put('\u2026of never skipping practice.', F('ital', 64), (W / 2, 458), GOLD, sstep(c + 1.7, c + 2.1, t))
    put('FOLLOW @SLOWLIGHTTV', F('semi', 34), (W / 2, 576), (255, 255, 255), 0.9 * sstep(c + 2.4, c + 2.7, t))
    # labels and counters over each head
    m = fm(t); labA = 1 - sstep(c - 0.3, c, t); pd = 1 - sstep(TL['reveal1'] + 0.9, TL['reveal1'] + 1.3, t)   # the two fade as we go in on #30
    for k, name, col, a in (('P', 'PERFECTIONIST', DIM, 1.0), ('D', 'DOER', GOLD, 1.0), ('C', 'CURRY', GOLD, sstep(TL['reveal1'] - 0.4, TL['reveal1'], t))):
        x, y, vis = m[k]; a *= labA * sstep(TL['labels'], TL['labels'] + 0.4, t) * (pd if k != 'C' else 1)
        if not vis or a <= 0: continue
        sh, mk = m[k + 'n']
        hw = max(F('semi', 54).getlength(name), F('ital', 44).getlength('000 shots · 000 in')) / 2 + 24
        cx = min(max(x * W, hw), W - hw); cy = y * H - 104 - (60 * sstep(TL['reveal1'] + 1.0, TL['reveal1'] + 2.3, t) if k == 'C' else 0) - (150 * sstep(TL['reveal0'], TL['reveal1'], t) if k == 'D' else 0)   # in the wide shot the doer's label rides higher so it clears the perfectionist's
        put(name, F('semi', 50 if k != 'C' else 54), (cx, cy), col, a)
        if k != 'C': put(f"{sh} shot{'s' if sh != 1 else ''} · {mk} in", F('ital', 36 if k != 'C' else 44), (cx, cy + 62), DIM, 0.8 * a * sstep(TL['counters'], TL['counters'] + 0.4, t) * (1 if (sh or k == 'C') else 0.6))
    halo = mask.filter(ImageFilter.GaussianBlur(12)).point(lambda v: int(v * 0.85))
    img.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 3), Image.new('L', (W, H), 3), Image.new('L', (W, H), 6), halo))); img.alpha_composite(lay)
    wm = Image.new('RGBA', (W, H), (0, 0, 0, 0)); wd = ImageDraw.Draw(wm); wf = F('semi', 22); xx = W / 2 - (sum(wd.textlength(ch, font=wf) for ch in 'SLOW LIGHT') + 81) / 2
    for ch in 'SLOW LIGHT': wd.text((xx, 1836), ch, font=wf, fill=(255, 255, 255, 80)); xx += wd.textlength(ch, font=wf) + 9
    img.alpha_composite(wm); return img.convert('RGB')
if __name__ == '__main__' and sys.argv[1] == 'still':
    load_meta(sys.argv[5]); draw(Image.open(sys.argv[2]), float(sys.argv[3])).save(sys.argv[4], quality=94)
