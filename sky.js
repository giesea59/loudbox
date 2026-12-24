/* sky.js: the library as a night sky you fly through (loaded by index.html when the sky is opened, see "songs like this, and the sky").
   Every song is a star. Songs that sound alike stand close together, so the music forms clusters, bands and dark gaps; the glow and
   the dust between them are made from how dense the music is there. Round the music stand a sun, six planets, two moons and another
   galaxy, the same for everybody. Nothing here knows the player: index.html hands over the songs as numbers and gets told which star was picked.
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
  const RAMP = [[1, .56, .34], [1, .76, .52], [1, .9, .76], [1, .97, .93], [.86, .91, 1], [.68, .79, 1], [.58, .7, 1]];
  function heatColor(h, out, o, T = RAMP) { const x = clamp(h, 0, 1) * (T.length - 1), i = Math.min(T.length - 2, Math.floor(x)), f = x - i; for (let c = 0; c < 3; c++) out[o + c] = mixN(T[i][c], T[i + 1][c], f); }

  const NOISE = `float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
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
precision highp float; in vec2 v; uniform samplerCube dust; uniform sampler2D glow; uniform vec3 R,U,F,accent,deep,bandC,near; uniform vec2 tanH; uniform float expo,gain; out vec4 o;
float puff(vec3 d,vec3 at,float k){return exp((dot(d,at)-1.)*k);}
void main(){vec3 d=normalize(R*v.x*tanH.x+U*v.y*tanH.y+F);vec4 n=texture(dust,d),m=texture(dust,(d+near).zxy);vec3 g=texture(glow,v*.5+.5).rgb*gain;
g*=1.75/pow(1.+.95*max(g.r,max(g.g,g.b)),.9);float l=dot(g,vec3(.3,.5,.2));float cloud=smoothstep(.36,.80,n.r);float lane=smoothstep(.62,.9,n.g)*smoothstep(.3,.62,n.a);
float wisp=smoothstep(.36,.76,n.b);vec3 c=g*(.10+.98*cloud*cloud+.42*n.b*cloud)*(.42+.88*wisp);c*=mix(1.,.16,lane);
c+=accent*l*l*smoothstep(.45,.8,n.b)*.16;c+=g.bgr*l*.25*smoothstep(.5,.85,n.a)*cloud;
/* nearer dust in front of the glow: dark, with a lit edge. It slides past the clouds behind it when you fly */
float fd=m.r+.30*m.b,f0=smoothstep(.62,.86,fd),rim=smoothstep(.50,.64,fd)*(1.-f0);c=c*(1.-.72*f0)+g*rim*(.16+.5*m.b)*(.4+cloud);
/* the band the music lies in goes all the way round: starlight, and dust before it */
float band=exp(-d.y*d.y/.05),wide=exp(-d.y*d.y/.4);c+=(mix(vec3(.085,.082,.1),bandC*.15,.6)*(.2+1.6*n.r*n.a)+vec3(.085,.055,.062)*n.b*n.b*n.r)*band*(1.-.9*lane)*(1.-.65*f0)*1.25+bandC*.055*wide*n.a;
/* three clouds that have nothing to do with the music, off to the sides and behind you */
vec3 z=(vec3(.80,.22,.38)*puff(d,vec3(.862,-.05,.505),9.)+vec3(.20,.38,.86)*puff(d,vec3(-.905,.18,.385),7.)+vec3(.46,.24,.72)*puff(d,vec3(.10,.10,.99),6.));c+=z*(.05+.95*cloud*cloud*(.35+wisp))*(1.-.75*max(lane,f0))*.36;
c+=deep*(.5+.9*n.a*n.r)+deep*l*2.;
float top=max(c.r,max(c.g,c.b))+1e-5;float tm=1.-exp(-top*expo);c=c/top*tm;c=mix(c,vec3(tm),smoothstep(.86,1.,tm)*.3);c=mix(c,c*c*(3.-2.*c),.35);o=vec4(c*(1.-.22*dot(v,v)),1.);}`,
    // clouds are soft: they're worked out on a smaller canvas and spread over the window, with a grain finer than a step of color, so that dark slopes have no stripes
    spreadF: `#version 300 es
precision highp float; in vec2 v; uniform sampler2D pic; uniform float t; out vec4 o;
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){o=vec4(texture(pic,v*.5+.5).rgb+(hash(gl_FragCoord.xy+fract(t)*61.)-.5)/255.,1.);}`,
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
uniform mat4 vp; uniform vec3 cam; uniform vec2 res; uniform vec4 now; uniform float t,mixT,dpr,tw,flareT,search,fall; uniform vec4 bod[8];
out vec2 uv; out vec4 col; out float spike;
void main(){vec3 p=mix(p0,p1,mixT);vec4 h=vp*vec4(p,1.);float d=distance(p,cam);float lum=c.a;
float nd=distance(p,now.xyz);float near=exp(-nd*nd/7.);float me=step(nd,.001);lum*=1.+now.w*(near*1.5+me*3.)+me*5.;
float m=e.z;lum*=mix(1.,mix(.1,2.2+3.*exp(-flareT*2.5)+.35*sin(t*5.+e.x),m),search);
float k=1.+tw*(.16*sin(t*(3.1+e.y*3.)+e.x)*sin(t*(1.3+e.y)+e.x*1.7)+.07*sin(t*(7.+e.y*4.)+e.x*2.3));
float flux=lum*k/(d*d*fall+.053);float s=sqrt(flux)*dpr;s=mix(s,max(s,2.7*dpr)*(1.+.9*exp(-flareT*2.2)),m*search);float core=clamp(s,.0,26.*dpr);
float half_=max(core*9.,4.*dpr);float fade=smoothstep(.12,.7,d)*min(1.,s*s/(.2*dpr*dpr));
{vec3 dr=(p-cam)/max(d,.001);for(int i=0;i<8;i++){vec3 oc=bod[i].xyz-cam;float g=dot(oc,dr);if(g>0.&&g<d)fade*=smoothstep(bod[i].w*.985,bod[i].w*1.01,length(oc-dr*g));}}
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
    /* the planets. What a planet looks like is worked out once, when the sky opens, and painted on the inside of two cubes: skin (rgb the ground's color,
       a a mark: land, water and towns, or how hot it is) and form (rgb which way the ground slopes, a clouds). So a picture only has to look it up. */
    skinF: `#version 300 es
