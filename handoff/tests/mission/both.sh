node srv.js > srv.log 2>&1 &
for i in $(seq 1 900); do grep -q '^ready' srv.log && break; sleep 3; done; grep -q '^ready' srv.log || { echo never opened; exit 1; }
date +"opened %H:%M"; bash run.sh first 5 sutter > first.txt 2>&1; date +"first done %H:%M"; bash run.sh bridge 11 bluff > bridge.txt 2>&1; curl -s -m 20 http://127.0.0.1:43297/quit > quit.txt; date +"ended %H:%M"; cat quit.txt; echo; head -c 500 first.txt; echo ...; tail -c 1100 first.txt; echo; head -c 300 bridge.txt; echo ...; tail -c 1100 bridge.txt
