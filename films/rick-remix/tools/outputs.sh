#!/bin/zsh
# b1a outputs from one render: remix.mp4 (60 s), ab.mp4 (rick | ours, 720 tall), overlay/SHxxx.jpg (ours over rick 50 %, middle frame)
#   films/rick-remix/tools/outputs.sh <ours.mp4>
set -e
OURS=$1; OUT=~/.claude/orchestrate/dream-studio/p1q/remix; REF=~/.claude/orchestrate/dream-studio/p1q/refs/ref-VS1Z_Q-Klt8.mp4
mkdir -p $OUT/overlay
ffmpeg -v error -y -i $OURS -frames:v 1800 -an -c:v libx264 -crf 20 -pix_fmt yuv420p -movflags +faststart $OUT/remix.mp4
LBL=$(dirname $0)/../score/labels.png   # this ffmpeg has no drawtext: the labels are a PIL png laid over
$(dirname $0)/../../../.pixi/envs/default/bin/python -c "
from PIL import Image, ImageDraw, ImageFont
im = Image.new('RGBA', (812, 720), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
try: f = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 26)
except Exception: f = ImageFont.load_default()
for x, t in ((8, 'rick'), (414, 'ours')): d.rectangle((x, 8, x + 70, 42), fill=(0, 0, 0, 140)); d.text((x + 8, 10), t, font=f, fill=(255, 255, 255, 255))
im.save('$LBL')"
ffmpeg -v error -y -i $REF -i $OURS -i $LBL -filter_complex "[0:v]trim=end_frame=1800,setpts=PTS-STARTPTS,scale=406:720,setsar=1[a];[1:v]trim=end_frame=1800,setpts=PTS-STARTPTS,scale=406:720,setsar=1[b];[a][b]hstack=2[h];[h][2:v]overlay=0:0[v]" \
  -map "[v]" -map 0:a -t 60 -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart $OUT/ab.mp4
$(dirname $0)/../../../.pixi/envs/default/bin/python $(dirname $0)/overlay.py $OURS $OUT/overlay   # ffmpeg blend paired no frames here: PIL
ls -la $OUT/remix.mp4 $OUT/ab.mp4; ls $OUT/overlay | wc -l
