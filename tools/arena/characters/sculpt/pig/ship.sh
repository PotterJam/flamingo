#!/bin/bash
cd "$(dirname "$0")"; B=~/blender/blender-5.3.1-linux-x64/blender
$B -b /tmp/pig3d/model.blend -P margins.py 2>&1 | grep '<<<' > /tmp/pig-margins.log
$B -b /tmp/pig3d/model.blend -P grips.py 2>&1 | python3 ts.py
cp /tmp/pig3d/model.blend ../../../../../tools/arena/characters/pig.blend
ANIMAL=pig bash sheet.sh