precision highp float; precision highp int; in vec2 v; uniform mat3 face; uniform int kind; uniform float seed,strong; uniform vec3 c1,c2,c3,c4; layout(location=0) out vec4 skin; layout(location=1) out vec4 form; ${NOISE}
float sat(float x){return clamp(x,0.,1.);}
float ridge(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){float n=1.-abs(2.*vn(p)-1.);s+=a*n*n;p=p*2.07+vec3(3.1,1.7,8.3);a*=.5;}return s;}
vec3 bend(vec3 p,float k){return p+k*(vec3(fbm(p+11.3),fbm(p+27.9),fbm(p+43.1))-.5);}
vec3 roll(vec3 p,vec3 c,float a){return p*cos(a)+cross(c,p)*sin(a)+c*dot(c,p)*(1.-cos(a));}
// craters about 1/s wide: x how high the ground is, y how much bright dust a young one threw out
vec2 pits(vec3 d,float s,float many){vec3 q=d*s,g=floor(q);vec2 o=vec2(0.);for(int i=0;i<27;i++){vec3 e=g+vec3(i%3,(i/3)%3,i/9)-1.;float h=h3(e+seed);if(h>many)continue;vec3 k=e+vec3(h3(e+3.1),h3(e+7.7),h3(e+5.3));if(abs(length(k)-s)>.5)continue;k=normalize(k)*s;float z=h3(e+9.2),R=.12+.34*z*z,x=distance(q,k)/R;if(x>4.)continue;
float w=x+.10*(vn(q*5./R*.3)-.5);o.x+=R*(x<1.?max(-.62,(w*w-1.)*1.05)+.30*exp(-pow((w-1.)*5.,2.)):.30*exp(-(w-1.)*3.2));if(h<many*.12){vec3 r=normalize(q-k+1e-4);o.y+=smoothstep(4.,.6,x)*(.25+.9*smoothstep(.45,.8,vn(r*7.+e)));}}return o;}
void main(){vec3 d=normalize(face*vec3(v,1.)),P=d*1.7+seed*3.1;float h=.5,mark=0.,cl=0.;vec3 c;
if(kind==0){/* a moon: bright, old highlands full of craters, and dark plains of cold lava */float sea=smoothstep(.47,.60,fbm(bend(P*.9,.9)));vec2 a=pits(d,2.6,.5),b=pits(d+.3,5.7,.6),e=pits(d,12.,.6),f=pits(d+.7,25.,.6),k=pits(d,51.,.7);float keep=mix(1.,.30,sea);h=.5+.20*(1.-.5*sea)*(fbm(P*3.)-.5)+a.x*.30*mix(1.,.6,sea)+b.x*.20*keep+e.x*.105*keep+f.x*.055*mix(1.,.6,sea)+k.x*.034;
 c=mix(mix(c1,c2,fbm(P*2.3)),c3,sea*.85);c*=.74+.52*fbm(d*17.+seed);c+=c2*(a.y*.5+b.y*.45+e.y*.22)*.55;}
else if(kind==1){/* a world of gas: belts that race past each other and tear at their edges, and storms */vec3 q=d;float eye=0.,ring=0.;for(int i=0;i<7;i++){float f=float(i),big=i==0?.30:.045+.055*h3(vec3(f,seed,2.));float la=i==0?-.36:(h3(vec3(f,seed,5.))-.5)*1.5,lo=i==0?1.1:6.283*h3(vec3(f,seed,9.));vec3 k=vec3(cos(la)*cos(lo),sin(la),cos(la)*sin(lo)),to=(d-k)*vec3(1.,1.75,1.);float x=length(to)/big;float w=exp(-x*x*1.3);q=roll(q,k,(i%2==0?4.6:-3.8)*w);eye+=exp(-x*x*3.2)*(i==0?1.:.75);ring+=exp(-pow((x-1.)*4.,2.))*.5;}
 float a=.085,z=2.6;for(int i=0;i<7;i++){vec3 n=vec3(vn(q*z*vec3(1.,2.4,1.)+seed+7.),vn(q*z*vec3(1.,2.0,1.)+seed+31.),vn(q*z*vec3(1.,2.4,1.)+seed+53.))-.5;q+=a*n*vec3(2.2,.62,2.2);a*=.63;z*=1.95;}
 float y=q.y,b=vn(vec3(seed,y*4.4,1.5)),b2=vn(vec3(seed+9.,y*11.,2.5)),b3=vn(vec3(seed+4.,y*27.,3.5)),fine=fbm(vec3(q.x*3.,y*34.,q.z*3.)+seed),m=b*.55+b2*.31+b3*.14;
 c=mix(c1,c2,smoothstep(.28,.46,m));c=mix(c,c3,smoothstep(.45,.60,m));c=mix(c,c4,smoothstep(.55,.78,b2*.7+b3*.3)*.60);c*=.72+.56*fine;c=mix(c,mix(c3,c4,.35)*(.8+.4*fine),sat(eye)*.72);c*=1.-.35*sat(ring)*(1.-sat(eye));c=mix(c,c1*(.8+.5*fine),smoothstep(.70,.98,abs(d.y+.05*(fbm(P*3.)-.5)))*.8);c=mix(mix(c1,c2,smoothstep(-.9,.9,d.y+.5*(m-.5))),c,strong);}
else if(kind==2){/* a living world: mountains, coasts, ice, clouds in whirls, and somebody lives there */vec3 q=bend(P*1.05,1.05);float land=fbm(q)+.10*(fbm(P*6.)-.5),mt=ridge(P*2.6)*smoothstep(.52,.66,land);float lv=.522;h=.41+max(0.,land-lv)*.62+mt*.17;float on=smoothstep(lv-.0055,lv+.0055,land),la=abs(d.y)+.09*(fbm(P*3.)-.5),wet=fbm(P*1.9+61.);
 vec3 water=mix(c1*.30,c1,smoothstep(lv-.20,lv-.02,land));water=mix(water,c1*1.3+c2*.35+.03,smoothstep(lv-.035,lv,land)*.7);vec3 dry=c3*(.75+.5*fbm(P*9.)),green=c2*(.55+.7*fbm(P*13.)),g=mix(dry,green,smoothstep(.40,.60,wet+.35*smoothstep(.55,.15,abs(la-.05))*.3+.12*smoothstep(.3,.5,la)));g=mix(g,vec3(.16,.13,.115)*(.7+.6*fbm(P*21.)),smoothstep(.30,.62,mt)*.8);g=mix(g,vec3(.62,.68,.74),max(smoothstep(.66,.84,mt+la*.22),smoothstep(.70,.80,la)));
 c=mix(water,g,on);float ice=smoothstep(.83,.87,la+.03*(fbm(P*14.)-.5));c=mix(c,vec3(.66,.74,.82),ice);h=mix(h,.47+.02*fbm(P*20.),ice*(1.-on));float town=smoothstep(.52,.62,vn(P*7.+5.))*smoothstep(lv+.09,lv+.01,land)*on*smoothstep(.74,.60,la)*(1.-smoothstep(.2,.4,mt));town*=smoothstep(.60,.80,vn(P*62.))*.8+smoothstep(.68,.80,vn(P*130.));mark=max(on,ice)*.5+.5*sat(town);
 vec3 w=d;for(int i=0;i<6;i++){float f=float(i);vec3 k=normalize(vec3(h3(vec3(f,1.,seed)),h3(vec3(f,2.,seed))*1.1+.02,h3(vec3(f,3.,seed)))*2.-1.);float x=distance(d,k)/(.12+.12*h3(vec3(f,4.,seed)));w=roll(w,k,(k.y>0.?1.9:-1.9)*exp(-x*x*1.6));}w=bend(w*2.1+seed,.75);cl=smoothstep(.50,.76,fbm(w*vec3(1.2,2.1,1.2))*.72+.28*fbm(w*6.));cl=max(cl,.75*smoothstep(.58,.80,fbm(w*vec3(5.,9.,5.)+3.)));}
else if(kind==3){/* an ocean frozen over: pale ice, scored by long rusty cracks */vec3 q=bend(P,.55);float f=fbm(q*1.4),r=0.,e=0.;for(int i=0;i<26;i++){float k=float(i);vec3 n=normalize(vec3(h3(vec3(k,seed,1.)),h3(vec3(k,seed,2.)),h3(vec3(k,seed,3.)))-.5);float x=abs(dot(d,n)-.9*(h3(vec3(k,seed,4.))-.5)+.34*(fbm(P*.9+k*7.)-.5)+.02*(vn(P*9.+k)-.5)),z=mix(.35,1.,h3(vec3(k,seed,6.))),there=smoothstep(.28,.50,vn(P*1.1+k*5.));r=max(r,smoothstep(.016*z,.003*z,x)*there*(.45+.55*vn(P*4.+k*3.)));e=max(e,smoothstep(.005,.001,x)*there);}
 float g=ridge(q*3.1),g2=ridge(q*7.7+4.);float net=smoothstep(.62,.90,g)*.75+smoothstep(.66,.92,g2)*.6;float rough=smoothstep(.55,.70,fbm(P*2.1+19.));c=mix(c1,c2,smoothstep(.34,.66,f));c=mix(c,c3,sat(r*.75+net*.42));c=mix(c,c4*(.8+.4*fbm(P*24.)),rough*.42);c*=.84+.32*fbm(d*21.+seed);vec2 a=pits(d,7.,.10);h=.5+.030*g+.016*g2-.05*e+.03*r+.05*rough*fbm(P*19.)+.05*a.x+.05*(f-.5);c+=a.y*.10;}
else if(kind==4){/* a desert: dust, dark old rock, a canyon that runs a third of the way round, ice at both ends */vec3 q=bend(P,.8);float f=fbm(q*1.2),k2=fbm(q*2.7+9.),mt=ridge(P*1.9);float x=d.y+.13*sin(atan(d.z,d.x)*1.3+1.)+.16*(fbm(P*2.2)-.5)+.05*(fbm(P*8.)-.5),lo=smoothstep(-.35,.25,dot(normalize(d.xz),vec2(cos(seed),sin(seed))));float can=smoothstep(.050,.012,abs(x))*lo;vec2 a=pits(d,3.6,.30),b=pits(d+.3,9.,.42),e=pits(d,22.,.45);
 h=.5+.20*(f-.5)+.07*mt-.13*can*(.75+.25*vn(vec3(P.xz*9.,x*160.)))+a.x*.16+b.x*.09+e.x*.045;c=mix(c1,c2,smoothstep(.36,.62,f));c=mix(c,c3,smoothstep(.50,.68,k2)*.85);c*=.80+.4*fbm(P*vec3(9.,16.,9.));c=mix(c,c3*.7,can*.65);c+=c2*(a.y+b.y)*.10;float ice=smoothstep(.885,.905,abs(d.y)+.05*(fbm(P*6.)-.5)+(d.y<0.?.03:-.01));c=mix(c,vec3(.70,.68,.70),ice*(.8+.2*vn(d*vec3(30.,70.,30.))));h+=.03*ice;cl=smoothstep(.60,.80,fbm(bend(d*2.3+seed,1.1)))*.5;}
else{/* a young world: black crust in plates, and what is under it shining through */vec3 q=bend(bend(P*1.5,.9),.35)*1.5,g=floor(q);float a=9.,b=9.;for(int i=0;i<27;i++){vec3 e=g+vec3(i%3,(i/3)%3,i/9)-1.,k=e+.1+.8*vec3(h3(e+3.),h3(e+17.),h3(e+29.));float x=distance(q,k);if(x<a){b=a;a=x;}else b=min(b,x);}float gap=b-a,rg=ridge(P*4.2),lake=smoothstep(.60,.68,fbm(P*1.3+31.));float crack=smoothstep(.015+.10*smoothstep(.42,.75,vn(P*2.3+3.)),.0,gap)*smoothstep(.22,.60,vn(P*3.1+8.))+smoothstep(.80,.97,rg)*.5*smoothstep(.45,.65,fbm(P*1.8));
 mark=sat(max(crack,lake*(.45+.75*smoothstep(.55,.88,ridge(P*7.)))));h=.5+.10*fbm(P*3.)+.10*smoothstep(0.,.25,gap)*(1.-lake)+.05*rg-.05*lake;c=mix(c1,c2,fbm(P*5.))*(.6+.8*fbm(P*17.));cl=smoothstep(.62,.82,fbm(bend(d*2.+seed,1.2)))*.55;}
skin=vec4(sqrt(max(c,0.)),mark);form=vec4(h,cl,0.,1.);}`,
    // which way the ground slopes, from how high it is
    formF: `#version 300 es
precision highp float; in vec2 v; uniform mat3 face; uniform samplerCube high; uniform float cell,steep; out vec4 o;
void main(){vec3 d=normalize(face*vec3(v,1.)),a=normalize(cross(d,abs(d.y)>.9?vec3(1,0,0):vec3(0,1,0))),b=cross(d,a);vec4 m=texture(high,d);float x=texture(high,d+a*cell).r-texture(high,d-a*cell).r,y=texture(high,d+b*cell).r-texture(high,d-b*cell).r;vec3 s=(a*x+b*y)/(2.*cell)*steep;s/=max(1.,length(s));o=vec4(s*.5+.5,m.g);}`,
    // a planet: one square, turned to you, and for every dot of it where that ray meets the ball, its air and its ring. In the light of the one sun
    bodyV: `#version 300 es
