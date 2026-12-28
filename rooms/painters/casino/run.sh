cd /home/user/lab
python3 -W ignore ca/casino.py data
for m in "dep 4 2880" "col 24 2880" "sharpc 12 2880" "chipsc 12 2880" "chips 40 2880" "sharp 28 2880" "lit 28 2880"; do python3 -W ignore ca/casino.py $m 2>&1 | grep "shot\|rror"; done; echo ALLDONE
