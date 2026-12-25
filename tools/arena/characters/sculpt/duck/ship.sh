#!/bin/bash
cd "$(dirname "$0")"; echo START > /tmp/ship.log
SHOTS="a:122:38:6:270:42" COLS=1 ./go.sh "${1:-none}" >> /tmp/ship.log 2>&1 || { echo FINISHED >> /tmp/ship.log; exit 1; }
PYTHONDONTWRITEBYTECODE=1 ~/blender/blender-5.3.1-linux-x64/blender -b /tmp/duck3d/model.blend -P margins.py 2>&1 | grep -E "<<< [A-Z]" | grep -v "0\.7.*Glove" >> /tmp/ship.log
PYTHONDONTWRITEBYTECODE=1 ~/blender/blender-5.3.1-linux-x64/blender -b /tmp/duck3d/model.blend -P grips.py 2>&1 | grep -E "^G" > /tmp/grips.txt
cp /tmp/duck3d/model.blend ../../../../../tools/arena/characters/duck.blend
ANIMAL=duck bash sheet.sh; tail -3 /tmp/sheet.log >> /tmp/ship.log
ls -l ../../../../../priv/static/images/arena/duck*.webp ../../../../../tools/arena/characters/duck.blend >> /tmp/ship.log; echo FINISHED >> /tmp/ship.log
