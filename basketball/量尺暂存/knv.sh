#!/bin/bash
# knv.sh port "tag=PATCH" .. : knstage.js for several patches one after another (four games, 15 s; about 45 s each), log r/knv_log.txt
P=$1; shift; export NODE_PATH=/opt/node22/lib/node_modules; cd /tmp/h
for x in "$@"; do t=${x%%=*}; PATCH="${x#*=}" timeout 170 node knstage.js $P game3:9,full:7,full:12,game3:21 15 $t >> r/knv_log.txt 2>&1; done; echo "done $*" >> r/knv_log.txt
