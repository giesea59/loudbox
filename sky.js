/* sky.js: the library as a night sky you fly through (loaded by index.html when the sky is opened, see "songs like this, and the sky").
   Every song is a star. Songs that sound alike stand close together, so the music forms clusters, bands and dark gaps; the glow and
   the dust between them are made from how dense the music is there. Nothing here knows the player: index.html hands over the songs
   as numbers and gets told which star was picked.
     const s = Sky.create({ box, reduced, accent: [r, g, b], play: i => …, card: i => html, say: text => …, beat: (now, dt) => beatState, name: i => text })
     s.set(data, glide)   data: { n, D, X (n rows of D numbers: where each song is in the room of sounds), heat, lum (0 to 1 a song),
                                  tint (r, g, b a song, or -1), group (a number a song), groupName }
     s.now(i)  s.thread(past, ahead)  s.find(indexes or null)  s.go(i)  s.point(i)  s.drift(on)  s.destroy() */
const Sky = (() => {
  'use strict';
  const LIFT = 1.4, SPREAD = 1, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mixN = (a, b, t) => a + (b - a) * t;
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const gauss = R => Math.sqrt(-2 * Math.log(R() + 1e-9)) * Math.cos(TAU * R());

  /* Where every star stands. The room of sounds has dozens of directions; the three in which the library differs most become the
     sky's space (the third one flattened, so the music lies like a galaxy, not a ball). Then songs are gathered into groups of
     neighbors and each group is drawn together a little: that is what opens the dark gaps between kinds of music. */
  function layout(X, n, D) {
    const pos = new Float32Array(n * 3), cl = new Int16Array(n);
    if (n < 4) { for (let i = 0; i < n; i++) { pos[i * 3] = Math.cos(i * 2.1) * 2; pos[i * 3 + 1] = (i - 1) * .4; pos[i * 3 + 2] = Math.sin(i * 2.1) * 2; } return { pos, cl, k: n ? 1 : 0, cen: new Float32Array(4), cnt: [n] }; }
    const mean = new Float64Array(D), C = new Float64Array(D * D), Q = Math.min(6, D), step = Math.max(1, Math.floor(n / 4000));
    for (let i = 0; i < n; i++) for (let d = 0; d < D; d++) mean[d] += X[i * D + d]; for (let d = 0; d < D; d++) mean[d] /= n;
    const row = new Float64Array(D); let used = 0;
    for (let i = 0; i < n; i += step) { for (let d = 0; d < D; d++) row[d] = X[i * D + d] - mean[d]; for (let a = 0; a < D; a++) { const ra = row[a]; if (ra) for (let b = a; b < D; b++) C[a * D + b] += ra * row[b]; } used++; }
    for (let a = 0; a < D; a++) for (let b = a; b < D; b++) C[b * D + a] = C[a * D + b] /= used;
    const E = [], R = rng(7);
    for (let q = 0; q < Q; q++) {   // the strongest directions, one after the other
      let v = Float64Array.from({ length: D }, () => R() - .5), w = new Float64Array(D);
      for (let it = 0; it < 60; it++) {
        for (let a = 0; a < D; a++) { let s = 0; for (let b = 0; b < D; b++) s += C[a * D + b] * v[b]; w[a] = s; }
        for (const e of E) { let s = 0; for (let a = 0; a < D; a++) s += w[a] * e[a]; for (let a = 0; a < D; a++) w[a] -= s * e[a]; }
        let l = 0; for (let a = 0; a < D; a++) l += w[a] * w[a]; l = Math.sqrt(l) || 1; for (let a = 0; a < D; a++) v[a] = w[a] / l;
      }
      let big = 0; for (let a = 0; a < D; a++) if (Math.abs(v[a]) > Math.abs(v[big])) big = a; if (v[big] < 0) for (let a = 0; a < D; a++) v[a] = -v[a];   // the same way round every time
      E.push(v);
    }
    const Y = new Float32Array(n * Q), sd = new Float64Array(Q);
    for (let i = 0; i < n; i++) for (let q = 0; q < Q; q++) { let s = 0; const e = E[q]; for (let d = 0; d < D; d++) s += (X[i * D + d] - mean[d]) * e[d]; Y[i * Q + q] = s; sd[q] += s * s; }
    for (let q = 0; q < Q; q++) sd[q] = Math.sqrt(sd[q] / n) || 1;
    // groups of neighbors: start from songs far from each other, then a few rounds of "each song to its nearest middle"
    const k = clamp(Math.round(Math.sqrt(n) / 1.5), 3, 40), M = new Float32Array(k * Q), far = new Float32Array(n).fill(Infinity), cnt = new Array(k).fill(0);
    let pick = 0; { let b = Infinity; for (let i = 0; i < n; i++) { let s = 0; for (let q = 0; q < Q; q++) s += Y[i * Q + q] ** 2; if (s < b) { b = s; pick = i; } } }
    for (let c = 0; c < k; c++) { for (let q = 0; q < Q; q++) M[c * Q + q] = Y[pick * Q + q]; let b = -1; for (let i = 0; i < n; i++) { let s = 0; for (let q = 0; q < Q; q++) s += (Y[i * Q + q] - M[c * Q + q]) ** 2; if (s < far[i]) far[i] = s; if (far[i] > b) { b = far[i]; pick = i; } } }
    for (let it = 0; it < 9; it++) {
      const sum = new Float64Array(k * Q); cnt.fill(0);
      for (let i = 0; i < n; i++) { let bc = 0, bd = Infinity; for (let c = 0; c < k; c++) { let s = 0; for (let q = 0; q < Q; q++) s += (Y[i * Q + q] - M[c * Q + q]) ** 2; if (s < bd) { bd = s; bc = c; } } cl[i] = bc; cnt[bc]++; for (let q = 0; q < Q; q++) sum[bc * Q + q] += Y[i * Q + q]; }
      for (let c = 0; c < k; c++) if (cnt[c]) for (let q = 0; q < Q; q++) M[c * Q + q] = sum[c * Q + q] / cnt[c];
    }
    // into the sky: wide, deep, and flat; every group pulled toward its own middle
    const sc = 9 / sd[0], ax = [sc, sc * .5, sc * Math.min(1, .82 * sd[0] / sd[1] + .25)], cen = new Float32Array(k * 4), J = rng(n * 31 + 5);
    for (let i = 0; i < n; i++) { const c = cl[i], mx = M[c * Q] * ax[0], mz = M[c * Q + 1] * ax[2], my = M[c * Q + 2] * ax[1];
      pos[i * 3] = mx * 1.12 + (Y[i * Q] * ax[0] - mx) * .68 + gauss(J) * .1; pos[i * 3 + 1] = my * 1.12 + (Y[i * Q + 2] * ax[1] - my) * .68 + gauss(J) * .1; pos[i * 3 + 2] = mz * 1.12 + (Y[i * Q + 1] * ax[2] - mz) * .68 + gauss(J) * .1; }
    for (let i = 0; i < n; i++) { const c = cl[i] * 4; cen[c] += pos[i * 3]; cen[c + 1] += pos[i * 3 + 1]; cen[c + 2] += pos[i * 3 + 2]; }
    for (let c = 0; c < k; c++) if (cnt[c]) { cen[c * 4] /= cnt[c]; cen[c * 4 + 1] /= cnt[c]; cen[c * 4 + 2] /= cnt[c]; }
    for (let i = 0; i < n; i++) { const c = cl[i] * 4; cen[c + 3] += (pos[i * 3] - cen[c]) ** 2 + (pos[i * 3 + 1] - cen[c + 1]) ** 2 + (pos[i * 3 + 2] - cen[c + 2]) ** 2; }
    for (let c = 0; c < k; c++) cen[c * 4 + 3] = Math.max(.7, Math.sqrt(cen[c * 4 + 3] / Math.max(1, cnt[c])));
    return { pos, cl, k, cen, cnt };
  }
  // a star's color from how bright the song sounds: embers for the dark and warm ones, white in the middle, blue for the bright
  const NEB = [[.8, .27, .2], [1, .42, .46], [.74, .44, .95], [.3, .58, 1], [.24, .88, .84]];
  const RAMP = [[1, .56, .34], [1, .76, .52], [1, .9, .76], [1, .97, .93], [.86, .91, 1], [.68, .79, 1], [.58, .7, 1]];
  function heatColor(h, out, o, ramp) { const T = ramp || RAMP, x = clamp(h, 0, 1) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(x)), f = x - i; for (let c = 0; c < 3; c++) out[o + c] = mixN(T[i][c], T[i + 1][c], f); }

  const NOISE = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s/.97;}`;
  const SH = {
    // the dust, painted once on the inside of a cube: r soft clouds, g the dark lanes, b fine wisps, a a second cloud layer
    bakeV: `#version 300 es
