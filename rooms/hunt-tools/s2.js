const W3=r.W,real=W3.render,Pl=ev('Parlor');const fast=(views)=>{for(const v of views){const ty=Math.tan(v.fov/2),tx=ty*r.w/r.h;v.VP=Pl.mul(Pl.lens(tx,ty,v.near,v.far),Pl.view(v.eye,v.at))}};
const snap=async(f)=>{W3.render=real;await go(1,16);shot(f);W3.render=fast};W3.render=fast;const S=()=>r.room.state();await go(6);
const F=[];for(const e of S().fresh.slice(0,3))F.push(e);console.log('n',r.n,'fresh',S().fresh.length,F);
r.go(+(process.env.K||600));await go(130,33);console.log('stand',S().cam.s.toFixed(2),'pos',r.pos.toFixed(2),S().everyone().map(e=>e.kind[0]+':'+e.sp+(e.nw?'*':'')).join(' '));await snap(out.replace('.jpg','-far.jpg'));
ev(`$('q').value='Lantern 7';$('q').dispatchEvent(new Event('input'))`);await K.wait(400);await go(60,33);console.log('search: n',r.n,'query',r.query,S().everyone().map(e=>e.kind[0]+':'+e.t.title).join(' | '));await snap(out.replace('.jpg','-call.jpg'));
const hs=[];for(let y=.3;y<.85;y+=.03)for(let x=.0;x<.4;x+=.02){const h=S().signHit(x*r.w,y*r.h);if(h&&!hs.includes(h.part))hs.push(h.part)}console.log('sign parts',hs.join(' '));
S().set(.05,.55);await go(40,33);await snap(out.replace('.jpg','-sign.jpg'));
