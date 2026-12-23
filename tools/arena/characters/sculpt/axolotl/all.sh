#!/bin/bash
cd "$(dirname "$0")"; ./run.sh "$1"; tail -1 /tmp/go.log | grep -q FINISHED || exit 1
cp /tmp/axo/model.blend ../../../../../tools/arena/characters/axolotl.blend; bash ship.sh
cd ../../../../..; python3 tools/arena/characters/sculpt/axolotl/grips_to_ts.py; echo ALLDONE >> /tmp/sheet.log