layout(location=0) in vec2 q; uniform mat4 vp; uniform vec3 cam,c; uniform float r,ext; out vec3 w;
void main(){vec3 d=normalize(c-cam),a=normalize(cross(d,abs(d.y)>.98?vec3(1,0,0):vec3(0,1,0))),b=cross(a,d);w=c+(a*q.x+b*q.y)*r*ext;gl_Position=vp*vec4(w,1.);}`,
    bodyF: `#version 300 es
precision highp float; precision highp int; in vec3 w; uniform vec3 cam,c,sun,sunC,sky; uniform vec4 air,ring,moon; uniform mat3 turn; uniform float r,t,px,seen,bump,wind; uniform int kind; uniform samplerCube skin,form; uniform sampler2D bands; out vec4 o; ${NOISE}
float sat(float x){return clamp(x,0.,1.);} mat2 rot(float a){float x=cos(a),y=sin(a);return mat2(x,y,-y,x);}
void main(){vec3 rd=normalize(w-cam),oc=cam-c,V=-rd,S=normalize(sun-c),A=turn[1];float b=dot(oc,rd),h2=dot(oc,oc)-b*b,h=sqrt(max(h2,0.)),e=px*max(-b,r*.2),ts=1e9,cover=b<0.?smoothstep(r+e,r-e,h):0.;vec4 res=vec4(0.);
if(cover>0.){ts=-b-sqrt(max(r*r-h2,0.));vec3 n=(cam+rd*ts-c)/r;n=normalize(n);vec3 q=n*turn,s=S*turn;float nl=dot(n,S),nv=sat(dot(n,V)),foot=px*ts/r/max(nv,.15);vec4 a;vec3 k,gl=vec3(0.);float lit,cl=0.,wet=0.;
 if(kind==1){/* the belts turn at different speeds: two looks at them, a little apart in time, faded into each other */float sp=wind*(sin(q.y*17.)*.5+sin(q.y*7.+1.)),u=fract(t*.012),u2=fract(u+.5);vec3 q1=q,q2=q;q1.xz=rot(sp*(u-.5))*q.xz;q2.xz=rot(sp*(u2-.5))*q.xz;a=mix(texture(skin,q1),texture(skin,q2),abs(u*2.-1.));lit=smoothstep(-.10,1.,nl)*.92;}
 else{a=texture(skin,q);vec4 f=texture(form,q);vec3 m=normalize(q-(f.xyz*2.-1.)*bump);lit=sat(dot(m,s))*smoothstep(-.05-.10*air.w,.24,nl);vec3 q2=q;q2.xz=rot(t*.0011)*q.xz;cl=texture(form,q2).a;float sh=texture(form,q2+s*.014).a;lit*=1.-.55*sh*(1.-cl);}
 k=a.rgb*a.rgb;
 /* close up: finer grain than the painted cube holds, each step only where the dots are small enough to show it */
 if(foot<.0035&&cl<.8){float g=0.,am=.5,f=kind==1?110.:150.,hs=0.;vec3 z=kind==1?vec3(.7,3.4,.7):vec3(1.);for(int i=0;i<4;i++){float on=smoothstep(.55,.20,f*foot);if(on<=0.)break;float x=vn(q*z*f);g+=am*on*(x-.5);if(kind!=1&&kind!=2)hs+=am*on*(vn((q+s*.35/f)*f)-x);am*=.62;f*=2.3;}k*=max(.2,1.+g*(kind==1?.13:.75));lit=max(0.,lit-hs*.85*smoothstep(0.,.2,nl));}
 if(kind==2){wet=(1.-smoothstep(.15,.35,a.a))*(1.-cl);gl=vec3(1.,.66,.30)*smoothstep(.55,.95,a.a)*(1.-cl*.8)*smoothstep(.06,-.14,nl)*1.5;}
 if(kind==5)gl=mix(vec3(1.,.13,.02),vec3(1.,.72,.28),a.a*a.a)*a.a*a.a*(1.15+.25*sin(t*.4+q.x*9.+q.y*7.))*(1.-cl);
 vec3 sc=mix(vec3(1.),mix(vec3(1.,.42,.16),vec3(1.),smoothstep(-.02,.34,nl)),sat(air.w*1.4))*sunC;
 k=k*(sc*lit*1.75+sky*(.35+.65*nv))+gl;if(cl>0.&&kind!=1){float lc=smoothstep(-.10,.75,nl);k=mix(k,(kind==2?vec3(.95,.97,1.):a.rgb*.75+.2)*(sc*lc*1.55+sky*.8),cl*.92);}
 vec3 H=normalize(S+V);float nh=sat(dot(n,H));k+=sc*wet*(.55*pow(nh,160.)+.16*pow(nh,14.))*sat(nl*5.);if(kind==3)k+=sc*(.06*pow(nh,24.))*sat(nl*4.);
 /* the air in front of the ground: thin in the middle, thick at the edge */ k=mix(k,air.rgb*sc*smoothstep(-.16,.55,nl)*1.35,sat((1.-exp(-air.w*.115/(nv+.10)))));
 if(ring.x>0.){float dn=dot(S,A);if(abs(dn)>1e-3){vec3 p=n*r;float tt=-dot(p,A)/dn;if(tt>0.){float d=length(p+S*tt)/r;if(d>ring.x&&d<ring.y)k*=1.-.86*texture(bands,vec2((d-ring.x)/(ring.y-ring.x),ring.z)).a;}}}
 if(moon.w>0.){vec3 to=moon.xyz-(c+n*r);float g=dot(to,S);if(g>0.)k*=1.-.90*smoothstep(moon.w*1.22,moon.w*.62,length(to-S*g))*step(0.,nl);}
 res=vec4(sqrt(k/(1.+k*.30)),1.)*cover;}
if(b<0.&&air.w>0.){/* and the air you see beside it, against the dark */float x=max(h/r-1.,0.);vec3 m=normalize(oc-rd*b);float g=smoothstep(-.42,.62,dot(m,S));res.rgb+=(air.rgb*sqrt(air.w))*(exp(-x*34.)*.62+exp(-x*8.)*.15)*smoothstep(.62,.30,x)*g*(1.-cover);}
if(ring.x>0.){float dn=dot(rd,A),tt=-dot(oc,A)/(abs(dn)<1e-4?1e-4:dn);if(tt>0.&&(tt<ts||cover<1.)){vec3 to=oc+rd*tt;float d=length(to)/r,u=(d-ring.x)/(ring.y-ring.x);if(u>0.&&u<1.){vec4 g=texture(bands,vec2(u,ring.z));float al=g.a,foot=px*tt/r/max(abs(dn),.08);
 if(foot<.0022){/* close up it is ice, piece by piece */vec3 z=to*turn/r;float an=atan(z.z,z.x);float f=smoothstep(.0022,.0006,foot);al=sat(al*(1.+f*.9*(vn(vec3(an*46.,d*420.,1.))-.5)));g.rgb*=1.+f*.5*(vn(vec3(an*90.,d*900.,7.))-.5);}
 float bb=dot(to,S),hh=sqrt(max(dot(to,to)-bb*bb,0.)),day=bb<0.?smoothstep(r*.965,r*1.03,hh):1.,under=step(0.,dot(S,A)*-dn);vec3 k=g.rgb*g.rgb*.62*(sunC*day*(mix(.30+.55*(1.-al),1.05,under)+.9*pow(sat(dot(rd,S)),7.))+sky*.9);al=clamp(al/max(abs(dn),.35)*.62+al*.38,0.,.97);
 float front=tt<ts?1.:1.-cover;al*=front;res=vec4(mix(res.rgb,sqrt(k/(1.+k*.30)),al),max(res.a,al));}}}
o=res*seen;}`,
    // the sun, with the fire round it
    sunF: `#version 300 es
precision highp float; in vec3 w; uniform vec3 cam,c,sunC; uniform float r,ext,t,px,pulse; uniform samplerCube dust; out vec4 o; ${NOISE}
void main(){vec3 rd=normalize(w-cam),oc=cam-c;float b=dot(oc,rd),h2=dot(oc,oc)-b*b,x=sqrt(max(h2,0.))/r,e=px*length(oc)/r,disc=smoothstep(1.+e,1.-e,x);if(b>0.)discard;vec3 q=normalize(oc-rd*b),k=vec3(0.);float a=t*.006;q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz;
if(disc>0.){vec3 n=normalize(oc+rd*(-b-sqrt(max(r*r-h2,0.))));float mu=sqrt(max(1.-x*x,0.)),g=vn(n*9.+t*.05)*.5+vn(n*23.-t*.07)*.3+vn(n*61.)*.2;k=mix(sunC*vec3(1.,.88,.68),sunC,sqrt(mu))*(2.+1.6*mu)*(.72+.56*g)*disc;}
float s=texture(dust,q).r,s2=texture(dust,q.zxy).b,y=max(x-1.,0.),edge=smoothstep(1.,.3,length(w-c)/(r*ext));k+=(1.-disc)*sunC*edge*edge*(exp(-y*(3.4-2.6*s))*(.35+1.5*s*s2*2.)*(1.+.35*pulse)+.34/(1.+y*y*1.1+y*.9));o=vec4(sqrt(k/(1.+k*.35)),disc);}`,
    // another galaxy: painted once from above (a: the dust in its arms), then laid flat into space. The dust floats a little above the light, so its arms have depth
    isleF: `#version 300 es
