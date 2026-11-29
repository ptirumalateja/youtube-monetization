"""Assemble Planet Trip: frames (render.cjs) + overlay.py text + mix.py sound -> 1080x1920 MP4 at -15 LUFS, and a silent copy.
  python3 compose.py FRAMES_DIR MIX.wav OUT_DIR
The finish lifts true black a little and adds fine grain, so no band reads as a letterbox border (Facebook)."""
import glob, os, subprocess, sys
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import overlay
fr, wav, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True)
files = sorted(glob.glob(os.path.join(fr, 'f*.jpg'))); fps = overlay.TR['fps']
silent = os.path.join(out, 'planet-trip_music-ready.mp4')
VF = "lutyuv=y='val+12*(1-(val-16)/219)':u='val-1':v='val+2',noise=c0s=5:c0f=t+u"
enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1080x1920', '-r', str(fps), '-i', '-', '-vf', VF,
                        '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', silent], stdin=subprocess.PIPE)
for k, f in enumerate(files): enc.stdin.write(overlay.draw(Image.open(f), k / fps).tobytes())
enc.stdin.close(); assert enc.wait() == 0
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', silent, '-i', wav, '-c:v', 'copy', '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', os.path.join(out, 'planet-trip.mp4')], check=True)
print('ok', len(files), 'frames')