layout(location=0) in vec2 q; out vec2 v; void main(){v=q;gl_Position=vec4(q,0.,1.);}`,
    bakeF: `#version 300 es
precision highp float; in vec2 v; uniform mat3 face; out vec4 o; ${NOISE}
uniform int what;
void main(){vec3 d=normalize(face*vec3(v,1.));vec3 w=d+.3*(vec3(vn(d*1.9+11.),vn(d*1.9+23.),vn(d*1.9+37.))+.5*vec3(vn(d*4.1+5.),vn(d*4.1+9.),vn(d*4.1+13.))-.75);
vec3 q=what==0?w*2.1+3.:what==1?w*2.9+vec3(5.,1.,8.):what==2?w*7.5+17.:d*1.1+41.;float x=fbm(q);if(what==1)x=1.-abs(2.*x-1.);
o=vec4(x);}`,
    // the glow of the music: one soft cloud for every handful of songs, added up on a small canvas
    puffV: `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 a; layout(location=2) in vec4 c;
uniform mat4 vp; uniform vec3 cam; uniform vec2 res; uniform float foc; out vec2 uv; out vec4 col;
void main(){vec4 h=vp*vec4(a.xyz,1.);float d=distance(a.xyz,cam);float px=min(a.w*foc/max(d,.001),res.y*1.2);
uv=q;col=vec4(c.rgb,c.a*mix(.3,1.,smoothstep(.15,1.3,d/a.w))*step(.0,h.w));gl_Position=h.w>0.?vec4(h.xy+q*px/res*2.*h.w,h.zw):vec4(2.,2.,2.,1.);}`,
    puffF: `#version 300 es
precision highp float; in vec2 uv; in vec4 col; out vec4 o;
void main(){float r=dot(uv,uv);if(r>1.)discard;float f=exp(-r*3.2)*(1.-r)*(1.-r);o=vec4(col.rgb*col.a*f,1.);}`,
    // the picture: space, the glow shaped by the dust, exposed like a long photograph
    skyV: `#version 300 es
layout(location=0) in vec2 q; out vec2 v; void main(){v=q;gl_Position=vec4(q,0.,1.);}`,
    skyF: `#version 300 es
precision highp float; in vec2 v; uniform samplerCube dust; uniform sampler2D glow; uniform vec3 R,U,F,accent,deep; uniform vec2 tanH; uniform float t,expo,gain; out vec4 o;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){vec3 d=normalize(R*v.x*tanH.x+U*v.y*tanH.y+F);vec4 n=texture(dust,d);vec3 g=texture(glow,v*.5+.5).rgb*gain;
g*=1.75/pow(1.+.95*max(g.r,max(g.g,g.b)),.9);float l=dot(g,vec3(.3,.5,.2));float cloud=smoothstep(.28,.74,n.r);float lane=smoothstep(.62,.9,n.g)*smoothstep(.3,.62,n.a);
float wisp=smoothstep(.3,.72,n.b);vec3 c=g*(.23+1.5*cloud*cloud+.9*n.b*cloud)*(.5+1.05*wisp);c*=mix(1.,.16,lane);
c+=accent*l*l*smoothstep(.45,.8,n.b)*.16;c+=g.bgr*l*.25*smoothstep(.5,.85,n.a)*cloud;
float band=exp(-d.y*d.y/.045);c+=(vec3(.085,.082,.1)*(.2+1.6*n.r*n.a)+vec3(.09,.06,.05)*n.b*n.b*n.r)*band*(1.-.9*lane)+vec3(.022,.018,.034)*exp(-d.y*d.y/.4)*n.a;
c+=deep*(.5+.9*n.a*n.r)+deep*l*2.;
float top=max(c.r,max(c.g,c.b))+1e-5;float tm=1.-exp(-top*expo);c=c/top*tm;c=mix(c,vec3(tm),smoothstep(.86,1.,tm)*.3);c=mix(c,c*c*(3.-2.*c),.35);float vg=1.-.22*dot(v,v);c*=vg;
c+=(hash(gl_FragCoord.xy+fract(t)*61.)-.5)/255.;o=vec4(c,1.);}`,
    // the far stars: thousands of pinpoints that only turn with you
    farV: `#version 300 es
layout(location=0) in vec4 a; layout(location=1) in vec4 c; uniform mat4 rot; uniform float t,dpr,tw; out vec4 col;
void main(){vec4 h=rot*vec4(a.xyz,1.);float s=a.w*dpr;float k=1.+tw*.3*sin(t*(2.+c.a*5.)+c.a*40.)*sin(t*(.7+c.a*2.3)+c.a*91.);
gl_PointSize=max(1.,s*2.4);col=vec4(c.rgb*k*min(1.,s*s)*.9,1.);gl_Position=vec4(h.xy,h.w*.9999,h.w);}`,
    farF: `#version 300 es
precision mediump float; in vec4 col; out vec4 o; void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);o=vec4(col.rgb*exp(-r*3.5),1.);}`,
    // the songs. A star moves from where it was to where it is (a song just heard finds its place), twinkles a little, and the
    // playing one lights the stars around it with every kick
    starV: `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec3 p0; layout(location=2) in vec3 p1; layout(location=3) in vec4 c; layout(location=4) in vec4 e;
