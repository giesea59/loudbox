#!/bin/bash
# ab.sh name spots [w h level]: the same places before and after, side by side in out/<name>.jpg
cd "$(dirname "$0")/.."; N=$1; run(){ SPOTS=$2 OUT=out/$1 DRAW=0 UNPACK=1 STEPS=mem/land.js timeout 118 node mem/go.js ${3:-960} ${4:-600} ${5:-2} > out/$1.log 2>&1; }
NOPACK=1 run ${N}a "$2" $3 $4 $5 & run ${N}b "$2" $3 $4 $5 & wait; grep -h "pict\|error\|BROKE" out/${N}a.log out/${N}b.log | cut -c1-100
python3 - "$N" "$2" <<'P'
import sys;from PIL import Image
n,s=sys.argv[1:3];K=[k.split(':')[0] for k in s.split(',')];I=[[Image.open(f'out/{n}{v}-{k}.png').convert('RGB') for v in 'ab'] for k in K];w,h=I[0][0].size
o=Image.new('RGB',(w*2,h*len(K)))
for i,r in enumerate(I):
  for j,m in enumerate(r): o.paste(m,(j*w,i*h))
o.save(f'out/{n}.jpg',quality=88)
P
