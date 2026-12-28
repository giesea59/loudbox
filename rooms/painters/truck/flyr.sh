cd /home/user/lab/cb
for m in toy cup shot shades head; do python3 cab.py $m 140 3200 f2/$m.exr; done
python3 cab.py hood 90 2000 f2/hood.exr
python3 cab.py bareflash 60 1600 f2/bareflash.exr
python3 cab.py bare 120 3200 f2/bare.exr; echo ok > f2/ok
