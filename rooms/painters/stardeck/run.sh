cd /home/user/lab
for m in "win 8 2880" "col 20 2880" "lit 30 2880"; do python3 -W ignore sd/bridge.py $m 2>&1 | grep "shot\|rror"; done; echo ALLDONE