uniform mat4 vp; uniform vec3 cam; uniform vec2 res; uniform vec4 now; uniform float t,mixT,dpr,tw,flareT,search,only,fall;
out vec2 uv; out vec4 col; out float spike;
void main(){vec3 p=mix(p0,p1,mixT);vec4 h=vp*vec4(p,1.);float d=distance(p,cam);float lum=c.a;
float nd=distance(p,now.xyz);float near=exp(-nd*nd/7.);float me=step(nd,.001);lum*=1.+now.w*(near*1.5+me*3.)+me*5.;
float m=e.z;lum*=mix(1.,mix(.1,2.2+3.*exp(-flareT*2.5)+.35*sin(t*5.+e.x),m),search);
float k=1.+tw*(.16*sin(t*(3.1+e.y*3.)+e.x)*sin(t*(1.3+e.y)+e.x*1.7)+.07*sin(t*(7.+e.y*4.)+e.x*2.3));
float flux=lum*k/(d*d*fall+.053);float s=sqrt(flux)*dpr;s=mix(s,max(s,2.7*dpr)*(1.+.9*exp(-flareT*2.2)),m*search);float core=clamp(s,.0,26.*dpr);
float half_=max(core*9.,4.*dpr);float fade=smoothstep(.12,.7,d)*min(1.,s*s/(.2*dpr*dpr));
if(only>.5&&me<.5)fade=0.;
uv=q;col=vec4(c.rgb,fade);spike=max(max(smoothstep(2.2,7.,s/dpr),m*search*.85),me*(.9+.5*now.w));
gl_Position=h.w>.05&&fade>.002?vec4(h.xy+q*half_/res*2.*h.w,h.zw):vec4(2.,2.,2.,1.);}`,
    starF: `#version 300 es
precision highp float; in vec2 uv; in vec4 col; in float spike; out vec4 o;
void main(){float r=dot(uv,uv);if(r>1.)discard;float edge=(1.-r)*(1.-r);float core=exp(-r*95.);float halo=.085/(1.+r*60.)+.016/(1.+r*8.);
vec2 a=abs(uv);float sp=spike*(exp(-a.y*85.)*exp(-a.x*5.)+exp(-a.x*85.)*exp(-a.y*5.))*.32;
vec3 sat=col.rgb*col.rgb;vec3 k=mix(col.rgb,sat,.6)*(halo+sp)*edge+mix(col.rgb,vec3(1.),.5)*core*1.5;o=vec4(k*col.a,1.);}`,
    // the thread: where tonight has been (a line that fades with age) and where the queue goes (a dotted one)
    lineV: `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 a; layout(location=2) in vec4 b; layout(location=3) in vec2 al;
uniform mat4 vp; uniform vec2 res; uniform float w; out float side; out float u; out float alpha;
void main(){vec4 A=vp*vec4(a.xyz,1.),B=vp*vec4(b.xyz,1.);if(A.w<.06||B.w<.06){gl_Position=vec4(2.,2.,2.,1.);return;}
vec2 sa=A.xy/A.w*res,sb=B.xy/B.w*res;vec2 dir=normalize(sb-sa+vec2(1e-5));vec2 nrm=vec2(-dir.y,dir.x);
vec4 P=mix(A,B,q.x);vec2 s=mix(sa,sb,q.x)+nrm*q.y*w;side=q.y;u=mix(a.w,b.w,q.x);alpha=mix(al.x,al.y,q.x)*smoothstep(.4,3.5,P.w);gl_Position=vec4(s/res*P.w,P.z,P.w);}`,
    lineF: `#version 300 es
