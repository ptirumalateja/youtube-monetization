"""Assemble The Shots Nobody Remembers: frames + overlay text + mix -> 1080x1920 MP4 at -15 LUFS (and a silent copy).
  python3 compose.py RENDER_DIR MIX.wav OUT_DIR   (RENDER_DIR/frames/f00000.jpg ... from render.cjs frames)"""
import glob, os, subprocess, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'slow-light-dark-common'))
import overlay
from sld_video import NO_LETTERBOX
src, wav, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True); fps = overlay.TL['fps']; overlay.load_meta(os.path.join(src, 'meta.json'))
files = sorted(glob.glob(os.path.join(src, 'frames', 'f*.jpg'))); silent = os.path.join(out, 'shots-nobody-remembers_music-ready.mp4')
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1080x1920', '-r', str(fps), '-i', '-', '-vf', NO_LETTERBOX,
                        '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent], stdin=subprocess.PIPE)
for k, f in enumerate(files): enc.stdin.write(overlay.draw(Image.open(f).convert('RGB'), k / fps).tobytes())
enc.stdin.close(); assert enc.wait() == 0
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', silent, '-i', wav, '-c:v', 'copy', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', os.path.join(out, 'shots-nobody-remembers.mp4')], check=True)
print('ok', len(files))
