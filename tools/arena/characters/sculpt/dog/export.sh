#!/bin/bash
cd "$(dirname "$0")"; rm -f /tmp/export.done
bash measure_all.sh $1 || exit 1
~/pv/bin/python -I moves_ts.py
cp /tmp/dog3d/model.blend ../../../../../tools/arena/characters/dog.blend
ANIMAL=dog bash sheet.sh; touch /tmp/export.done
