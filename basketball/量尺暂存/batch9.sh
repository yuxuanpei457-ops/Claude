#!/bin/bash
# batch9.sh new old tag : the whole check, one part after the other (at most four browsers), results r/b9_TAG_*.txt
N=$1; O=$2; G=$3; export NODE_PATH=/opt/node22/lib/node_modules; R=/tmp/h/r; T=/mnt/project-files/basketball/tests; cd /tmp/h; rm -f $R/b9_${G}_*
step(){ echo "$(date +%H:%M:%S) $1" >> $R/b9_${G}_log.txt; }
step wa2; bash ./wa2.sh $N b9$G > $R/b9_${G}_wa.txt 2>&1
step hop; (cd $T; OUT=/tmp/hop bash hop.sh $N ${G}n > $R/b9_${G}_hopn.txt 2>&1; OUT=/tmp/hop bash hop.sh $O ${G}o > $R/b9_${G}_hopo.txt 2>&1)
step pops; bash ./pop7.sh $N ${G}n > $R/b9_${G}_popn.txt 2>&1
step jolt; (cd $T; export PATCH="HALF.on=false;"; for x in "$N ${G}n" "$O ${G}o"; do set -- $x; bash jolt8.sh $1 $2 1 > /dev/null 2>&1; bash jolt8.sh $1 $2 2 > /dev/null 2>&1; bash jolt8.sh $1 $2 sum > $R/b9_${G}_jolt_$2.txt 2>&1; done)
step slip; (cd $T; (SUM=1 timeout 200 node slipwhy.js $N 7,21 20 60 > $R/b9_${G}_slipn.txt 2>&1 & SUM=1 timeout 200 node slipwhy.js $O 7,21 20 60 > $R/b9_${G}_slipo.txt 2>&1 & wait))
step moves; REPS=5 bash ./ms5.sh $N ${G}n > $R/b9_${G}_msn.txt 2>&1; REPS=5 bash ./ms5.sh $O ${G}o > $R/b9_${G}_mso.txt 2>&1
step pops_old; bash ./pop7.sh $O ${G}o > $R/b9_${G}_popo.txt 2>&1
step done
