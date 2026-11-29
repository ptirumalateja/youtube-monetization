"""Text layer for The Water You're In (Inter Medium white + Lora Italic gold, as in What Are You Carrying v7+).
  Both could row. / Only one could swim.  ...  end card: Skill matters. / So does the water you're in.  FOLLOW @SLOWLIGHTTV
All text below the Reels/Shorts top bar (y >= 270).   python3 overlay.py still IN.jpg T OUT.jpg"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); FD = os.path.join(HERE, '..', 'slow-light-dark-common', 'fonts')
TL = json.load(open(os.path.join(HERE, 'timeline.json'))); W, H = 1080, 1920
WHITE, GOLD = (248, 244, 236), (240, 196, 120)
_F = {}
def F(kind, s):
    if (kind, s) not in _F: _F[(kind, s)] = ImageFont.truetype(os.path.join(FD, {'sans': 'Inter-Medium.otf', 'semi': 'Inter-SemiBold.otf', 'ital': 'Lora_500Medium_Italic.ttf'}[kind]), s)
    return _F[(kind, s)]
def clamp(x, a=0.0, b=1.0): return min(b, max(a, x))
def sstep(a, b, x): s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s)
def draw(img, t):
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
    img = img.convert('RGBA'); mask = Image.new('L', (W, H), 0); lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); md, ld = ImageDraw.Draw(mask), ImageDraw.Draw(lay)
    def put(text, f, y, col, a):
        if a > 0: md.text((W / 2, y), text, font=f, fill=int(255 * a), anchor='ma'); ld.text((W / 2, y), text, font=f, fill=col + (int(255 * a),), anchor='ma')
    fade = lambda c: sstep(c[0], c[0] + 0.3, t) * (1 - sstep(c[1] - 0.3, c[1], t))
    put('Both could row.', F('sans', 64), 300, WHITE, fade(TL['capA']))
    put('Only one could swim.', F('ital', 70), 300, GOLD, fade(TL['capB']))
    c = TL['card']
    put('Skill matters.', F('sans', 66), 300, WHITE, sstep(c, c + 0.4, t))
    put("So does the water you're in.", F('ital', 64), 384, GOLD, sstep(c + 0.6, c + 1.0, t))
    put('FOLLOW @SLOWLIGHTTV', F('semi', 34), 500, (255, 255, 255), 0.9 * sstep(c + 1.2, c + 1.5, t))
    halo = mask.filter(ImageFilter.GaussianBlur(12)).point(lambda v: int(v * 0.85))
    img.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 3), Image.new('L', (W, H), 5), Image.new('L', (W, H), 10), halo))); img.alpha_composite(lay)
    wm = Image.new('RGBA', (W, H), (0, 0, 0, 0)); wd = ImageDraw.Draw(wm); wf = F('semi', 22); x = W / 2 - (sum(wd.textlength(ch, font=wf) for ch in 'SLOW LIGHT') + 81) / 2
    for ch in 'SLOW LIGHT': wd.text((x, 1548), ch, font=wf, fill=(255, 255, 255, 80)); x += wd.textlength(ch, font=wf) + 9
    img.alpha_composite(wm); return img.convert('RGB')
if __name__ == '__main__' and sys.argv[1] == 'still': draw(Image.open(sys.argv[2]), float(sys.argv[3])).save(sys.argv[4], quality=94)
