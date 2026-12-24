#!/bin/bash
cd "$(dirname "$0")"; export PYTHONDONTWRITEBYTECODE=1; B=~/blender/blender-5.3.1-linux-x64/blender
$B -b /tmp/axo/model.blend --python-exit-code 1 -P grips.py 2>&1 | grep "^G" > /tmp/axo/grips.txt
ANIMAL=axolotl bash sheet.sh
