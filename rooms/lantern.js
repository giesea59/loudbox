'use strict';
/* Lantern Festival: the river at night, seen from a low boat. Every song is a small raft with two paper lanterns: one with the cover printed on it,
   one with the name brushed in ink. The list's order is the river's order: you drift along it. World: x down the river (the way the list goes),
   y across it, away from you, z up, metres; the water lies at z = 0, your eye at y = -D. The rafts float in L.rows loose rows; the walk is counted
   in columns of PX metres. The far bank with the town is BANK away: four strips that repeat, drawn once in Blender (each by its lamps and by the moon).
   The lanterns are models too: lantern.bin, their colours (-c) and how their own flames light them (-l: the cover's flame, the name's, the open sky). */
Rooms.add('lantern', R => {
const W = R.W, gl = R.gl, { hash, clamp } = Rooms, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PX = .82, D = 3.4, BANK = 58, PER = 102.4, HPER = 341.3, XL = -.215, RL = .132, ZL = .058, HL = .30, XS = .165, CW = 450, CH = 160, CU = CH / CW, KINDS = ['box', 'barrel', 'hex', 'lotus', 'house', 'fish'], RATE = [.24, .48, .67, .80, .95, 1];
const HOOK = [-.372, -.150, .398];   // a liked song's charm hangs from a bent stick at the raft's corner
const MOON = (() => { const a = -.25, e = .185; return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]; })();
const L = { rows: 3, cols: 0, EZ: 1.15, f: 1500, pitch: .13, fov: .63, half: 3, ppm: 430, Y: [2, 1, 0] };
const LX = 256, LY = 32, LS = .2;   // the light over the water: a small map of what the lanterns throw round them
let mesh = {}, mat = {}, tex = {}, lf = null, lfv = null, inst = {}, cnt = {}, mats = [], kern = null;
let alike = null, armed = false, fly = null, gone = [], tilt = 0, tiltT = 9, gather = -9, booms = [], lastHover = -1, smokes = [], freed = new Map(), nexts = [], nextT = -9, strung = [], bans = [], banTex = null, tint3 = null;
const live = new Map();   // what a lantern is doing just now, by the song's key: flame, lift
const F4 = n => new Float32Array(16 * n), buf = { ball: F4(900), far: F4(700), toro: F4(90), charm: F4(120), ban: F4(16) };

/* ---------- the shaders ---------- */
// whole-number dice: the same on every graphics chip
const NZ = `float ih(ivec2 p){ uvec2 q = uvec2(p)*uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y)*1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8)*(1./16777216.); }
float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); ivec2 I = ivec2(i); return mix(mix(ih(I), ih(I + ivec2(1, 0)), f.x), mix(ih(I + ivec2(0, 1)), ih(I + ivec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= .5; } return s; }
`;
const GLOWS = `uniform sampler2D lf; uniform vec4 lq; vec3 near_(vec3 p){ float z = max(p.z - .25, 0.)*2.4; return texture(lf, vec2((p.x - lq.x)*lq.y, (p.y - lq.z)*lq.w)).rgb/(1. + z*z); }
vec3 fire(float k){ return mix(vec3(1., .27, .045), vec3(1., .64, .25), clamp(k, 0., 1.)); }
`;
const SKY = `uniform float time; uniform vec3 moonD; ${NZ}
void heaven(inout vec3 c, vec3 d){ float el = d.z, az = atan(d.x, d.y), up = clamp(el, 0., 1.);
  vec3 col = mix(vec3(.010, .017, .050), vec3(.034, .050, .108), pow(1. - up, 5.)); col += vec3(.13, .055, .022)*exp(-up*12.)*.6;             // the town's glow low in the air
  float ca = dot(d, moonD), ang = acos(clamp(ca, -1., 1.)); vec3 rt = normalize(cross(moonD, vec3(0., 0., 1.))), uv = cross(rt, moonD); vec2 q = vec2(dot(d, rt), dot(d, uv))/.034; float r = length(q);
  // thin cloud, drifting: silver where the moon is behind it
  vec2 cp = vec2(az*3.2, el*11.) + vec2(time*.006, 0.); float cl = fb(cp + fb(cp*2.3 + 7.)*.9), dens = smoothstep(.44, .80, cl)*smoothstep(.0, .10, el)*smoothstep(.75, .25, el);
  // stars, a few of them bright
  vec2 sp = vec2(az, asin(clamp(el, -1., 1.)))*90.; ivec2 si = ivec2(floor(sp)); float sh = ih(si), sr = length(fract(sp) - .15 - .7*vec2(ih(si + 7), ih(si + 13))), sw = max(fwidth(sp.x)*1.1, .03);
  col += vec3(.8, .85, 1.)*smoothstep(sw, 0., sr)*pow(sh, 9.)*2.4*(.7 + .3*sin(time*(1.5 + sh*4.) + sh*60.))*(1. - dens)*smoothstep(.0, .1, el);
  float hal = exp(-ang*11.)*.10 + exp(-ang*34.)*.16; col += vec3(.45, .56, .78)*hal*(.75 + .5*cl);
  vec3 cc = vec3(.030, .042, .078) + vec3(.60, .68, .82)*(exp(-ang*5.)*.16 + exp(-ang*15.)*.42)*(.25 + .75*(1. - smoothstep(.50, .92, cl))); col = mix(col, cc, dens*.85);
  if (r < 1.02){ float fw = fwidth(r)*1.5; vec2 mq = q*1.25; float mar = fb(mq*1.35 + 4.2), cr = vn(q*8. + 2.), rays = fb(q*5. + 9.), alb = mix(.34, 1., smoothstep(.36, .60, mar))*(.84 + .22*cr + .14*rays), limb = pow(max(1. - r*r, 0.), .16);
    col = mix(col, vec3(1., .95, .84)*1.55*alb*limb, smoothstep(1., 1. - fw, r)*(1. - dens*.62)); }
  // mountains behind the town, two ridges in the haze
  float h1 = .075 + .13*fb(vec2(az*2.1 + 3., 1.)) + .012*vn(vec2(az*23., 2.)), h2 = .035 + .07*fb(vec2(az*4.3 + 9., 5.)) + .005*vn(vec2(az*110., 3.));
  if (el < h1) col = mix(vec3(.036, .047, .088), vec3(.019, .028, .058), smoothstep(0., h1, el))*(1. + .5*max(0., vn(vec2(az*60. + el*90., el*40.)) - .4));
  if (el < h2) col = mix(vec3(.036, .040, .066), vec3(.012, .018, .036), smoothstep(0., h2, el));
  // lanterns that were let go earlier tonight, far up
  for (int l = 0; l < 3; l++){ float S = l == 0 ? 8. : l == 1 ? 15. : 32., sz = l == 0 ? .070 : .1, sp2 = l == 0 ? .008 : l == 1 ? .005 : .003; vec2 g = vec2(az*S + float(l)*3.7, el*S - time*sp2*S); ivec2 gi = ivec2(floor(g)) + ivec2(l*91, 0); float hh = ih(gi);
    if (hh > (l == 0 ? .14 : .42) || el < h1 + .01) continue; vec2 o = .2 + .6*vec2(ih(gi + 3), ih(gi + 5)); o.x += sin(time*.25 + hh*40.)*.06; vec2 p = (fract(g) - o)/sz; p.x += .06*sin(time*.4 + hh*70.)*p.y; float w2 = p.y > .2 ? .52 - .55*(p.y - .2)*(p.y - .2)/.18*.42 : .36 + .22*smoothstep(-.62, .2, p.y), sd = max(abs(p.x) - w2, abs(p.y) - .62), e = max(fwidth(g.y)/sz*1.2, .06);
    float body = smoothstep(e, -e, sd), fl = mix(1.5, .30, smoothstep(-.62, .5, p.y))*(.85 + .15*sin(time*(3. + hh*5.) + hh*90.))*(.82 + .18*cos(p.x*9.)); col = mix(col, mix(vec3(1.5, .42, .09), vec3(1.9, .90, .30), clamp(fl*.7, 0., 1.))*fl*(l == 0 ? .95 : .8), body*(1. - dens*.6)*smoothstep(h1 + .01, h1 + .05, el)); }
  c = col; }`;
/* A lantern, a raft, a scroll of paper: what a corner is stands in its colour's red (paper from .55 up, .6 petals, .8 red paper, .25 bamboo and boards, .4 lacquer), green: something is printed here (where: U1).
   TI: the card's cell, how the flame burns, 1 liked + how often it was lit (0 to .95), a seed */
const LAN = `${NZ}${GLOWS}${Rooms.CARD} uniform sampler2D own; uniform vec3 sky0;
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec3 n = normalize(N); if (dot(n, eye - P) < 0.) n = -n; s.n = n; float seed = TI.w, fl = TI.y, liked = step(1., TI.z), wear = fract(TI.z), lit = min(fl, 1.), low = mix(.66, 1., lit) + max(fl - 1., 0.)*.6;
  vec3 l = texture(own, U).rgb, alb = texture(map, U).rgb; float main_ = l.r*l.r*fl, name_ = l.g*l.g*low, k = main_*1.5 + name_*1.25; bool nm = O.x > -.05, paper = C.r > .55;
  if (paper){ vec3 pr = vec3(1.), tint = vec3(1.); float thick = 1.; bool petal = C.r < .7;
    float cl = fb(U*41. + seed*9.);
    if (C.g > .5 && TI.x > -.5){ if (nm) pr = card(vec2(${CU.toFixed(4)} + U1.x*${(1 - CU).toFixed(4)}, U1.y)).rgb; else { float ed = min(min(U1.x, 1. - U1.x), min(U1.y, 1. - U1.y)); pr = card(vec2(U1.x*${CU.toFixed(4)}, U1.y)).rgb; pr = mix(vec3(1.), .07 + .93*pow(pr, vec3(.78)), smoothstep(.0, .045, ed - .05*cl + .012)*.96); } }
    if (!nm && !petal && C.r > .9){ if (liked > .5) tint = mix(vec3(1., .20, .09), vec3(1., .52, .36), C.g*.75);
      if (wear > .34 && C.g > .5){ vec2 pc = vec2(.18 + .64*fract(seed*7.7), .2 + .6*fract(seed*3.3)), pd = abs(U1 - pc) - vec2(.09 + .07*fract(seed*5.1), .085); float pt = smoothstep(.010, .0, max(pd.x, pd.y)), rim = pt*smoothstep(.022, .004, -max(pd.x, pd.y)); thick *= 1. - pt*.30 - rim*.22; }   // a patch: paper twice
      thick *= 1. - wear*.55*smoothstep(.55, .05, l.r)*(.6 + .8*cl);                                                                       // lit often: brown where the smoke gathers
      if (C.g > .5 && fract(seed*13.7) < .07){ vec2 mp = U1 - vec2(.5 + .3*sin(time*.7 + seed*9.), .55 + .22*sin(time*1.1 + seed*4.)); mp.x = abs(mp.x); float flap = .55 + .45*abs(sin(time*17. + seed*30.)), m = smoothstep(.014, .0, length(vec2(mp.x/flap - .05, mp.y*1.3)) - .045) + smoothstep(.006, .0, length(vec2(mp.x*3., mp.y)) - .03); thick *= 1. - .75*min(m, 1.)*lit; } }   // a moth got in
    thick *= .90 + .22*(cl - .5); if (petal) k *= .9;
    s.base = alb*pr*tint*.5; s.rough = .95; s.emis = fire(k*thick*.95)*k*thick*alb*alb*pr*tint*1.62; s.sss = .5;
    s.emis += s.base*(near_(P + n*.34)*vec3(1., .9, .8)*.85 + sky0*(.35 + .65*l.b)*(.6 + .4*n.z));
  } else { float wet = smoothstep(.030, .004, P.z); s.base = alb*mix(1., .5, wet); s.rough = C.r > .35 ? .32 : mix(.62, .16, wet); s.ao = l.b; vec3 f = near_(P + n*.22);
    s.emis = s.base*(fire(k*1.6)*k*2.6 + f*1.5 + sky0*l.b*(.55 + .45*n.z)); } }`;
const WATER = `${NZ}${GLOWS}
uniform vec4 fw; uniform vec3 fwc; uniform vec4 ring[6];
float wv(vec2 q, float t){ return vn(q*vec2(.9, 2.3) + vec2(t*.22, t*.05))*.55 + vn(q*vec2(2.7, 6.1) + vec2(-t*.4, t*.21))*.3 + vn(q*vec2(8., 17.) + vec2(t*.7, -t*.5))*.15; }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = P.xy; vec3 v = eye - P; float d = length(v), far = 1./(1. + d*.06), e = .03; v /= d;
  float h = wv(q, time), hx = wv(q + vec2(e, 0.), time), hy = wv(q + vec2(0., e), time); vec2 g = vec2(hx - h, hy - h)/e*.040*mix(.35, 1., far);
  for (int i = 0; i < 6; i++){ vec2 a = q - ring[i].xy; float r = length(a), u = time - ring[i].z; if (u < 0. || u > 4. || ring[i].w <= 0.) continue; float x = r - u*.42; g += a/max(r, .01)*sin(x*42.)*exp(-x*x*70.)*ring[i].w*exp(-u*1.1)*smoothstep(0., .06, r); }   // rings: something fell in, something came up
  s.n = normalize(vec3(-g, 1.)); s.base = vec3(.003, .006, .010); s.rough = .08; s.mirror = 0.; s.ao = 1.; vec3 L0 = near_(P);
  // koi under the surface, seen where the lanterns light the water
  vec3 koiC = vec3(0.); float koiM = 0.; if (q.y < 7. && q.y > -3.) for (int i = 0; i < 2; i++){ vec2 cs = vec2(5.5, 2.6), off = float(i)*vec2(.5, .37), c = q/cs + off + g*.35; ivec2 ci = ivec2(floor(c)); float hh = ih(ci + ivec2(i*31, 5)); if (hh > .5) continue;
    float tt = time*(.16 + hh*.2) + hh*40.; vec2 pos = (vec2(ci) + .5 - off)*cs + vec2(sin(tt)*1.9, sin(tt*1.7 + hh*9.)*.6), dir = normalize(vec2(cos(tt)*1.9, cos(tt*1.7 + hh*9.)*1.02)), l = vec2(dot(q - pos, dir), dot(q - pos, vec2(-dir.y, dir.x)));
    l.y += sin(l.x*13. - time*5. + hh*20.)*.02*smoothstep(.1, -.25, l.x); float wd = .062*smoothstep(-.3, -.05, l.x)*smoothstep(.22, .0, l.x) + .040*smoothstep(-.2, -.3, l.x)*smoothstep(-.37, -.3, l.x), m = smoothstep(.016, -.016, abs(l.y) - wd)*step(-.37, l.x)*step(l.x, .22);
    koiC = mix(koiC, mix(vec3(.95, .26, .04), vec3(.9, .82, .70), step(.5, vn(l*vec2(9., 14.) + hh*30.))), m); koiM = max(koiM, m); }
  float nv = max(dot(s.n, v), 0.), F = .022 + .978*pow(1. - nv, 5.); F = min(F*1.25, 1.);
  vec3 deep = vec3(.0035, .0075, .013)*(1.2 - far) + vec3(.050, .026, .010)*L0*(.55 + .9*h);                                              // the water itself, lit a little way down
  deep = mix(deep, koiC*(L0*vec3(.20, .15, .11) + vec3(.004, .006, .010)), koiM*.85);
#ifdef MIRROR
  // what the ripples throw back: the farther, the longer it is drawn toward you
  vec2 p0 = gl_FragCoord.xy*px; vec3 m = vec3(0.); float wsum = 0.; vec2 g2 = vec2(vn(q*vec2(1.7, 5.) + time*.3) - .5, vn(q*vec2(2.1, 6.3) - time*.37 + 9.) - .5)*.05;
  for (int i = 0; i < 4; i++){ float a = .35 + float(i)*.55, w = 1. - float(i)*.17; vec2 o = -(g*a + g2*(a - .9))*vec2(.13, .46); m += texture(refl, clamp(p0 + o, .002, .998)).rgb*w; wsum += w; } m /= wsum;
  s.emis = m*F + deep*(1. - F);
#else
  s.emis = deep;
#endif
  s.emis += vec3(.010, .015, .028)*F*(.3 + .7*h);                                                                                          // the night sky lies on it even where no light does
  float fx = (P.x - fw.x)/7.; s.emis += fwc*fw.y*exp(-fx*fx)*smoothstep(.45, .8, h + .25*vn(q*vec2(3., 11.)))*smoothstep(4., 14., P.y)*.9; s.rough = 1.; s.base = vec3(0.); }`;   // fireworks, the second time: in the river
/* a strip of the far bank: its lamps (they breathe, and the kick goes through them), the moon on it, the haze over the water at its foot */
const STRIP = `${NZ} uniform sampler2D moonT; uniform vec4 st, at, dr; uniform vec3 haze;
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float v = (P.z - st.y)/(st.z - st.y); vec2 q = vec2(P.x/st.x, mix(at.x, at.y, v)); vec4 a = texture(map, q); if (a.a < .02 || v < 0. || v > 1.) discard; vec3 m = texture(moonT, q).rgb, l = a.rgb*3.;
  float hot = max(l.r, .001); vec2 cell = vec2(P.x/1.7, P.z/1.5); float br = vn(cell + vec2(0., time*.9))*.5 + vn(cell*2.3 + vec2(time*2.1, 0.))*.5; l *= at.z*(.80 + .40*br + dr.x*.5*step(.55, vn(floor(cell)*3.7)));
  vec3 col = l + m*.5*at.w; float hz = haze.x*exp(-max(P.z, 0.)*haze.y); col = mix(col, vec3(.050, .040, .052) + vec3(.035, .016, .006)*vn(vec2(P.x*.13, time*.05)), clamp(hz + haze.z, 0., .9)); s.base = vec3(0.); s.emis = col; s.alpha = a.a; s.rough = 1.; }`;
const BRIDGE = `${NZ}${GLOWS}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = abs(N.x) > .5 ? P.yz : P.xy; float pl = q.x/.22, id = floor(pl), r = ih(ivec2(int(id), 9)), gap = smoothstep(.0, .06, min(fract(pl), 1. - fract(pl))), gr = fb(vec2(q.x*3. + r*9., q.y*30.));
  s.base = mix(vec3(.10, .035, .022), vec3(.24, .09, .05), gr)*(.6 + .6*r)*mix(.25, 1., gap); s.rough = .7; float under = smoothstep(.2, -.6, N.z);
  s.emis = s.base*(near_(vec3(P.xy, .2))*(1. + 5.*under) + vec3(1., .4, .12)*(.35 + .5*(1. - under)) + vec3(.05, .07, .12)); }`;
const GLOW = `void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ s.base = vec3(0.); s.rough = 1.; float nv = abs(dot(normalize(N), normalize(eye - P))); s.emis = TI.rgb*(1.2 - O.z*.45)*(.55 + .6*nv)*(.86 + .14*sin(time*(2.3 + TI.w*5.) + TI.w*70.)); }`;
// a cloth between two poles: whose lanterns are moored here
const CLOTH = `${NZ}${GLOWS} uniform vec4 bg_; void bendc(){}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec3 n = normalize(N); if (dot(n, eye - P) < 0.) n = -n; float f = sin(O.x*9. + time*1.3 + TI.w*20.)*.5 + .5; if (C.r > .5){ vec4 t = texture(map, vec2(U.x, (U.y + TI.x)/8.)); float wv = vn(U*vec2(420., 130.)); s.base = t.rgb*(.8 + .3*wv); s.emis = s.base*(near_(vec3(P.xy, .3))*1.6 + vec3(.9, .42, .15)*.34 + vec3(.05, .07, .12))*(.72 + .4*f); s.rough = .95; } else { s.base = vec3(.14, .10, .05)*(.6 + .8*vn(O.xz*vec2(9., 60.))); s.emis = s.base*(near_(vec3(P.xy, .3))*1.6 + vec3(.05, .07, .12)); s.rough = .7; } }`;

/* ---------- small shapes made here ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const Shape = () => { const a = [], n = [], u = [], c = [], ix = []; const S = { a, n, u, c, ix,
  v(p, nn, uv, col) { a.push(p[0], p[1], p[2]); n.push(nn[0], nn[1], nn[2]); u.push(uv[0], uv[1]); c.push(...col); return a.length / 3 - 1; },
  quad(p0, p1, p2, p3, col = [0, 0, 0, 1], uv = [0, 1, 1, 1, 1, 0, 0, 0]) { const b = a.length / 3, nn = norm(cross(sub(p1, p0), sub(p3, p0))); [p0, p1, p2, p3].forEach((p, i) => S.v(p, nn, [uv[i * 2], uv[i * 2 + 1]], col)); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); return S; },
  box(x0, x1, y0, y1, z0, z1, col) { S.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col); S.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], col); S.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], col); S.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col); S.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); S.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], col); return S; },
  mesh() { return W.mesh({ a, n, u, c, i: ix }); } }; return S; };
function ball(rows, segs) { const S = Shape(); for (let j = 0; j <= rows; j++) for (let i = 0; i <= segs; i++) { const t = j / rows * Math.PI, a = i / segs * 6.2832, p = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)]; S.v(p, p, [i / segs, j / rows], [0, 0, 0, 1]); } for (let j = 0; j < rows; j++) for (let i = 0; i < segs; i++) { const p = j * (segs + 1) + i; S.ix.push(p, p + segs + 1, p + segs + 2, p, p + segs + 2, p + 1); } return S.mesh(); }
function dots() { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 32, 9, 20, 0, 0, 7); g.fill(); for (let i = 0; i < 30; i++) { g.globalAlpha = .12; g.beginPath(); g.arc(96 + (hash('d', i) - .5) * 30, 32 + (hash('e', i) - .5) * 30, 5 + hash('f', i) * 10, 0, 7); g.fill(); } return c; }

/* ---------- a song's paper: the cover (left, a square) and the name (right) ---------- */
const INK = '"Ink Free", "Segoe Print", "Segoe UI", sans-serif';
// one stroke of the brush through some points: it swells, thins out and runs dry
function brush(g, pts, w, H, dry = .5) { for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], t = i / (pts.length - 1), ww = w * (.35 + .85 * Math.sin(Math.PI * Math.min(1, .12 + t * .9)) + (H(i + 300) - .5) * .18); g.lineWidth = ww; g.globalAlpha = 1 - dry * .5 * t; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } g.globalAlpha = 1; }
const MOTIF = [
  (g, s, H) => { const p = [], a = H(41) * 6.28; for (let i = 0; i <= 40; i++) { const t = a + i / 40 * 5.5; p.push([Math.cos(t) * s * .30, Math.sin(t) * s * .30]); } brush(g, p, s * .085, H); },   // a circle in one stroke
  (g, s, H) => { for (let k = 0; k < 2; k++) { const x = (k - .4) * s * .24, p = []; for (let i = 0; i <= 5; i++) { const y = s * .36 - i * s * .145; g.lineWidth = s * .040; g.beginPath(); g.moveTo(x + i * s * .012, y); g.lineTo(x + (i + 1) * s * .012, y - s * .125); g.stroke(); p.push([x + i * s * .012, y]); } for (let j = 0; j < 6; j++) { const [bx, by] = p[2 + j % 4], a = -.5 + (H(50 + j + k * 9) - .5) * 1.6 + (j % 2 ? 0 : Math.PI * .75), l = s * (.16 + .08 * H(60 + j)); brush(g, [[bx, by], [bx + Math.cos(a) * l * .4, by + Math.sin(a) * l * .3], [bx + Math.cos(a) * l * .75, by + Math.sin(a) * l * .7 + s * .02], [bx + Math.cos(a) * l, by + Math.sin(a) * l + s * .05]], s * .035, H, .2); } } },   // bamboo
  (g, s, H) => { g.save(); g.fillStyle = 'rgba(190,38,18,.88)'; g.beginPath(); g.arc(s * (.10 + H(41) * .1), -s * .16, s * .115, 0, 7); g.fill(); g.restore(); for (let k = 0; k < 3; k++) { const y = s * (.08 + k * .12), p = []; for (let i = 0; i <= 18; i++) { const x = -s * .42 + i / 18 * s * .84; p.push([x, y - s * (.24 - k * .07) * Math.exp(-((((x / s) - (k % 2 ? .14 : -.12)) * 5) ** 2)) - Math.sin(i * .9 + k + H(44) * 6) * s * .012]); } brush(g, p, s * (.030 - k * .004), H, .7); } },   // hills and a red sun
  (g, s, H) => { const p = []; for (let i = 0; i <= 12; i++) p.push([-s * .38 + i / 12 * s * .72, s * .28 - i / 12 * s * .46 + Math.sin(i * .8 + H(41) * 6) * s * .03]); brush(g, p, s * .040, H, .3); for (let j = 0; j < 7; j++) { const [x, y] = p[2 + Math.floor(H(70 + j) * 10)], a = H(80 + j) * 6.28, d = s * (.05 + .07 * H(90 + j)), cx = x + Math.cos(a) * d, cy = y + Math.sin(a) * d - s * .03, r = s * (.028 + .014 * H(95 + j)); g.fillStyle = 'rgba(196,48,72,.85)'; for (let q = 0; q < 5; q++) { const b = q / 5 * 6.28 + H(99 + j) * 6; g.beginPath(); g.arc(cx + Math.cos(b) * r, cy + Math.sin(b) * r, r * .72, 0, 7); g.fill(); } } },   // a twig in blossom
  (g, s, H) => { for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) { const x = (j - 1.5 + (k % 2) * .5) * s * .25, y = s * (.02 + k * .14); for (const r of [.125, .08, .038]) { const p = []; for (let i = 0; i <= 10; i++) { const a = Math.PI + i / 10 * Math.PI; p.push([x + Math.cos(a) * s * r, y + Math.sin(a) * s * r]); } brush(g, p, s * .017, H, .4); } } const m = []; for (let i = 0; i <= 14; i++) { const a = -2.6 + i / 14 * 4.3; m.push([Math.cos(a) * s * .10 + s * .13, Math.sin(a) * s * .10 - s * .27]); } brush(g, m, s * .035, H, .2); }];   // waves under a moon
