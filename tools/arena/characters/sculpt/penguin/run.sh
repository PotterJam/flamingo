cd "$(dirname "$0")"; ./go.sh "$1" > /tmp/pgo.log 2>&1; status=$?; echo FINISHED >> /tmp/pgo.log; exit $status
