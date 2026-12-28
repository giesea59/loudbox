cd /home/user/lab/fg
for m in wheel gear; do python3 -W ignore hall.py $m 32 640 r/$m-n.exr > r/log-$m 2>&1; done
python3 -W ignore hall.py hall 30 2400 r/hall-n.exr > r/log-hall 2>&1
python3 -W ignore forge.py bar 20 2400 r/bar-n.exr > r/log-bar 2>&1
python3 -W ignore forge.py cold 22 2400 r/cold-n.exr > r/log-cold 2>&1
python3 -W ignore forge.py mask 2 2400 r/mask-n.exr > r/log-mask 2>&1
python3 -W ignore forge.py fire 26 2400 r/fire-n.exr > r/log-fire 2>&1