function paint(g, t, k, w, h) {
  const key = t.key, H = n => hash(key, n); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const im = t.cover ? R.cover(t, k) : null;
  if (im) { g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, h, h); }
  else { g.save(); g.translate(h / 2, h * .52); g.strokeStyle = g.fillStyle = 'rgba(28,15,9,.92)'; g.lineCap = 'round'; g.lineJoin = 'round'; MOTIF[Math.floor(H(40) * MOTIF.length)](g, h * .98, H); g.restore(); }   // no cover: something small painted with a brush
  g.save(); g.translate(h, 0); const x0 = h * .085, tw = w - h - x0 * 2, title = String(t.title || ''), artist = String(t.artist || ''), top = h * .10, room = h - top * 2; g.beginPath(); g.rect(0, 0, w - h, h); g.clip(); g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(20,10,6,.97)';
  let fs = 0, lines = [title]; const aH = h * .145;
  for (const f of [.30, .265, .235, .205, .18, .16, .142]) { fs = h * f; g.font = `700 ${fs}px ${INK}`; const max = Math.max(1, Math.floor((room - aH * 1.25) / (fs * 1.02))); let ok = false; for (let n = 1; n <= max && !ok; n++) { lines = Rooms.lines(title, n, x => g.measureText(x).width); ok = lines.every(l => g.measureText(l).width <= tw); } if (ok) break; }
  const lh = fs * 1.02, total = lines.length * lh + aH * 1.25; let y = top + (room - total) / 2 + fs * .80;
  g.lineWidth = h * .009; g.strokeStyle = 'rgba(20,10,6,.8)'; for (const l of lines) { const ww = Math.min(tw, g.measureText(l).width); g.strokeText(l, (w - h - ww) / 2, y, tw); g.fillText(l, (w - h - ww) / 2, y, tw); y += lh; }
  g.font = `700 ${aH}px ${INK}`; g.fillStyle = 'rgba(122,24,8,.96)'; const aw = Math.min(tw, g.measureText(artist).width); g.fillText(artist, (w - h - aw) / 2, y + aH * .16, tw); g.restore();
}

