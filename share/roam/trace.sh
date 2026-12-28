# bash trace.sh: works out all the light of the lane; STREET=1 bash trace.sh: of the street behind the arch. About an hour each
cd "$(dirname "$0")"; o=$([ -n "$STREET" ] && echo outs || echo out); [ -n "$STREET" ] || export PEOPLE=1; mkdir -p $o; rm -f $o/l?.npy; python ao.py
for k in 0 1 2; do python bake.py light $k 16 60 0 || exit; done; python bake.py round 32; for k in 0 1 2; do python clean.py $k; done   # one at a time: it takes all the memory there is
