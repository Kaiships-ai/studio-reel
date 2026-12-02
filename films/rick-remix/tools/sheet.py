# Side-by-side stills: rick a|m|z over ours a|m|z per shot (b1a iteration sheet).
#   .pixi/envs/default/bin/python films/rick-remix/tools/sheet.py <stills dir with f_<n>.jpg> <out.jpg> [SH010,SH020,...]
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw

FILM = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = json.load(open(os.path.expanduser('~/.claude/orchestrate/dream-studio/p1q/remix/storyboard.json')))
W, H = 135, 240
ref = np.memmap(os.path.join(FILM, 'score', 'ref_270.rgb'), dtype=np.uint8, mode='r').reshape(-1, 480, 270, 3)
d, out = sys.argv[1], sys.argv[2]
ours = None
if d.endswith('.mp4'):   # frames straight from a render (the score's decode cache)
    import subprocess
    raw = os.path.join(FILM, 'score', os.path.basename(d) + '.rgb')
    if not os.path.exists(raw) or os.path.getmtime(raw) < os.path.getmtime(d):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', d, '-frames:v', '1800', '-vf', 'scale=270:480:flags=area', '-pix_fmt', 'rgb24', '-f', 'rawvideo', raw], check=True)
    ours = np.memmap(raw, dtype=np.uint8, mode='r').reshape(-1, 480, 270, 3)
want = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else None
shots = [s for s in SB['shots'] if not want or s['id'] in want]
sheet = Image.new('RGB', (W * 6 + 10, H * len(shots)), (20, 20, 20))
for r, s in enumerate(shots):
    for c, k in enumerate('amz'):
        f = s[k]
        sheet.paste(Image.fromarray(np.array(ref[f])).resize((W, H)), (c * W, r * H))
        p = os.path.join(d, f'f_{f}.jpg')
        if ours is not None and f < len(ours): sheet.paste(Image.fromarray(np.array(ours[f])).resize((W, H)), (3 * W + 10 + c * W, r * H))
        elif os.path.exists(p): sheet.paste(Image.open(p).convert('RGB').resize((W, H)), (3 * W + 10 + c * W, r * H))
    ImageDraw.Draw(sheet).text((4, r * H + 4), s['id'], fill=(255, 255, 0))
sheet.save(out, quality=85)
print(out, sheet.size)
