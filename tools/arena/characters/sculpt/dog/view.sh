#!/bin/bash
cd "$(dirname "$0")"; rm -f /tmp/view.done
SIZE=520x760 COLS=4 SHOTS="${SHOTS:-front:122:25:6:330:42,side:122:85:4:330:42,back:122:205:10:330:42,face:122:35:12:120:67}" ./go.sh "$1" > /tmp/go.log 2>&1
./frames.sh $2 ${3:-2} > /tmp/view.log 2>&1; touch /tmp/view.done
