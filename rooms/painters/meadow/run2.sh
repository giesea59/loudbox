cd /home/user/lab/mw
for i in 1 2 3 4; do python3 -W ignore props.py daisy 64 r/daisy$i.exr $((i+2)); done >/dev/null 2>&1
for i in $(seq 0 15); do python3 -W ignore props.py wheel 48 r/wheel$i.exr $(python3 -c "print($i*5.625)"); done >/dev/null 2>&1
python3 -W ignore props.py wheel 64 r/stick.exr 0 1 >/dev/null 2>&1; python3 -W ignore props.py stem 96 r/stem.exr >/dev/null 2>&1; python3 -W ignore props.py bug 96 r/bug.exr >/dev/null 2>&1; python3 -W ignore props.py fence 96 r/fence.exr 1 >/dev/null 2>&1; echo PROPS2 >> run.log
