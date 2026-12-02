# Set3 final blind read: rick's a / m / z frame beside the same frame of the Set3 render, rick's caption word laid on ours at
# rick's spot, sides and order shuffled per judge. One variant, so each judge sees every shot once at one frame kind.
#   .pixi/envs/default/bin/python films/rick-remix/set3/tools/blind_final.py <frames_dir> <out_dir> <key_json> <judges_per_kind> [seed]
#   frames_dir holds <SHOT>_<a|m|z>_set3.jpg (406x720, outputs.py)
import json, os, random, sys
from PIL import Image, ImageDraw, ImageFont
WORDS = {'SH020': {'a': 'ball in', 'm': "a dragon's", 'z': 'mouth'}, 'SH110': {'a': 'The Emperor', 'm': 'most', 'z': 'and'}, 'SH180': {'a': 'laughed', 'm': 'the way', 'z': 'The next morning,'}}
RICK = os.path.expanduser('~/.claude/orchestrate/dream-studio/p1q/remix/shots')
FONT = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Black.ttf', 25); LAB = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf', 30)
src, out, keyf, per = sys.argv[1], sys.argv[2], sys.argv[3], {'m': int(sys.argv[4]), 'a': 1, 'z': 1}
R = random.Random(int(sys.argv[5]) if len(sys.argv) > 5 else 1202); key = {}; n = 0
for kind in ('m', 'a', 'z'):
    for _ in range(per[kind]):
        n += 1; jid = f'F{n}'; key[jid] = []; order = list(WORDS); R.shuffle(order); os.makedirs(f'{out}/{jid}', exist_ok=True)
        for k, s in enumerate(order):
            rick = Image.open(f'{RICK}/{s}_{kind}.jpg').convert('RGB').resize((406, 720)); ours = Image.open(f'{src}/{s}_{kind}_set3.jpg').convert('RGB').resize((406, 720))
            d = ImageDraw.Draw(ours); w = d.textlength(WORDS[s][kind], font=FONT); d.text(((406 - w) / 2, 0.70 * 720 - 16), WORDS[s][kind], font=FONT, fill='white', stroke_width=3, stroke_fill='black')
            lr = R.random() < 0.5; L, Rr = (rick, ours) if lr else (ours, rick)
            im = Image.new('RGB', (824, 770), 'white'); im.paste(L, (0, 50)); im.paste(Rr, (418, 50)); dd = ImageDraw.Draw(im); dd.text((180, 8), 'A', font=LAB, fill='black'); dd.text((598, 8), 'B', font=LAB, fill='black')
            p = f'{out}/{jid}/pair{k + 1}.jpg'; im.save(p, quality=90); key[jid].append({'pair': k + 1, 'shot': s, 'frame': kind, 'rick': 'A' if lr else 'B', 'file': p})
json.dump(key, open(keyf, 'w'), indent=1); print(len(key), 'judges')
