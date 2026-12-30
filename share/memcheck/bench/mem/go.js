// node mem/go.js W H : the page opens Storm Chasers; how much memory each step asks for. Drawing calls can be left out (DRAW=0)
const path=require('path'),fs=require('fs'),{open,NC}=require('../page');const REPO=process.env.REPO||require('path').resolve(__dirname,'../../../..');
(async()=>{const t0=Date.now(),sec=()=>((Date.now()-t0)/1000).toFixed(1);const [,,W=2560,H=1440,LEV=3]=process.argv;const DRAW=process.env.DRAW!=='0';
const K=await open({repo:REPO,songs:40,W:+W,H:+H,quiet:!process.env.LOUD}),{ev,w}=K;
const M=require(process.env.MEM||require('path').resolve(__dirname,'../../mem.js'));global.window=undefined;M.install(w);w.MemMeter=M;
const HC=w.HTMLCanvasElement.prototype,g1=HC.getContext;HC.getContext=function(...a){const g=g1.apply(this,a);if(g&&/webgl/.test(a[0])&&!g._cut){g._cut=1;for(const n of ['drawArrays','drawArraysInstanced','drawElements','drawElementsInstanced']){const o=g[n];const nat=g[n];g[n]=(...b)=>{if(w._noDraw&&(process.env.COUNT==='1'||n!=='drawArrays'||b[2]!==3)){/* counted, not drawn */g._tick&&g._tick();return}return nat(...b)}}}return g};
const mb=b=>(b/1048576).toFixed(0),say=(l)=>{const T=M.totals();console.log(sec().padStart(6),l.padEnd(34),'all',mb(T.sum),'| pictures',mb(T.picture),'surfaces',mb(T.surface),'shapes',mb(T.shape),'own',mb(T.own),'| 2D',mb(T.sheets2d),'bitmaps open',mb(T.bitmaps.open||0),'most',mb(T.bitmaps.most||0),'| ctx',T.by.map(q=>q.ctx+':'+mb(q.sum)+(q.lost?'x':'')).join(' '),'rss',mb(process.memoryUsage().rss))};
module.exports={K,M,say,sec};
if(process.env.EARLY)eval(process.env.EARLY);
if(process.env.NOPACK==='1')ev('window.LOUD_PACK=false');ev(`window.sgOpen=gxOpen('storm').then(v=>window.sgOk=v,e=>window.sgOk='ERR '+e.stack)`);
for(let i=0;i<4000&&!(ev('window.sgOk')&&ev('gx.g&&(gx.g.T.G||gx.g.ready())'));i++)await K.wait(30),ev('window.gx||1;if(gx.g)gx.g.fixed=true');say('opened '+ev('window.sgOk'));if(!ev('gx.g&&gx.g.T.G')){console.log(K.errors.slice(0,8).join('\n'));process.exit(1)}
ev(`gx.on=false;window.sgG=gx.g;sgG.fixed=true;sgG.T.quality=[1,${LEV},90];window.sgM={level:.7,energy:.8,synced:true};window.fr=dt=>sgG.frame(dt,sgM,null)`);
ev(`window.sgDraw=true;window.sgHook=()=>{const G=gx.g.T.G;if(!G||G._h)return;G._h=1;const g0=G.draw;G.draw=function(...a){return sgDraw?g0.apply(this,a):null}};sgHook()`);
const drawn=(n,dt=1/30)=>{for(let i=0;i<n;i++)ev(`fr(${dt})`)},quiet=(n,dt=1/30)=>{w._noDraw=true;w.sgHook();try{w.sgDraw=true;drawn(1,dt);w.sgDraw=false;drawn(n-1,dt)}finally{w._noDraw=process.env.COUNT==='1';w.sgDraw=true}};

const steps=require(path.resolve(process.env.STEPS||__dirname+'/steps.js'));await steps({K,M,ev,w,say,sec,drawn,quiet,NC,fs,DRAW});
const q=K.d.querySelector('.stg canvas');if(q&&q._g){q._g.check&&q._g.check('end');console.log('gl errors',q._g.errors.slice(0,4).map(e=>e.slice(0,2)))}console.log('page errors',K.errors.length,K.errors.slice(0,6).join('\n').slice(0,1800),M.errors||'');process.exit(0)})().catch(e=>{console.error('BROKE',e);process.exit(1)});
