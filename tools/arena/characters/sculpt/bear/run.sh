cd "$(dirname "$0")"; ./go.sh "$1" > /tmp/bear.log 2>&1; status=$?; echo FINISHED >> /tmp/bear.log; exit $status
