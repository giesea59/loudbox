cd /home/user/lab/sm; rm -f film-ok film.log ../out/fcl/*
python3 -c "
import json; J=json.load(open('scenes.json'))
for s in ('one','rack','c','d'):
    n=J[s]['n']; k=max(1,round(n/60))
    for i in range(k): print(s,'%d-%d'%(n*i//k,n*(i+1)//k))" | xargs -P 4 -L 1 sh -c 'node clip.js $0 $1 >> film.log 2>&1'
echo ok > film-ok
