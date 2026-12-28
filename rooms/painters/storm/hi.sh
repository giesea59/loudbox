cd /home/user/lab/st
python3 -W ignore storm.py signs 40 3200 r/signs-n.exr; python3 -W ignore storm.py rail 40 3200 r/rail-n.exr; python3 -W ignore storm.py ground 44 3200 r/ground-n.exr; echo ok > r/done
