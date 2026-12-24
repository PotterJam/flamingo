#!/bin/bash
cd "$(dirname "$0")/../../../../.."; echo START > /tmp/bearsheet.log
PYTHONDONTWRITEBYTECODE=1 PYTHONPATH=$HOME/bpylib ~/blender/blender-5.3.1-linux-x64/blender -b tools/arena/characters/bear.blend --python-use-system-env --python-exit-code 1 -P tools/arena/characters/relief.py >> /tmp/bearsheet.log 2>&1; echo FINISHED $? >> /tmp/bearsheet.log
