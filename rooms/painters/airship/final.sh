cd /home/user/lab/as
python3 -W ignore ship.py rail 24 2400 r/rail-n.exr > r/log-rail 2>&1
for i in 0 1 2 3 4 5 6 7 8; do python3 -W ignore ship.py wheel$i 24 1700 r/wheel$i-n.exr >> r/log-w 2>&1; done
for i in 0 1 2 3 4 5 6 7 8 9 10; do python3 -W ignore ship.py lev$i 24 1700 r/lev$i-n.exr >> r/log-w 2>&1; done