/* ---------- who is moored together: a cloth with the artist's name (or the letter) where a new group begins ---------- */
function mooring() { bans = []; const s = R.ctx.sort(), n = R.n; if (n < 12 || R.query) return; const by = s === 'artist' ? t => t.artist : s === 'album' ? t => t.album : s === 'title' ? t => { const c = String(t.title || '').trim().charAt(0).toUpperCase(); return /\p{L}/u.test(c) ? c : '#'; } : null; if (!by) return;
  let last = null, from = 0; const put = to => { if (last && to - from >= (s === 'title' ? 1 : 4)) bans.push({ k: from, n: to - from, name: String(last) }); }; for (let i = 0; i < n; i++) { const a = by(R.list[i]); if (a !== last) { put(i); last = a; from = i; } } put(n); }
const banAt = new Map(); let banCv = null;   // eight cloths fit into one picture; the ones in sight share it
function cloth(b) { let s = banAt.get(b.k); if (s && s.name === b.name) { s.at = R.t; return s.i; } let i = -1; for (let j = 0; j < 8 && i < 0; j++) if (![...banAt.values()].some(v => v.i === j)) i = j; if (i < 0) { let old = null; for (const [k, v] of banAt) if (!old || v.at < banAt.get(old).at) old = k; i = banAt.get(old).i; banAt.delete(old); }
  if (!banCv) { banCv = document.createElement('canvas'); banCv.width = 512; banCv.height = 104; } const g = banCv.getContext('2d'), h = hash(b.name, 5), red = h < .55; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = red ? '#8a1a12' : h < .8 ? '#1d2f5c' : '#5a3a12'; g.fillRect(0, 0, 512, 104); g.strokeStyle = '#e8c47a'; g.lineWidth = 5; g.strokeRect(10, 10, 492, 84); g.fillStyle = '#ffe9c0'; let fs = 62; do { g.font = `700 ${fs}px ${INK}`; fs -= 3; } while (fs > 22 && g.measureText(b.name).width > 450); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.name, 256, 55, 460);
  if (!banTex) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 4, gl.SRGB8_ALPHA8, 512, 832); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); banTex = { t, ready: true, w: 512, h: 832 }; }
  gl.bindTexture(gl.TEXTURE_2D, banTex.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i * 104, gl.RGBA, gl.UNSIGNED_BYTE, banCv); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, null); banAt.set(b.k, { i, name: b.name, at: R.t }); return i; }
