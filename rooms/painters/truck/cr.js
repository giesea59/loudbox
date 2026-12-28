const fs=require('fs');const glp=new Proxy({},{get:(t,k)=>typeof k==='string'&&/^[a-z]/.test(k)?(()=>({})):0});
const C=new Function('gl','T','J','bin','P',fs.readFileSync('world.js','utf8')+';return Chase(gl,T,J,bin,P)');let tot=0,why={};
for(let seed=1;seed<=24;seed++){const J=JSON.parse(fs.readFileSync('a/things.json'));for(const k in J)delete J[k].leaves;const c=C(glp,{},J,new ArrayBuffer(8),{});c.reset(seed);const s=c.st;for(let i=0;i<60*90;i++){c.step(1/60,{gap:245,speed:32,wreck:true,rain:.8,lift:false,wrecks:true});if(s.crash){tot++;const k=s.crash.a+' lat '+s.lat.toFixed(0)+' slip '+(s.slip*57).toFixed(0)+' gap '+s.gap.toFixed(0);why[k]=(why[k]||0)+1;break}}}
console.log('crashed in',tot,'of 24 drives of 90 s',why)
