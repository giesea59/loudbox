cd /home/user/lab
python3 -W ignore hh/haunt.py data | head -c 300; echo
for m in "plan 64 640" "planc 24 640" "col 20 2880" "irrdoor 10 1440" "irrfig 10 1440" "irr 24 1440" "door 14 2880" "fig 14 2880" "lit 36 2880"; do python3 -W ignore hh/haunt.py $m 2>&1 | grep "shot\|rror"; done; echo ALLDONE
