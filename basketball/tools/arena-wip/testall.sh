export NODE_PATH=/opt/node22/lib/node_modules; cd /tmp/w; rm -f t_*.txt; F=/tmp/tests/fuzz.js
timeout 1500 node $F full 21 90 8772 > t_f1.txt 2>&1 &
timeout 1500 node $F game3 22 40 8772 > t_f2.txt 2>&1 &
wait
timeout 1500 node $F full 23 100 8772 > t_f3.txt 2>&1 &
timeout 1500 node $F practice 24 40 8772 > t_f4.txt 2>&1 &
wait
timeout 1500 node /tmp/tests/nanall.js 8772 full 7 60 > t_nan.txt 2>&1 &
PORT=8772 timeout 600 node /tmp/tests/tapp.js startFull > t_tap.txt 2>&1 &
timeout 600 node /tmp/tests/fuzzme.js game3 25 40 8772 > t_me.txt 2>&1 &
wait
timeout 580 node /tmp/tests/cost.js 8803 8772 full 7 14 > t_cost.txt 2>&1
echo done > t_done.txt
