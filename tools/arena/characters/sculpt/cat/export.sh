#!/bin/bash
set -o pipefail
cd "$(dirname "$0")"; B=~/blender/blender-5.3.1-linux-x64/blender
[ -n "$SKIP" ] || $B -b --python-exit-code 1 -P assemble.py 2>&1 | grep -E "OBJECTS|Error|line|RIG" || exit 1
$B -b /tmp/cat3d/model.blend --python-exit-code 1 -P grips.py 2>&1 | grep -E "^MISS|^HOLD|Error|line"
$B -b /tmp/cat3d/model.blend -P margins.py 2>&1 | grep '^M' > /tmp/margins.log; grep '<<< [A-Z]' /tmp/margins.log | awk '{for(i=6;i<=10;i++)gsub(/[\[\],]/,"",$i); m=99; for(i=7;i<=10;i++) if($i+0<m) m=$i+0; if (m<.55) print}'
cp /tmp/cat3d/model.blend ../../../../../tools/arena/characters/cat.blend; ANIMAL=cat bash sheet.sh; tail -4 /tmp/sheet.log; grep -i clipped /tmp/sheet.log; cd ../../../../../priv/static/images/arena; ls -la cat*.webp; du -cb cat*.webp | tail -1; echo EXPORTED
