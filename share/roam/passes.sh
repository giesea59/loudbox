cd /home/claude/roam
for s in 0 1; do for k in 0 1 2; do ../bl/bin/python bake.py light $k 16 60 $s >> out/b.log 2>&1 || exit; done; cp out/l0.npy out/q0.npy; cp out/l1.npy out/q1.npy; cp out/l2.npy out/q2.npy; echo "pass $s" >> out/b.log; done