precision highp float; in float side; in float u; in float alpha; uniform vec3 tint; uniform float dash,t; out vec4 o;
void main(){float e=1.-side*side;float d=dash>0.?.5+2.2*pow(max(0.,1.-abs(fract(u*dash-t)-.5)*2.),18.):1.;o=vec4(tint*alpha*e*e*d,1.);}`,
  };

  function create(o) {
    const box = o.box, host = box.querySelector('.skyview'), cv = document.createElement('canvas'), labels = box.querySelector('.skynames'), card = box.querySelector('.skycard'), ring = box.querySelector('.skyring');
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
    gl.getExtension('OES_texture_float_linear'); host.prepend(cv);
    const calm = !!o.reduced, off = [], on = (el, ev, f, opt) => { el.addEventListener(ev, f, opt); off.push(() => el.removeEventListener(ev, f, opt)); };
    const prog = (v, f) => { const p = gl.createProgram(); for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); gl.deleteShader(s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); } return { p, u }; };
    let P; try { P = { bake: prog(SH.bakeV, SH.bakeF), puff: prog(SH.puffV, SH.puffF), sky: prog(SH.skyV, SH.skyF), far: prog(SH.farV, SH.farF), star: prog(SH.starV, SH.starF), line: prog(SH.lineV, SH.lineF) }; } catch (e) { console.warn('Loudbox sky: ' + e.message); cv.remove(); return null; }
    const bufs = [], buf = (data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); bufs.push(b); return b; };
    const quad = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), seg = buf(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]));
    // a set of arrays to draw from: [buffer, [location, size, stride, offset, per star?]…]
    const vao = (...parts) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [b, ...at] of parts) { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [loc, size, stride, offs, inst] of at) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, offs * 4); gl.vertexAttribDivisor(loc, inst ? 1 : 0); } } gl.bindVertexArray(null); return v; };
    const vFull = vao([quad, [0, 2, 0, 0]]);
    // the dust, baked once
    const cube = gl.createTexture(), CS = Math.min(1024, gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE)), fb = gl.createFramebuffer();
    { gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.useProgram(P.bake.p); gl.bindVertexArray(vFull); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, CS, CS); gl.disable(gl.BLEND);
      const faces = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];
      for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, CS, CS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (let f = 0; f < 6; f++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, cube, 0); gl.uniformMatrix3fv(P.bake.u.face, false, faces[f]); for (let w = 0; w < 4; w++) { gl.colorMask(w === 0, w === 1, w === 2, w === 3); gl.uniform1i(P.bake.u.what, w); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } } gl.colorMask(true, true, true, true);
      gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
    const glowTex = gl.createTexture(); let GW = 0, GH = 0, W = 0, H = 0, dpr = 1;
    // the far stars: most of them along the band the music lies in
    const FAR = 14000, farB = (() => { const a = new Float32Array(FAR * 8), R = rng(99); for (let i = 0; i < FAR; i++) { let x, y, z; if (i % 10 < 3) { const u = R() * 2 - 1, p = R() * TAU, s = Math.sqrt(1 - u * u); x = s * Math.cos(p); y = u; z = s * Math.sin(p); } else { const p = R() * TAU, lat = gauss(R) * (i % 2 ? .1 : .24); x = Math.cos(p) * Math.cos(lat); y = Math.sin(lat); z = Math.sin(p) * Math.cos(lat); }
      const m = Math.pow(R(), 5), o8 = i * 8, h = R(); a[o8] = x; a[o8 + 1] = y; a[o8 + 2] = z; a[o8 + 3] = .45 + m * 1.9; heatColor(.15 + h * .8, a, o8 + 4); const dim = .34 + .66 * m + .34 * R() * R(); a[o8 + 4] *= dim; a[o8 + 5] *= dim; a[o8 + 6] *= dim; a[o8 + 7] = R(); } return buf(a); })(), vFar = vao([farB, [0, 4, 8, 0], [1, 4, 8, 4]]);
    let S = null, fieldB = null, vField = null, nField = 0, starB = null, vStar = null, puffB = null, vPuff = null, nPuff = 0, fxB = null, lineB = null, vLine = null, nPast = 0, nAhead = 0, nowB = buf(new Float32Array(8), gl.DYNAMIC_DRAW), vNow = vao([quad, [0, 2, 0, 0]], [nowB, [1, 4, 8, 0, 1], [2, 4, 8, 4, 1]]);
    const cam = { p: [0, 14, 44], yaw: 0, pitch: -.3, tp: [0, 4, 24], tyaw: 0, tpitch: -.15, rate: 1.2, vy: 0, vp: 0 }, st = { t: 0, last: 0, raf: 0, mixT: 1, mixAt: 0, now: -1, pulse: 0, idle: performance.now(), drift: false, orbit: 0, anchor: [0, 0, 0], hover: -1, focus: -1, found: null, flareAt: -99, frames: 0, slow: 0, dead: false, down: null, names: [], past: [], ahead: [], tour: 0 };
    const accent = o.accent || [.5, .9, .85], vpM = new Float32Array(16), rotM = new Float32Array(16), bas = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] }, FOV = 58 * Math.PI / 180;

    function size() {
      const r = host.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr)); if (w === W && h === H) return; W = w; H = h; cv.width = W; cv.height = H; st.cw = r.width; st.ch = r.height;
      GW = Math.max(2, W >> 2); GH = Math.max(2, H >> 2); gl.bindTexture(gl.TEXTURE_2D, glowTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, GW, GH, 0, gl.RGBA, gl.HALF_FLOAT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    }
    const posOf = (i, out) => { const a = S.pos, b = i * 3; out[0] = a[b]; out[1] = a[b + 1]; out[2] = a[b + 2]; return out; };

    /* New songs, or the same ones heard better: lay the sky out again. With glide the stars travel from their old places. */
    function set(data, glide) {
      const L = layout(data.X, data.n, data.D), n = data.n, old = S, R = rng(4242);
      const star = new Float32Array(n * 14), fx = new Float32Array(n * 4), colr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const b = i * 14, p = i * 3; let from = p, src = L.pos; if (glide && old && data.id && old.at) { const j = old.at.get(data.id[i]); if (j != null) { src = old.pos; from = j * 3; } }
        star[b] = src[from]; star[b + 1] = src[from + 1]; star[b + 2] = src[from + 2]; star[b + 3] = L.pos[p]; star[b + 4] = L.pos[p + 1]; star[b + 5] = L.pos[p + 2];
        heatColor(data.heat[i], colr, p); if (data.tint && data.tint[p] >= 0) for (let c = 0; c < 3; c++) colr[p + c] = mixN(colr[p + c], .35 + .65 * data.tint[p + c], .4);
        const u = R(), lum = (.2 + .16 * R() + 1.4 * Math.pow(u, 3.2) + .9 * data.lum[i]) * (data.heard && !data.heard[i] ? .45 : 1); star[b + 6] = colr[p]; star[b + 7] = colr[p + 1]; star[b + 8] = colr[p + 2]; star[b + 9] = lum;
        star[b + 10] = R() * TAU; star[b + 11] = R(); star[b + 12] = 1; star[b + 13] = 0; }
      // the glow: a few clouds for every group of songs, as bright as the group is dense, in the color its stars have together
      const puffs = [], PR = rng(n + 17), tot = Math.max(1, n), thin = clamp(.72 + n / 3000, .72, 1);   // a handful of songs is a thin veil, thousands a thick cloud
      for (let c = 0; c < L.k; c++) { const cnt = L.cnt[c]; if (!cnt) continue; const mine = []; for (let i = 0; i < n && mine.length < 4000; i++) if (L.cl[i] === c) mine.push(i);
        const col = [0, 0, 0]; let heat = 0; for (const i of mine) heat += data.heat[i] / mine.length; heatColor(clamp(.5 + (heat - .5) * 1.5 + (PR() - .5) * .16, 0, 1), col, 0, NEB); for (let q = 0; q < 3; q++) col[q] = mixN(col[q], accent[q], .08);
        const rad = L.cen[c * 4 + 3], m = clamp(Math.round(3 + Math.sqrt(cnt) * 1.6), 4, 22), dens = Math.min(1.05, Math.pow(cnt / tot * L.k, .5)) * thin * clamp(rad / 1.7, .32, 1);
        const sp = Math.max(rad, SPREAD), ang = PR() * TAU, ax = [Math.cos(ang), (PR() - .5) * .5, Math.sin(ang)], tight = clamp(1.7 - rad, .2, 1), R0 = rad * 3.4 + 1.2;   // a tight group gets its clouds laid along a line of its own: a wisp, not a ball
        for (const [along, size, a] of [[-1.25, .62, .6], [.15, .82, .7], [1.5, .5, .55]]) { const w = along * sp * tight * (.7 + PR() * .6); puffs.push(L.cen[c * 4] + ax[0] * w + gauss(PR) * sp * .3 * tight, L.cen[c * 4 + 1] + ax[1] * w + gauss(PR) * sp * .15 * tight, L.cen[c * 4 + 2] + ax[2] * w + gauss(PR) * sp * .3 * tight, R0 * size, col[0], col[1], col[2], .2 * dens * a); }
        for (let j = 0; j < m; j++) { const i = mine[Math.floor(PR() * mine.length)], r = rad * (.9 + PR() * 1.3) + .5, w = gauss(PR) * sp * .85 * tight * (rad < SPREAD ? 1 : .35); const hc = [0, 0, 0]; heatColor(clamp(.5 + (data.heat[i] - .5) * 1.5, 0, 1), hc, 0, NEB); puffs.push(L.pos[i * 3] + gauss(PR) * rad * .5 + ax[0] * w, L.pos[i * 3 + 1] + gauss(PR) * rad * .3 + ax[1] * w, L.pos[i * 3 + 2] + gauss(PR) * rad * .5 + ax[2] * w, r * (rad < SPREAD ? .75 + PR() * .7 : 1), mixN(col[0], hc[0], .5), mixN(col[1], hc[1], .5), mixN(col[2], hc[2], .5), (.66 + .5 * PR()) * dens * Math.pow(3.2 / m, .9)); } }
      // and a thin haze over the whole band, so the gaps between the groups are dark but not empty
      { let ex = 0, ez = 0; for (let i = 0; i < n; i++) { ex += L.pos[i * 3] ** 2; ez += L.pos[i * 3 + 2] ** 2; } ex = Math.sqrt(ex / tot) + 2; ez = Math.sqrt(ez / tot) + 2; for (let j = 0; j < 26; j++) puffs.push(gauss(PR) * ex * .9, gauss(PR) * .6, gauss(PR) * ez * .9, 4 + PR() * 5, .5 + accent[0] * .3, .55 + accent[1] * .3, .7 + accent[2] * .3, .055); const far = Float32Array.from({ length: n }, (_, i) => Math.max(Math.abs(L.pos[i * 3]), Math.abs(L.pos[i * 3 + 2]) * 1.5)).sort(); st.ext = Math.max(ex, ez, n ? far[Math.floor((n - 1) * .97)] * .8 : 0); let x0 = 0, x1 = 0, z0 = 0, z1 = 0; for (let i = 0; i < n; i++) { const x = L.pos[i * 3], z = L.pos[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } st.mid = [(x0 + x1) / 2, (z0 + z1) / 2]; st.ext = Math.max(st.ext, (x1 - x0) * .44); }
      // faint stars between the songs, so the space has depth when you fly
      const NF = Math.min(5000, 1800 + n), field = new Float32Array(NF * 14), FR = rng(n * 7 + 3);
      for (let j = 0; j < NF; j++) { const b = j * 14; let x, y, z; if (n && j % 4) { const i = Math.floor(FR() * n), rad = L.cen[L.cl[i] * 4 + 3] * 1.7 + 1.2; x = L.pos[i * 3] + gauss(FR) * rad; y = L.pos[i * 3 + 1] + gauss(FR) * rad * .6; z = L.pos[i * 3 + 2] + gauss(FR) * rad; } else { x = gauss(FR) * st.ext * 1.6; y = gauss(FR) * st.ext * .35; z = gauss(FR) * st.ext * 1.6; }
        field[b] = field[b + 3] = x; field[b + 1] = field[b + 4] = y; field[b + 2] = field[b + 5] = z; heatColor(.1 + FR() * .85, field, b + 6); field[b + 9] = .01 + .075 * Math.pow(FR(), 4); field[b + 10] = FR() * TAU; field[b + 11] = FR(); }
      for (const b of [starB, fxB, puffB, fieldB]) if (b) { gl.deleteBuffer(b); bufs.splice(bufs.indexOf(b), 1); } for (const v of [vStar, vPuff, vField]) if (v) gl.deleteVertexArray(v);
      fieldB = buf(field); nField = NF; vField = vao([quad, [0, 2, 0, 0]], [fieldB, [1, 3, 14, 0, 1], [2, 3, 14, 3, 1], [3, 4, 14, 6, 1], [4, 4, 14, 10, 1]]);
      starB = buf(star); fxB = buf(fx, gl.DYNAMIC_DRAW); puffB = buf(new Float32Array(puffs)); nPuff = puffs.length / 8;
      vStar = vao([quad, [0, 2, 0, 0]], [starB, [1, 3, 14, 0, 1], [2, 3, 14, 3, 1], [3, 4, 14, 6, 1], [4, 4, 14, 10, 1]]); vPuff = vao([quad, [0, 2, 0, 0]], [puffB, [1, 4, 8, 0, 1], [2, 4, 8, 4, 1]]);
      const sizes = new Float32Array(n); for (let i = 0; i < n; i++) sizes[i] = star[i * 14 + 9];
      S = { n, pos: L.pos, cl: L.cl, k: L.k, cen: L.cen, cnt: L.cnt, star, lum: sizes, col: colr, data, at: data.id ? new Map(Array.from(data.id, (v, i) => [v, i])) : null, scr: new Float32Array(n * 3) };
      st.lift = LIFT * clamp(1.15 - n / 400, 0, 1); st.fall = .0006 * (1 + Math.min(n, 12000) / 700); st.expo = 1.3 * clamp(1.24 - n / 9000, .8, 1.24); st.mixT = glide && old ? 0 : 1; st.mixAt = performance.now(); if (st.found) find(st.foundIds, true); name(); thread(st.pastIds || [], st.aheadIds || []);
      if (!old) { const c = home(); cam.tp = c.p; cam.tyaw = c.yaw; cam.tpitch = c.pitch; if (calm) { cam.p = c.p.slice(); cam.yaw = c.yaw; cam.pitch = c.pitch; } else { cam.p = [c.p[0] * 1.9, c.p[1] * 1.9 + 10, c.p[2] * 1.9 + 16]; cam.yaw = c.yaw; cam.pitch = c.pitch - .22; cam.rate = .75; } }
    }
    const away = () => { let b = 1e9; for (let c = 0; c < S.k; c++) if (S.cnt[c]) b = Math.min(b, Math.hypot(cam.p[0] - S.cen[c * 4], cam.p[1] - S.cen[c * 4 + 1], cam.p[2] - S.cen[c * 4 + 2])); return b; };   // how far the nearest group of songs is
    // the view of everything: from outside the band, a little above it
    const home = () => { const d = (st.ext || 9) * 1.36 + 4.5, m = st.mid || [0, 0]; return { p: [m[0], d * .24, m[1] * .5 + d], yaw: 0, pitch: -.22 }; };
    /* Names over the groups: the artist most of a group's songs are by (or the playlist, when no artist stands out). */
    function name() {
      labels.textContent = ''; st.names = []; if (!S || !S.data.group) return; const seen = new Set(), by = [];
      for (let c = 0; c < S.k; c++) { if (S.cnt[c] < 2) continue; const count = new Map(), fold = new Map(); for (let i = 0; i < S.n; i++) if (S.cl[i] === c) { count.set(S.data.group[i], (count.get(S.data.group[i]) || 0) + 1); if (S.data.folder) fold.set(S.data.folder[i], (fold.get(S.data.folder[i]) || 0) + 1); }
        const top = [...count].sort((a, b) => b[1] - a[1])[0], ft = [...fold].sort((a, b) => b[1] - a[1])[0]; let text = top && top[1] >= Math.max(2, S.cnt[c] * .3) ? S.data.groupName[top[0]] : ft && ft[1] >= S.cnt[c] * .5 ? S.data.folderName[ft[0]] : top && top[1] >= 2 ? S.data.groupName[top[0]] : ''; if (text) by.push([S.cnt[c], c, text]); }
      for (const [, c, text] of by.sort((a, b) => b[0] - a[0])) { if (seen.has(text) || st.names.length >= 18) continue; seen.add(text); const el = document.createElement('span'); el.textContent = text; labels.append(el); st.names.push({ el, p: [S.cen[c * 4], S.cen[c * 4 + 1] + S.cen[c * 4 + 3] * .55 + .5, S.cen[c * 4 + 2]], o: -1 }); }
    }
    /* The thread through the stars, bent softly from one to the next. */
    function thread(past, ahead) {
      st.pastIds = past; st.aheadIds = ahead; if (!S) return; const rows = [], pt = i => [S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]];
      const run = (ids, fade) => { const pts = ids.filter(i => i >= 0 && i < S.n).map(pt); if (pts.length < 2) return 0; let u = 0, made = 0; const N = pts.length - 1;
        for (let k = 0; k < N; k++) { const p0 = pts[Math.max(0, k - 1)], p1 = pts[k], p2 = pts[k + 1], p3 = pts[Math.min(N, k + 2)]; let prev = p1;
          for (let s = 1; s <= 14; s++) { const x = s / 14, x2 = x * x, x3 = x2 * x, h1 = 2 * x3 - 3 * x2 + 1, h2 = x3 - 2 * x2 + x, h3 = -2 * x3 + 3 * x2, h4 = x3 - x2, q = [0, 1, 2].map(c => h1 * p1[c] + h2 * .28 * (p2[c] - p0[c]) + h3 * p2[c] + h4 * .28 * (p3[c] - p1[c])); const len = Math.hypot(q[0] - prev[0], q[1] - prev[1], q[2] - prev[2]);
            const a0 = fade((k + (s - 1) / 14) / N), a1 = fade((k + x) / N); rows.push(prev[0], prev[1], prev[2], u, q[0], q[1], q[2], u + len, a0, a1); u += len; prev = q; made++; } } return made; };
      nPast = run(past, x => .41 * Math.pow(x, 2.2)); /* the oldest end fades to nothing */ nAhead = run(ahead, x => .34 * (1 - x) * (1 - x) + .05);
      if (lineB) { gl.deleteBuffer(lineB); bufs.splice(bufs.indexOf(lineB), 1); gl.deleteVertexArray(vLine); } lineB = buf(new Float32Array(rows.length ? rows : 10)); vLine = vao([seg, [0, 2, 0, 0]], [lineB, [1, 4, 10, 0, 1], [2, 4, 10, 4, 1], [3, 2, 10, 8, 1]]);
    }
    function find(ids, quiet) { st.foundIds = ids; st.found = ids ? new Set(ids) : null; if (!S) return; const fx = new Float32Array(S.n * 4); if (st.found) for (const i of st.found) if (i < S.n) fx[i * 4] = 1; const star = S.star; for (let i = 0; i < S.n; i++) star[i * 14 + 12] = fx[i * 4]; gl.bindBuffer(gl.ARRAY_BUFFER, starB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, star); if (!quiet) st.flareAt = st.t; }
    // glide to a star: stop a little in front of it, on the line you were already looking along
    function go(i, slow) {
      if (!S || i < 0 || i >= S.n) return; const s = posOf(i, [0, 0, 0]), d = [s[0] - cam.p[0], s[1] - cam.p[1], s[2] - cam.p[2]], l = Math.hypot(...d) || 1, back = clamp(l * .35, 2.6, 4.2), f = bas.f, w = l < 1 ? 1 : .35;
      const dir = [d[0] / l * (1 - w) + f[0] * w, d[1] / l * (1 - w) + f[1] * w * .5 - .12, d[2] / l * (1 - w) + f[2] * w], dl = Math.hypot(...dir) || 1;
      cam.tp = [s[0] - dir[0] / dl * back, s[1] - dir[1] / dl * back, s[2] - dir[2] / dl * back]; look(s, cam.tp); cam.rate = calm ? 30 : slow ? .9 : 2.2; st.anchor = s; st.tour = 0;
    }
    const look = (s, from) => { const d = [s[0] - from[0], s[1] - from[1], s[2] - from[2]]; cam.tyaw = Math.atan2(d[0], -d[2]); cam.tpitch = clamp(Math.atan2(d[1], Math.hypot(d[0], d[2])), -1.45, 1.45); };
    function now(i, jump) { const was = st.now; st.now = i; if (i >= 0 && S && i < S.n && (was !== i || jump) && !st.down) { go(i, !jump); st.idle = Math.min(st.idle, performance.now() - 2000); } }
    const touched = () => { st.idle = performance.now(); if (st.drift) { st.drift = false; if (o.drifting) o.drifting(false); } cam.rate = 9; };
    function drift(v) { st.drift = v; if (v) { st.orbit = Math.atan2(cam.p[0] - st.anchor[0], cam.p[2] - st.anchor[2]); st.tour = st.t; } else st.idle = performance.now(); if (o.drifting) o.drifting(v); }

    // which star is under a point of the window
    function pick(x, y) { if (!S) return -1; let best = -1, bd = 1e9; const scr = S.scr; for (let i = 0; i < S.n; i++) { const z = scr[i * 3 + 2]; if (z <= 0) continue; const dx = scr[i * 3] - x, dy = scr[i * 3 + 1] - y, d = dx * dx + dy * dy, reach = clamp(z, 9, 26); if (d < reach * reach) { const sc = d / (reach * reach) - z * .02; if (sc < bd) { bd = sc; best = i; } } } return best; }
    function show(i, x, y) {
      if (i < 0) { card.hidden = true; ring.hidden = true; cv.style.cursor = st.down ? 'grabbing' : 'grab'; return; } cv.style.cursor = 'pointer';
      if (card.dataset.i !== String(i)) { card.dataset.i = i; card.innerHTML = o.card(i); } card.hidden = false; ring.hidden = false;
      const cw = card.offsetWidth, ch = card.offsetHeight; card.style.transform = `translate(${Math.round(clamp(x + 22, 8, st.cw - cw - 8))}px,${Math.round(clamp(y + 18 + ch > st.ch - 8 ? y - ch - 18 : y + 18, 8, st.ch - ch - 8))}px)`; ring.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
    const at = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    on(cv, 'pointerdown', e => { if (e.button) return; const [x, y] = at(e); st.down = { x, y, yaw: cam.tyaw, pitch: cam.tpitch, moved: 0, t: performance.now(), id: e.pointerId }; cv.setPointerCapture(e.pointerId); touched(); cam.tp = cam.p.slice(); cv.style.cursor = 'grabbing'; });
    on(cv, 'pointermove', e => { const [x, y] = at(e); st.mx = x; st.my = y; const d = st.down; if (d) { const dx = x - d.x, dy = y - d.y; d.moved = Math.max(d.moved, Math.hypot(dx, dy)); if (d.moved > 4) { const k = 2 * Math.tan(FOV / 2) / st.ch; cam.tyaw = d.yaw - dx * k; cam.tpitch = clamp(d.pitch + dy * k, -1.45, 1.45); cam.rate = 16; st.idle = performance.now(); show(-1); st.hover = -1; } return; } st.focus = -1; st.hover = pick(x, y); });
    on(cv, 'pointerup', e => { const d = st.down; st.down = null; if (!d) return; cv.style.cursor = 'grab'; if (d.moved <= 4 && performance.now() - d.t < 600) { const [x, y] = at(e), i = pick(x, y); if (i >= 0) o.play(i); else { const t = performance.now(), twice = st.tap && t - st.tap[0] < 450 && Math.hypot(x - st.tap[1], y - st.tap[2]) < 10; st.tap = twice ? null : [t, x, y]; if (twice) drift(true); } } });
    on(cv, 'pointercancel', () => { st.down = null; }); on(cv, 'pointerleave', () => { if (!st.down) { st.hover = -1; st.mx = -1; } });
    on(cv, 'wheel', e => { e.preventDefault(); touched(); const [x, y] = at(e), t = Math.tan(FOV / 2), nx = (x / st.cw * 2 - 1) * t * st.cw / st.ch, ny = (1 - y / st.ch * 2) * t, d = [bas.r[0] * nx + bas.u[0] * ny + bas.f[0], bas.r[1] * nx + bas.u[1] * ny + bas.f[1], bas.r[2] * nx + bas.u[2] * ny + bas.f[2]], l = Math.hypot(...d);
      let nearest = 30; if (S) for (let i = 0; i < S.n; i += Math.max(1, S.n >> 9)) { const q = S.scr[i * 3 + 2] > 0 ? Math.hypot(S.pos[i * 3] - cam.p[0], S.pos[i * 3 + 1] - cam.p[1], S.pos[i * 3 + 2] - cam.p[2]) : 99; if (q < nearest) nearest = q; }
      const stepLen = -clamp(e.deltaY, -240, 240) / 100 * clamp(nearest * .42, .7, 7); for (let c = 0; c < 3; c++) cam.tp[c] = clamp(cam.tp[c] + d[c] / l * stepLen, -90, 90); cam.rate = 6; }, { passive: false });
    // the keyboard: arrows turn, W and S fly, comma and period walk from star to star, Enter plays
    const held = new Set();
    function step(dir) { if (!S || !S.n) return; const list = []; for (let i = 0; i < S.n; i++) { const z = S.scr[i * 3 + 2]; if (z <= 0) continue; const dx = S.scr[i * 3] - st.cw / 2, dy = S.scr[i * 3 + 1] - st.ch / 2; if (Math.abs(dx) < st.cw / 2 && Math.abs(dy) < st.ch / 2) list.push([dx * dx + dy * dy - z * 40, i]); }
      list.sort((a, b) => a[0] - b[0]); const near = list.slice(0, 24).map(x => x[1]); if (!near.length) return; if (!st.ring || !st.ring.includes(st.focus)) st.ring = near; const k = st.ring.indexOf(st.focus); st.focus = st.ring[(k + dir + st.ring.length) % st.ring.length]; st.hover = -1; touched(); look(posOf(st.focus, [0, 0, 0]), cam.p); cam.tp = cam.p.slice(); cam.rate = calm ? 30 : 5; o.say(o.name(st.focus)); }
    function key(e) {
      if (e.ctrlKey || e.altKey || e.metaKey) return false; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === '.' || k === ',') { step(k === '.' ? 1 : -1); return true; }
      if (k === 'Enter') { const i = st.focus >= 0 ? st.focus : st.hover; if (i >= 0) { o.play(i); return true; } return false; }
      if (k === 'Home') { touched(); if (st.now >= 0) go(st.now); else { const c = home(); cam.tp = c.p; cam.tyaw = c.yaw; cam.tpitch = c.pitch; cam.rate = calm ? 30 : 1.6; } return true; }
      if (k === 'd') { drift(!st.drift); return true; }
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'w', 's', 'PageUp', 'PageDown'].includes(k)) { held.add(k); touched(); st.focus = -1; return true; }
      return false;
    }
    on(box, 'keyup', e => { held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); }); on(window, 'blur', () => held.clear());
    on(window, 'resize', size);

    function frame(t) {
      if (st.dead) return; st.raf = requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (t - (st.last || t)) / 1000)); st.last = t; st.t += dt; st.frames++; size(); if (!S) return;
      if (st.mixT < 1) st.mixT = calm ? 1 : Math.min(1, (t - st.mixAt) / 2600);
      // held keys, then the slow journey when nobody has touched it for a minute
      if (held.size) { const turn = 1.1 * dt, fly = clamp((st.ext || 9) * .5, 3, 9) * dt; if (held.has('ArrowLeft')) cam.tyaw -= turn; if (held.has('ArrowRight')) cam.tyaw += turn; if (held.has('ArrowUp')) cam.tpitch = Math.min(1.45, cam.tpitch + turn); if (held.has('ArrowDown')) cam.tpitch = Math.max(-1.45, cam.tpitch - turn);
        const f = (held.has('w') || held.has('PageUp') ? 1 : 0) - (held.has('s') || held.has('PageDown') ? 1 : 0); if (f) for (let c = 0; c < 3; c++) cam.tp[c] = clamp(cam.tp[c] + bas.f[c] * fly * f, -90, 90); cam.rate = 8; st.idle = t; }
      if (!calm && !st.drift && !st.down && t - st.idle > 60000) drift(true);
      if (st.drift && !calm) { if (st.now < 0 && st.t - st.tour > 26 && S.k) { st.tour = st.t; const c = Math.floor(st.t * 7.3) % S.k; st.anchor = [S.cen[c * 4], S.cen[c * 4 + 1], S.cen[c * 4 + 2]]; } else if (st.now >= 0) posOf(st.now, st.anchor);
        st.orbit += dt * .045; const rad = 5.2 + 1.8 * Math.sin(st.t * .05), a = st.anchor; cam.tp = [a[0] + Math.sin(st.orbit) * rad, a[1] + 1.1 + .7 * Math.sin(st.t * .037), a[2] + Math.cos(st.orbit) * rad]; look(a, cam.tp); cam.rate = .45; }
      const k = 1 - Math.exp(-dt * cam.rate); for (let c = 0; c < 3; c++) cam.p[c] += (cam.tp[c] - cam.p[c]) * k; let dy = cam.tyaw - cam.yaw; dy -= Math.round(dy / TAU) * TAU; cam.yaw += dy * k; cam.tyaw = cam.yaw + dy * (1 - k); cam.pitch += (cam.tpitch - cam.pitch) * k;
      // the camera
      const cp = Math.cos(cam.pitch), f = bas.f = [Math.sin(cam.yaw) * cp, Math.sin(cam.pitch), -Math.cos(cam.yaw) * cp], r = bas.r = [Math.cos(cam.yaw), 0, Math.sin(cam.yaw)], u = bas.u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
      const th = Math.tan(FOV / 2), asp = W / H, nearZ = .05, farZ = 400, A = 1 / (th * asp), B = 1 / th, Cc = -(farZ + nearZ) / (farZ - nearZ), Dd = -2 * farZ * nearZ / (farZ - nearZ), e = cam.p, tx = -(r[0] * e[0] + r[1] * e[1] + r[2] * e[2]), ty = -(u[0] * e[0] + u[1] * e[1] + u[2] * e[2]), tz = f[0] * e[0] + f[1] * e[1] + f[2] * e[2];
      vpM.set([A * r[0], B * u[0], -Cc * f[0], f[0], A * r[1], B * u[1], -Cc * f[1], f[1], A * r[2], B * u[2], -Cc * f[2], f[2], A * tx, B * ty, Cc * tz + Dd, -tz]);
      rotM.set([A * r[0], B * u[0], 0, f[0], A * r[1], B * u[1], 0, f[1], A * r[2], B * u[2], 0, f[2], 0, 0, 0, 0]);
      // where every star is on the window (for the mouse, the names and the ring)
      { const scr = S.scr, pos = S.pos, hw = st.cw / 2, hh = st.ch / 2, m = st.mixT, sb = S.star, moving = m < 1, e2 = m * m * (3 - 2 * m); for (let i = 0; i < S.n; i++) { let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (moving) { const b = i * 14; x = sb[b] + (x - sb[b]) * e2; y = sb[b + 1] + (y - sb[b + 1]) * e2; z = sb[b + 2] + (z - sb[b + 2]) * e2; }
        const w = vpM[3] * x + vpM[7] * y + vpM[11] * z + vpM[15]; if (w < .1) { scr[i * 3 + 2] = 0; continue; } scr[i * 3] = hw + (vpM[0] * x + vpM[4] * y + vpM[8] * z + vpM[12]) / w * hw; scr[i * 3 + 1] = hh - (vpM[1] * x + vpM[5] * y + vpM[9] * z + vpM[13]) / w * hh; scr[i * 3 + 2] = Math.sqrt(S.lum[i] / (w * w * st.fall + .053)) + .01; } }
      // the beat of the playing song
      const bs = o.beat ? o.beat(t, dt * 1000) : null; let pulse = 0; if (bs && bs.playing) pulse = bs.synced ? Math.max(bs.kick || 0, .55 * (bs.snare || 0), bs.drop || 0) : (bs.pulse || 0); else if (st.now >= 0 && !calm) pulse = .12 + .1 * Math.sin(st.t * 1.6); if (calm) pulse *= .35; st.pulse += (pulse - st.pulse) * (pulse > st.pulse ? .7 : 1 - Math.exp(-dt * 9));
      const np = st.now >= 0 && st.now < S.n ? [S.scr[st.now * 3 + 2] >= 0 ? 0 : 0, 0, 0] : null, nw = [0, 0, 0]; if (np) { const b = st.now * 14, m = st.mixT, e2 = m * m * (3 - 2 * m); for (let c = 0; c < 3; c++) nw[c] = S.star[b + c] + (S.star[b + 3 + c] - S.star[b + c]) * e2; }
      // 1. the glow, small
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, glowTex, 0); gl.viewport(0, 0, GW, GH); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(P.puff.p); gl.uniformMatrix4fv(P.puff.u.vp, false, vpM); gl.uniform3fv(P.puff.u.cam, cam.p); gl.uniform2f(P.puff.u.res, GW, GH); gl.uniform1f(P.puff.u.foc, GH / 2 / th); gl.bindVertexArray(vPuff); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nPuff);
      if (np) { const c = S.col, b = st.now * 3; gl.bindBuffer(gl.ARRAY_BUFFER, nowB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([nw[0], nw[1], nw[2], 2.6 + st.pulse * .9, c[b], c[b + 1], c[b + 2], .1 + st.pulse * .5])); gl.bindVertexArray(vNow); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); }
      // 2. the picture (a small library seen from far away would be a faint smudge: its glow is lifted there)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.useProgram(P.sky.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glowTex); gl.uniform1i(P.sky.u.dust, 0); gl.uniform1i(P.sky.u.glow, 1);
      gl.uniform3fv(P.sky.u.R, r); gl.uniform3fv(P.sky.u.U, u); gl.uniform3fv(P.sky.u.F, f); gl.uniform3fv(P.sky.u.accent, accent); gl.uniform3f(P.sky.u.deep, .012, .016, .034); gl.uniform2f(P.sky.u.tanH, th * asp, th); gl.uniform1f(P.sky.u.t, st.t); gl.uniform1f(P.sky.u.expo, st.expo); gl.uniform1f(P.sky.u.gain, st.gain = 1 + (st.lift || 0) * clamp((away() - 6) / 8, 0, 1)); gl.bindVertexArray(vFull); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // 3. far stars, the thread, the songs
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.far.p); gl.uniformMatrix4fv(P.far.u.rot, false, rotM); gl.uniform1f(P.far.u.t, st.t); gl.uniform1f(P.far.u.dpr, dpr); gl.uniform1f(P.far.u.tw, calm ? 0 : 1); gl.bindVertexArray(vFar); gl.drawArrays(gl.POINTS, 0, FAR);
      if (nPast + nAhead) { gl.useProgram(P.line.p); gl.uniformMatrix4fv(P.line.u.vp, false, vpM); gl.uniform2f(P.line.u.res, W / 2, H / 2); gl.uniform1f(P.line.u.w, 1.25 * dpr); gl.bindVertexArray(vLine);
        if (nPast) { gl.uniform3f(P.line.u.tint, 1, .9, .74); gl.uniform1f(P.line.u.dash, 0); gl.uniform1f(P.line.u.t, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nPast); }
        if (nAhead) { gl.uniform3f(P.line.u.tint, .55 + accent[0] * .45, .55 + accent[1] * .45, .55 + accent[2] * .45); gl.uniform1f(P.line.u.dash, .3); gl.uniform1f(P.line.u.t, calm ? 0 : st.t * .35); gl.bindBuffer(gl.ARRAY_BUFFER, lineB); for (const [loc, sz, o2] of [[1, 4, 0], [2, 4, 4], [3, 2, 8]]) gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 40, nPast * 40 + o2 * 4); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nAhead); for (const [loc, sz, o2] of [[1, 4, 0], [2, 4, 4], [3, 2, 8]]) gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 40, o2 * 4); } }
      const U = P.star.u; gl.useProgram(P.star.p); gl.uniformMatrix4fv(U.vp, false, vpM); gl.uniform3fv(U.cam, cam.p); gl.uniform2f(U.res, W, H); gl.uniform4f(U.now, nw[0], nw[1], nw[2], np ? st.pulse : 0); gl.uniform1f(U.t, st.t); gl.uniform1f(U.mixT, st.mixT * st.mixT * (3 - 2 * st.mixT)); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.tw, calm ? 0 : 1); gl.uniform1f(U.flareT, st.t - st.flareAt); gl.uniform1f(U.search, st.found ? 1 : 0); gl.uniform1f(U.only, 0); gl.uniform1f(U.fall, st.fall);
      gl.bindVertexArray(vField); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nField); gl.bindVertexArray(vStar); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.n); gl.bindVertexArray(null);
      // names, fading with distance; the card and the ring of the star under the mouse (or the one Tab stands on)
      const taken = []; for (const L of st.names) { const p = L.p, w = vpM[3] * p[0] + vpM[7] * p[1] + vpM[11] * p[2] + vpM[15]; let op = 0, x = 0, y = 0; if (w > .5) { x = st.cw / 2 + (vpM[0] * p[0] + vpM[4] * p[1] + vpM[8] * p[2] + vpM[12]) / w * st.cw / 2; y = st.ch / 2 - (vpM[1] * p[0] + vpM[5] * p[1] + vpM[9] * p[2] + vpM[13]) / w * st.ch / 2; op = clamp((w - 2) / 3, 0, 1) * clamp((70 - w) / 40, 0, 1) * (st.found ? .35 : 1); if (x < 110 || x > st.cw - 110 || y < 70 || y > st.ch - 90 || taken.some(q => Math.abs(q[0] - x) < 130 && Math.abs(q[1] - y) < 26)) op = 0; else if (op > .02) taken.push([x, y]); }
        const oq = Math.round(op * 20) / 20; if (oq !== L.o) { L.o = oq; L.el.style.opacity = oq; } if (oq) L.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; }
      if (!st.down && st.mx >= 0 && st.focus < 0 && (st.frames & 3) === 0) st.hover = pick(st.mx, st.my);
      const sh = st.focus >= 0 ? st.focus : st.hover; if (sh >= 0 && sh < S.n && S.scr[sh * 3 + 2] > 0) show(sh, S.scr[sh * 3], S.scr[sh * 3 + 1]); else show(-1);
    }
    size(); cv.style.cursor = 'grab'; st.raf = requestAnimationFrame(frame);
    return {
      set, now, thread, find, go, drift, key, point(i) { st.focus = S && i >= 0 && i < S.n ? i : -1; st.hover = -1; st.ring = null; },   // the star the card stands on until the mouse moves: Enter plays it
      home() { touched(); const c = home(); cam.tp = c.p; cam.tyaw = c.yaw; cam.tpitch = c.pitch; cam.rate = calm ? 30 : 1.6; },
      heard() { /* the page calls set again when it is time */ },
      state: () => ({ frames: st.frames, n: S ? S.n : 0, groups: S ? S.k : 0, puffs: nPuff, names: st.names.length, cam: cam.p.map(v => +v.toFixed(2)), drift: st.drift, now: st.now, hover: st.hover, focus: st.focus, past: nPast, ahead: nAhead, gain: st.gain, away: S ? away() : 0, ext: st.ext, W, H, gpu: (() => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })() }),
      where: i => S && i >= 0 && i < S.n && S.scr[i * 3 + 2] > 0 ? [S.scr[i * 3], S.scr[i * 3 + 1]] : null,
      destroy() { st.dead = true; cancelAnimationFrame(st.raf); for (const f of off) f(); held.clear(); for (const b of bufs) gl.deleteBuffer(b); for (const k in P) gl.deleteProgram(P[k].p); gl.deleteTexture(cube); gl.deleteTexture(glowTex); gl.deleteFramebuffer(fb); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.width = cv.height = 1; cv.remove(); labels.textContent = ''; card.hidden = true; ring.hidden = true; card.innerHTML = ''; delete card.dataset.i; S = null; },
    };
  }
  return { create, layout };
})();
