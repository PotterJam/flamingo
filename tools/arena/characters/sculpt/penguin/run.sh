cd "$(dirname "$0")"; ./go.sh "$1" > /tmp/pgo.log 2>&1; echo FINISHED >> /tmp/pgo.log
