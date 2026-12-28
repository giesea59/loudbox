cd /home/user/lab

for a in "depth 8 1920" "dome 40 3840" "cab 72 2560" "fire 48 2560" "moon 32 2560"; do set -- $a; date +%T; echo $1; python3 -W ignore nl/valley.py $1 $2 $3 2>&1 | grep --line-buffered -i "error\|shot"; done; date +%T; echo ALLDONE
