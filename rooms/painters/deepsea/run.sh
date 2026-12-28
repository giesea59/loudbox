cd /home/user/lab; while pgrep -f "al/run3.sh" >/dev/null; do sleep 2; done
python3 -W ignore ds2/sea2.py nor 24 2880 2>&1 | grep "shot\|rror"; python3 -W ignore ds2/sea2.py col 12 2880 2>&1 | grep "shot\|rror"; python3 -W ignore ds2/sea2.py depth 1 2880 2>&1 | grep "shot\|rror"; python3 -W ignore ds2/sea2.py amb 32 1440 2>&1 | grep "shot\|rror"
python3 -W ignore ds2/bell.py lit 48 2880 2>&1 | grep "shot\|rror"; python3 -W ignore ds2/bell.py col 24 2880 2>&1 | grep "shot\|rror"
for p in lever wheel leverc wheelc; do python3 -W ignore ds2/bell.py $p 32 2880 2>&1 | grep "rror"; echo $p; done; echo ALLDONE
