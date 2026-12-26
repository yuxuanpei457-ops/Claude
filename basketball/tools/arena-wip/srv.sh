#!/bin/bash
# srv.sh : the servers for the working copy (8765), the frozen copy (8772) and the versions before, if they are not up
up(){ curl -s -o /dev/null --max-time 2 http://127.0.0.1:$1/index.html && return 0; (cd "$2" && setsid nohup python3 -m http.server $1 --bind 127.0.0.1 > /dev/null 2>&1 &); }
up 8765 /home/user/Claude/basketball; up 8772 /tmp/cand/basketball; up 8791 /tmp/base61/basketball; up 8792 /tmp/base62/basketball; up 8793 /tmp/base63/basketball; up 8794 /tmp/base64/basketball; up 8795 /tmp/base65/basketball; up 8796 /tmp/base66/basketball; up 8797 /tmp/base67/basketball; up 8798 /tmp/base68/basketball; up 8766 /tmp/gl/basketball; up 8800 /tmp/base69/basketball; up 8801 /tmp/base70/basketball; up 8802 /tmp/base72/basketball; up 8803 /tmp/base73/basketball; sleep 1.2
for p in 8765 8772 8791 8792 8793 8794 8795 8796 8797 8798 8766 8800 8801 8802 8803; do printf "%s " $p; curl -s -o /dev/null -w "%{http_code} " --max-time 3 http://127.0.0.1:$p/index.html; done; echo
