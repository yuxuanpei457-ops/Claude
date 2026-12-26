#!/bin/bash
# freeze.sh : a copy of the working files for the tests (port 8772), so that work can go on meanwhile
rm -rf /tmp/cand/basketball.new; cp -r ${1:-/home/user/Claude/basketball} /tmp/cand/basketball.new; rm -rf /tmp/cand/basketball.old; [ -d /tmp/cand/basketball ] && mv /tmp/cand/basketball /tmp/cand/basketball.old; mv /tmp/cand/basketball.new /tmp/cand/basketball
[ -f /tmp/h/srv7.pid ] && kill $(cat /tmp/h/srv7.pid) 2>/dev/null; cd /tmp/cand/basketball; setsid nohup python3 -m http.server 8772 --bind 127.0.0.1 > /dev/null 2>&1 & echo $! > /tmp/h/srv7.pid
