// every control of the forge, by mouse and keys
(async()=>{const {open}=require('/home/user/lab/page');const K=await open({songs:300,W:800,H:450,query:'',quiet:true});const {ev,w}=K;
ev(require('fs').readFileSync(__dirname+'/../beat.js','utf8'));ev(`store.sort='title';$('sort').value='title';store.roomOff={};pickSet('forge');document.documentElement.classList.add('alive');renderView();roomSync()`);
const T0=Date.now();const go=async(n=3,w_=4)=>{for(let i=0;i<n;i++){await K.frames(1,33);await K.wait(w_)}};for(let i=0;i<300&&!ev('window.Rooms&&Rooms.now&&Rooms.now.first&&Rooms.now.shown&&room.on');i++)await go(1);await go(4);
const L=K.d.getElementById('list'),fire=(t,x,y,o={})=>{const e=new (t==='wheel'?w.WheelEvent:w.MouseEvent)(t,{clientX:x,clientY:y,bubbles:true,cancelable:true,button:0,...o});if(t!=='wheel'){Object.defineProperty(e,'pointerId',{value:1});Object.defineProperty(e,'pointerType',{value:'mouse'})}L.dispatchEvent(e)},click=(x,y)=>{fire('pointermove',x,y);fire('pointerdown',x,y);fire('pointerup',x,y)};
ev(`startWith(shown,shown[7]);load(tracks.find(t=>t.i===shown[7]),false);window.__t=90;window.__p=false;Object.defineProperty(act(),'duration',{get:()=>200,configurable:true});Object.defineProperty(act(),'currentTime',{get:()=>window.__t,set(v){window.__t=v},configurable:true});Object.defineProperty(act(),'paused',{get:()=>window.__p,configurable:true});act().play=()=>{window.__p=false;return Promise.resolve()};act().pause=()=>{window.__p=true}`);await go(4);await go(20);
{const g=K.d.getElementById('roomCv')._g;for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','blitFramebuffer'])if(g[k])g[k]=()=>{}}
let P={};const scan=()=>{P={};for(let y=6;y<450;y+=5)for(let x=6;x<800;x+=5){const h=ev(`(()=>{const h=Rooms.now.room.hit(${x},${y});return h?[h.k,h.part]:null})()`);if(h){const n=h[0]>=0?'song'+h[0]:h[1];(P[n]||(P[n]=[])).push([x,y])}}},mid=n=>{const p=P[n];if(!p)throw Error('no '+n);const c=p.reduce((a,b)=>[a[0]+b[0],a[1]+b[1]],[0,0]).map(v=>v/p.length);return p.reduce((a,b)=>Math.hypot(b[0]-c[0],b[1]-c[1])<Math.hypot(a[0]-c[0],a[1]-c[1])?b:a)},c=n=>click(...mid(n));
const st=()=>`cur=${ev('current&&current.title')} t=${Math.round(ev('window.__t'))} p=${ev('window.__p')} vol=${ev('store.vol')} aim=${ev('Rooms.now.aim')} full=${/roomfull/.test(K.d.documentElement.className)}`,say=(n,x='')=>console.log(n.padEnd(14),x,st());
await go(4);scan();console.log(Object.keys(P).join(' '));say('start');
if(process.env.PART!=2){
c('song3');await go(3);say('song');c('play');await go(2);say('play');c('play');await go(2);say('play again');c('like');console.log('liked',ev('!!store.likes[current.key]'));c('shuffle');console.log('shuffle',ev('store.shuffle'));c('shuffle');c('repeat');console.log('repeat',ev('store.repeat'));c('repeat');console.log('repeat',ev('store.repeat'));c('repeat');
{const p=P.pos,x0=Math.min(...p.map(q=>q[0])),x1=Math.max(...p.map(q=>q[0])),y=mid('pos')[1];click(x0+(x1-x0)*.75,y);say('seek .75');fire('pointerdown',x0+20,y);fire('pointermove',x0+60,y);fire('pointermove',x0+(x1-x0)*.5,y);fire('pointerup',x0+(x1-x0)*.5,y);say('drag to .5')}
const drag=async(n,dx,dy)=>{const [x,y]=mid(n);fire('pointermove',x,y);fire('pointerdown',x,y);for(let i=1;i<6;i++){fire('pointermove',x+dx*i/5,y+dy*i/5);await go(1)}fire('pointerup',x+dx,y+dy);await go(3)};
{const p=P.vol,m=mid('vol');click(m[0]+14,m[1]);say('vol right');click(m[0]-14,m[1]);say('vol left');await drag('vol',0,60);say('vol drag down');await drag('vol',40,0);say('vol drag right')}

if(P.rail1){c('rail1');await go(3);say('rail1')}else console.log('NO rail1');
c('next');await go(3);say('next');c('back');await go(3);say('back');

}
if(process.env.PART==1){console.log('errors',K.errors.slice(0,5));process.exit(0)}
fire('wheel',...mid('song3'),{deltaY:100});await go(12);say('wheel');{const [x,y]=mid('song6');fire('pointermove',x,y);fire('pointerdown',x,y);for(let i=1;i<8;i++){fire('pointermove',x,y-14*i);await go(1)}fire('pointerup',x,y-98);await go(12);say('drag list')}
{const p=P.vol;for(const d of [100,-100]){fire('wheel',...mid('vol'),{deltaY:d});await go(2);say('vol wheel '+d)}}
c('letR');await go(16);say('letter R',ev('Rooms.now.list[Math.round(Rooms.now.aim)].title'));
for(const n of ['anvil','coals','barrel','ladle','trip'])if(P[n]){c(n);await go(2);say(n)}else console.log('NO',n);
await go(60);scan();console.log('hooks',Object.keys(P).filter(k=>/^done/.test(k)).join());if(P.done0){c('done0');await go(3);say('done0')}
const key=(k,o={})=>{const e=new w.KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true,...o});(K.d.activeElement&&K.d.activeElement!==K.d.body?K.d.activeElement:K.d.body).dispatchEvent(e)};
const row=L.querySelector('.row');if(row)row.focus();for(const k of ['ArrowRight','ArrowDown','ArrowLeft','PageDown','End','Home']){key(k);await go(2);console.log(k,K.d.activeElement&&K.d.activeElement.dataset.k,ev('Rooms.now.aim'))}
ev('Rooms.now.room.arm(true)');for(const [x,y] of [[60,120],[230,60],[600,200],[420,130],[80,250],[620,430],[190,30],[100,350]]){ev(`Rooms.now.room.down(${x},${y})`);await go(40,1)}ev('Rooms.now.room.arm(false)');console.log('marked',ev('Rooms.now.room.marked()'),'mend',ev('Rooms.now.room.mend()'));await go(60,2);console.log('after mend',ev('Rooms.now.room.marked()'));
ev("$('q').value='kites';$('q').dispatchEvent(new Event('input'))");await go(20);say('search kites',ev('Rooms.now.n'));ev("$('q').value='zzqx';$('q').dispatchEvent(new Event('input'))");await go(20);say('search nothing',ev('Rooms.now.n'));
console.log('errors',K.errors.slice(0,5));process.exit(0)})().catch(e=>{console.log('FAILED',e.message);process.exit(1)})
