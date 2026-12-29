/* Do thin things (window bars, wires, garlands) hold still while one walks?
     SAMPLES=4 node steady.js take out/new                          eight pictures of each place, each a fraction of a dot further on (LOUDBOX: another copy of the app, to measure it as it was)
     SAMPLES=4 SS=3 node steady.js take out/fine                    the same, drawn nine times as fine: how it ought to look
     node steady.js score out/fine out/none out/old out/new         how much the weight of a line changes from picture to picture, old > new, in steps of 255. 'none' is taken from a copy whose lines aren't drawn
   Mesa's software card knows 4 samples or none (SAMPLES=0), not 2. ONLY=window,wire and AT=5,15 take some of the places alone. */
const w0 = console.warn; console.warn = (...a) => { w0(...a); if (/^gl3d /.test(String(a[0]))) process.exit(3); };   // a shader that doesn't compile must not be measured
const { context, browser } = require('./webgl.js'), vm = require('vm'), fs = require('fs'), path = require('path');
const make = async (root, W0, H0, samples) => { const B = browser(root, W0, H0); for (const f of ['games/parlor.js','games/gl3d.js','town/roam-draw.js','town/roam-life.js','town/roam-folk.js','town/roam-street.js','town/roam.js']) B.run(f);
  const P = vm.runInThisContext('Parlor'), cv = { width: W0, height: H0 }, gl = cv.gl = context(cv), G = { gl, W: W0, H: H0, dpr: 1, idle: async () => {} };
  if (samples != null) { const q = gl.getParameter; gl.getParameter = p => p === gl.MAX_SAMPLES ? samples : q(p); }
  const W = P.world(G, { softMirror: true, mirrorEdges: true, tier: 2 }); W.auto = false; W.shadow.on = false; W.scale = 1;
  const L = await RoamDraw(G, W, 'town/roam/', { small: 1 }); const life = RoamLife(L, W, G, 'games/'); if (life.ready && life.ready.then) await life.ready; const folk = await RoamFolk(L, W, G, 'town/roam/'); const ST = await RoamStreet(L, W, G, 'town/roam/', 'games/', folk);
  (globalThis.RoamLook || (W => { W.sun = { dir: [0, 0, 1], color: [0, 0, 0], disc: 0 }; W.fog = { color: [.05, .035, .03], density: .0045, near: 6, z: 0, fall: .02 }; W.post = { ...W.post, bloom: .09, from: 1.0, exposure: 2.2, sat: 1.02, con: 1.04, vig: .25, grain: .02, blur: 0, lift: [.0012, .0010, .0012] }; }))(W); W.post.blur = 0; W.post.grain = 0;
  return { gl, W, ST, G, cv, L, life, folk }; };
const N=+process.env.FR||8, C=192, SS=+process.env.SS||0, K=SS||1, S=C*K, FOV=66*Math.PI/180, T=Math.tan(FOV/2);
// places: [name, target, direction one stands in, distances]
const PL=[['window',[-26.9,-17.7,7.7],[1,.09,-.15],[5,15,40,80]],['garland',[13.0,-14.6,6.6],[-1,.05,-.17],[5,15,30]],['wire',[2,-14.6,5.6],[-1,.12,-.25],[5,15]],['phonebox',[-6.2,-9.75,1.5],[.8,-.6,.02],[5,15]]];
const take = async dir => { fs.mkdirSync(dir,{recursive:true}); const {gl,W,ST}=await make(process.env.LOUDBOX||path.join(__dirname,'../../../'),S,S,+process.env.SAMPLES||0); ST.step(0,{eye:[-10,-14,1.7],at:[-27,-14,5],fov:1},{playing:false}); 
 const only=(process.env.ONLY||'').split(',').filter(Boolean); const buf=new Uint8Array(S*S*4);
 for(const [n,t,d0,D] of PL){ if(only.length&&!only.includes(n))continue; const l=Math.hypot(...d0),d=d0.map(v=>v/l); for(const m of D){ if(process.env.AT&&!process.env.AT.split(",").includes(String(m)))continue; const far=m>40?40:m, zoom=m/far, tt=T*zoom*C/1080, fov=2*Math.atan(tt), px=2*tt*far/C, side=[-d[1],d[0],0], sl=Math.hypot(side[0],side[1]); const out=Buffer.alloc(N*C*C);
  for(let i=-1;i<N;i++){ const k=Math.max(0,i)*.17*px/sl, up=Math.max(0,i)*.07*px, v={eye:t.map((q,j)=>q+d[j]*far+side[j]*k+(j==2?up:0)),at:t.slice(),fov,plane:[0,0,1,-.022],blur:0,near:.06,far:200}; v.at=v.at.map((q,j)=>q+side[j]*k+(j==2?up:0)); W.time=7.3; W.clear(); ST.step(0,v,{playing:false,kick:0,beats:0}); ST.add(v); W.render([v],{}); if(i<0){await W.settle();continue;}
   gl.finish(); gl.readPixels(0,0,S,S,gl.RGBA,gl.UNSIGNED_BYTE,buf); for(let y=0;y<C;y++)for(let x=0;x<C;x++){let a=0;for(let b=0;b<K;b++)for(let c=0;c<K;c++){const o=((y*K+b)*S+x*K+c)*4;a+=.2126*buf[o]+.7152*buf[o+1]+.0722*buf[o+2];} out[i*C*C+(C-1-y)*C+x]=a/K/K;} }
  fs.writeFileSync(`${dir}/${n}-${m}.raw`,out); } } };

const score = (fine, none, old, now) => { const H = 2, A = C*C, L = (d, n) => fs.readFileSync(path.join(d, n)); const blur = b => { const o = new Float32Array(b.length); for (let i = 0; i < b.length/A; i++) for (let y = H; y < C - H; y++) for (let x = H; x < C - H; x++) { let s = 0; for (let v = -H; v <= H; v++) for (let u = -H; u <= H; u++) s += b[i*A + (y + v)*C + x + u]; o[i*A + y*C + x] = s/25; } return o; };
  for (const n of fs.readdirSync(now).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))) { const g = L(now, n), z = L(none, n), F = blur(L(fine, n)), M = g.length/A, mask = []; for (let y = H; y < C - H; y++) for (let x = H; x < C - H; x++) { const p = y*C + x; let m = 0; for (let i = 0; i < M; i++) m = Math.max(m, Math.abs(g[i*A + p] - z[i*A + p])); if (m > 8) mask.push(p); }
    const [a, b] = [old, now].map(d => { const B = blur(L(d, n)); let s = 0; for (const p of mask) { let m = 0, q = 0; for (let i = 0; i < M; i++) { const e = B[i*A + p] - F[i*A + p]; m += e; q += e*e; } s += Math.max(0, q/M - m*m/M/M); } return Math.sqrt(s/mask.length); }); console.log(n.replace('.raw', ' m').padEnd(16), a.toFixed(2), '>', b.toFixed(2), Math.round(100*(b/a - 1)) + '%'); } };
const [what, ...arg] = process.argv.slice(2); (what === 'take' ? take(arg[0]) : Promise.resolve(score(...arg))).then(() => process.exit(0), e => { console.error(e); process.exit(1); });
