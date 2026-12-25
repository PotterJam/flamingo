#!/bin/bash
cd "$(dirname "$0")"; export PYTHONDONTWRITEBYTECODE=1; mkdir -p /tmp/dogframes
FRAMES=$1 ~/blender/blender-5.3.1-linux-x64/blender -b ${MODEL:-/tmp/dog3d/model.blend} --python-exit-code 1 -P frames.py 2>&1 | grep -E "^G|Error:|line " | tee /tmp/dogframes/log
~/pv/bin/python - $1 ${2:-3} <<'PY'
import sys, ast, re, math
from PIL import Image, ImageDraw
grips = {}
for l in open('/tmp/dogframes/log'):
    m = re.match(r'G (\d+) (\[.*?\])', l)
    if m: grips[int(m[1])] = ast.literal_eval(m[2])
rows = []
for f in map(int, sys.argv[1].split(',')):
    top = Image.open(f'/tmp/dogframes/{f}-top.png').convert('RGBA'); long = 77 <= f <= 121; gun = Image.open('../guns/gun-long.png' if long else '../guns/gun-short.png').convert('RGBA')
    k = 480 / (56 if long else 48 if f <= 36 or f >= 68 else 64 if 39 <= f <= 50 else 96); x, y, a, L = grips[f]; w, h, ox, oy = (14, 32, -7, -4) if long else (9.5, 23, -4.75, -1)
    g = gun.resize((int(w * k), int(h * k * L))); layer = Image.new('RGBA', (960, 960)); layer.paste(g, (int(480 + ox * k), int(480 + oy * k * L)))
    layer = layer.rotate(-math.degrees(a), center=(480, 480)); at = (int(240 + x * k - 480), int(240 + y * k - 480)); out = Image.new('RGBA', (480, 660), (60, 60, 60, 255)); out.paste(top, (0, 0)); out.paste(layer, at, layer)
    side = Image.new('RGB', (900, 660)); side.paste(out.convert('RGB'), (0, 0)); side.paste(Image.open(f'/tmp/dogframes/{f}-l.png').convert('RGB').resize((330, 330)), (480, 0)); side.paste(Image.open(f'/tmp/dogframes/{f}-r.png').convert('RGB').resize((330, 330)), (480, 330)); side = side.crop((0, 0, 812, 660)); ImageDraw.Draw(side).text((8, 6), str(f), fill='yellow', font_size=30); rows.append(side)
c = int(sys.argv[2]); W = Image.new('RGB', (812 * c, 660 * -(-len(rows) // c)))
for i, r in enumerate(rows): W.paste(r, (i % c * 812, i // c * 660))
W.resize((W.width * 2 // 3, W.height * 2 // 3)).save('/tmp/dogframes/sheet.jpg', quality=88)
PY
