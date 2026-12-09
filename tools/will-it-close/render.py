"""Will this pattern ever close? A glowing ball bounces round the inside of a teal ring, each bounce turning it by the golden angle
(137.5 degrees, the most irrational turn there is), so no chord ever lands on an earlier one: the lines weave a web round a dark
hole and the pattern never closes. The ball speeds up from single slow chords into a blur. It opens on the finished web fading out,
so the end runs straight back into the start (it loops).

  python3 render.py OUT_DIR          frames + mix -> OUT_DIR/will-it-close.mp4 (and a silent copy)
"""
import math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'slow-light-dark-common'))
from sld_video import NO_LETTERBOX
FD = os.path.join(HERE, '..', 'slow-light-dark-common', 'fonts')
W, H, FPS, DUR = 1080, 1920, 30, 31.2
CX, CY, RAD = 540, 990, 392                 # the ring
SS = 2                                      # supersampling for the line layer
GOLD_ANGLE = math.pi * (3 - math.sqrt(5))   # 2.39996 rad
T0, RATE0, K = 0.25, 0.9, 0.097             # chords per second: RATE0 * e^(K (t - T0))

def chords_done(t):   # how many chords the ball has finished by time t (fractional)
    return 0.0 if t <= T0 else RATE0 / K * (math.exp(K * (t - T0)) - 1)
def pt(k):            # the k-th bounce point on the ring (k=0 at the top)
    a = k * GOLD_ANGLE; return (CX + RAD * math.sin(a), CY - RAD * math.cos(a))
def bounce_time(k):   # inverse of chords_done
    return T0 + math.log(1 + k * K / RATE0) / K
def hue_rgb(t):       # the ball drifts cyan -> violet -> pink and back
    u = (math.sin(t * 0.35) + 1) / 2; stops = [(110, 235, 255), (150, 120, 255), (255, 110, 220)]
    a, b = (stops[0], stops[1]) if u < 0.5 else (stops[1], stops[2]); f = (u % 0.5) * 2
    return tuple(int(a[i] + (b[i] - a[i]) * f) for i in range(3))

NTOT = int(chords_done(DUR)) + 2
def line_layer(n):    # supersampled chord layer with the first n chords: each adds a little light, so crossings glow
    acc = np.zeros((H * SS, W * SS), np.float32)
    for k in range(n): acc += _single(k)
    return acc
_cache = {}
def _single(k):
    img = Image.new('L', (W * SS, H * SS), 0); d = ImageDraw.Draw(img); (x0, y0), (x1, y1) = pt(k), pt(k + 1)
    d.line([(x0 * SS, y0 * SS), (x1 * SS, y1 * SS)], fill=255, width=2 * SS - 1)
    return np.asarray(img, np.float32) * (1 / 255)
def tone(acc):        # supersampled intensity -> 1x RGB float, lavender-white, soft saturation
    small = acc.reshape(H, SS, W, SS).mean(axis=(1, 3))
    v = 1 - np.exp(-small * 1.25)
    col = np.array([0.80, 0.70, 1.0], np.float32)
    return v[..., None] * col[None, None, :]

# ---------------------------------------------------------------- static layers: the ring (with glow) and the title
def ring_layer():
    img = Image.new('RGB', (W, H), 0); d = ImageDraw.Draw(img)
    d.ellipse([CX - RAD, CY - RAD, CX + RAD, CY + RAD], outline=(70, 225, 195), width=9)
    glow = img.filter(ImageFilter.GaussianBlur(18)); glow2 = img.filter(ImageFilter.GaussianBlur(6))
    out = np.asarray(img, np.float32) / 255 + 1.4 * np.asarray(glow, np.float32) / 255 + 0.8 * np.asarray(glow2, np.float32) / 255
    return out
RING = ring_layer()
def _static_text():
    title = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(title).text((W / 2, 236), 'Will this pattern ever close?', font=ImageFont.truetype(os.path.join(FD, 'Inter-SemiBold.otf'), 50), fill=(255, 255, 255, 255), anchor='ma')
    wm = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(wm); f = ImageFont.truetype(os.path.join(FD, 'Inter-SemiBold.otf'), 22)
    x = W / 2 - (sum(d.textlength(c, font=f) for c in 'SLOW LIGHT') + 81) / 2
    for c in 'SLOW LIGHT': d.text((x, 1836), c, font=f, fill=(255, 255, 255, 70)); x += d.textlength(c, font=f) + 9
    return title, wm