// two bamboo poles and a cloth that sags between them; unit wide
function banner() { const S = Shape(), n = 14; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, z = t => -.012 * 4 * t * (1 - t), y = t => .010 * Math.sin(t * 7); S.quad([a - .5, y(a), z(a) - .205], [b - .5, y(b), z(b) - .205 - .004 * Math.sin(b * 40)], [b - .5, y(b), z(b)], [a - .5, y(a), z(a)], [1, 0, 0, 1], [a, 1, b, 1, b, 0, a, 0]); } for (const s of [-1, 1]) S.box(s * .52 - .009, s * .52 + .009, -.009, .009, -1.2, .05, [0, 0, 0, 1]); S.box(-.56, .56, -.006, .006, .004, .018, [0, 0, 0, 1]); return S.mesh(); }

const at = (k, t) => {   // where the k-th raft floats: [x, y, a seed]
  const c = Math.floor(k / L.rows), r = k % L.rows, key = t.key; return [c * PX + ((r % 2) * .5 - .25) * PX + (hash(key, 1) - .5) * .07, L.Y[r] + (hash(key, 2) - .5) * .12, hash(key, 3)]; };
const kindOf = t => { const h = hash(t.key, 7); let i = 0; while (h > RATE[i]) i++; return i; };
const put = (I, o, x, y, z, yaw, sx, sy, sz, t0, t1, t2, t3) => { const c = Math.cos(yaw), s = Math.sin(yaw); I[o] = c * sx; I[o + 1] = -s * sy; I[o + 2] = 0; I[o + 3] = x; I[o + 4] = s * sx; I[o + 5] = c * sy; I[o + 6] = 0; I[o + 7] = y; I[o + 8] = 0; I[o + 9] = 0; I[o + 10] = sz; I[o + 11] = z; I[o + 12] = t0; I[o + 13] = t1; I[o + 14] = t2; I[o + 15] = t3; };
const more = (id, n = 96) => { const I = inst[id] || (inst[id] = F4(n)), o = cnt[id] || 0; if (o * 16 >= I.length) return -1; cnt[id] = o + 1; return o * 16; };
const a_ = f => f.a.kick; let cords = 0; function cord(x0, y, z0, x1, z1) { const o = F4(1), dx = x1 - x0, dz = z1 - z0; o[0] = dx; o[3] = x0; o[5] = .004; o[7] = y; o[8] = dz; o[10] = .004; o[11] = z0; o[15] = 1; W.many(mesh.line, mat.cloth, o, 1, { cast: false }, 'cord' + cords++); }
const rings = new Float32Array(24); let ringN = 0; const ripple = (x, y, k = 1) => { const o = ringN++ % 6 * 4; rings[o] = x; rings[o + 1] = y; rings[o + 2] = W.time; rings[o + 3] = k * .16; };
function shine(x, y, r, g, b) { const ix = Math.round((x - L.lx) / LS - .5), iy = Math.round((y - L.ly) / LS - .5); for (let j = -8; j <= 8; j++) { const v = iy + j; if (v < 1 || v > LY - 2) continue; for (let i = -8; i <= 8; i++) { const u = ix + i; if (u < 1 || u > LX - 2) continue; const k = kern[(j + 8) * 17 + i + 8], o = (v * LX + u) * 4; lfv[o] += r * k; lfv[o + 1] += g * k; lfv[o + 2] += b * k; } } }
function colours(t) { tint3 = null; if (!t || !t.cover) return; const im = R.cover(t, 0); if (!im) return; try { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 4, 4); const d = g.getImageData(0, 0, 4, 4).data, l = []; for (let i = 0; i < 64; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2], 1), q = Math.min(d[i], d[i + 1], d[i + 2]); l.push([(m - q) / m * (m / 255) ** .3, [((d[i] - q * .8) / (m - q * .8 + 1)) ** 1.4 + .06, ((d[i + 1] - q * .8) / (m - q * .8 + 1)) ** 1.4 + .06, ((d[i + 2] - q * .8) / (m - q * .8 + 1)) ** 1.4 + .06]]); } l.sort((a, b) => b[0] - a[0]); tint3 = [l[0][1], l[3][1], l[7][1]]; } catch (e) { tint3 = null; } }

