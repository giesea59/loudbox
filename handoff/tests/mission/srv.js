const { launch, sleep } = require('WAR/tools/drive.js'), fs=require('fs'), http=require('http'), path=require('path');
const D=__dirname; (async()=>{ const p=await launch({port:43930,W:1600,H:1000,dpr:1.6,out:D+'/out',timeout:100000});
for(let i=0;i<100&&!await p.js("return typeof gxOpen==='function'&&tracks.length>0").catch(()=>0);i++)await sleep(200);
await p.play(3); await p.js("gxOpen('storm'); return 1"); for (let i=0;i<900&&!await p.js('return !!(gx.on && gx.g && gx.g.ready() && gx.g.T && gx.g.T.G && !gx.cover)').catch(()=>0);i++) await sleep(100);
const R=s=>p.js(s), hold=()=>R('window.__warGap=1e12;return 1'), go=()=>R('window.__warGap=15.5;return 1'), bot=require('./bot.js');
const shot=async n=>{await p.shot(n)};
// keys(['ArrowUp'],secs): real keys, real time, then freeze
const keys=async(ks,s,n)=>{await go();for(const k of ks)await p.down(k);await sleep(s*1000);for(const k of ks)await p.up(k);await hold();if(n)await shot(n);return glass()};
const glass=()=>R(`const r=document.querySelector('.srq');const T=gx.g.T&&gx.g.T.T,E=gx.g.rescue&&gx.g.rescue.E;return {txt:r?[...r.querySelectorAll('*')].filter(e=>e.children.length==0&&e.offsetParent&&e.textContent.trim()).map(e=>e.textContent.trim()).join(' / '):'',t:E&&+E.t.toFixed(1),u:T&&+T.u.toFixed(1),x:T&&T.x|0,y:T&&T.y|0,wall:T&&Math.round(T.wall??9999),bed:E&&E.bed}`);
const ctx={p,R,hold,go,shot,keys,glass,sleep,bot,fs,D};
let last=Date.now(); setInterval(()=>{if(Date.now()-last>900000){p.close().then(()=>process.exit())}},20000);
http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',async()=>{last=Date.now();if(q.url==='/quit'){r.end('bye '+JSON.stringify(p.errors.slice(0,20)));await p.close();process.exit()}
try{const f=new (Object.getPrototypeOf(async()=>{}).constructor)(...Object.keys(ctx),b);const v=await f(...Object.values(ctx));r.end(typeof v==='string'?v:JSON.stringify(v,null,0)||'undefined')}catch(e){r.end('ERR '+e.message.slice(0,900))}last=Date.now()})}).listen(43297,'127.0.0.1',()=>console.log('ready'));
})().catch(e=>{console.log('BROKE',e.message);process.exit(1)});
