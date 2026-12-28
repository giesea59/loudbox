cd "$(dirname "$0")"; mkdir -p r

R(){ [ -f r/F-$1-$2.exr ] || { nice -n 10 python3 desk.py $1 ${SPP:-96} 2400 r/tmp.exr $3 $4 $5 $6 $7 >/dev/null 2>&1 && mv r/tmp.exr r/F-$1-$2.exr; echo $1 $2 $(date +%T); }; }
R room bulbs glow -1.2 1.2 -.18 .30
for m in room screen lamp; do R $m bounce s1 -.60 .60 .56 .885; done
echo ALL2DONE
