#!/bin/bash
cd "$(dirname "$0")"; B=~/blender/blender-5.3.1-linux-x64/blender; export PYTHONDONTWRITEBYTECODE=1; rm -f /tmp/cap.log
SHOTS="face:157:42:8:130:71" COLS=1 SIZE=560x760 ./run.sh "${1:-none}" || { tail -3 /tmp/go.log > /tmp/cap.log; echo CAPTURED >> /tmp/cap.log; exit 1; }
tail -3 /tmp/go.log > /tmp/cap.log
$B -b /tmp/bunny3d/model.blend -P margins.py 2>&1 | grep "^M" > /tmp/margins.txt; grep "<<<" /tmp/margins.txt >> /tmp/cap.log
$B -b /tmp/bunny3d/model.blend -P grips.py 2>&1 | grep "^G" > /tmp/grips.txt; echo CHECKED >> /tmp/cap.log
python3 - <<'CHECK' >> /tmp/cap.log || { echo CAPTURED >> /tmp/cap.log; exit 1; }
import re, sys
tight = [(int(m[1]), min(map(float, m[2].split(',')))) for m in (re.match(r'M (\d+) .*?\[(.*?)\]', l) for l in open('/tmp/margins.txt'))]
bad = [t for t in tight if t[1] < .75]; print('TOO TIGHT', bad, 'of', len(tight)); sys.exit(bool(bad) or len(tight) != 154)
CHECK
python3 moves_ts.py
cp /tmp/bunny3d/model.blend ../../../../../tools/arena/characters/bunny.blend; ANIMAL=bunny bash sheet.sh; tail -3 /tmp/sheet.log >> /tmp/cap.log; echo CAPTURED >> /tmp/cap.log
