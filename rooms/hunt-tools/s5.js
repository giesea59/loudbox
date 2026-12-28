const W3=r.W,real=W3.render,Pl=ev('Parlor');const fast=(views)=>{for(const v of views){const ty=Math.tan(v.fov/2),tx=ty*r.w/r.h;v.VP=Pl.mul(Pl.lens(tx,ty,v.near,v.far),Pl.view(v.eye,v.at))}};W3.render=fast;const S=()=>r.room.state(),w=K.w;const L=K.d.getElementById('list');
const P=(t,x,y,o={})=>{const e=new w.Event(t,{bubbles:true,cancelable:true});Object.assign(e,{clientX:x,clientY:y,button:0,buttons:1,pointerId:1,pointerType:'mouse',...o});L.dispatchEvent(e);return e};
await go(20);const say=(n,...a)=>console.log(n,...a);
// a real press and release by events, on the goose
const g=S().everyone().find(e=>e.sp==='goose'&&e.y<14);const at=()=>r.spot([g.x,g.y,S().heart(g)[2]]);for(let i=0;i<30;i++){const s=at();P('pointermove',s[0],s[1],{buttons:0});await go(1)}let s=at();P('pointerdown',s[0],s[1]);for(let i=0;i<6;i++){await go(1)}P('pointerup',s[0],s[1]);await go(30);say('events: plays',ev('current&&current.title'),'wanted',g.t.title,'state',g.st);
// sign buttons by events
const find=p=>{for(let y=0;y<r.h;y+=6)for(let x=0;x<r.w;x+=6){const h=S().signHit(x,y);if(h&&h.part===p)return[x+14,y+6]}};const press=async p=>{S().set(.3,.5);await go(40);const q=find(p);if(!q)return say('no',p);P('pointermove',q[0],q[1],{buttons:0});await go(1);const q2=find(p);P('pointerdown',q2[0],q2[1]);P('pointerup',q2[0],q2[1]);await go(3)};
const T=()=>ev('current&&current.title');let a=T();await press('next');say('next',a,'->',T());a=T();await press('back');say('back',a,'->',T());await press('like');say('liked',ev('!!store.likes[current.key]'));await press('shuffle');say('shuffle',ev('store.shuffle'));await press('repeat');say('repeat',ev('store.repeat'));const v0=ev('store.vol');await press('vol');say('vol',v0,'->',ev('store.vol'));await press('new');say('new: aim',r.aim,'fresh',S().fresh[0]);await go(120);say('stand',S().cam.s.toFixed(2));
await press('call');say('call: finding',JSON.stringify(ev('roomCtx.finding()')));
// right click
S().set(.6,.55);await go(60);const e=S().everyone().find(e=>e.kind==='album'&&r.spot([e.x,e.y-S().cam.base,1])[2]);const q=r.spot([e.x,e.y-S().cam.base,S().heart(e)[2]]);say('album at',q.map(Math.round));P('contextmenu',q[0],q[1],{button:2});await go(2);say('menu open',!ev(`$('ctx').hidden`));ev(`$('ctx').hidden=true`);
await press('menu');await K.wait(50);await go(5);say('boxed',r.boxed,r.w,r.h);
K.S.calm=true;K.d.documentElement.classList.add('calm');await go(30);W3.render=real;await go(1);W3.render=fast;say('calm ok');K.S.W=700;K.S.H=900;w.innerWidth=700;w.innerHeight=900;await go(10);say('small',r.w,r.h);
ev(`Rooms.close&&Rooms.close()`);await K.wait(30);await go(3);say('closed',ev('!!Rooms.now'),'errors',K.errors.length);
