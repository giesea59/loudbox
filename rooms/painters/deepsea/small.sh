cd /home/user/lab; export OUTD=/home/user/lab/ds2/t/
for m in "nor 6 1200" "col 4 1200" "depth 1 1200" "amb 8 700"; do python3 -W ignore ds2/sea2.py $m 2>&1 | grep "shot\|rror"; done
for m in "lit 12 1600" "col 8 1600" "lever 8 1600" "leverc 4 1600" "wheel 8 1600" "wheelc 4 1600"; do python3 -W ignore ds2/bell.py $m 2>&1 | grep "rror\|line"; echo $m; done; echo SMALLDONE
