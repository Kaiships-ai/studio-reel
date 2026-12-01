# Set3 outputs: SSIM per shot (a, m, z; grey 270x480, the b1a scorer's SSIM) for ours and for b1a's remix, ab.mp4 (rick |
# before | Set3 over the three shots, 720 tall), overlay.jpg (Set3 over rick at 50 %, the three middle frames), the blind pairs
# for the final read (rick m beside ours m, a and z too).
#   .pixi/envs/default/bin/python films/rick-remix/set3/tools/outputs.py <set3.mp4> <out_dir> [<before.mp4>]
import json, os, subprocess, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'tools'))
from score import ssim, gray   # films/rick-remix/tools/score.py

P1Q = os.path.expanduser('~/.claude/orchestrate/dream-studio/p1q')
REF, BEFORE = f'{P1Q}/refs/ref-VS1Z_Q-Klt8.mp4', f'{P1Q}/remix/remix.mp4'
SB = json.load(open(f'{P1Q}/remix/storyboard.json'))['shots']
SHOTS = ['SH020', 'SH110', 'SH180']
ours, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
if len(sys.argv) > 3: BEFORE = sys.argv[3]   # round 2: the round-1 render is the 'before'

def frame(mp4, f, w=270, h=480):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp4, '-vf', f'select=eq(n\\,{f}),scale={w}:{h}:flags=area', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.uint8).reshape(h, w, 3)

res = {}
for s in SHOTS:
    sh = next(x for x in SB if x['id'] == s); res[s] = {'f0': sh['f0'], 'f1': sh['f1'], 'amz': [sh['a'], sh['m'], sh['z']]}
    for name, mp4 in (('set3', ours), ('before', BEFORE)):
        v = [ssim(gray(frame(REF, f)), gray(frame(mp4, f))) for f in (sh['a'], sh['m'], sh['z'])]
        res[s][f'ssim_{name}'] = [round(x, 3) for x in v]; res[s][f'ssim_{name}_mean'] = round(float(np.mean(v)), 3)
    for k, f in zip('amz', (sh['a'], sh['m'], sh['z'])): Image.fromarray(frame(ours, f, 406, 720)).save(f'{out}/{s}_{k}_set3.jpg', quality=92)
json.dump(res, open(f'{out}/ssim.json', 'w'), indent=1); print(json.dumps({s: (res[s]['ssim_before_mean'], res[s]['ssim_set3_mean']) for s in SHOTS}))

# overlay.jpg: Set3 over rick at 50 %, the middle frames side by side
ims = [Image.blend(Image.fromarray(frame(REF, res[s]['amz'][1], 406, 720)), Image.fromarray(frame(ours, res[s]['amz'][1], 406, 720)), 0.5) for s in SHOTS]
ov = Image.new('RGB', (406 * 3 + 16, 720), 'white')
for i, im in enumerate(ims): ov.paste(im, (i * 414, 0))
ov.save(f'{P1Q}/set3/overlay.jpg', quality=90)

# ab.mp4: rick | before | Set3, the three shots one after another, rick's sound
parts = []
for i, s in enumerate(SHOTS):
    f0, f1 = res[s]['f0'], res[s]['f1']; t0, t1 = f0 / 30, f1 / 30
    p = f'{out}/ab_{s}.mp4'; parts.append(p)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t0:.4f}', '-to', f'{t1:.4f}', '-i', REF, '-ss', f'{t0:.4f}', '-to', f'{t1:.4f}', '-i', BEFORE, '-ss', f'{t0:.4f}', '-to', f'{t1:.4f}', '-i', ours,
                    '-filter_complex', '[0:v]scale=406:720,setsar=1[a];[1:v]scale=406:720,setsar=1[b];[2:v]scale=406:720,setsar=1[c];[a][b][c]hstack=3,fps=30[v]',
                    '-map', '[v]', '-map', '0:a?', '-c:v', 'libx264', '-crf', '24', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', p], check=True)
lst = f'{out}/ab.txt'; open(lst, 'w').write(''.join(f"file '{p}'\n" for p in parts))
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-movflags', '+faststart', f'{P1Q}/set3/ab.mp4'], check=True)
print('ab', os.path.getsize(f'{P1Q}/set3/ab.mp4'), 'bytes')
