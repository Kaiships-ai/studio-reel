#!/bin/zsh
# one iteration: a|m|z stills of every shot (270x480) and three rick|ours sheets.   films/rick-remix/tools/round.sh <tag> [query]
cd "$(dirname $0)/../../.." || exit 1
T=$1; Q=${2:-}; D=films/rick-remix/renders/st-$T; mkdir -p $D
timeout 600 node styles/stick-man/tools/render/shot.mjs --film films/rick-remix --frames $(cat films/rick-remix/tools/amz.txt) --w 270 --h 480 ${Q:+--query "$Q"} --out $D/f_%d.jpg 2>&1 | grep -v "frame \|Failed to load" | tail -8
P=.pixi/envs/default/bin/python
$P films/rick-remix/tools/sheet.py $D films/rick-remix/renders/sheet-$T-a.jpg SH010,SH020,SH030,SH040,SH050,SH060,SH070,SH080 >/dev/null
$P films/rick-remix/tools/sheet.py $D films/rick-remix/renders/sheet-$T-b.jpg SH090,SH100,SH110,SH120,SH130,SH140,SH150,SH160 >/dev/null
$P films/rick-remix/tools/sheet.py $D films/rick-remix/renders/sheet-$T-c.jpg SH170,SH180,SH190,SH200,SH210,SH220,SH230 >/dev/null
echo sheets films/rick-remix/renders/sheet-$T-{a,b,c}.jpg