precision highp float; in vec2 v; uniform vec3 c1,c2,c3; out vec4 o; ${NOISE}
void main(){vec2 p=v*3.4;float d=length(p),a=atan(p.y,p.x),wv=fbm(vec3(p*1.1,3.))-.5,f=2.*(a-2.75*log(d+.16))+wv*2.6;float arm=pow(.5+.5*cos(f),2.4),lane=pow(.5+.5*cos(f+.95),7.),spur=pow(.5+.5*cos(f*2.+1.7+wv*4.),4.)*.35;float n=fbm(vec3(p*3.4,9.)),n2=fbm(vec3(p*9.,2.)),out_=smoothstep(3.3,1.5,d),in_=smoothstep(.22,.75,d);
vec3 k=c1*(1.9*exp(-d*3.3)+.34*exp(-d*1.25))+mix(c2,c3,smoothstep(.5,2.5,d))*(arm+spur)*(.20+1.7*n*n)*exp(-d*.80)*1.5*in_*(.55+.9*n2);k+=vec3(1.,.30,.48)*smoothstep(.68,.80,vn(vec3(p*11.,5.)))*arm*in_*exp(-d*.75)*1.1;k+=c3*smoothstep(.80,.93,vn(vec3(p*34.,2.)))*(arm+.12)*in_*exp(-d*.7)*1.6;
o=vec4(sqrt(k*out_/(1.+k*.25)),clamp(lane*(.35+1.1*n2)*in_*out_*1.15+.35*smoothstep(.55,.75,n2)*arm*in_,0.,1.));}`,
    galaxyF: `#version 300 es
