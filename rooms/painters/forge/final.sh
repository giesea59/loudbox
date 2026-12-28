cd /home/user/lab/fg
g(){ [ -s r/$1-n.exr ] || python3 -W ignore forge.py $1 $2 $3 r/$1-n.exr > r/log-$1 2>&1; }
g bar 24 2400; g cold 24 2400; g mask 2 2400
for i in 0 11 5 8 2 10 1 3 4 6 7 9; do g hammer$i 24 1700; done
for i in 0 1 2 3 4 5 6 7 8 9 10; do g bellows$i 24 1700; done
