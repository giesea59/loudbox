cd /home/user/lab/cb
python3 -W ignore hi/cab_hi.py cab 56 3200 r/cab-n.exr
python3 -W ignore hi/cab_hi.py flash 28 2000 r/flash-n.exr
python3 -W ignore hi/cab_hi.py head 64 3200 r/head-n.exr
for m in die0 die1; do python3 -W ignore hi/cab_hi.py $m 48 400 r/$m-n.exr; done
python3 -W ignore hi/cab_hi.py wiper 48 1600 r/wiper-n.exr; python3 -W ignore hi/cab_hi.py wheel 48 800 r/wheel-n.exr; python3 -W ignore hi/cab_hi.py lever 48 256 r/lever-n.exr
python3 -W ignore hi/cab_hi.py json 1 100 r/cab.json; echo ok > r/cabhi.ok
