// node h.js out W H songs script.js : the hunt, W x H; the script gets (K, ev, st, shot, go)
(async()=>{const [,,out,W=960,H=540,N=300,scr]=process.argv,fs=require('fs'),{open,NC}=require('./page'),t0=Date.now(),sec=()=>((Date.now()-t0)/1000).toFixed(1);const K=await open({songs:+N,W:+W,H:+H,query:'?room=hunt',quiet:!process.env.LOUD});const {ev}=K;
ev(require('fs').readFileSync(__dirname+'/beat.js','utf8'));if(process.env.PRE)ev(process.env.PRE);ev(`store.roomOff={};document.documentElement.classList.add('alive');renderView();roomSync()`);
let r=null;for(let i=0;i<1500;i++){await K.frames(1,16);await K.wait(12);r=ev('window.Rooms&&Rooms.now');if(r&&r.first||K.errors.some(e=>/could not/.test(e)))break;}
console.log(sec(),'first',r&&r.first,r&&r.step,K.errors.slice(0,5).join('\n').slice(0,1500));const cv=K.d.getElementById('roomCv');if(!cv||!r||!r.first)process.exit(1);
const shot=(f)=>{const s=cv._g.shot(),c=NC.createCanvas(s.w,s.h);c.getContext('2d').putImageData(new NC.ImageData(new Uint8ClampedArray(s.d),s.w,s.h),0,0);fs.writeFileSync(f,c.toBuffer('image/jpeg',92));console.log(sec(),f)};
const st=r.room.state?r.room.state():null,go=async(n,dt=33)=>{for(let i=0;i<n;i++){await K.frames(1,dt);if(i%4==0)await K.wait(6)}};
try{if(scr)await (new (Object.getPrototypeOf(async function(){}).constructor)('K','ev','st','shot','go','r','out',fs.readFileSync(scr,'utf8')))(K,ev,st,shot,go,r,out);else{await go(12);shot(out)}}catch(e){console.log('SCRIPT',e)}
cv._g.check('end');console.log(sec(),'done',JSON.stringify(cv._g.errors.slice(0,3).map(e=>e.slice(0,2))),K.errors.slice(0,6).join('\n').slice(0,1800));process.exit(0)})()
