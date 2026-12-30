echo "=== $1 $2 $3"
q() { cat pre.js - | curl -s -m 125 --data-binary @- http://127.0.0.1:43297/; echo; }
printf "await start('$1',$2,'$3');await spy();return await obey('_',500,{tips:1})" | q | cut -c1-420
for i in 1 2 3 4 5 6; do o=$(printf "const q=await R('return gx.g.rescue.T.phase');if(q!=='drive')return 'done';return await obey('_',500,{tips:1})" | q | cut -c1-420); [ "$o" = done ] && break; echo "$o"; done
printf "await go();await sleep(2500);return JSON.stringify(await R('return window.low_'))+' '+(await full())" | q
