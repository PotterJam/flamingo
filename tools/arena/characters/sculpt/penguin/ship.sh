#!/bin/bash
cd "$(dirname "$0")"; rm -f /tmp/ship.log
[ "$1" = keep ] || SHOTS="a:1:0:90:260:40" ./run.sh ${1:-none} || exit 1
[ -n "$SKIP" ] || ./frames.sh 51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67 6 > /tmp/ship.log 2>&1
~/blender/blender-5.3.1-linux-x64/blender -b /tmp/peng3d/model.blend --python-exit-code 1 -P grips.py 2>&1 | grep "^G" >> /tmp/ship.log; ~/blender/blender-5.3.1-linux-x64/blender -b /tmp/peng3d/model.blend --python-exit-code 1 -P margins.py 2>&1 | grep "<<<" >> /tmp/ship.log
cp /tmp/peng3d/model.blend ../../../../../tools/arena/characters/penguin.blend
bash sheet.sh; tail -1 /tmp/psheet.log >> /tmp/ship.log; ls -la ../../../../../priv/static/images/arena/penguin*.webp >> /tmp/ship.log
