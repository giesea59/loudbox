cd /home/user/lab
for m in "day 1 40 2880" "gold 1 30 2880" "breath 1 30 2880" "hue 0 4 1440"; do set -- $m; python3 -W ignore dh/dragon.py $1 $2 $3 $4 /home/user/lab/dh/r/$1.png 2>&1 | grep "shot\|rror"; done
i=0; for o in 0 .10 .22 .36 .52 .68 .84 1; do for m in day gold breath; do python3 -W ignore dh/dragon.py $m $o 36 504 /home/user/lab/dh/r/lid-$m-$i.png .05 .47 .02 .26 2>&1 | grep "rror"; done; i=$((i+1)); echo lid $o; done; echo ALLDONE