const LAY = { front: [PER, 1.6, 15.6, 7.5, .92, 1.0, .16, .30, .02], back: [PER, 2, 22, 19, .80, .95, .20, .22, .05], hill: [HPER, .5, 58.5, 92, .95, .9, .34, .09, .10], quay: [PER, -.35, 9.65, 0, 1.0, 1.05, .10, .9, .0] };   // period, from z, to z, how far behind the quay's edge, its lamps, its moonlight, haze (at the water, how fast it thins, everywhere)
const ATLAS = { front: [0, 560], back: [568, 800], hill: [1376, 696], quay: [2080, 400] }, AH = 2480;   // where each strip lies in the picture (from its top), how high it is
return {
  L,
  async open() {
    const base = R.HERE + 'rooms/lantern'; const [kit] = await Promise.all([W.load(base + '.bin')]); mesh = { ...kit.mesh };
    mesh.line = Shape().box(0, 1, -.5, .5, -.5, .5, [0, 0, 0, 1]).mesh(); mesh.flat = Shape().quad([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]).mesh(); mesh.wall = Shape().quad([-1, 0, 0], [1, 0, 0], [1, 0, 1], [-1, 0, 1]).mesh(); mesh.beam = Shape().box(-.5, .5, 0, 1, 0, 1).mesh(); mesh.cube = Shape().box(-.5, .5, -.5, .5, 0, 1).mesh(); mesh.ball = ball(6, 10); mesh.banner = banner(); { const S = Shape(), p = [[.024, 0, -.375], [.018, 0, -.12], [.010, 0, -.02], [0, 0, .006], [-.012, 0, .004]], w = [.0045, .004, .0032, .0026, .002]; for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) { const q = (i, j) => { const a = j / 5 * 6.2832; return [p[i][0] + Math.cos(a) * w[i], Math.sin(a) * w[i], p[i][2]]; }; S.quad(q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j), [0, 0, 0, 1]); } mesh.stick = S.mesh(); } W.sheet = { tex: W.tex(dots(), { noFlip: true }), cells: 2 };
    tex.c = W.tex(base + '-c.webp', { clamp: true }); tex.l = W.tex(base + '-l.webp', { raw: true, clamp: true }); tex.town = W.tex(base + '-town.webp'); tex.moon = W.tex(base + '-moon.webp');
    lfv = new Float32Array(LX * LY * 4); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, LX, LY); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindTexture(gl.TEXTURE_2D, null); lf = { t, ready: true, w: LX, h: LY };
    kern = new Float32Array(289); for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const d2 = (i * i + j * j) * LS * LS, w = Math.max(0, 1 - d2 / 2.6); kern[(j + 8) * 17 + i + 8] = .085 / (d2 + .10) * w * w; }
    const LG = mat.LG = { lq: [0, 1 / (LX * LS), 0, 1 / (LY * LS)], fw: [0, 0, 0, 0], fwc: [1, .6, .3], ring: rings, sky0: [.055, .078, .135] };
    mat.water = { code: WATER, pics: { lf }, mirror: 1, rough: .08, name: 'water', u: LG }; mat.bridge = { code: BRIDGE, pics: { lf }, rough: .7, two: true, name: 'bridge', u: LG }; mat.glow = { code: GLOW, rough: 1, two: true, name: 'glow' }; mat.cloth = { code: CLOTH, pics: { lf }, rough: .9, two: true, name: 'cloth', u: LG };
    for (const k in LAY) { const l = LAY[k], [y, h] = ATLAS[k]; mat[k] = { code: STRIP, map: tex.town, pics: { moonT: tex.moon }, blend: true, two: true, noFog: true, name: 'strip', u: { st: [l[0], l[1], l[2], 0], at: [1 - (y + h - .5) / AH, 1 - (y + .5) / AH, l[4], l[5]], haze: [l[6], l[7], l[8]], dr: [0, 0, 0, 0] } }; }
    const ec = document.createElement('canvas'); ec.width = 64; ec.height = 32; const eg = ec.getContext('2d'); eg.fillStyle = '#0a0f1e'; eg.fillRect(0, 0, 64, 16); eg.fillStyle = '#0c0a0a'; eg.fillRect(0, 16, 64, 16);
    W.env = W.tex(ec, { env: true }); W.envGain = 0; W.envTint = [1, 1, 1]; W.amb = [0, 0, 0]; W.shadow.on = false; W.heaven = SKY; W.heavenU = { moonD: MOON }; W.sh = new Float32Array(27);
    W.sun.dir = norm([MOON[0] * 2.2, -.35, .75]); W.sun.color = [.20, .26, .38]; W.sun.disc = 0; W.fog = { color: [.03, .042, .08], density: .003, near: 16, z: 0, fall: .02 };
    Object.assign(W.post, { bloom: .085, from: 1.0, exposure: 1.06, vig: .14, grain: .020, sat: 1.05, con: 1, blur: 0 });
    await Promise.race([Promise.all(['c', 'l', 'town', 'moon'].map(k => tex[k].done)), new Promise(ok => setTimeout(ok, 1500))]);
  },
  size() {   // how many rows the window holds, where the eye is, how long the lens: the far bank's foot lies a little below the list's top, the nearest rafts at its bottom
    const z = R.zone, cy = R.h / 2, yh = Math.min(z.y + z.h * .17, cy - 12), yb = Math.max(z.y + z.h - 14, cy + 30), LAST = [0, 0, .70, .62, .57, .53], want = 430 * clamp(R.h / 900, .8, 1.35) ** .6; let rows = 2, g = 1.3, EZ = 1, best = 1e9;
    for (let n = 2; n <= 5; n++) { const gg = (1 / LAST[n]) ** (1 / (n - 1)), e = .315 / (gg - 1), off = Math.abs(Math.log((yb - yh) / e / want)); if (off < best) { best = off; rows = n; g = gg; EZ = e; } }
    const pn = Math.atan2(EZ, D - .05), wants = (yb - cy) / (cy - yh); let lo = .001, hi = pn - .001; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (Math.tan(pn - m) / Math.tan(m) > wants) lo = m; else hi = m; } const th = (lo + hi) / 2, f = (cy - yh) / Math.tan(th);
    const changed = rows !== L.rows; L.rows = rows; L.EZ = EZ; L.pitch = th; L.f = f; L.fov = 2 * Math.atan(cy / f); L.Y = []; for (let r = 0; r < rows; r++) L.Y.push(D * g ** (rows - 1 - r) - D); L.ppm = f / (D * Math.cos(th) + (EZ - .15) * Math.sin(th)); L.back = L.ppm * D / (D + L.Y[0]); L.half = R.w / 2 / (L.ppm * PX);
    if (!R.cards) mats = []; R.sheets(CW, CH, 5, { mips: true }); if (changed) this.lay(R.n); },
  lay(n, o) { L.cols = Math.ceil(n / L.rows); mooring(); if (o && o.search && !R.ctx.calm()) gather = R.t; },
  ends() { const a = Math.min(L.half - .75, (L.cols - 1) / 2), b = Math.max(a, L.cols - L.half - .25); return [a, b]; },
  see(k) { return Math.floor(k / L.rows); }, mid() { return clamp(Math.round(R.pos) * L.rows + (L.rows >> 1), 0, Math.max(0, R.n - 1)); }, page() { return Math.max(L.rows, Math.floor(L.half * 1.6) * L.rows); }, wheel() { return 1.3; }, perPx() { return 1 / (PX * L.ppm); },
  step(k, key) { return key === 'ArrowRight' ? Math.min(R.n - 1, k + L.rows) : key === 'ArrowLeft' ? (k >= L.rows ? k - L.rows : k) : key === 'ArrowDown' ? k + 1 : k - 1; },
  paint,
  hit(x, y) { const ry = R.ray(x, y); if (!ry) return null; const [o, d] = ry; if (d[1] <= 1e-4) return null;
    for (const q of strung) { const s = (q.y - o[1]) / d[1]; if (R.at.has(q.key) && Math.hypot(o[0] + d[0] * s - q.x, o[2] + d[2] * s - q.z) < .085) return { k: R.at.get(q.key), part: '' }; }
    for (let r = L.rows - 1; r >= 0; r--) { const y0 = L.Y[r] - .09, s = (y0 - o[1]) / d[1], wx = o[0] + d[0] * s, wz = o[2] + d[2] * s, c0 = Math.round(wx / PX); if (wz < -.02 || wz > ZL + HL + .13) continue;
      for (let c = c0 - 1; c <= c0 + 1; c++) { const k = c * L.rows + r, t = R.list[k]; if (c < 0 || !t) continue; const p = at(k, t), dx = wx - p[0]; if (dx > -.385 && dx < .385 && (wz < .30 || dx < -.02)) return { k, part: Math.hypot(dx - HOOK[0], wz - HOOK[2] + .09) < .075 ? 'like' : '' }; } }
    return null; },
  frame(f) {
    const now = R.t, cx = f.pos * PX, calm = f.calm, a = f.a, LG = mat.LG; for (const k in cnt) cnt[k] = 0; let nCharm = 0;
    L.lx = Math.floor((cx - LX * LS / 2) / LS) * LS; L.ly = -1.6; LG.lq = [L.lx, 1 / (LX * LS), L.ly, 1 / (LY * LS)]; lfv.fill(0);
    // the rafts in sight, and the light they throw round them
    const wide = L.half * L.ppm / L.back, c0 = Math.max(0, Math.floor(f.pos - wide * 1.12 - 1.5)), c1 = Math.min(L.cols - 1, Math.ceil(f.pos + wide * 1.12 + 1.5)), gt = now - gather, slide = gt < 1.4 ? 1 - ss(0, 1.4, gt) : 0;
    for (let c = c0; c <= c1; c++) for (let r = 0; r < L.rows; r++) { const k = c * L.rows + r, t = R.list[k]; if (!t) break; const s = R.card(k, Math.abs(c - f.pos) + (L.rows - 1 - r) * .3), p = at(k, t), key = t.key, info = R.info(t), liked = R.ctx.liked(t), kd = kindOf(t);
      let v = live.get(key); if (!v) live.set(key, v = { fl: info.plays > 0 ? .8 : 0, up: 0 }); v.seen = now;
      const flying = fly && fly.key === key, up = flying && now - fly.t0 > .42, loose = freed.has(key), lit = (info.plays > 0 || k === f.cur) && !v.out, hov = k === f.hover || k === f.sel, flick = calm ? 1 : .90 + .10 * Math.sin(now * (5.1 + p[2] * 3) + p[2] * 40) * Math.sin(now * (1.7 + p[2]) + p[2] * 9), want = (lit ? .70 + .24 * hash(key, 4) + a.kick * .10 : 0) + (hov ? .34 : 0) + (flying ? .8 : 0) + (alike && now - alike.t < 4 && alike.set.has(key) ? .5 : 0);
      v.fl += (want - v.fl) * Math.min(1, f.dt * 7); v.up += ((hov ? 1 : 0) - v.up) * Math.min(1, f.dt * 14);
      if (slide) { p[0] += (hash(key, 8) - .5) * 9 * slide; p[1] += (hash(key, 9) - .3) * 2.5 * slide; }
      const fl = v.fl * flick * (1 - slide * .8), yaw = (hash(key, 6) - .5) * .20 + (calm ? 0 : (Math.sin(now * (.13 + p[2] * .1) + p[2] * 50) * .10 + Math.sin(now * .41 + p[2] * 20) * .03)) * (1 - v.up), bob = calm ? 0 : Math.sin(now * (.8 + p[2] * .5) + p[2] * 30) * .005, sc = (.97 + .06 * hash(key, 5)) * (1 + v.up * .045), z = bob + v.up * .014, cell = s ? s.cell : -1, wear = clamp(Math.log2(1 + info.plays) / 11, 0, .95), fg = (liked ? 1 : 0) + wear, pg = s ? s.page : 0, ab = (kd + (p[2] < .3 ? 1 : 0)) & 1;
      let o = more(ab ? 'raftB' : 'raftA'); if (o >= 0) put(inst[ab ? 'raftB' : 'raftA'], o, p[0], p[1], z, yaw, p[2] < .5 ? sc : sc, sc, sc, -1, up || loose ? 0 : fl, fg, p[2]);
      const nmId = (hash(key, 11) < .5 ? 'nameA' : 'nameB') + pg; o = more(nmId); if (o >= 0) put(inst[nmId], o, p[0], p[1], z, yaw, sc, sc, sc, cell, fl, fg, p[2]);
      if (!up && !loose) { const id = KINDS[kd] + pg; o = more(id); if (o >= 0) put(inst[id], o, p[0], p[1], z, yaw, sc, sc, sc, cell, fl, fg, p[2]); if (liked && nCharm < 120) { const co = Math.cos(yaw), si = Math.sin(yaw), hx = HOOK[0] * sc, hy = HOOK[1] * sc, sw = calm ? 0 : Math.sin(now * 1.7 + p[2] * 60) * .15; put(buf.charm, nCharm++ * 16, p[0] + co * hx - si * hy, p[1] + si * hx + co * hy, HOOK[2] * sc + z, yaw + sw, sc, sc, sc, -1, .9, 0, p[2]); } }
      if (flying && !fly.set) { fly.set = 1; fly.x = p[0]; fly.y = p[1]; fly.seed = p[2]; }
      const e = (up || loose ? 0 : fl) * .9, nl = .42 + .3 * Math.min(1, fl); if (e > .02) shine(p[0] + XL, p[1], e, e * (liked ? .20 : .47), e * (liked ? .05 : .15)); shine(p[0] + XS, p[1], nl, nl * .47, nl * .15); }
    if (fly && fly.set && fly.z != null && fly.z < 1.4) { const e = 1.6 / (1 + (fly.z * 2) ** 2); shine(fly.px, fly.py, e, e * .5, e * .17); }
    gl.bindTexture(gl.TEXTURE_2D, lf.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LX, LY, gl.RGBA, gl.FLOAT, lfv); gl.bindTexture(gl.TEXTURE_2D, null);
    const matOf = pg => { let m = mats[pg]; if (!m) m = mats[pg] = { code: LAN, map: tex.c, emisMap: tex.c, pics: { own: tex.l, lf }, two: true, rough: .9, name: 'lantern', u: {} }; const page = R.cards.pages[pg]; m.emisMap = page ? page.tex : tex.c; m.u = { ...Rooms.cardU(R), lq: LG.lq, sky0: LG.sky0 }; return m; }, m0 = matOf(0);
    for (const id in cnt) { if (!cnt[id]) continue; const pg = /\d$/.test(id) ? +id.slice(-1) : 0, kind = id.replace(/\d$/, ''); W.many(mesh[kind], pg ? matOf(pg) : m0, inst[id], cnt[id], { cast: false }, id); }
    if (nCharm) { W.many(mesh.charm, m0, buf.charm, nCharm, { cast: false }, 'charm'); W.many(mesh.stick, mat.cloth, buf.charm, nCharm, { cast: false }, 'stick'); }
    if (live.size > 600) for (const [k, v] of live) if (now - v.seen > 2) live.delete(k);
    W.add(mesh.flat, mat.water, new Float32Array([260, 0, 0, 0, 0, 60, 0, 0, 0, 0, 1, 0, cx, BANK - 60 + .3, 0, 1]), { cast: false });
    // the far bank, strip behind strip, and the cloths where a new name begins
    for (const k in LAY) { const l = LAY[k]; mat[k].u.dr[0] = calm ? 0 : a.kick; W.add(mesh.wall, mat[k], new Float32Array([420, 0, 0, 0, 0, 1, 0, 0, 0, 0, l[2] - l[1], 0, cx, BANK + l[3], l[1], 1]), { cast: false }); }
    let nq = 0; if (bans.length) { let lo = 0, hi = bans.length; const k0 = c0 * L.rows; while (lo < hi) { const m = (lo + hi) >> 1; if (bans[m].k + bans[m].n < k0) lo = m + 1; else hi = m; } for (let i = lo; i < bans.length && nq < 8 && bans[i].k <= (c1 + 1) * L.rows; i++) { const b = bans[i], x0 = Math.floor(b.k / L.rows) * PX, x1 = Math.floor((b.k + b.n - 1) / L.rows) * PX, x = clamp(cx, x0 + .3, Math.max(x0 + .3, x1 - .5)), w = 1.15; put(buf.ban, nq++ * 16, x, L.Y[0] + .75, 1.02 + (L.EZ - 1.15) * .25, 0, w, 1, 1.15, cloth(b), 0, 0, hash(b.name, 3)); } if (nq) { mat.cloth.map = banTex; W.many(mesh.banner, mat.cloth, buf.ban, nq, { cast: false }, 'ban'); } }
    // a bridge every so often: an arch of dark red wood from bank to bank, lamps along it; you pass under it and the lanterns light its belly
    let nb = 0, nf = 0, nt = 0;
    for (let b = Math.floor((cx - 90) / 96); b <= Math.ceil((cx + 90) / 96); b++) { const bx = b * 96 + 41 + hash('br', b) * 20, N2 = 22, y0 = -9, y1 = BANK + 1, zc = t => 2.3 + 3.6 * Math.sin(Math.PI * clamp(t, 0, 1)) ** .8; if (Math.abs(bx - cx) > 140) continue;
      for (let j = 0; j < N2; j++) { const ta = j / N2, tb = (j + 1) / N2, ya = mix(y0, y1, ta), yb = mix(y0, y1, tb), za = zc(ta), zb = zc(tb), dy = yb - ya, dz = zb - za, len = Math.hypot(dy, dz); W.add(mesh.beam, mat.bridge, new Float32Array([3.4, 0, 0, 0, 0, dy, dz, 0, 0, -dz / len * .28, dy / len * .28, 0, bx, ya, za, 1]), { cast: false });
        for (const sx of [-1.7, 1.7]) { W.add(mesh.beam, mat.bridge, new Float32Array([.09, 0, 0, 0, 0, dy, dz, 0, 0, -dz / len * .08, dy / len * .08, 0, bx + sx, ya, za + 1, 1]), { cast: false }); W.add(mesh.beam, mat.bridge, new Float32Array([.1, 0, 0, 0, 0, .1, 0, 0, 0, 0, 1.05, 0, bx + sx, ya, za, 1]), { cast: false });
          if (nb < 900) put(buf.ball, nb++ * 16, bx + sx, ya + dy / 2, (za + zb) / 2 + .62 + (calm ? 0 : Math.sin(now * 1.3 + j * 2 + sx) * .015), 0, .15, .15, .19, 2.4, (j + (sx > 0 ? 1 : 0)) % 3 ? .42 : 1.1, (j + (sx > 0 ? 1 : 0)) % 3 ? .1 : .34, hash('bl' + b, j + sx)); } }
      for (const t of [.3, .64]) W.add(mesh.beam, mat.bridge, new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, zc(t) + .3, 0, bx - 1.2, mix(y0, y1, t), -.3, 1]), { cast: false }), W.add(mesh.beam, mat.bridge, new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, zc(t) + .3, 0, bx + 1.2, mix(y0, y1, t), -.3, 1]), { cast: false }); }
    // blossoms come down and are carried along
    if (!calm) for (let j = 0; j < 46; j++) { const g = n => hash('pt', j * 4 + n), T = 9 + g(0) * 8, ph = (now / T + g(1)) % 1, x = cx + ((g(2) * 16 + now * (.12 + g(3) * .2) - cx) % 16 + 16) % 16 - 8, y = -2.2 + g(3) * 9, z = 3.4 * (1 - ph) + .02, sw = Math.sin(now * (1 + g(1) * 2) + j) * .2; W.puff([x + sw, y, z], .013 + g(1) * .010, now * (1 + g(2) * 3) + j, 0, .03, 0, [.80, .42, .50, .9 * Math.min(1, ph * 8) * Math.min(1, (1 - ph) * 12)]); }
    // lanterns other people set on the water, farther out: the near ones whole, the far ones only a light
    const y00 = L.Y[0] + 2.2; for (let i = Math.floor((cx - 80) / 2.6); i <= Math.ceil((cx + 80) / 2.6); i++) for (let j = 0; j < 8; j++) { const h = n => hash('far' + i, j * 5 + n), y = y00 + j * 6.1 * (.55 + j * .075) + h(2) * 5; if (h(1) > .46 || y > BANK - 1.5 || Math.abs(i * 2.6 - cx) > 4 + y * .95) continue; const x = i * 2.6 + h(3) * 2.6 + (calm ? 0 : Math.sin(now * .05 + h(4) * 9) * .6), z = calm ? 0 : Math.sin(now + h(4) * 40) * .008, s = .85 + .5 * h(4), fl = (.75 + .5 * h(5)) * (calm ? 1 : .92 + .08 * Math.sin(now * (3 + h(2) * 4) + h(1) * 60));
      if (y < 15 && nt < 90) put(buf.toro, nt++ * 16, x, y, z, h(5) * 1.5, s, s, s, -1, fl, .2 * h(1), h(4)); else if (nf < 700) put(buf.far, nf++ * 16, x, y, z + .03, h(5) * 1.5, .16 * s, .16 * s, .19 * s, 1.45 * fl, .60 * fl, .14 * fl, h(4)); }
    W.many(mesh.toro, m0, buf.toro, nt, { cast: false }, 'toro'); W.many(mesh.ball, mat.glow, buf.ball, nb, { cast: false }, 'ball'); W.many(mesh.cube, mat.glow, buf.far, nf, { cast: false }, 'far');
    this.flight(f, now, cx, matOf);
    const lean = calm ? 0 : clamp(f.vel * .02, -.12, .12), eye = [cx - lean * .6 + (calm ? 0 : Math.sin(now * .23) * .02), -D, L.EZ + (calm ? 0 : Math.sin(now * .61) * .012)], yaw = lean * .35, pitch = L.pitch - tilt * .34, cp = Math.cos(pitch);
    return [{ eye, at: [eye[0] + Math.sin(yaw) * cp, eye[1] + Math.cos(yaw) * cp, eye[2] - Math.sin(pitch)], fov: L.fov, plane: [0, 0, 1, 0], near: .2, far: 900 }]; },
  /* the playing song's lantern lifts off its raft, dripping, and rises; the picture tilts up after it and comes back, and it stays over the river as long as the song plays. Those that played before sail away */
  flight(f, now, cx, matOf) { cords = 0;
    const calm = f.calm, a = f.a, LG = mat.LG; W.lights = [];
    const one = (q, i, leaving) => { if (!q.set) return; const u = now - q.t0, w = leaving ? now - q.t1 : 0, rise = ss(.42, 5.2, u), rest = ss(5.0, 8.6, u), hx = cx + clamp(q.x - cx, -L.half * PX * .8, L.half * PX * .8), top = L.EZ + 2.2;
      let x = q.x + XL + Math.sin(now * .31 + q.seed * 20) * .12 * ss(1, 6, u), y = q.y, z = ZL + mix(0, top, rise) * (u < .42 ? 0 : 1); if (calm) { z = L.EZ + .2; y = 4.2; x = hx; } else if (rest > 0) { q.hx = q.hx == null ? x : q.hx + (hx - q.hx) * Math.min(1, f.dt * .9); x = mix(x, q.hx, rest); y = mix(q.y, 4.2, rest); z = mix(z, L.EZ + .16 + Math.sin(now * .5 + q.seed * 9) * .05, rest); }
      if (leaving) { const z0 = q.z0 == null ? z : q.z0; z = z0 + w * (.5 + w * .45); x = q.px + w * .35; y = q.py + w * .8; } q.z = z; if (!leaving) { q.px = x; q.py = y; } else { q.lx = x; }
      if (u < .42 && !leaving) return; const s = R.cards.by.get(q.key), I = q.I || (q.I = F4(1)), fl = (1.10 + a.kick * .28 + (calm ? 0 : .07 * Math.sin(now * 9 + q.seed * 30) * Math.sin(now * 3.1))) * (leaving ? 1 - ss(4, 7, w) * .5 : 1), sc = mix(.86, 1.12, ss(.42, 2, u));
      put(I, 0, x - XL * sc, y, z - ZL * sc, calm ? 0 : Math.sin(now * .4 + q.seed * 5) * .22, sc, sc, sc, s ? s.cell : -1, fl, (q.liked ? 1 : 0) + .05, q.seed); W.many(mesh.sky, matOf(s ? s.page : 0), I, 1, { cast: false }, 'sky' + i);
      if (!leaving && u < 3 && !calm) for (let j = 0; j < 9; j++) { const ph = (u * 1.3 + hash('dr', j)) % 1, a0 = hash('da', j) * 6.28, zz = z - ph * ph * 1.6; if (zz < 0) { if (hash('dp', Math.floor(u * 1.3 + hash('dr', j)) * 10 + j) < .06) ripple(x, y, .4); continue; } W.puff([x + Math.cos(a0) * .09, y + Math.sin(a0) * .09, zz], .007, 0, 0, .02, .6, [1.6, .8, .3, .8 * (1 - ph) * (1 - u / 3)]); } };
    // set free (X): up from its raft, over the roofs, one more light among the others; Reset brings each one down again
    let nf = 0; for (const [key, q] of freed) { const u = now - q.t0, b = q.back == null ? -1 : now - q.back; if (b >= 1.5) { freed.delete(key); ripple(q.x, q.y, .7); const v = live.get(key); if (v) v.fl = 1.7; continue; } if (b < 0 && u > 17 || nf >= 60 || Math.abs(q.x - cx) > 60) continue;
      const s = R.cards.by.get(key), I = q.I || (q.I = F4(1)), fall = b >= 0 ? (1 - ss(0, 1.5, b)) : 0, z = b >= 0 ? ZL + 2.6 * fall * fall : ZL + .34 * u ** 1.9, x = q.x + XL + (b >= 0 ? 0 : Math.sin(now * .5 + q.seed * 30) * .10 * Math.min(1, u) + .05 * u * u * (.6 + q.seed)), y = q.y + (b >= 0 ? 0 : .07 * u * u), sc = b >= 0 ? .95 : mix(.86, 1.15, ss(0, 2, u)); put(I, 0, x - XL * sc, y, z - ZL * sc, Math.sin(now * .5 + q.seed * 9) * .3, sc, sc, sc, s ? s.cell : -1, 1.05 + .5 * Math.exp(-Math.max(u, 0) * 2), (q.liked ? 1 : 0) + .05, q.seed); W.many(mesh.sky, matOf(s ? s.page : 0), I, 1, { cast: false }, 'free' + nf++);
      if (b < 0 && u < 1.6 && !calm) for (let j = 0; j < 4; j++) { const ph = (u * 1.4 + hash('fr', j)) % 1, zz = z - ph * ph * 1.4; if (zz > 0) W.puff([x + Math.cos(j * 1.7) * .09, y + Math.sin(j * 1.7) * .09, zz], .006, 0, 0, .02, .6, [1.6, .8, .3, .7 * (1 - ph)]); } }
    // what comes next hangs on a cord behind the playing one, each a small paper light with its cover
    if (now - nextT > .5) { nextT = now; nexts = []; try { if (R.ctx.current() && typeof upcoming === 'function') for (const u of upcoming(6)) { const t = tracks[u.i]; if (t) nexts.push(t); } } catch (e) { nexts = []; } nexts = nexts.slice(0, 5); } strung = [];
    if (fly && fly.z != null) { const show = calm ? 1 : ss(6.5, 9, now - fly.t0); if (show > .01) { const n = nexts.length, dir = fly.px > cx + .4 ? -1 : 1, gap = .34, zTop = fly.z + .33; let bx = fly.px, bz = zTop; for (let j = 0; j < n; j++) { const t = nexts[j], a = (j + 1) / (n + .6), x = fly.px + dir * (.20 + gap * (j + 1)) * show, z = zTop - .20 * Math.sin(Math.PI * a) + .10 * a + (calm ? 0 : Math.sin(now * .7 + j * 1.3) * .012), s = R.cards.by.get(t.key) || (R.at.has(t.key) ? R.card(R.at.get(t.key), 40) : null), sc = .46 * show * (1 - j * .04), I = strung.I && strung.I[j] || F4(1), sw = calm ? 0 : Math.sin(now * 1.1 + j) * .15;
        put(I, 0, x - XL * sc, fly.py + .05, z - (ZL + HL + .085) * sc, sw * .5, sc, sc, sc, s ? s.cell : -1, .95 + a_(f) * .2, R.ctx.liked(t) ? 1 : 0, hash(t.key, 3)); W.many(mesh.barrel, matOf(s ? s.page : 0), I, 1, { cast: false }, 'next' + j); strung.push({ x, z: z - .13 * show, y: fly.py + .05, key: t.key });
        cord(bx, fly.py + .05, bz, x, z); bx = x; bz = z; } } }
    if (fly) one(fly, 0, false); gone = gone.filter(q => now - q.t1 < 7); gone.slice(-14).forEach((q, i) => one(q, i + 1, true));
    const moved = Math.abs(f.vel) > .5 || f.hover !== lastHover && f.hover >= 0 || R.drag; lastHover = f.hover; if (moved && tiltT > .8) tiltT = Math.max(tiltT, 4.6); tiltT += f.dt; const tw = calm ? 0 : ss(.6, 2.4, tiltT) * (1 - ss(4.6, 7, tiltT)); tilt += (tw - tilt) * Math.min(1, f.dt * 5);
    // a breath of wind put a flame out: a thread of smoke
    smokes = smokes.filter(s => now - s.t < 3.5); for (const s of smokes) { const u = now - s.t; for (let j = 0; j < 7; j++) { const ph = u * .5 - j * .09; if (ph < 0 || ph > 1) continue; W.puff([s.x + Math.sin(ph * 7 + j) * .03 * ph + ph * ph * .25, s.y, s.z + ph * .8], .03 + ph * .09, j, 1, .05, 0, [.34, .32, .34, .34 * (1 - ph)]); } }
    // the drop: fireworks over the town in the cover's colours, and once more in the river
    if (a.onDrop && !calm && booms.length < 4) for (let j = 0; j < 3; j++) booms.push({ t: now + j * .38, x: cx + (hash('bx', now * 10 + j | 0) - .5) * 34, z: 13 + hash('bz', now * 10 + j | 0) * 8, c: tint3 ? tint3[j] : [[1, .55, .18], [1, .22, .12], [.45, .75, 1]][j], id: now * 100 + j | 0, r: 7 + 4 * hash('br', now * 7 + j | 0) });
    booms = booms.filter(b => now - b.t < 3.2); let fS = 0, fX = cx, fC = [1, .6, .3]; for (const b of booms) { const u = now - b.t; if (u < 0) continue; const fade = Math.max(0, 1 - u / 3.2) ** 1.6, r = b.r * (1 - Math.exp(-u * 2.4)), col = b.c, w = Math.exp(-u * 7); fS = Math.max(fS, fade * 1.5); fX = b.x; fC = col;
      for (let j = 0; j < 90; j++) { const g = n => hash('fw' + b.id, j * 3 + n), th = Math.acos(2 * g(0) - 1), ph = g(1) * 6.283, rr = r * (.8 + .2 * g(2)), sx = Math.sin(th) * Math.cos(ph), sz = Math.cos(th), v = b.r * 2.4 * Math.exp(-u * 2.4) * .06 + .10; const k = fade * (g(2) < u / 3.2 ? .25 : 1) * (u > 1.4 ? .55 + .45 * Math.sin(now * 30 + j * 7) : 1); W.puff([b.x + sx * rr, BANK + 30 + Math.sin(th) * Math.sin(ph) * rr * .3, b.z + sz * rr - u * u * 1.15], .10 + .05 * g(2), 0, 0, .5, 1, [(col[0] + w) * 6 * k, (col[1] + w) * 6 * k, (col[2] + w * .8) * 6 * k, k], [sx * (v + .25), 0, sz * (v + .25) - u * .28]); } }
    LG.fw = [fX, fS, 0, 0]; LG.fwc = fC; },
  on(what, t, k, more) { const now = R.t;
    if (what === 'alike' && more) alike = { t: now, set: new Set([...more].map(x => x && x.key)) };
    if (what === 'play') { if (fly) { fly.t1 = now; fly.z0 = fly.z || 0; if (fly.set && fly.px != null) gone.push(fly); fly = null; } if (t && k >= 0) { fly = { key: t.key, t0: now, liked: R.ctx.liked(t), seed: hash(t.key, 3) }; const v = live.get(t.key); if (v) v.out = false; freed.delete(t.key); tiltT = R.first ? 0 : 9; if (!R.first) fly.t0 -= 20; } if (t) { colours(t); setTimeout(() => { if (!R.dead && !tint3 && R.ctx.current() === t) colours(t); }, 900); } }
    else if (what === 'skip' && t) { const v = live.get(t.key); if (v) v.out = true; if (fly && fly.key === t.key && fly.px != null) { smokes.push({ t: now, x: fly.px, y: fly.py, z: (fly.z || 0) + .1 }); fly = null; } else if (k >= 0) { const p = at(k, t); smokes.push({ t: now, x: p[0] + XL, y: p[1], z: .36 }); } }
    else if (what === 'like') { R.fresh(t); if (fly && t && fly.key === t.key) fly.liked = R.ctx.liked(t); } },
  toyName: 'Set them free', toySay: 'Click the lanterns and they rise. Z brings them home.',
  arm(on) { armed = false; }, down(x, y) { armed = true; this.free(x, y); }, move(x, y) { if (armed) this.free(x, y); }, up() { armed = false; },   // armed: the button is held, the hand sweeps over them
  free(x, y) { const h = this.hit(x, y); if (!h) return; const t = R.list[h.k]; if (!t || freed.has(t.key) || fly && fly.key === t.key) return; const p = at(h.k, t); freed.set(t.key, { t0: R.t, x: p[0], y: p[1], seed: p[2], liked: R.ctx.liked(t) }); ripple(p[0] + XL, p[1], .8); },
  marked() { return freed.size > 0; }, mend() { if (!freed.size) return false; let j = 0; for (const q of freed.values()) if (q.back == null) q.back = R.t + (R.ctx.calm() ? 0 : Math.min(1.2, .07 * j++)); return true; },
  close() { fly = null; alike = null; armed = false; strung = []; nexts = []; gone = []; booms = []; smokes = []; live.clear(); freed.clear(); banAt.clear(); mats = []; inst = {}; cnt = {}; mesh = {}; mat = {}; W.heaven = ''; W.lights = []; for (const x of [lf, banTex, tex.c, tex.l, tex.town, tex.moon]) if (x && x.ready) gl.deleteTexture(x.t); lf = banTex = null; tex = {}; if (banCv) banCv.width = banCv.height = 1; banCv = null; lfv = null; },
};
});
