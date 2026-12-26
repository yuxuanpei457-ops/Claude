#!/bin/bash
# snap.sh n : copies the working tree to /tmp/h/snapN (port 8796+N: 8797 or 8798) so that tests go on while the files are being changed
n=${1:-1}; P=$((8796+n)); mkdir -p /tmp/h/snap$n; rsync -a --delete /home/user/Claude/basketball/ /tmp/h/snap$n/basketball/ 2>/dev/null || { rm -rf /tmp/h/snap$n/basketball; cp -r /home/user/Claude/basketball /tmp/h/snap$n/; }
curl -s -o /dev/null --max-time 2 http://127.0.0.1:$P/index.html || (cd /tmp/h/snap$n/basketball && setsid nohup timeout 40000 python3 -m http.server $P >/dev/null 2>&1 < /dev/null &); sleep 1; curl -s -o /dev/null -w "$P %{http_code}\n" http://127.0.0.1:$P/index.html
