cd /home/user/lab/tb; for m in alb met nor dep; do python3 -W ignore tomb.py $m 16 2400 r/$m-n.exr; done; python3 -W ignore tomb.py base 72 3000 r/base-n.exr; echo ok > r/done
