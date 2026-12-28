cd /home/user/lab
for a in "bedsky 64 1920" "bedsun 64 1920" "refl 64 1920" "steps 96 3840" "bits 64 3840" "pads 64 3840" "bank 72 3840" "lamp 48 1920" "refllamp 32 960"; do set -- $a; date +%T; echo $1; python3 -W ignore pd/pool.py $1 $2 $3 2>&1 | grep -i "error\|shot\|batches\|line" ; done; date +%T; echo ALLDONE
