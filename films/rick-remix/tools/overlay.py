# overlay/SHxxx.jpg: ours over rick at 50 %, on each shot's middle frame (m of storyboard.json), 406x720.
#   .pixi/envs/default/bin/python films/rick-remix/tools/overlay.py <ours.mp4> <out dir>
import json, os, subprocess, sys
from PIL import Image
SB = os.path.expanduser('~/.claude/orchestrate/dream-studio/p1q/remix/storyboard.json')
REF = os.path.expanduser('~/.claude/orchestrate/dream-studio/p1q/refs/ref-VS1Z_Q-Klt8.mp4')
ours, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
def grab(mp4, f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp4, '-vf', f'select=eq(n\\,{f}),scale=406:720', '-frames:v', '1',
                          '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
    return Image.frombytes('RGB', (406, 720), raw)
for s in json.load(open(SB))['shots']:
    Image.blend(grab(REF, s['m']), grab(ours, s['m']), 0.5).save(os.path.join(out, s['id'] + '.jpg'), quality=88)
print(len(os.listdir(out)), 'overlays in', out)
