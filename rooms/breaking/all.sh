cd "$(dirname "$0")"; mkdir -p r
R(){ [ -f r/F-$1-$2.exr ] || { nice -n 10 python3 desk.py $1 ${SPP:-96} 2400 r/tmp.exr $3 $4 $5 $6 $7 >/dev/null 2>&1 && mv r/tmp.exr r/F-$1-$2.exr; echo $1 $2 $(date +%T); }; }
for m in room screen lamp; do R $m clean clean; done
for m in room screen lamp; do
R $m spk s1 .54 .92 .34 .93; R $m keys s1 -.86 .86 .86 1.16; R $m mug s1 -1.0 -.56 .68 1.10; R $m poster s1 -1.06 -.66 .06 .59
R $m lamp s2 -.98 -.55 .06 .92; R $m robot s2 .60 .78 .165 .40; R $m mouse s2 .74 1.08 .74 1.12
done
R room string s2 -1.2 1.2 -.18 .30
echo ALLDONE
