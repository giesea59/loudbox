# the light in passes: each one goes over all three directions with other dice and is averaged into out/l0-2.npy, so it can be stopped after any of them
#   PY=python SPP=12 sh passes.sh 6 [first]
cd "$(dirname "$0")"; n=${1:-6}; s=${2:-0}
while [ $s -lt $n ]; do for k in 0 1 2; do ${PY:-python} bake.py light $k ${SPP:-12} 60 $s || exit 1; done; for k in 0 1 2; do cp out/l$k.npy out/q$k.npy; done; echo "pass $s"; s=$((s+1)); done
