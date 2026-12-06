"""Text layer for 101 (Inter white + Lora Italic gold). A strike counter at the top that turns gold at 101; captions below the scene:
Not a single crack. / But inside, it was breaking. ... It wasn't strike 101 that split it. / It was the 100 before it.
python3 overlay.py still IN.jpg T OUT.jpg META"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); FD = os.path.join(HERE, '..', 'slow-light-dark-common', 'fonts')
TL = json.load(open(os.path.join(HERE, 'timeline.json'))); W, H = 1080, 1920; META = None
WHITE, GOLD, DIM = (248, 244, 236), (240, 196, 120), (200, 196, 188)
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
    def put(text, f, xy, col, a, anchor='ma', sp=0):
        if a <= 0: return
        if sp:   # letter-spaced
            w = sum(ld.textlength(c, font=f) for c in text) + sp * (len(text) - 1); x = xy[0] - w / 2
            for c in text: md.text((x, xy[1]), c, font=f, fill=int(255 * a)); ld.text((x, xy[1]), c, font=f, fill=col + (int(255 * a),)); x += ld.textlength(c, font=f) + sp
            return
        md.text(xy, text, font=f, fill=int(255 * a), anchor=anchor); ld.text(xy, text, font=f, fill=col + (int(255 * a),), anchor=anchor)
    fade = lambda c: sstep(c[0], c[0] + 0.3, t) * (1 - sstep(c[1] - 0.3, c[1], t))
    n = fm(t)['n']; last = TL['last']; ac = sstep(0.05, 0.2, t)
    if n:
        pop = 1 + 0.2 * (1 - sstep(last, last + 0.4, t)) if t >= last else 1
        put(str(n), F('semi', int(150 * pop)), (W / 2, 250), GOLD if n == 101 else WHITE, ac)
        put('STRIKE' if n == 1 else 'STRIKES', F('semi', 28), (W / 2, 425), GOLD if n == 101 else DIM, 0.8 * ac, sp=9)
    # the hook: a guess for the viewer (no spoiler)
    put('Guess which strike', F('sans', 58), (W / 2, 1330), WHITE, fade(TL['capH']))
    put('breaks this rock.', F('ital', 70), (W / 2, 1404), GOLD, fade(TL['capH']) * sstep(TL['capH'][0] + 0.15, TL['capH'][0] + 0.45, t))
    put('Not a single crack.', F('sans', 56), (W / 2, 1360), WHITE, fade(TL['capA']))
    put('But inside, it was breaking.', F('ital', 66), (W / 2, 1360), GOLD, fade(TL['capB']))
    put("It wasn't strike 101 that split it.", F('sans', 54), (W / 2, 1340), WHITE, fade(TL['capC']))
    put('It was the 100 before it.', F('ital', 68), (W / 2, 1418), GOLD, fade(TL['capD']))
    put('FOLLOW @SLOWLIGHTTV', F('semi', 32), (W / 2, 1540), (255, 255, 255), 0.9 * sstep(TL['card'], TL['card'] + 0.4, t))
    halo = mask.filter(ImageFilter.GaussianBlur(12)).point(lambda v: int(v * 0.85))
    img.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 3), Image.new('L', (W, H), 3), Image.new('L', (W, H), 6), halo))); img.alpha_composite(lay)
    wm = Image.new('RGBA', (W, H), (0, 0, 0, 0)); wd = ImageDraw.Draw(wm); wf = F('semi', 22); xx = W / 2 - (sum(wd.textlength(ch, font=wf) for ch in 'SLOW LIGHT') + 81) / 2
    for ch in 'SLOW LIGHT': wd.text((xx, 1836), ch, font=wf, fill=(255, 255, 255, 80)); xx += wd.textlength(ch, font=wf) + 9
    img.alpha_composite(wm); return img.convert('RGB')
if __name__ == '__main__' and sys.argv[1] == 'still':
    load_meta(sys.argv[5]); draw(Image.open(sys.argv[2]), float(sys.argv[3])).save(sys.argv[4], quality=94)
