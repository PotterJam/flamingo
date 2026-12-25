#!/bin/bash
cd "$(dirname "$0")"; export PYTHONDONTWRITEBYTECODE=1; mkdir -p /tmp/motion; rm -f /tmp/motion/done
FRAMES=$1 ~/blender/blender-5.3.1-linux-x64/blender -b ${MODEL:-/tmp/duck3d/model.blend} --python-exit-code 1 -P motion.py 2>&1 | grep -E "^P|Error:|line " > /tmp/motion/log
cd /tmp/motion; r=(); for f in ${1//,/ }; do magick $f-s.png $f-t.png -append -gravity northwest -fill yellow -pointsize 24 -annotate +6+4 $f $f-c.png; r+=($f-c.png); done
magick montage "${r[@]}" -tile ${2:-8}x -geometry +2+2 -quality 88 sheet-${3:-a}.jpg; touch done
