cd /home/user/lab/mw
for m in "far 160 1440" "fore 64 1080" "mid 56 2160" "near 72 3240"; do set -- $m; python3 -W ignore grass.py $1 $2 $3 r/$1.exr 2>&1 | grep -E "built|shot|rror|line"; done; echo ALLDONE