precision highp float; in vec3 w; uniform vec3 cam,c,c1; uniform mat3 turn; uniform float r; uniform sampler2D isle; out vec4 o;
void main(){vec3 rd=normalize(w-cam),oc=(cam-c)/r,A=turn[1];float dn=dot(rd,A);dn=abs(dn)<.05?.05*sign(dn+1e-6):dn;float ht=dot(oc,A),t0=-ht/dn;vec3 l=(oc+rd*t0)*turn,up=(oc+rd*((sign(ht)*.055-ht)/dn))*turn;vec2 u=l.xz/6.8+.5;vec4 a=texture(isle,u);float in_=step(max(abs(u.x-.5),abs(u.y-.5)),.5),lane=texture(isle,up.xz/6.8+.5).a;
float b=dot(oc,rd);vec3 m=oc-rd*b;float y=dot(m,A),R2=dot(m,m)+y*y*2.2;vec3 k=a.rgb*a.rgb*(1.-.80*lane)*in_+c1*(exp(-R2*15.)*.95+exp(-R2*4.)*.20)*(1.-.45*lane);o=vec4(sqrt(k)*.92,0.);}`,
  };
  /* ---- the universe. NEB: its clouds, dark to bright; SUN; PLANETS, the big one where you look first and the others all the way round, so there's something to find when you turn.
     at: [degrees to the right, degrees up, how far, how big], up: the same on an upright screen; c: the ground's colors; air: [color, how thick]; axis: what it turns about; ring: [from, to, which row of the ring picture]; bump: how rough; strong: how much its belts differ; size: of the painted cube ---- */
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), lin = h => rgb(h).map(v => v * v);
  const NEB = ['#5A3FA8', '#C6518F', '#8E74F0', '#4C8FE0', '#6FE0CE'].map(rgb), SUN = { at: [-34, 12, 3.0, .085], up: [-9, 16, 3.4, .075], c: '#FFF1DE' }, GALAXY = { at: [-9, 14.5, 5.2, .215], up: [8.5, 2.5, 5.2, .12], axis: [.35, .8, .5], c: ['#FFE6C4', '#9C86FF', '#8FDCF0'] };
  const MOON = 0, GAS = 1, SEA = 2, ICE = 3, DESERT = 4, FIRE = 5;
  const PLANETS = [
    { kind: GAS, at: [22, 7.5, 2.6, .345], up: [5.5, 12.5, 3.4, .33], c: ['#4B4A94', '#A48CC8', '#FBE9D2', '#D88F86'], air: ['#8FA8FF', .5], axis: [-.24, .88, .42], ring: [1.26, 2.32, .25], wind: 1.1, strong: 1, seed: 3.7, size: 768 },
    { kind: MOON, by: 0, c: ['#A89E96', '#D8D0C6', '#5E5866'], axis: [.1, 1, .1], bump: .9, seed: 5.2, size: 256 },   // the big one's moon: it stands between it and the sun, so its shadow falls on the belts
    { kind: SEA, at: [-23, 13, 3.4, .17], up: [-9.5, 7.5, 3.4, .105], c: ['#2A5F96', '#4C6E48', '#B89C74'], air: ['#7EC4FF', .8], axis: [-.35, 1, .2], bump: .8, seed: 11.4, size: 512 },
    { kind: ICE, at: [100, 6, 2.2, .40], up: [100, 6, 2.2, .34], c: ['#8FA9C0', '#CFD3D2', '#7E4C40', '#6F93B4'], air: ['#A8E8FF', .30], axis: [.2, 1, -.25], bump: .42, seed: 8.1, size: 512 },
    { kind: DESERT, at: [-104, -4, 2.3, .34], up: [-104, -4, 2.3, .30], c: ['#A8573C', '#E0A070', '#5A3A40'], air: ['#FFB48C', .42], axis: [-.42, 1, .1], bump: .9, seed: 2.9, size: 512 },
    { kind: GAS, at: [176, 8, 2.5, .46], up: [176, 8, 2.8, .36], c: ['#2B5B8E', '#4C9DB4', '#9CD8D6', '#6FA8D0'], air: ['#86D8E3', .7], axis: [.92, .42, .30], ring: [1.55, 2.25, .75], wind: .7, strong: .42, seed: 14.6, size: 512 },
    { kind: FIRE, at: [140, -14, 2.8, .15], up: [140, -14, 2.8, .13], c: ['#171316', '#3A2F30'], air: ['#FF6A3A', .2], axis: [.3, 1, 0], bump: .9, seed: 6.3, size: 256 },
    { kind: MOON, at: [-150, 20, 3.0, .13], up: [-150, 20, 3.0, .12], c: ['#7E8696', '#B4BCC8', '#4A4E60'], axis: [0, 1, .4], bump: 1, seed: 21.8, size: 256 },
  ];
  /** what the rings are made of, from the inside out: hundreds of thin ringlets with gaps between them, fine as the grooves of a record. Row 0 is wide and icy, row 1 a few thin threads */
  function ringlets() { const N = 1024, d = new Uint8Array(N * 32 * 4), R = rng(77), grain = Array.from({ length: 4 }, (_, k) => Float32Array.from({ length: 12 << k * 2 }, R)), n1 = (k, u) => { const a = grain[k], x = u * (a.length - 1), i = Math.min(a.length - 2, Math.floor(x)), f = x - i; return mixN(a[i], a[i + 1], f * f * (3 - 2 * f)); }, step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, gap = (u, at, w) => 1 - step(w, w * .55, Math.abs(u - at)), threads = [[.06, .016, .45], [.24, .013, .4], [.31, .018, .65], [.52, .012, .35], [.60, .015, .45], [.93, .034, .95]];
    for (let i = 0; i < N; i++) { const u = (i + .5) / N, fine = .30 * n1(1, u) + .34 * n1(2, u) + .36 * n1(3, u), dense = u < .22 ? .10 + .34 * step(0, .22, u) : u < .64 ? .66 + .30 * n1(0, u) : .62, al = clamp(dense * (.42 + 1.08 * fine), 0, .96) * gap(u, .665, .030) * gap(u, .895, .007) * step(0, .015, u) * step(1, .975, u), w = step(.15, .55, u) * (1 - .35 * step(.66, .7, u)), br = .60 + .48 * fine, c = [0, 1, 2].map(q => br * mixN([.60, .60, .74][q], [.98, .93, .88][q], w));
      for (let q = 0; q < 3; q++) d[i * 4 + q] = 255 * clamp(c[q], 0, 1); d[i * 4 + 3] = 255 * al; let b = .035 * n1(2, u); for (const [at, wd, a] of threads) b = Math.max(b, a * Math.exp(-(((u - at) / wd) ** 2))); const j = (N + i) * 4; d[j] = 196; d[j + 1] = 226; d[j + 2] = 232; d[j + 3] = 255 * b * step(0, .02, u) * step(1, .98, u); } for (let r = 31; r >= 0; r--) d.copyWithin(r * N * 4, (r >> 4) * N * 4, ((r >> 4) + 1) * N * 4); return d; }

  function create(o) {
    const box = o.box, host = box.querySelector('.skyview'), cv = document.createElement('canvas'), labels = box.querySelector('.skynames'), card = box.querySelector('.skycard'), ring = box.querySelector('.skyring');
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
    gl.getExtension('OES_texture_float_linear'); host.prepend(cv);
    const calm = !!o.reduced, off = [], on = (el, ev, f, opt) => { el.addEventListener(ev, f, opt); off.push(() => el.removeEventListener(ev, f, opt)); };
    const prog = (v, f) => { const p = gl.createProgram(); for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); gl.deleteShader(s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); } return { p, u }; };
    let P; try { P = { bake: prog(SH.bakeV, SH.bakeF), puff: prog(SH.puffV, SH.puffF), sky: prog(SH.skyV, SH.skyF), spread: prog(SH.skyV, SH.spreadF), far: prog(SH.farV, SH.farF), star: prog(SH.starV, SH.starF), line: prog(SH.lineV, SH.lineF), skin: prog(SH.bakeV, SH.skinF), form: prog(SH.bakeV, SH.formF), body: prog(SH.bodyV, SH.bodyF), sun: prog(SH.bodyV, SH.sunF), isle: prog(SH.bakeV, SH.isleF), galaxy: prog(SH.bodyV, SH.galaxyF) }; } catch (e) { console.warn('Loudbox sky: ' + e.message); cv.remove(); return null; }
    const FARC = RAMP.map((c, i) => c.map((v, q) => mixN(v, .35 + .65 * NEB[Math.min(4, 2 + (i >> 1))][q], .35)));   // the far stars take a little of the clouds' colors
    const bufs = [], buf = (data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, usage || gl.STATIC_DRAW); bufs.push(b); return b; };
    const quad = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), seg = buf(new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]));
    // a set of arrays to draw from: [buffer, [location, size, stride, offset, per star?]…]
    const vao = (...parts) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); for (const [b, ...at] of parts) { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [loc, size, stride, offs, inst] of at) { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, offs * 4); gl.vertexAttribDivisor(loc, inst ? 1 : 0); } } gl.bindVertexArray(null); return v; };
    const vFull = vao([quad, [0, 2, 0, 0]]);
    // the dust, baked once
    const cube = gl.createTexture(), CS = Math.min(1024, gl.getParameter(gl.MAX_CUBE_MAP_TEXTURE_SIZE)), fb = gl.createFramebuffer();
    const faces = [[0, 0, -1, 0, -1, 0, 1, 0, 0], [0, 0, 1, 0, -1, 0, -1, 0, 0], [1, 0, 0, 0, 0, 1, 0, 1, 0], [1, 0, 0, 0, 0, -1, 0, -1, 0], [1, 0, 0, 0, -1, 0, 0, 0, 1], [-1, 0, 0, 0, -1, 0, 0, 0, -1]];
    { gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.useProgram(P.bake.p); gl.bindVertexArray(vFull); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, CS, CS); gl.disable(gl.BLEND);
      for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, gl.RGBA8, CS, CS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (let f = 0; f < 6; f++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, cube, 0); gl.uniformMatrix3fv(P.bake.u.face, false, faces[f]); for (let w = 0; w < 4; w++) { gl.colorMask(w === 0, w === 1, w === 2, w === 3); gl.uniform1i(P.bake.u.what, w); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } } gl.colorMask(true, true, true, true);
      gl.generateMipmap(gl.TEXTURE_CUBE_MAP); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
    const glowTex = gl.createTexture(), softTex = gl.createTexture(); let GW = 0, GH = 0, QW = 0, QH = 0, W = 0, H = 0, dpr = 1;
    // the far stars: most of them along the band the music lies in
    const FAR = 14000, farB = (() => { const a = new Float32Array(FAR * 8), R = rng(99); for (let i = 0; i < FAR; i++) { let x, y, z; if (i % 10 < 3) { const u = R() * 2 - 1, p = R() * TAU, s = Math.sqrt(1 - u * u); x = s * Math.cos(p); y = u; z = s * Math.sin(p); } else { const p = R() * TAU, lat = gauss(R) * (i % 2 ? .1 : .24); x = Math.cos(p) * Math.cos(lat); y = Math.sin(lat); z = Math.sin(p) * Math.cos(lat); }
      const m = Math.pow(R(), 5), o8 = i * 8, h = R(); a[o8] = x; a[o8 + 1] = y; a[o8 + 2] = z; a[o8 + 3] = .45 + m * 1.9; heatColor(.15 + h * .8, a, o8 + 4, FARC); const dim = .34 + .66 * m + .34 * R() * R(); a[o8 + 4] *= dim; a[o8 + 5] *= dim; a[o8 + 6] *= dim; a[o8 + 7] = R(); } return buf(a); })(), vFar = vao([farB, [0, 4, 8, 0], [1, 4, 8, 4]]);
    let S = null, fieldB = null, vField = null, nField = 0, starB = null, vStar = null, puffB = null, vPuff = null, nPuff = 0, fxB = null, lineB = null, vLine = null, nPast = 0, nAhead = 0, nowB = buf(new Float32Array(8), gl.DYNAMIC_DRAW), vNow = vao([quad, [0, 2, 0, 0]], [nowB, [1, 4, 8, 0, 1], [2, 4, 8, 4, 1]]);
    const cam = { p: [0, 14, 44], yaw: 0, pitch: -.3, tp: [0, 4, 24], tyaw: 0, tpitch: -.15, rate: 1.2, vy: 0, vp: 0 }, st = { t: 0, last: 0, raf: 0, mixT: 1, mixAt: 0, now: -1, pulse: 0, idle: performance.now(), drift: false, orbit: 0, anchor: [0, 0, 0], hover: -1, focus: -1, found: null, flareAt: -99, frames: 0, slow: 0, dead: false, down: null, names: [], past: [], ahead: [], tour: 0 };
    const bandC = NEB[2].map((v, i) => (v + NEB[3][i]) / 2), accent = o.accent || [.5, .9, .85], vpM = new Float32Array(16), rotM = new Float32Array(16), bas = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] }, FOV = 58 * Math.PI / 180, SOFT = .55;

    function size() {
      const r = host.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); const w = Math.max(2, Math.round(r.width * dpr)), h = Math.max(2, Math.round(r.height * dpr)); if (w === W && h === H) return; W = w; H = h; cv.width = W; cv.height = H; st.cw = r.width; st.ch = r.height; if (S && st.tall !== st.cw < st.ch) heavens();
      GW = Math.max(2, W >> 2); GH = Math.max(2, H >> 2); QW = Math.max(2, Math.round(W * SOFT)); QH = Math.max(2, Math.round(H * SOFT)); for (const [t, w, h] of [[glowTex, GW, GH], [softTex, QW, QH]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
    }
    /* the sun, the planets and the other galaxy, set out round the music once it is known how wide that is */
    const { cross, norm } = { cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); } };
    const axes = a => { const y = norm(a), x = norm(cross(y, Math.abs(y[0]) > .9 ? [0, 1, 0] : [1, 0, 0])); return { x, y, z: cross(x, y) }; };
    const BOD = new Float32Array(32), sun = { r: 1, c: [0, 0, 0], ext: 9 }, isle = { r: 1, c: [0, 0, 0], ext: 3.4, core: lin(GALAXY.c[0]), ...axes(GALAXY.axis) }, sunC = lin(SUN.c), turned = new Float32Array(9);
    const bodies = PLANETS.map(p => ({ ...p, ...axes(p.axis), c: [0, 0, 0], r: 1, cols: p.c.map(lin), haze: [...lin(p.air ? p.air[0] : '#000000'), p.air ? p.air[1] : 0], ext: p.ring ? p.ring[1] + .1 : p.air ? 1.62 : 1.04, seen: 0, done: false, skin: null, form: null }));
    const place = k => { for (const b of [sun, isle, ...bodies]) { b.c = b.from ? b.to.map((v, q) => mixN(b.from[q], v, k)) : b.to; b.r = b.from ? mixN(b.r0, b.r1, k) : b.r1; if (k >= 1) b.from = null; } bodies.forEach((b, i) => BOD.set([...b.c, b.r], i * 4)); };
    function heavens(glide) {
      const h = home(), d = (st.ext || 9) * 1.36 + 4.5, tall = st.cw < st.ch; if (st.tall === tall && d > st.room * .85 && d < st.room * 1.15) return;   // songs still being listened to move the music a little: the planets stay
      st.tall = tall; st.room = d; const put = (b, [az, el, far, size]) => { const a = az * Math.PI / 180, e = el * Math.PI / 180 + h.pitch * .5; stand(b, [h.p[0] + Math.sin(a) * Math.cos(e) * far * d, h.p[1] + Math.sin(e) * far * d, h.p[2] - Math.cos(a) * Math.cos(e) * far * d], size * d); }, stand = (b, c, r) => { b.from = glide && b.to ? b.c : null; b.r0 = b.r; b.to = c; b.r1 = r; };
      put(sun, tall ? SUN.up : SUN.at); put(isle, tall ? GALAXY.up : GALAXY.at); for (const b of bodies) if (b.by == null) put(b, tall ? b.up : b.at);
      for (const b of bodies) if (b.by != null) { const p = bodies[b.by], s = norm(sun.to.map((v, q) => v - p.to[q])); stand(b, p.to.map((v, q) => v + p.r1 * (s[q] * 1.9 + p.y[q] * .30)), p.r1 * .105); p.moon = b; }
      place(glide ? 0 : 1); }
    /* Painting the planets, the ones in front first: about a million dots a picture after the sky has opened, so nothing stutters. A planet that is done fades in */
    const texs = [], cubeTex = (n, kind, type, mips) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); for (let f = 0; f < 6; f++) gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, 0, kind, n, n, 0, gl.RGBA, type, null); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
    const flatTex = (w, h, data, levels) => { const t = gl.createTexture(), P_ = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v); texs.push(t); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); P_(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); P_(gl.TEXTURE_MAX_LEVEL, levels); P_(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); P_(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    let isleT = null, ringT = null, easel = null;
    function paintIsle() {
      const U = P.isle.u; isleT = flatTex(1024, 1024, null, 10); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, isleT, 0); gl.viewport(0, 0, 1024, 1024); gl.useProgram(P.isle.p); GALAXY.c.forEach((c, i) => gl.uniform3fv(U['c' + (i + 1)], lin(c))); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.generateMipmap(gl.TEXTURE_2D);
      ringT = flatTex(1024, 32, ringlets(), 4); gl.generateMipmap(gl.TEXTURE_2D); const more = gl.getExtension('EXT_texture_filter_anisotropic'); if (more) gl.texParameterf(gl.TEXTURE_2D, more.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }
    function paint() {
      if (isleT && !easel && bodies.every(b => b.done)) return; gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(vFull); gl.disable(gl.BLEND);
      if (!isleT) { gl.bindFramebuffer(gl.FRAMEBUFFER, fb); paintIsle(); return; }
      const cell = (p, f) => { gl.uniformMatrix3fv(p.u.face, false, faces[f]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }, side = (at, f, t) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + at, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, t, 0);
      for (let left = 1e6; left > 0;) {
        if (!easel) { const b = bodies.find(b => !b.done); if (!b) return; easel = { b, f: 0, fb: gl.createFramebuffer(), high: b.kind === GAS ? null : cubeTex(b.size, gl.RGBA16F, gl.HALF_FLOAT) }; texs.push(b.skin = cubeTex(b.size, gl.RGBA8, gl.UNSIGNED_BYTE, true)); if (easel.high) texs.push(b.form = cubeTex(b.size, gl.RGBA8, gl.UNSIGNED_BYTE, true)); }
        const { b, high } = easel, n = b.size, U = P.skin.u; gl.bindFramebuffer(gl.FRAMEBUFFER, easel.fb); gl.viewport(0, 0, n, n); gl.bindTexture(gl.TEXTURE_CUBE_MAP, null); gl.useProgram(P.skin.p); gl.uniform1i(U.kind, b.kind); gl.uniform1f(U.seed, b.seed); gl.uniform1f(U.strong, b.strong || 0); for (let i = 0; i < 4; i++) gl.uniform3fv(U['c' + (i + 1)], b.cols[Math.min(i, b.cols.length - 1)]);
        side(0, easel.f, b.skin); if (high) { side(1, easel.f, high); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); } cell(P.skin, easel.f); left -= n * n; if (++easel.f < 6) continue;
        if (high) { side(1, 0, null); gl.drawBuffers([gl.COLOR_ATTACHMENT0]); gl.useProgram(P.form.p); gl.bindTexture(gl.TEXTURE_CUBE_MAP, high); gl.uniform1i(P.form.u.high, 0); gl.uniform1f(P.form.u.cell, 1.3 / n); gl.uniform1f(P.form.u.steep, .55); for (let f = 0; f < 6; f++) { side(0, f, b.form); cell(P.form, f); } gl.deleteTexture(high); }
        for (const t of [b.skin, b.form]) if (t) { gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.generateMipmap(gl.TEXTURE_CUBE_MAP); } gl.deleteFramebuffer(easel.fb); b.done = true; easel = null; }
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
        for (let j = 0; j < m; j++) { const i = mine[Math.floor(PR() * mine.length)], r = rad * (.9 + PR() * 1.3) + .5, w = gauss(PR) * sp * .85 * tight * (rad < SPREAD ? 1 : .35); const hc = [0, 0, 0]; heatColor(clamp(.5 + (data.heat[i] - .5) * 1.5 + (PR() - .5) * .75, 0, 1), hc, 0, NEB); puffs.push(L.pos[i * 3] + gauss(PR) * rad * .5 + ax[0] * w, L.pos[i * 3 + 1] + gauss(PR) * rad * .3 + ax[1] * w, L.pos[i * 3 + 2] + gauss(PR) * rad * .5 + ax[2] * w, r * (rad < SPREAD ? .75 + PR() * .7 : 1), mixN(col[0], hc[0], .74), mixN(col[1], hc[1], .74), mixN(col[2], hc[2], .74), (.66 + .5 * PR()) * dens * Math.pow(3.2 / m, .9)); } }
      // and a thin haze over the whole band, so the gaps between the groups are dark but not empty
      { let ex = 0, ez = 0; for (let i = 0; i < n; i++) { ex += L.pos[i * 3] ** 2; ez += L.pos[i * 3 + 2] ** 2; } ex = Math.sqrt(ex / tot) + 2; ez = Math.sqrt(ez / tot) + 2; for (let j = 0; j < 26; j++) puffs.push(gauss(PR) * ex * .9, gauss(PR) * .6, gauss(PR) * ez * .9, 4 + PR() * 5, ...[0, 1, 2].map(q => .12 + .30 * accent[q] + .34 * NEB[1][q] + .34 * NEB[j % 2 ? 2 : 3][q]), .062); const far = Float32Array.from({ length: n }, (_, i) => Math.max(Math.abs(L.pos[i * 3]), Math.abs(L.pos[i * 3 + 2]) * 1.5)).sort(); st.ext = Math.max(ex, ez, n ? far[Math.floor((n - 1) * .97)] * .8 : 0); let x0 = 0, x1 = 0, z0 = 0, z1 = 0; for (let i = 0; i < n; i++) { const x = L.pos[i * 3], z = L.pos[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; } st.mid = [(x0 + x1) / 2, (z0 + z1) / 2]; st.ext = Math.max(st.ext, (x1 - x0) * .44); }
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
      st.lift = LIFT * clamp(1.15 - n / 400, 0, 1); st.fall = .0006 * (1 + Math.min(n, 12000) / 700); st.expo = 1.3 * clamp(1.24 - n / 9000, .8, 1.24); st.mixT = glide && old ? 0 : 1; st.mixAt = performance.now(); if (st.found) find(st.foundIds, true); name(); thread(st.pastIds || [], st.aheadIds || []); heavens(st.mixT < 1);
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

    // is a planet in front of this star?
    const behind = i => { const e = cam.p, d = [0, 1, 2].map(c => S.pos[i * 3 + c] - e[c]), l = Math.hypot(...d) || 1; return bodies.some(b => { const v = b.c.map((x, c) => x - e[c]), g = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / l; return g > 0 && g < l && v[0] * v[0] + v[1] * v[1] + v[2] * v[2] - g * g < b.r * b.r; }); };
    // how near you get to a planet or the sun, and how far of a step d there is before you'd fly into one
    const solids = [sun, ...bodies], room = b => b.r * (b === sun ? 2.2 : 1.35) + .3, free = (p, d) => { let k = 1; for (const b of solids) { const v = p.map((x, c) => x - b.c[c]), A = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], B = v[0] * d[0] + v[1] * d[1] + v[2] * d[2], C = v[0] * v[0] + v[1] * v[1] + v[2] * v[2] - room(b) ** 2, q = B * B - A * C; if (B < 0 && q > 0 && A > 0) k = Math.min(k, Math.max(0, (-B - Math.sqrt(q)) / A)); } return k; };
    // which star is under a point of the window
    function pick(x, y) { if (!S) return -1; let best = -1, bd = 1e9; const scr = S.scr; for (let i = 0; i < S.n; i++) { const z = scr[i * 3 + 2]; if (z <= 0) continue; const dx = scr[i * 3] - x, dy = scr[i * 3 + 1] - y, d = dx * dx + dy * dy, reach = clamp(z, 9, 26); if (d < reach * reach) { const sc = d / (reach * reach) - z * .02; if (sc < bd && !behind(i)) { bd = sc; best = i; } } } return best; }
    function show(i, x, y) {
      if (i < 0) { card.hidden = true; ring.hidden = true; cv.style.cursor = st.down ? 'grabbing' : 'grab'; return; } cv.style.cursor = 'pointer';
      if (card.dataset.i !== String(i)) { card.dataset.i = i; card.innerHTML = o.card(i); } card.hidden = false; ring.hidden = false;
      const cw = card.offsetWidth, ch = card.offsetHeight; card.style.transform = `translate(${Math.round(clamp(x + 22, 8, st.cw - cw - 8))}px,${Math.round(clamp(y + 18 + ch > st.ch - 8 ? y - ch - 18 : y + 18, 8, st.ch - ch - 8))}px)`; ring.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
    }
    const at = e => { const r = host.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    /* two fingers: spread them and you fly to what's between them */
    const tips = new Map(), apart = () => { const [a, b] = [...tips.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, lift = e => { const two = tips.size > 1; tips.delete(e.pointerId); if (two) st.down = null; return two; };
    on(cv, 'pointerdown', e => { if (e.button) return; const [x, y] = at(e); tips.set(e.pointerId, [x, y]); if (tips.size > 1) { st.down = null; st.wide = apart()[0]; cv.setPointerCapture(e.pointerId); return; } st.down = { x, y, yaw: cam.tyaw, pitch: cam.tpitch, moved: 0, t: performance.now(), id: e.pointerId }; cv.setPointerCapture(e.pointerId); touched(); cam.tp = cam.p.slice(); cv.style.cursor = 'grabbing'; });
    on(cv, 'pointermove', e => { const [x, y] = at(e); st.mx = x; st.my = y; if (tips.has(e.pointerId)) tips.set(e.pointerId, [x, y]); if (tips.size > 1) { const [w, mx, my] = apart(); touched(); fly(mx, my, (w - st.wide) / 55); st.wide = w; return; } const d = st.down; if (d) { const dx = x - d.x, dy = y - d.y; d.moved = Math.max(d.moved, Math.hypot(dx, dy)); if (d.moved > 4) { const k = 2 * Math.tan(FOV / 2) / st.ch; cam.tyaw = d.yaw - dx * k; cam.tpitch = clamp(d.pitch + dy * k, -1.45, 1.45); cam.rate = 16; st.idle = performance.now(); show(-1); st.hover = -1; } return; } st.focus = -1; st.hover = pick(x, y); });
    on(cv, 'pointerup', e => { if (lift(e)) return; const d = st.down; st.down = null; if (!d) return; cv.style.cursor = 'grab'; if (d.moved <= 4 && performance.now() - d.t < 600) { const [x, y] = at(e), i = pick(x, y); if (i >= 0) o.play(i); else { const t = performance.now(), twice = st.tap && t - st.tap[0] < 450 && Math.hypot(x - st.tap[1], y - st.tap[2]) < 10; st.tap = twice ? null : [t, x, y]; if (twice) drift(true); } } });
    on(cv, 'pointercancel', e => { lift(e); st.down = null; }); on(cv, 'pointerleave', () => { if (!st.down) { st.hover = -1; st.mx = -1; } });
    const fly = (x, y, by_) => { const t = Math.tan(FOV / 2), nx = (x / st.cw * 2 - 1) * t * st.cw / st.ch, ny = (1 - y / st.ch * 2) * t, d = [bas.r[0] * nx + bas.u[0] * ny + bas.f[0], bas.r[1] * nx + bas.u[1] * ny + bas.f[1], bas.r[2] * nx + bas.u[2] * ny + bas.f[2]], l = Math.hypot(...d);
      let nearest = 30; if (S) for (let i = 0; i < S.n; i += Math.max(1, S.n >> 9)) { const q = S.scr[i * 3 + 2] > 0 ? Math.hypot(S.pos[i * 3] - cam.p[0], S.pos[i * 3 + 1] - cam.p[1], S.pos[i * 3 + 2] - cam.p[2]) : 99; if (q < nearest) nearest = q; }
      const stepLen = by_ * clamp(nearest * .42, .7, 7); const by = d.map(v => v / l * stepLen), k = free(cam.tp, by); for (let c = 0; c < 3; c++) cam.tp[c] = clamp(cam.tp[c] + by[c] * k, -90, 90); cam.rate = 6; };
    on(cv, 'wheel', e => { e.preventDefault(); touched(); fly(...at(e), -clamp(e.deltaY, -240, 240) / 100); }, { passive: false });
    // the keyboard: arrows turn, W and S fly, comma and period walk from star to star, Enter plays
    const held = new Set();
    function step(dir) { if (!S || !S.n) return; const list = []; for (let i = 0; i < S.n; i++) { const z = S.scr[i * 3 + 2]; if (z <= 0) continue; const dx = S.scr[i * 3] - st.cw / 2, dy = S.scr[i * 3 + 1] - st.ch / 2; if (Math.abs(dx) < st.cw / 2 && Math.abs(dy) < st.ch / 2) list.push([dx * dx + dy * dy - z * 40, i]); }
      list.sort((a, b) => a[0] - b[0]); const near = list.map(x => x[1]).filter(i => !behind(i)).slice(0, 24); if (!near.length) return; if (!st.ring || !st.ring.includes(st.focus)) st.ring = near; const k = st.ring.indexOf(st.focus); st.focus = st.ring[(k + dir + st.ring.length) % st.ring.length]; st.hover = -1; touched(); look(posOf(st.focus, [0, 0, 0]), cam.p); cam.tp = cam.p.slice(); cam.rate = calm ? 30 : 5; o.say(o.name(st.focus)); }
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

    /* now and then a shooting star, far behind the planets */
    const shoot = { at: 6, a: null, b: null, t0: -9 };
    function meteor() {
      if (st.t > shoot.at) { const d = (st.ext || 9) * 3.2, a = cam.yaw + (Math.random() - .5) * 1.3, e = cam.pitch + .12 + Math.random() * .4, dir = [(Math.random() - .5) * 1.6, -.25 - Math.random() * .5, (Math.random() - .5) * .5]; shoot.a = [cam.p[0] + Math.sin(a) * Math.cos(e) * d, cam.p[1] + Math.sin(e) * d, cam.p[2] - Math.cos(a) * Math.cos(e) * d]; shoot.v = dir.map(v => v * d * .55); shoot.t0 = st.t; shoot.at = st.t + 7 + Math.random() * 13; }
      const u = (st.t - shoot.t0) / .95; if (u >= 0 && u < 1 && shoot.a) { const at = k => shoot.a.map((v, i) => v + shoot.v[i] * k), h = at(u), q = at(Math.max(0, u - .24)), g = Math.sin(u * Math.PI); if (!shoot.b) { shoot.b = buf(new Float32Array(10), gl.DYNAMIC_DRAW); shoot.vao = vao([seg, [0, 2, 0, 0]], [shoot.b, [1, 4, 10, 0, 1], [2, 4, 10, 4, 1], [3, 2, 10, 8, 1]]); } gl.bindBuffer(gl.ARRAY_BUFFER, shoot.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([...q, 0, ...h, 1, 0, g])); const U = P.line.u; gl.useProgram(P.line.p); gl.uniformMatrix4fv(U.vp, false, vpM); gl.uniform2f(U.res, W / 2, H / 2); gl.uniform1f(U.w, 1.7 * dpr); gl.uniform3f(U.tint, 1, .93, .82); gl.uniform1f(U.dash, 0); gl.uniform1f(U.t, 0); gl.bindVertexArray(shoot.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); }
    }

    /* the other galaxy, the sun and the planets, back to front */
    function worlds(dt) {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(vFull); const t = calm ? 40 : st.t, px = 2 * Math.tan(FOV / 2) / H, f = bas.f, far = b => Math.hypot(b.c[0] - cam.p[0], b.c[1] - cam.p[1], b.c[2] - cam.p[2]), tex = (unit, kind, x) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(kind, x); };
      const use = (p, b, grow = 1) => { const U = p.u, z = (b.c[0] - cam.p[0]) * f[0] + (b.c[1] - cam.p[1]) * f[1] + (b.c[2] - cam.p[2]) * f[2]; if (z < -b.r * b.ext) return null; gl.useProgram(p.p); gl.uniformMatrix4fv(U.vp, false, vpM); gl.uniform3fv(U.cam, cam.p); gl.uniform3fv(U.c, b.c); gl.uniform1f(U.r, b.r); gl.uniform1f(U.ext, b.ext * grow); return U; };
      const spin = (b, a) => { const c = Math.cos(a), s = Math.sin(a); for (let q = 0; q < 3; q++) { turned[q] = b.x[q] * c + b.z[q] * s; turned[3 + q] = b.y[q]; turned[6 + q] = b.z[q] * c - b.x[q] * s; } return turned; };
      if (isleT) { const U = use(P.galaxy, isle); if (U) { tex(0, gl.TEXTURE_2D, isleT); gl.uniform1i(U.isle, 0); gl.uniformMatrix3fv(U.turn, false, spin(isle, t * .004)); gl.uniform3fv(U.c1, isle.core); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
      const row = [sun, ...bodies.filter(b => b.done)].sort((a, b) => far(b) - far(a)); for (const b of row) { if (b === sun) { const U = use(P.sun, b); if (U) { tex(0, gl.TEXTURE_CUBE_MAP, cube); gl.uniform1i(U.dust, 0); gl.uniform3fv(U.sunC, sunC); gl.uniform1f(U.t, t); gl.uniform1f(U.px, px); gl.uniform1f(U.pulse, st.pulse); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } continue; }
        b.seen = calm ? 1 : Math.min(1, b.seen + dt * 1.4); const near = b.r * (b.ring ? b.ext : 1) / far(b), U = use(P.body, b, near < .99 ? 1 / Math.sqrt(1 - near * near) : 8); if (!U) continue; tex(0, gl.TEXTURE_CUBE_MAP, b.skin); tex(1, gl.TEXTURE_CUBE_MAP, b.form || b.skin); tex(2, gl.TEXTURE_2D, ringT); gl.uniform1i(U.skin, 0); gl.uniform1i(U.form, 1); gl.uniform1i(U.bands, 2);
        gl.uniform3fv(U.sun, sun.c); gl.uniform3fv(U.sunC, sunC); gl.uniform3f(U.sky, .016, .013, .036); gl.uniform4fv(U.air, b.haze); gl.uniform4f(U.ring, b.ring ? b.ring[0] : 0, b.ring ? b.ring[1] : 0, b.ring ? b.ring[2] : 0, 0); gl.uniform4f(U.moon, ...(b.moon ? [...b.moon.c, b.moon.r] : [0, 0, 0, 0])); gl.uniformMatrix3fv(U.turn, false, spin(b, b.seed + t * .011)); gl.uniform1f(U.t, t); gl.uniform1f(U.px, px); gl.uniform1f(U.seen, b.seen); gl.uniform1f(U.bump, b.bump || 0); gl.uniform1f(U.wind, b.wind || 0); gl.uniform1i(U.kind, b.kind); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    }

    function frame(t) {
      if (st.dead) return; st.raf = requestAnimationFrame(frame); const dt = Math.min(.05, Math.max(0, (t - (st.last || t)) / 1000)); st.last = t; st.t += dt; st.frames++; size(); if (!S) return;
      if (st.mixT < 1) { st.mixT = calm ? 1 : Math.min(1, (t - st.mixAt) / 2600); place(st.mixT * st.mixT * (3 - 2 * st.mixT)); } paint();
      // held keys, then the slow journey when nobody has touched it for a minute
      if (held.size) { const turn = 1.1 * dt, fly = clamp((st.ext || 9) * .5, 3, 9) * dt; if (held.has('ArrowLeft')) cam.tyaw -= turn; if (held.has('ArrowRight')) cam.tyaw += turn; if (held.has('ArrowUp')) cam.tpitch = Math.min(1.45, cam.tpitch + turn); if (held.has('ArrowDown')) cam.tpitch = Math.max(-1.45, cam.tpitch - turn);
        const f = (held.has('w') || held.has('PageUp') ? 1 : 0) - (held.has('s') || held.has('PageDown') ? 1 : 0); if (f) for (let c = 0; c < 3; c++) cam.tp[c] = clamp(cam.tp[c] + bas.f[c] * fly * f, -90, 90); cam.rate = 8; st.idle = t; }
      if (!calm && !st.drift && !st.down && t - st.idle > 60000) drift(true);
      if (st.drift && !calm) { if (st.now < 0 && st.t - st.tour > 26 && S.k) { st.tour = st.t; const c = Math.floor(st.t * 7.3) % S.k; st.anchor = [S.cen[c * 4], S.cen[c * 4 + 1], S.cen[c * 4 + 2]]; } else if (st.now >= 0) posOf(st.now, st.anchor);
        st.orbit += dt * .045; const rad = 5.2 + 1.8 * Math.sin(st.t * .05), a = st.anchor; cam.tp = [a[0] + Math.sin(st.orbit) * rad, a[1] + 1.1 + .7 * Math.sin(st.t * .037), a[2] + Math.cos(st.orbit) * rad]; look(a, cam.tp); cam.rate = .45; }
      for (const b of solids) for (const p of [cam.tp, cam.p]) { const v = [0, 1, 2].map(c => p[c] - b.c[c]), m = room(b); let l = Math.hypot(...v); if (l >= m) continue; if (p === cam.p) { v[1] += m * .04; l = Math.hypot(...v); } for (let c = 0; c < 3; c++) p[c] = b.c[c] + v[c] / (l || 1) * m; }   // on the way somewhere you go round a planet, over the top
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
      const np = st.now >= 0 && st.now < S.n, nw = [0, 0, 0]; if (np) { const b = st.now * 14, m = st.mixT, e2 = m * m * (3 - 2 * m); for (let c = 0; c < 3; c++) nw[c] = S.star[b + c] + (S.star[b + 3 + c] - S.star[b + c]) * e2; }
      // 1. the glow, small
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, glowTex, 0); gl.viewport(0, 0, GW, GH); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(P.puff.p); gl.uniformMatrix4fv(P.puff.u.vp, false, vpM); gl.uniform3fv(P.puff.u.cam, cam.p); gl.uniform2f(P.puff.u.res, GW, GH); gl.uniform1f(P.puff.u.foc, GH / 2 / th); gl.bindVertexArray(vPuff); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nPuff);
      if (np) { const c = S.col, b = st.now * 3; gl.bindBuffer(gl.ARRAY_BUFFER, nowB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([nw[0], nw[1], nw[2], 2.6 + st.pulse * .9, c[b], c[b + 1], c[b + 2], .1 + st.pulse * .5])); gl.bindVertexArray(vNow); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); }
      // 2. the picture (a small library seen from far away would be a faint smudge: its glow is lifted there)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, softTex, 0); gl.viewport(0, 0, QW, QH); gl.disable(gl.BLEND); gl.useProgram(P.sky.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, glowTex); gl.uniform1i(P.sky.u.dust, 0); gl.uniform1i(P.sky.u.glow, 1);
      gl.uniform3fv(P.sky.u.R, r); gl.uniform3fv(P.sky.u.U, u); gl.uniform3fv(P.sky.u.F, f); gl.uniform3fv(P.sky.u.accent, accent); gl.uniform3f(P.sky.u.deep, .006 + NEB[0][0] * .05, .007 + NEB[0][1] * .05, .014 + NEB[0][2] * .06); gl.uniform3fv(P.sky.u.bandC, bandC); gl.uniform2f(P.sky.u.tanH, th * asp, th); gl.uniform3f(P.sky.u.near, cam.p[0] * .0035, cam.p[1] * .0035, cam.p[2] * .0035); gl.uniform1f(P.sky.u.expo, st.expo); gl.uniform1f(P.sky.u.gain, st.gain = 1 + (st.lift || 0) * clamp((away() - 6) / 8, 0, 1)); gl.bindVertexArray(vFull); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(P.spread.p); gl.bindTexture(gl.TEXTURE_2D, softTex); gl.uniform1i(P.spread.u.pic, 1); gl.uniform1f(P.spread.u.t, st.t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // 3. far stars, the thread, the songs
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.far.p); gl.uniformMatrix4fv(P.far.u.rot, false, rotM); gl.uniform1f(P.far.u.t, st.t); gl.uniform1f(P.far.u.dpr, dpr); gl.uniform1f(P.far.u.tw, calm ? 0 : 1); gl.bindVertexArray(vFar); gl.drawArrays(gl.POINTS, 0, FAR); if (!calm) meteor(); worlds(dt); gl.blendFunc(gl.ONE, gl.ONE);
      if (nPast + nAhead) { gl.useProgram(P.line.p); gl.uniformMatrix4fv(P.line.u.vp, false, vpM); gl.uniform2f(P.line.u.res, W / 2, H / 2); gl.uniform1f(P.line.u.w, 1.25 * dpr); gl.bindVertexArray(vLine);
        if (nPast) { gl.uniform3f(P.line.u.tint, 1, .9, .74); gl.uniform1f(P.line.u.dash, 0); gl.uniform1f(P.line.u.t, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nPast); }
        if (nAhead) { gl.uniform3f(P.line.u.tint, .55 + accent[0] * .45, .55 + accent[1] * .45, .55 + accent[2] * .45); gl.uniform1f(P.line.u.dash, .3); gl.uniform1f(P.line.u.t, calm ? 0 : st.t * .35); gl.bindBuffer(gl.ARRAY_BUFFER, lineB); for (const [loc, sz, o2] of [[1, 4, 0], [2, 4, 4], [3, 2, 8]]) gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 40, nPast * 40 + o2 * 4); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nAhead); for (const [loc, sz, o2] of [[1, 4, 0], [2, 4, 4], [3, 2, 8]]) gl.vertexAttribPointer(loc, sz, gl.FLOAT, false, 40, o2 * 4); } }
      const U = P.star.u; gl.useProgram(P.star.p); gl.uniformMatrix4fv(U.vp, false, vpM); gl.uniform3fv(U.cam, cam.p); gl.uniform2f(U.res, W, H); gl.uniform4f(U.now, nw[0], nw[1], nw[2], np ? st.pulse : 0); gl.uniform1f(U.t, st.t); gl.uniform1f(U.mixT, st.mixT * st.mixT * (3 - 2 * st.mixT)); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.tw, calm ? 0 : 1); gl.uniform1f(U.flareT, st.t - st.flareAt); gl.uniform1f(U.search, st.found ? 1 : 0); gl.uniform1f(U.fall, st.fall); gl.uniform4fv(U['bod[0]'], BOD);
      gl.bindVertexArray(vField); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nField); gl.bindVertexArray(vStar); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.n); gl.bindVertexArray(null);
      // names, fading with distance; the card and the ring of the star under the mouse (or the one Tab stands on)
      const taken = []; for (const L of st.names) { const p = L.p, w = vpM[3] * p[0] + vpM[7] * p[1] + vpM[11] * p[2] + vpM[15]; let op = 0, x = 0, y = 0; if (w > .5) { x = st.cw / 2 + (vpM[0] * p[0] + vpM[4] * p[1] + vpM[8] * p[2] + vpM[12]) / w * st.cw / 2; y = st.ch / 2 - (vpM[1] * p[0] + vpM[5] * p[1] + vpM[9] * p[2] + vpM[13]) / w * st.ch / 2; op = clamp((w - 2) / 3, 0, 1) * clamp((70 - w) / 40, 0, 1) * (st.found ? .35 : 1); if (x < 110 || x > st.cw - 110 || y < 70 || y > st.ch - 90 || taken.some(q => Math.abs(q[0] - x) < 130 && Math.abs(q[1] - y) < 26)) op = 0; else if (op > .02) taken.push([x, y]); }
        const oq = Math.round(op * 20) / 20; if (oq !== L.o) { L.o = oq; L.el.style.opacity = oq; } if (oq) L.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; }
      if (!st.down && st.mx >= 0 && st.focus < 0 && (st.frames & 3) === 0) st.hover = pick(st.mx, st.my);
      const sh = st.focus >= 0 ? st.focus : st.hover; if (sh >= 0 && sh < S.n && S.scr[sh * 3 + 2] > 0) show(sh, S.scr[sh * 3], S.scr[sh * 3 + 1]); else show(-1);
    }
    /* for the tests: at the start at once, turned round by yaw and pitch, or in front of a planet, far of its radii away and turn round it */
    const jump = (p, yaw, pitch) => { cam.tp = p; cam.p = p.slice(); cam.tyaw = cam.yaw = yaw; cam.tpitch = cam.pitch = pitch; }, snap = (yaw = 0, pitch = 0) => { const c = home(); jump(c.p, c.yaw + yaw, c.pitch + pitch); };
    const visit = (i, far = 3, turn = 0, up = 0) => { const b = bodies[i], h = home().p, a = Math.atan2(h[0] - b.c[0], h[2] - b.c[2]) + turn, p = [b.c[0] + Math.sin(a) * Math.cos(up) * far * b.r, b.c[1] + Math.sin(up) * far * b.r, b.c[2] + Math.cos(a) * Math.cos(up) * far * b.r]; jump(p, 0, 0); look(b.c, p); jump(p, cam.tyaw, cam.tpitch); };
    size(); cv.style.cursor = 'grab'; st.raf = requestAnimationFrame(frame);
    return {
      set, now, thread, find, go, drift, key, snap, visit, point(i) { st.focus = S && i >= 0 && i < S.n ? i : -1; st.hover = -1; st.ring = null; },   // the star the card stands on until the mouse moves: Enter plays it
      home() { touched(); const c = home(); cam.tp = c.p; cam.tyaw = c.yaw; cam.tpitch = c.pitch; cam.rate = calm ? 30 : 1.6; },
      state: () => ({ frames: st.frames, n: S ? S.n : 0, groups: S ? S.k : 0, puffs: nPuff, names: st.names.length, cam: cam.p.map(v => +v.toFixed(2)), drift: st.drift, now: st.now, hover: st.hover, focus: st.focus, past: nPast, ahead: nAhead, gain: st.gain, away: S ? away() : 0, ext: st.ext, planets: bodies.map(b => ({ c: b.c, r: b.r, painted: b.done })), W, H, gpu: (() => { const x = gl.getExtension('WEBGL_debug_renderer_info'); return x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; })() }),
      where: i => S && i >= 0 && i < S.n && S.scr[i * 3 + 2] > 0 ? [S.scr[i * 3], S.scr[i * 3 + 1]] : null,
      destroy() { st.dead = true; cancelAnimationFrame(st.raf); for (const f of off) f(); held.clear(); for (const b of bufs) gl.deleteBuffer(b); for (const k in P) gl.deleteProgram(P[k].p); for (const t of [cube, glowTex, softTex, ...texs]) gl.deleteTexture(t); if (easel) { gl.deleteTexture(easel.high); gl.deleteFramebuffer(easel.fb); } gl.deleteFramebuffer(fb); const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); cv.width = cv.height = 1; cv.remove(); labels.textContent = ''; card.hidden = true; ring.hidden = true; card.innerHTML = ''; delete card.dataset.i; S = null; },
    };
  }
  return { create, layout };
})();