TITLE, WM = _static_text()

def glow_dot(img, x, y, col, r, strength):
    lay = Image.new('RGB', (W, H), 0); d = ImageDraw.Draw(lay)
    for rr, a in ((r * 5, 0.10), (r * 2.6, 0.28), (r * 1.4, 0.6), (r, 1.0)):
        c = tuple(int(min(255, ch * a * strength + (255 * a * 0.5 if rr == r else 0))) for ch in col); d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=c)
    return img + np.asarray(lay.filter(ImageFilter.GaussianBlur(r * 0.8)), np.float32) / 255
def flash(img, x, y, col, a):   # the wall flash at a bounce: a soft burst with a short spike along the normal
    if a <= 0: return img
    lay = Image.new('RGB', (W, H), 0); d = ImageDraw.Draw(lay); nx, ny = (x - CX) / RAD, (y - CY) / RAD
    c = tuple(int(255 * a * 0.9 + ch * a * 0.4) // 1 for ch in col); c = tuple(min(255, v) for v in c)
    d.ellipse([x - 16, y - 16, x + 16, y + 16], fill=c); L = 55 * a
    d.polygon([(x + nx * L, y + ny * L), (x - ny * 5, y + nx * 5), (x + ny * 5, y - nx * 5)], fill=c)
    return img + np.asarray(lay.filter(ImageFilter.GaussianBlur(7)), np.float32) / 255 * 1.6

def main(out):
    os.makedirs(out, exist_ok=True)
    total = int(DUR * FPS); final_n = int(chords_done(DUR))
    print('chords at the end', final_n)
    FINAL = tone(line_layer(final_n))                     # the finished web the video opens on (fading)
    FINAL_GLOW = np.asarray(Image.fromarray((np.clip(FINAL, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255
    acc = np.zeros((H * SS, W * SS), np.float32); have = 0
    silent = os.path.join(out, 'will-it-close_music-ready.mp4')
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-vf', NO_LETTERBOX,
                            '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent], stdin=subprocess.PIPE)
    for f in range(total):
        t = f / FPS; c = chords_done(t); n = int(c)
        while have < n: acc += _single(have); have += 1
        lines = tone(acc)
        glow = np.asarray(Image.fromarray((np.clip(lines, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255
        img = lines + 0.9 * glow
        old = 1 - min(1, max(0, (t - 0.25) / 0.95)); old = old * old * (3 - 2 * old)
        if old > 0: img = np.maximum(img, (FINAL + 0.9 * FINAL_GLOW) * old)
        img = img + RING
        # the chord in flight: bright, in the ball's colour, from the last bounce to the ball
        col = hue_rgb(t); fr = c - n
        (x0, y0), (x1, y1) = pt(n), pt(n + 1); bx, by = x0 + (x1 - x0) * fr, y0 + (y1 - y0) * fr
        if t > T0:
            lay = Image.new('RGB', (W, H), 0); ImageDraw.Draw(lay).line([(x0, y0), (bx, by)], fill=col, width=3)
            img = img + np.asarray(lay.filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255 * 1.3
        else: bx, by = pt(0)
        img = glow_dot(img, bx, by, col, 9, 1.0)
        # flash at the most recent bounces
        for k in range(max(0, n - 3), n + 1):
            age = t - bounce_time(k); img = flash(img, *pt(k), col, (1 - age / 0.3) if 0 <= age < 0.3 else 0)
        if t < 0.3: img = flash(img, *pt(0), col, 1 - t / 0.3)
        frame = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).convert('RGBA')
        frame.alpha_composite(TITLE); frame.alpha_composite(WM)
        enc.stdin.write(frame.convert('RGB').tobytes())
        if f % 60 == 0: print('frame', f, 'chords', n, flush=True)
    enc.stdin.close(); assert enc.wait() == 0
    wav = os.path.join(out, 'mix.wav'); subprocess.run([sys.executable, os.path.join(HERE, 'mix.py'), wav], check=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', silent, '-i', wav, '-c:v', 'copy', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k',
                    '-shortest', '-movflags', '+faststart', os.path.join(out, 'will-it-close.mp4')], check=True)
    print('ok')

if __name__ == '__main__': main(sys.argv[1])
