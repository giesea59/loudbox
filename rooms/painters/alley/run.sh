cd /home/user/lab
for m in "static 32 3840" "s0 36 2560" "s1 36 2560" "s2 36 2560" "s3 36 2560" "floor 16 2560" "col 24 1920"; do python3 -W ignore al/alley.py $m 2>&1 | grep "shot\|rror"; done
echo ALLDONE
