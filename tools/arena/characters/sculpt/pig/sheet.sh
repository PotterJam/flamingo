cd "$(dirname "$0")/../../../../.."; echo START > /tmp/sheet.log
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=$HOME/bpylib ~/blender/blender-4.3.2-linux-x64/blender -b tools/arena/characters/${ANIMAL:-flamingo}.blend --python-use-system-env --python-exit-code 1 -P tools/arena/characters/relief.py >> /tmp/sheet.log 2>&1; echo FINISHED $? >> /tmp/sheet.log
