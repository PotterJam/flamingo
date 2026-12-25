set -o pipefail; cd "$(dirname "$0")"; export PYTHONDONTWRITEBYTECODE=1; rm -f /tmp/m.done; B=~/blender/blender-5.3.1-linux-x64/blender
[ "$1" = skip ] || $B -b --python-exit-code 1 -P assemble.py 2>&1 | grep -E "OBJECTS|Error|line" > /tmp/m.asm || exit 1
$B -b /tmp/dog3d/model.blend -P margins.py 2>&1 | grep -E "^M|Error" > /tmp/m.margins &
$B -b /tmp/dog3d/model.blend -P grips.py 2>&1 | grep -E "^G|Error" > /tmp/m.grips &
$B -b /tmp/dog3d/model.blend -P reachcheck.py 2>&1 | grep -E "^R|Error" > /tmp/m.reach & wait; touch /tmp/m.done
