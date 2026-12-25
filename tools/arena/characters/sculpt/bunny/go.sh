#!/bin/bash
set -o pipefail
export PYTHONDONTWRITEBYTECODE=1 SHOTS=${SHOTS:-a:155:35:12:270:42}
cd "$(dirname "$0")"
B=~/blender/blender-5.3.1-linux-x64/blender
only=("$1"); [ "$1" = all ] && only=()
[ "$1" = none ] || ~/pv/bin/python sculpt.py "${only[@]}" || exit 1
[ "$1" = none ] && [ -n "$KEEP" ] || $B -b --python-exit-code 1 -P assemble.py 2>&1 | grep -E "OBJECTS|Error|File|line|RIG" || exit 1
rm -rf /tmp/bunny3d/look; mkdir -p /tmp/bunny3d/look
$B -b /tmp/bunny3d/model.blend --python-exit-code 1 -P look.py 2>&1 | grep -E "Error:|File \"|line [0-9]"
magick montage $(echo $SHOTS | tr ',' '\n' | cut -d: -f1 | sed 's#.*#/tmp/bunny3d/look/&.png#') -tile ${COLS:-3}x -geometry +3+3 -quality 90 /tmp/bunny3d/look.jpg
