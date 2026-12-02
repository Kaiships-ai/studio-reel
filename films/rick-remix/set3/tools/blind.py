# Set3 blind pairs: rick's frame beside ours, sides shuffled, rick's own caption word laid on ours at rick's spot (so the
# caption is not the tell). One judge sees each shot once (a Latin square over the variants).
#   .pixi/envs/default/bin/python films/rick-remix/set3/tools/blind.py <ours_dir> <out_dir> <key_json> <variants,comma> [seed]
#   ours_dir holds <SHOT>_<variant>.jpg (406x720); rick's middle frames come from p1q/remix/shots/<SHOT>_m.jpg
import json, os, random, sys
from PIL import Image, ImageDraw, ImageFont
SHOTS = {'SH020': "a dragon's", 'SH110': 'most', 'SH180': 'the way'}
RICK = os.path.expanduser('~/.claude/orchestrate/dream-studio/p1q/remix/shots')
FONT = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Black.ttf', 25)
LAB = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 30)
ours_dir, out, keyf, variants = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4].split(',')
seed = int(sys.argv[5]) if len(sys.argv) > 5 else 1201
os.makedirs(out, exist_ok=True); R = random.Random(seed)
def cap(im, word):
    d = ImageDraw.Draw(im); w = d.textlength(word, font=FONT); d.text(((im.width - w) / 2, 0.70 * im.height - 16), word, font=FONT, fill='white', stroke_width=3, stroke_fill='black')
    return im
key = {}
shots = list(SHOTS); n = len(variants)
for rep in range(2):
    for j in range(n):   # judge j of this replication sees shot i with variant (i + j + rep) % n
        jid = f'J{rep * n + j + 1}'; key[jid] = []
        order = shots[:]; R.shuffle(order)
        for k, s in enumerate(order):
            v = variants[(shots.index(s) + j + rep) % n]
            rick = Image.open(f'{RICK}/{s}_m.jpg').convert('RGB').resize((406, 720)); ours = cap(Image.open(f'{ours_dir}/{s}_{v}.jpg').convert('RGB').resize((406, 720)), SHOTS[s])
            left_rick = R.random() < 0.5; L, Rr = (rick, ours) if left_rick else (ours, rick)
            im = Image.new('RGB', (406 * 2 + 12, 720 + 50), 'white'); im.paste(L, (0, 50)); im.paste(Rr, (418, 50)); d = ImageDraw.Draw(im)
            d.text((180, 8), 'A', font=LAB, fill='black'); d.text((598, 8), 'B', font=LAB, fill='black')
            os.makedirs(f'{out}/{jid}', exist_ok=True); p = f'{out}/{jid}/pair{k + 1}.jpg'; im.save(p, quality=90)
            key[jid].append({'pair': k + 1, 'shot': s, 'variant': v, 'rick': 'A' if left_rick else 'B', 'file': p})
json.dump(key, open(keyf, 'w'), indent=1); print(len(key), 'judges', sum(len(v) for v in key.values()), 'pairs')
