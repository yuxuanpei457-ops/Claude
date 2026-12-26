#!/bin/bash
# ld.sh port tag [PATCH] : legdump over the eight games of hop.sh, four browsers with two games each (about 60 s)
export NODE_PATH=/opt/node22/lib/node_modules; cd /tmp/h; for g in game3:9,full:7 game3:21,full:12 game3:33,full:17 game3:44,full:23; do PATCH="$3" timeout 118 node legdump.js $1 $g ${SECS:-30} $2 & done; wait
