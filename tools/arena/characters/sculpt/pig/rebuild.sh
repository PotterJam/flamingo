#!/bin/bash
cd "$(dirname "$0")"; rm -f /tmp/pig-go.log
export SHOTS=${SHOTS:-face:122:25:8:120:68}
( ./go.sh "$1"; ./frames.sh $2 ${3:-3}; echo FINISHED ) > /tmp/pig-go.log 2>&1
