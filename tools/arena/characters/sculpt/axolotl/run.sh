cd "$(dirname "$0")"; ./go.sh "$1" > /tmp/go.log 2>&1; status=$?; echo FINISHED >> /tmp/go.log; exit $status
