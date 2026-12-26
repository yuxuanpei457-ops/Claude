#!/bin/bash
# ldv.sh port "tag=PATCH" ... : legdump of several variants, one after the other (SECS seconds of each game)
P=$1; shift; for a in "$@"; do bash /tmp/h/ld.sh $P "${a%%=*}" "${a#*=}" > /tmp/h/r/ldv_${a%%=*}.txt 2>&1; echo "$(date +%H:%M:%S) ${a%%=*}" >> /tmp/h/r/ldv_log.txt; done
