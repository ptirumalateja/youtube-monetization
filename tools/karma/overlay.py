"""Text layer for Karma v2: the reference reel's title, on screen the whole time (KARMA / Everything you do / comes back to you. / 100),
in a classic serif; a small FOLLOW @SLOWLIGHTTV at the end.   python3 overlay.py still IN.jpg T OUT.jpg META"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); FD = os.path.join(HERE, '..', 'slow-light-dark-common', 'fonts'); SYS = '/usr/share/fonts/truetype/liberation'
TL = json.load(open(os.path.join(HERE, 'timeline.json'))); W, H = 1080, 1920
WHITE, RED = (250, 248, 244), (226, 38, 44)
_F = {}
def F(kind, s):
    path = {'serifB': os.path.join(SYS, 'LiberationSerif-Bold.ttf'), 'serif': os.path.join(SYS, 'LiberationSerif-Regular.ttf'), 'serifBI': os.path.join(SYS, 'LiberationSerif-BoldItalic.ttf'),
            'semi': os.path.join(FD, 'Inter-SemiBold.otf')}[kind]
    if (kind, s) not in _F: _F[(kind, s)] = ImageFont.truetype(path, s)
    return _F[(kind, s)]
def clamp(x, a=0.0, b=1.0): return min(b, max(a, x))
def sstep(a, b, x): s = clamp((x - a) / (b - a)); return s * s * (3 - 2 * s)
def load_meta(p): pass
def draw(img, t):
    if img.size != (W, H): img = img.resize((W, H), Image.LANCZOS)
    img = img.convert('RGBA'); lay = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.text((W / 2, 196), 'KARMA', font=F('serifB', 96), fill=WHITE, anchor='ma')
    # the little rule with a dot in the middle
    y = 308; d.line([(W / 2 - 120, y), (W / 2 - 14, y)], fill=WHITE, width=3); d.line([(W / 2 + 14, y), (W / 2 + 120, y)], fill=WHITE, width=3); d.ellipse([W / 2 - 7, y - 7, W / 2 + 7, y + 7], fill=WHITE)
    d.text((W / 2, 338), 'Everything you do', font=F('serif', 62), fill=WHITE, anchor='ma')
    d.text((W / 2, 408), 'comes back to you.', font=F('serif', 62), fill=WHITE, anchor='ma')
    # the red 100 (drawn: no colour-emoji font here)
    f = F('serifBI', 64); d.text((W / 2, 484), '100', font=f, fill=RED, anchor='ma'); w = d.textlength('100', font=f)
    for k, yy in enumerate((556, 566)): d.line([(W / 2 - w / 2 - 4 + 6 * k, yy), (W / 2 + w / 2 - 2, yy - 4)], fill=RED, width=5)
    a = 0.85 * sstep(TL['card'], TL['card'] + 0.4, t)
    if a > 0: d.text((W / 2, 1640), 'FOLLOW @SLOWLIGHTTV', font=F('semi', 32), fill=(255, 255, 255, int(255 * a)), anchor='ma')
    sh = lay.split()[3].filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * 0.7))
    img.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 0), Image.new('L', (W, H), 0), Image.new('L', (W, H), 0), sh))); img.alpha_composite(lay)
    return img.convert('RGB')
if __name__ == '__main__' and sys.argv[1] == 'still':
    draw(Image.open(sys.argv[2]), float(sys.argv[3])).save(sys.argv[4], quality=94)
