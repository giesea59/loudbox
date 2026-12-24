'use strict';
/* Lantern Festival: the river at night, seen from a low boat. Every song is a paper lantern on a little bamboo raft: the cover is printed
   on its paper, and beside it stands a small open scroll with the name brushed in ink, a tea light behind it. The list's order is the
   river's order: you drift along it. World: x down the river (the way the list goes), y across it, away from you, z up, metres; the water
   lies at z = 0. The rafts float in L.rows loose rows; the walk is counted in columns of PX metres. The far bank with the town is BANK away. */
Rooms.add('lantern', R => {
const W = R.W, gl = R.gl, { hash, clamp } = Rooms, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PX = .8, GAP = 1.25, D = 3.4, BANK = 58, LOT = 9.5, XL = -.215, RL = .125, ZL = .06, HL = .27, XS = .15, YS = -.03, SW = .36, SH = .216, ZS = .062, CW = 384, CH = 144, CU = CH / CW;
const MOON = (() => { const a = -.27, e = .15; return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]; })();
const L = { rows: 3, cols: 0, EZ: 1.28, f: 1390, pitch: .13, fov: .63, half: 3, ppm: 380 }, KINDS = ['square', 'round', 'hex', 'lotus'];
let mesh = {}, mat = {}, lightTex = null, lightPx = null, lightBuf = null, inst = {}, cnt = {}, lanMats = {};
let fly = null, gone = [], tilt = 0, tiltT = 9, gather = -9, booms = [], lastHover = -1, puffsOut = [];
const live = new Map();   // what a lantern is doing just now, by the song's key: flame, lift
const F4 = n => new Float32Array(16 * n), buf = { house: F4(64), roof: F4(64), tree: F4(400), trunk: F4(64), ball: F4(900), far: F4(700), charm: F4(120) };

/* ---------- the shaders ---------- */
// whole-number dice: the same on every graphics chip
const NZ = `float ih(ivec2 p){ uvec2 q = uvec2(p)*uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y)*1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8)*(1./16777216.); }
float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); ivec2 I = ivec2(i); return mix(mix(ih(I), ih(I + ivec2(1, 0)), f.x), mix(ih(I + ivec2(0, 1)), ih(I + ivec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= .5; } return s; }
`;
// the light of all the lanterns on the river, kept as one line of colors along x (a small picture with smaller copies): the farther a place is from the rows, the more of the line it sees
const RIVER = `uniform vec4 lg;
vec3 river(vec3 p, vec3 n){ float dy = p.y - lg.z, dz = p.z - .2, d = sqrt(dy*dy + dz*dz) + .12; vec3 l = textureLod(map, vec2((p.x - lg.x)*lg.y, .5), log2(max(d*256.*lg.y*1.4, 1.))).rgb*4.;
  float w = max(dot(n, normalize(vec3(0., -dy, -dz)))*.7 + .3, 0.); return l*lg.w*w/(d*(1. + d*.1)); }
`;
const SKY = `uniform float time; uniform vec3 moonD; ${NZ}
void heaven(inout vec3 c, vec3 d){ float el = d.z, az = atan(d.x, d.y), up = clamp(el, 0., 1.);
  vec3 col = mix(vec3(.008, .013, .038), vec3(.040, .055, .105), pow(1. - up, 5.)); col += vec3(.11, .05, .022)*exp(-up*13.)*.55;             // the town's glow low in the air
  float ca = dot(d, moonD), ang = acos(clamp(ca, -1., 1.)); vec3 rt = normalize(cross(moonD, vec3(0., 0., 1.))), uv = cross(rt, moonD); vec2 q = vec2(dot(d, rt), dot(d, uv))/.027; float r = length(q);
  // thin cloud, drifting: silver where the moon is behind it
  vec2 cp = d.xy/(abs(d.z) + .22)*1.1 + vec2(time*.004, time*.0015); float cl = fb(cp*1.6 + fb(cp*3.1)*.6), dens = smoothstep(.42, .78, cl)*smoothstep(.0, .12, el);
  // stars, a few of them bright
  vec2 sp = vec2(az, asin(clamp(el, -1., 1.)))*90.; ivec2 si = ivec2(floor(sp)); float sh = ih(si), sr = length(fract(sp) - .15 - .7*vec2(ih(si + 7), ih(si + 13))), sw = max(fwidth(sp.x)*1.1, .03);
  col += vec3(.8, .85, 1.)*smoothstep(sw, 0., sr)*pow(sh, 9.)*2.4*(.7 + .3*sin(time*(1.5 + sh*4.) + sh*60.))*(1. - dens)*smoothstep(.0, .1, el);
  col += vec3(.45, .55, .75)*(exp(-ang*9.)*.10 + exp(-ang*40.)*.25);
  vec3 cc = vec3(.022, .030, .055) + vec3(.55, .62, .75)*(exp(-ang*5.)*.30 + exp(-ang*16.)*.5)*(.35 + .65*(1. - smoothstep(.45, .9, cl))); col = mix(col, cc, dens*.8);
  if (r < 1.02){ float fw = fwidth(r)*1.5, mar = fb(q*1.6 + 4.2), cr = vn(q*7. + 2.), alb = mix(.50, 1., smoothstep(.38, .62, mar))*(.9 + .2*cr), limb = pow(max(1. - r*r, 0.), .18);
    col = mix(col, vec3(1., .96, .88)*5.2*alb*limb, smoothstep(1., 1. - fw, r)*(1. - dens*.55)); }
  // the mountains behind the town, two ridges in the haze
  float h1 = .060 + .10*fb(vec2(az*2.1 + 3., 1.)) + .012*vn(vec2(az*23., 2.)), h2 = .030 + .05*fb(vec2(az*4.3 + 9., 5.)) + .004*vn(vec2(az*160., 3.));
  if (el < h1) col = mix(vec3(.030, .040, .075), vec3(.016, .023, .048), smoothstep(0., h1, el));
  if (el < h2) col = mix(vec3(.022, .028, .050), vec3(.007, .011, .022), smoothstep(0., h2, el));
  // lanterns that were let go earlier tonight, far up
  for (int l = 0; l < 3; l++){ float S = l == 0 ? 7. : l == 1 ? 15. : 34., sz = l == 0 ? .075 : .1, sp2 = l == 0 ? .008 : l == 1 ? .005 : .003; vec2 g = vec2(az*S + float(l)*3.7, el*S - time*sp2*S); ivec2 gi = ivec2(floor(g)) + ivec2(l*91, 0); float hh = ih(gi);
    if (hh > (l == 0 ? .16 : .42) || el < h1 + .01) continue; vec2 o = .2 + .6*vec2(ih(gi + 3), ih(gi + 5)); o.x += sin(time*.25 + hh*40.)*.06; vec2 p = (fract(g) - o)/sz; float w2 = .42 + .12*p.y, sd = max(abs(p.x) - w2, abs(p.y) - .62), e = max(fwidth(g.y)/sz*1.2, .06);
    float body = smoothstep(e, -e, sd), fl = mix(1.35, .32, smoothstep(-.62, .5, p.y))*(.85 + .15*sin(time*(3. + hh*5.) + hh*90.)); col = mix(col, vec3(1.9, .82, .26)*fl*(l == 0 ? 1. : .8), body*(1. - dens*.6)*smoothstep(h1 + .01, h1 + .05, el)); }
  c = col; }`;
/* One lantern with its raft and scroll. What a corner is, is written into its color: r 1 the scroll's paper, .8 the lantern's paper with flat sides, .7 round with ribs, .6 petals,
   .3 bamboo, 0 wood; g: how much the cover is printed there (petals: how pink), b: across a flat side from fold to fold, a: how much of the open air it sees. */
const LANTERN = `${NZ}${RIVER}${Rooms.CARD}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float seed = TI.w, fl = TI.y, liked = step(1., mod(TI.z, 2.)), wear = fract(TI.z), role = C.r; vec3 n0 = s.n; if (TI.z >= 2. && O.x < -.075 && O.z > .035) discard;   // its lantern has gone up: the raft keeps the scroll
  float lit = min(fl, 1.), low = mix(.5, 1., lit) + max(fl - 1., 0.);                                                                          // the tea light behind the scroll burns even when the lantern was never lit
  if (role > .45){   // paper, lit from inside: bright where the flame is near, dark at the frame and the folds; what is printed on it stains the light
    bool scroll = role > .9, petal = role < .65; vec3 pr = vec3(1.); float prn = 0.;
    if (scroll) pr = card(vec2(${CU.toFixed(4)} + U.x*${(1 - CU).toFixed(4)}, U.y)).rgb; else if (!petal && C.g > .42 && U.x > 0. && U.x < 1. && TI.x > -.5){ pr = card(vec2(U.x*${CU.toFixed(4)}, U.y)).rgb; prn = 1.; }
    vec2 q = scroll ? U*vec2(1.67, 1.) : vec2(atan(O.x - ${XL.toFixed(3)}, -O.y)*.9, U.y); float fib = vn(q*vec2(26., 210.) + seed*91.)*.6 + vn(q*vec2(9., 60.) + seed*13.)*.4, cloud = fb(q*3.1 + seed*40.), speck = smoothstep(.93, .99, vn(q*90. + seed*7.));
    float thick = .84 + .2*(fib - .5) + .28*(cloud - .5) - speck*.3;
    vec3 sway = vec3(sin(time*7.3 + seed*50.), sin(time*5.1 + seed*20.), 0.)*.006;
    vec3 f = O - (scroll ? vec3(${XS.toFixed(3)}, ${(YS + .075).toFixed(3)}, ${(ZS + .06).toFixed(3)}) : vec3(${XL.toFixed(3)}, 0., ${(ZL + .09).toFixed(3)})) - sway; float r0 = scroll ? .078 : .115, r = length(f), hot = pow(r0/max(r, r0), scroll ? 1.7 : 2.3), amt = scroll ? low : fl;
    float glow = (.2 + 1.05*hot)*thick;
    float fold = scroll ? smoothstep(.0, .03, min(U.x, 1. - U.x)*1.67)*smoothstep(.0, .05, min(U.y, 1. - U.y)) : role > .75 ? smoothstep(.0, .12, min(C.b, 1. - C.b))*smoothstep(.0, .04, min(U.y, 1. - U.y)) : 1. - .32*smoothstep(.3, .0, abs(fract(U.y*9.) - .5))*smoothstep(.04, .0, abs(fract(U.y*9.) - .5) - .22);
    if (petal) fold = .55 + .45*smoothstep(.0, .25, min(C.b, 1. - C.b));
    glow *= mix(.4, 1., fold);
    float soot = scroll ? 0. : wear*smoothstep(.5, 1., 1. - U.y + (cloud - .5)*.5)*.8 + wear*smoothstep(.7, .1, fold + cloud*.6)*.35;                 // a lantern lit often is brown at the top and along its folds
    if (!scroll && !petal && wear > .34){ vec2 pc = vec2(.2 + .6*fract(seed*7.7), .3 + .5*fract(seed*3.3)), pd = abs((scroll ? U : vec2(q.x*.5 + .5, U.y)) - pc) - vec2(.11 + .08*fract(seed*5.1), .1); float pt = smoothstep(.012, .0, max(pd.x, pd.y)), rim = pt*smoothstep(.03, .005, -max(pd.x, pd.y)); glow *= 1. - pt*.28 - rim*.25; soot *= 1. - pt; }   // a patch: paper twice
    if (!scroll && !petal && fract(seed*13.7) < .07){ vec2 mp = vec2(q.x*.5 + .5, U.y) - vec2(.5 + .3*sin(time*.7 + seed*9.), .45 + .25*sin(time*1.1 + seed*4.)); mp.x = abs(mp.x); float flap = .55 + .45*abs(sin(time*17. + seed*30.)); float m = smoothstep(.012, .0, length(vec2(mp.x/flap - .05, mp.y*1.3)) - .045) + smoothstep(.006, .0, length(vec2(mp.x*3., mp.y)) - .03); glow *= 1. - .7*min(m, 1.)*lit; }   // a moth got in
    vec3 paper = petal ? mix(vec3(1., .86, .80), vec3(1., .42, .50), C.g) : scroll ? vec3(1., .93, .80) : mix(vec3(1., .88, .70), vec3(1., .13, .05), liked), tint = mix(paper, paper*vec3(.66, .42, .25), min(soot, 1.));
    vec3 fire = mix(vec3(1., .36, .08), vec3(1., .72, .36), min(hot*1.15, 1.)); pr = mix(pr, vec3(1.), prn*.22);
    s.emis = fire*tint*pr*sqrt(pr + .02)*glow*amt*(scroll ? 1.45 : 2.1); s.base = tint*pr*.6*(.85 + .3*(fib - .5)); s.rough = .92; s.sss = .5;
    s.n = normalize(s.n + vec3(dFdx(cloud), dFdy(cloud), 0.)*5.); s.ao = C.a;
    s.emis += s.base*(river(P, n0)*.45 + vec3(.12, .15, .25)*(.6 + .4*n0.z));
  } else if (role > .2){   // bamboo: green gone to straw, knots, wet where the water laps
    float id = floor(C.g*16. + .5), along = O.x + O.y*.3, kn = smoothstep(.02, .0, abs(fract(along*3.1 + ih(ivec2(int(id), int(seed*99.)))) - .5)*.33), str = vn(vec2(along*7., id*5. + seed*31.)), fine = vn(vec2(along*160., id*7. + O.z*300.));
    vec3 col = mix(vec3(.16, .13, .06), vec3(.30, .25, .13), str)*(.8 + .3*fine); col = mix(col, vec3(.14, .10, .05), kn*.8); float wet = smoothstep(.04, .0, O.z); col *= mix(1., .4, wet);
    vec3 fa = O - vec3(${XL.toFixed(3)}, 0., ${ZL.toFixed(3)}), fb2 = O - vec3(${XS.toFixed(3)}, ${(YS + .075).toFixed(3)}, ${(ZS + .05).toFixed(3)});
    s.base = col*C.a; s.rough = mix(.6, .22, wet); s.emis = s.base*(river(P, n0) + vec3(1., .5, .2)*(fl*.016/(dot(fa, fa) + .012) + low*.004/(dot(fb2, fb2) + .004))*max(n0.z*.8 + .2, 0.));
  } else {   // thin wood, dark and dry; the candle's cup
    float g = vn(vec2(O.x*40. + O.y*40., O.z*300.) + seed*5.); s.base = mix(vec3(.045, .028, .018), vec3(.12, .08, .045), g)*C.a; s.rough = .7; s.emis = s.base*(river(P, n0) + vec3(1., .5, .2)*low*.5); }
}`;
const CHARM = `void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float t = fract(O.z*260. + O.x*400.); s.base = mix(vec3(.5, .03, .02), vec3(.75, .5, .12), step(.5, C.g))*(.7 + .3*t); s.rough = .6; s.emis = s.base*vec3(1., .55, .25)*TI.y*.9; }`;
const WATER = `${NZ}${RIVER}
uniform vec4 fw; uniform vec3 fwc;
float wv(vec2 q, float t){ return vn(q*vec2(.9, 2.3) + vec2(t*.22, t*.05))*.55 + vn(q*vec2(2.7, 6.1) + vec2(-t*.4, t*.21))*.3 + vn(q*vec2(8., 17.) + vec2(t*.7, -t*.5))*.15; }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = P.xy; float d = length(eye - P), far = 1./(1. + d*.06), e = .03;
  float h = wv(q, time), hx = wv(q + vec2(e, 0.), time), hy = wv(q + vec2(0., e), time); vec2 g = vec2(hx - h, hy - h)/e*.045*mix(.35, 1., far);
  s.n = normalize(vec3(-g, 1.)); s.base = vec3(.004, .009, .016); s.rough = .06; s.mirror = 1.; s.ao = 1.;
  // koi under the surface, seen where the lanterns light the water
  vec3 koiC = vec3(0.); float koiM = 0.; if (q.y < 8. && q.y > -3.) for (int i = 0; i < 2; i++){ vec2 cs = vec2(6.5, 3.2), off = float(i)*vec2(.5, .37), c = q/cs + off; ivec2 ci = ivec2(floor(c)); float hh = ih(ci + ivec2(i*31, 5)); if (hh > .45) continue;
    float tt = time*(.16 + hh*.2) + hh*40.; vec2 pos = (vec2(ci) + .5 - off)*cs + vec2(sin(tt)*2.2, sin(tt*1.7 + hh*9.)*.8), dir = normalize(vec2(cos(tt)*2.2, cos(tt*1.7 + hh*9.)*1.36)), l = vec2(dot(q - pos, dir), dot(q - pos, vec2(-dir.y, dir.x)));
    l.y += sin(l.x*13. - time*5. + hh*20.)*.02*smoothstep(.1, -.25, l.x); float wd = .055*smoothstep(-.3, -.05, l.x)*smoothstep(.22, .0, l.x) + .034*smoothstep(-.2, -.3, l.x)*smoothstep(-.37, -.3, l.x), m = smoothstep(.014, -.014, abs(l.y) - wd)*step(-.37, l.x)*step(l.x, .22);
    koiC = mix(koiC, mix(vec3(.95, .30, .05), vec3(.9, .85, .75), step(.5, vn(l*vec2(9., 14.) + hh*30.))), m); koiM = max(koiM, m); }
  s.base = mix(s.base, koiC*.22, koiM*.8); s.mirror = 1. - koiM*.4;
  s.emis = vec3(.02, .028, .034)*river(P, vec3(0., 0., 1.))*.5 + koiC*koiM*(river(P, vec3(0., 0., 1.))*.1 + vec3(.004, .006, .01)) + vec3(.010, .016, .032)*(.3 + .7*h)*(1.25 - far);   // the night sky lies on the water even where no light does
  float fx = (P.x - fw.x)/7.; s.emis += fwc*fw.y*exp(-fx*fx)*smoothstep(.45, .8, h + .25*vn(q*vec2(3., 11.)))*smoothstep(4., 14., P.y)*.9; }`;   // fireworks, the second time: in the river
const QUAY = `${NZ}${RIVER}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = abs(N.z) > .5 ? P.xy : vec2(P.x, P.z); float row = floor(q.y/.42), bx = q.x/.9 + ih(ivec2(int(row), 3))*.7, id = floor(bx), r = ih(ivec2(int(id), int(row))); vec2 f = vec2(fract(bx)*.9, fract(q.y/.42)*.42);
  float j = smoothstep(.0, .03, min(min(f.x, .9 - f.x), min(f.y, .42 - f.y))); vec3 col = mix(vec3(.06, .062, .07), vec3(.15, .145, .14), r)*(.7 + .5*fb(q*3.)); col = mix(col, vec3(.03, .05, .035), smoothstep(.7, .0, P.z)*.7*fb(q*1.3));
  s.base = col*mix(.3, 1., j); s.rough = .9; s.emis = s.base*(river(P, s.n)*3. + vec3(.9, .42, .15)*(.5 + 1.2*smoothstep(.4, 2.2, P.z)) + vec3(.16, .22, .36)); }`;
const RAIL = `${NZ}void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float x = fract(P.x/1.6), post = step(abs(x - .5), .045), z = O.z, bar = step(abs(z - .9), .06) + step(abs(z - .45), .04) + step(z, .08), sl = step(abs(fract(P.x/.2) - .5), .12)*step(z, .9); if (post + bar + sl < .5) discard;
  s.base = vec3(.09, .045, .028)*(.6 + .8*vn(P.xz*vec2(3., 30.))); s.rough = .8; s.emis = s.base*vec3(1., .5, .2)*.9; }`;
const HOUSE = `${NZ}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float w = TI.x, h = TI.y, seed = TI.w; vec3 col; vec3 em = vec3(0.); float fine = vn(P.xz*vec2(6., 40.) + seed*9.);
  if (N.y < -.5){ vec2 q = vec2((O.x + .5)*w, O.z*h); float st = h > 5.6 ? h*.5 : h, sid = floor(q.y/st), fy = fract(q.y/st)*st, nb = floor(w/1.9 + .5), bay = w/nb, bid = floor(q.x/bay), fx = fract(q.x/bay)*bay;
    float post = step(min(fx, bay - fx), .07), beam = step(st - fy, .2) + step(fy, .12);
    col = mix(vec3(.10, .095, .085), vec3(.19, .175, .15), fine); if (post + beam > .5) col = mix(vec3(.035, .022, .016), vec3(.075, .045, .03), fine);
    float lit = ih(ivec2(int(bid) + int(seed*977.), int(sid) + 5)), win = step(.22, fx)*step(fx, bay - .22)*step(.55, fy)*step(fy, st - .45);
    if (win > .5){ float lat = step(abs(fract((fx - .22)/mix(.15, .34, fract(seed*7.3))) - .5), .1) + step(abs(fract((fy - .55)/mix(.2, .5, fract(seed*3.7))) - .5), .09); col = vec3(.02, .014, .01);
      float blind = step(fract(lit*17.3), .35)*step(fy, .55 + (st - 1.)*(.3 + .4*fract(lit*5.1)));
      if (lit < .5 && lat < .5 && blind < .5){ float gl = .35 + .6*ih(ivec2(int(bid), int(seed*313.) + int(sid))); em = mix(vec3(1., .46, .13), vec3(1., .66, .3), gl)*gl*(.85 + .15*vn(vec2(time*(1. + lit*3.), lit*40.)))*(.75 + .25*fb(q*3.))*1.35; } else if (lat < .5) col = vec3(.05, .055, .07); }
    // a red paper lantern hangs under the eave in every bay
    vec2 lp = vec2(fx - bay*.5, (q.y - (h - .62))*.8); float ld = length(lp/vec2(.17, .17)); if (ld < 1. && sid > .5 - step(h, 5.6)){ col = vec3(.2, .02, .01); em = vec3(1.9, .32, .07)*(1.15 - ld*.7)*(.85 + .15*sin(time*(2. + lit*3.) + bid*7.))*(1. - .3*step(abs(fract(lp.y/.07) - .5), .12)); }
    em += col*vec3(1., .5, .2)*.5*smoothstep(2.4, .0, q.y);
  } else { col = mix(vec3(.03, .022, .018), vec3(.08, .06, .045), fine); em = col*vec3(.25, .2, .22); }
  s.base = col; s.rough = .85; s.emis = em; }`;
const ROOF = `${NZ}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float w = TI.x, seed = TI.w, t = fract(U.x*w/.3), row = fract(U.y*9.), tile = smoothstep(.0, .25, t)*smoothstep(1., .75, t), lip = smoothstep(.12, .0, row);
  s.base = mix(vec3(.018, .022, .034), vec3(.05, .058, .078), vn(vec2(floor(U.x*w/.3), floor(U.y*9.)) + seed*30.))*(.55 + .45*tile)*(1. - lip*.5); s.rough = .45; s.n = normalize(s.n + vec3((t - .5)*.5, 0., 0.));
  s.emis = s.base*vec3(.9, .45, .2)*.6*smoothstep(.75, 1., abs(U.y*2. - 1.)) + vec3(.03, .012, .005)*step(.985, abs(U.y*2. - 1.)); }`;
const BLOSSOM = `${NZ}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float seed = TI.w; vec3 v = normalize(eye - P), n = normalize(N); float nv = abs(dot(n, v)), n1 = vn(O.xz*5. + O.y*3. + seed*20.), n2 = vn(O.xy*13. + O.z*9. + seed*7.), n3 = vn(O.xz*31. + seed*3.);
  if (nv < .22 + .5*n1*n2 + .15*n3) discard; float gapd = smoothstep(.34, .2, n2*.6 + n3*.4)*.7;
  vec3 pink = mix(vec3(.62, .30, .40), vec3(.95, .72, .78), n1*.6 + n3*.4); float below = smoothstep(.5, -.7, n.z), above = max(n.z, 0.);
  s.base = pink*(1. - gapd)*.5; s.rough = .9; s.sss = .6; s.emis = pink*(1. - gapd)*(vec3(1., .5, .22)*below*.55*TI.y + vec3(.05, .07, .12)*above + .012); }`;
const BRIDGE = `${NZ}${RIVER}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = abs(N.x) > .5 ? P.yz : P.xy; float pl = q.x/.22, id = floor(pl), r = ih(ivec2(int(id), 9)), gap = smoothstep(.0, .06, min(fract(pl), 1. - fract(pl))), gr = fb(vec2(q.x*3. + r*9., q.y*30.));
  s.base = mix(vec3(.10, .035, .022), vec3(.24, .09, .05), gr)*(.6 + .6*r)*mix(.25, 1., gap); s.rough = .7; float under = smoothstep(.2, -.6, N.z);
  s.emis = s.base*(river(P, vec3(0., 0., -1.))*(2. + 9.*under) + vec3(1., .4, .12)*(.35 + .5*(1. - under)) + vec3(.05, .07, .12)); }`;
const GLOW = `void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ s.base = vec3(0.); s.rough = 1.; s.emis = TI.rgb*(1.25 - O.z*.5)*(.86 + .14*sin(time*(2.3 + TI.w*5.) + TI.w*70.)); }`;
const TRUNK = `${NZ}void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ s.base = vec3(.035, .024, .02)*(.6 + .8*vn(P.xz*vec2(20., 4.))); s.rough = .9; s.emis = s.base*vec3(1., .5, .2)*.7; }`;

/* ---------- shapes ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const WOOD = [0, 0, 0, 1];
const Shape = () => { const a = [], n = [], u = [], c = [], ix = []; const S = { a, n, u, c, ix,
  v(p, nn, uv, col) { a.push(p[0], p[1], p[2]); n.push(nn[0], nn[1], nn[2]); u.push(uv[0], uv[1]); c.push(col[0], col[1], col[2], col[3]); return a.length / 3 - 1; },
  quad(p0, p1, p2, p3, col = WOOD, uv = [0, 1, 1, 1, 1, 0, 0, 0]) { const b = a.length / 3, nn = norm(cross(sub(p1, p0), sub(p3, p0))); [p0, p1, p2, p3].forEach((p, i) => S.v(p, nn, [uv[i * 2], uv[i * 2 + 1]], col)); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); return S; },
  box(x0, x1, y0, y1, z0, z1, col = WOOD) { S.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col); S.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], col); S.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], col); S.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col); S.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); S.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], col); return S; },
  /** a round stick from p0 to p1, r thick (r1 at its end), with lids if asked */
  stick(p0, p1, r, col = WOOD, seg = 5, lids = false, r1 = r) { const d = norm(sub(p1, p0)), uu = norm(Math.abs(d[2]) > .9 ? cross(d, [1, 0, 0]) : cross(d, [0, 0, 1])), vv = cross(d, uu), b = a.length / 3;
    for (let e = 0; e < 2; e++) for (let i = 0; i <= seg; i++) { const t = i / seg * 6.2832, k = [uu[0] * Math.cos(t) + vv[0] * Math.sin(t), uu[1] * Math.cos(t) + vv[1] * Math.sin(t), uu[2] * Math.cos(t) + vv[2] * Math.sin(t)], p = e ? p1 : p0, rr = e ? r1 : r; S.v([p[0] + k[0] * rr, p[1] + k[1] * rr, p[2] + k[2] * rr], k, [e, i / seg], [col[0], col[1], col[2], col[3] * (.6 + .4 * Math.max(k[2], -.3))]); }
    for (let i = 0; i < seg; i++) ix.push(b + i, b + seg + 2 + i, b + seg + 1 + i, b + i, b + i + 1, b + seg + 2 + i);
    if (lids) for (const [p, s, rr] of [[p0, -1, r], [p1, 1, r1]]) { const m = a.length / 3; for (let i = 0; i < seg; i++) { const t = i / seg * 6.2832; S.v([p[0] + (uu[0] * Math.cos(t) + vv[0] * Math.sin(t)) * rr, p[1] + (uu[1] * Math.cos(t) + vv[1] * Math.sin(t)) * rr, p[2] + (uu[2] * Math.cos(t) + vv[2] * Math.sin(t)) * rr], [d[0] * s, d[1] * s, d[2] * s], [0, 0], [col[0], col[1], col[2], col[3] * .5]); } for (let i = 1; i < seg - 1; i++) ix.push(m, m + i, m + i + 1); } return S; },
  /** paper round an axis at (cx, cy): sides flat faces (or smooth when many), prof [[r, z], …] from the bottom up; the cover is printed on it as seen from the front, rc half as wide */
  prism(cx, cy, sides, rot, prof, rc, role) { const smooth = sides > 8, z0 = prof[0][1], z1 = prof[prof.length - 1][1], pt = (a_, r, z) => [cx + Math.sin(a_) * r, cy - Math.cos(a_) * r, z];
    for (let i = 0; i < sides; i++) { const a0 = rot + i / sides * 6.2832, a1 = rot + (i + 1) / sides * 6.2832, am = (a0 + a1) / 2;
      for (let j = 0; j < prof.length - 1; j++) { const [r0, za] = prof[j], [r1, zb] = prof[j + 1], P = [pt(a0, r0, za), pt(a1, r0, za), pt(a1, r1, zb), pt(a0, r1, zb)], sl = (r0 - r1) / (zb - za), b = a.length / 3, nf = norm([Math.sin(am), -Math.cos(am), sl]);
        P.forEach((p, q) => { const ang = q === 0 || q === 3 ? a0 : a1, nn = smooth ? norm([Math.sin(ang), -Math.cos(ang), sl]) : nf, front = smooth ? Math.cos(ang) : Math.cos(am); S.v(p, nn, [.5 + (p[0] - cx) / (2 * rc), 1 - (p[2] - z0) / (z1 - z0)], [role, front, smooth ? .5 : q === 0 || q === 3 ? 0 : 1, 1]); }); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } } return S; },
  mesh() { return W.mesh({ a, n, u, c, i: ix }); } }; return S; };
// the raft every lantern stands on: seven bamboo canes of uneven length, lashed with two more across
function raft(S, key) { for (let i = 0; i < 5; i++) { const y = -.134 + i * .067, l0 = .33 + hash(key, i) * .05, l1 = .32 + hash(key, i + 9) * .05, z = .008 + hash(key, 20 + i) * .01; S.stick([-l0, y, z], [l1, y + (hash(key, 30 + i) - .5) * .012, z], .031, [.3, i / 16, 0, 1], 7, true); } for (const x of [-.25, .22]) S.stick([x, -.17, .048], [x + .01, .17, .05], .013, [.3, .5 + x, 0, 1], 5, true); }
// the open scroll with the name: paper between two rods, bellied toward you, leaning back; a tea light in a cup behind it
function scroll(S) { const n = 8, lean = .045, belly = .028, P = (h, v) => [XS + (h - .5) * SW, YS - belly * (1 - (2 * h - 1) ** 2) + lean * v, ZS + SH * v];
  for (let i = 0; i < n; i++) { const h0 = i / n, h1 = (i + 1) / n, b = S.a.length / 3; for (const [h, v] of [[h0, 0], [h1, 0], [h1, 1], [h0, 1]]) { const e = .002, pa = P(h - e, v), pb = P(h + e, v), nn = norm(cross(sub(pb, pa), [0, lean, SH])); S.v(P(h, v), nn, [h, 1 - v], [1, 0, 0, 1]); } S.ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  for (const h of [0, 1]) { const p0 = P(h, -.2), p1 = P(h, 1.16); p0[2] = Math.max(p0[2], .035); S.stick(p0, p1, .0075, [0, 0, 0, 1], 5, true); S.stick(P(h, 1.1), P(h, 1.2), .012, [0, 0, 0, 1], 5, true); S.stick(P(h, -.16), P(h, -.08), .012, [0, 0, 0, 1], 5, true); }
  S.stick([XS, YS + .075, .04], [XS, YS + .075, .068], .022, [0, 0, 0, 1.6], 7, true, .026); }
// a little wire hook at the lantern's shoulder, where a charm can hang
const HOOK = [XL - RL - .018, -.05, ZL + HL - .02];
function hook(S) { S.stick([XL - RL * .8, -.05, ZL + HL + .004], [HOOK[0], HOOK[1], ZL + HL + .012], .0028, WOOD, 4); S.stick([HOOK[0], HOOK[1], ZL + HL + .012], HOOK, .0028, WOOD, 4); }
function lanternOf(kind, key) { const S = Shape(), z0 = ZL, z1 = ZL + HL, T = .0065; raft(S, key); scroll(S); hook(S);
  const frame = (sides, rot, r0, r1) => { for (let i = 0; i < sides; i++) { const a0 = rot + i / sides * 6.2832, a1 = rot + (i + 1) / sides * 6.2832, p = (a, r, z) => [XL + Math.sin(a) * r, -Math.cos(a) * r, z]; S.stick(p(a0, r0, z0 - .012), p(a0, r1, z1 + .008), T, WOOD, 4); S.stick(p(a0, r0, z0), p(a1, r0, z0), T, WOOD, 4); S.stick(p(a0, r1, z1), p(a1, r1, z1), T, WOOD, 4); } };
  const lid = (r, z, h, sides = 12, rot = 0) => { S.prism(XL, 0, sides, rot, [[r, z], [r, z + h]], 1, 0); const b = S.a.length / 3; for (let i = 0; i < sides; i++) { const a = rot + i / sides * 6.2832; S.v([XL + Math.sin(a) * r, -Math.cos(a) * r, z + h], [0, 0, 1], [0, 0], WOOD); } for (let i = 1; i < sides - 1; i++) S.ix.push(b, b + i, b + i + 1); };
  if (kind === 'square') { const r0 = RL * 1.2, r1 = RL * 1.414; S.prism(XL, 0, 4, Math.PI / 4, [[r0 - .004, z0], [r1 - .004, z1]], RL, .8); frame(4, Math.PI / 4, r0, r1); lid(r0 + .012, z0 - .022, .012, 4, Math.PI / 4); }
  else if (kind === 'hex') { const r = RL * 1.06; S.prism(XL, 0, 6, Math.PI / 6, [[r * .9 - .004, z0], [r - .004, z0 + HL * .5], [r * .9 - .004, z1]], r * .98, .8); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i / 6 * 6.2832, p = (rr, z) => [XL + Math.sin(a) * rr, -Math.cos(a) * rr, z]; S.stick(p(r * .9, z0 - .01), p(r, z0 + HL * .5), T * .9, WOOD, 4); S.stick(p(r, z0 + HL * .5), p(r * .9, z1 + .006), T * .9, WOOD, 4); } lid(r * .9 + .01, z0 - .02, .012, 6, Math.PI / 6); const b0 = S.a.length; lid(r * .9 + .012, z1, .01, 6, Math.PI / 6); S.ix.length -= 12; void b0; }
  else if (kind === 'round') { const prof = []; for (let j = 0; j <= 8; j++) { const t = j / 8; prof.push([RL * (.66 + .36 * Math.sin(Math.PI * t) ** .7), z0 + .012 + (HL - .024) * t]); } S.prism(XL, 0, 18, 0, prof, RL * .93, .7); lid(RL * .68, z0 - .012, .026, 14); S.prism(XL, 0, 14, 0, [[RL * .68, z1 - .014], [RL * .68, z1 + .012]], 1, 0);
    for (let i = 0; i < 8; i++) { const t0 = i / 8 * Math.PI, t1 = (i + 1) / 8 * Math.PI; S.stick([XL - Math.cos(t0) * RL * .62, 0, z1 + Math.sin(t0) * .075], [XL - Math.cos(t1) * RL * .62, 0, z1 + Math.sin(t1) * .075], .0028, WOOD, 4); } }
  else { const r = RL * .74, prof = []; for (let j = 0; j <= 5; j++) { const t = j / 5; prof.push([r * (.82 + .2 * Math.sin(Math.PI * t) ** .8), z0 + .03 + (HL - .04) * t]); } S.prism(XL, 0, 16, 0, prof, r * .95, .7); lid(r * .82, z0 + .008, .024, 12);   // lotus: a small round lantern in two rings of paper petals
    for (let ring = 0; ring < 2; ring++) { const np = ring ? 7 : 9; for (let i = 0; i < np; i++) { const a = (i + ring * .5 + hash(key, 50 + i) * .2) / np * 6.2832, out = ring ? .7 : 1, pr = [[.075, .035, .028], [.12 + .05 * out, .055 + .02 * ring, .05], [.15 + .075 * out, .105 + .05 * ring, .042], [.155 + .07 * out, .16 + .07 * ring, .004]], sa = Math.sin(a), ca = Math.cos(a), pink = .35 + .5 * hash(key, 70 + i + ring * 20);
        for (let j = 0; j < 3; j++) { const [ra, za, wa] = pr[j], [rb, zb, wb] = pr[j + 1], p = (rr, z, w) => [XL + sa * rr + ca * w, -ca * rr + sa * w, z0 - .02 + z], q = [p(ra, za, -wa), p(ra, za, wa), p(rb, zb, wb), p(rb, zb, -wb)], b = S.a.length / 3, nn = norm(cross(sub(q[1], q[0]), sub(q[3], q[0]))); q.forEach((pp, m) => S.v(pp, nn, [0, 0], [.6, pink * (.6 + .4 * j / 2), m === 0 || m === 3 ? 0 : 1, .75 + .25 * j / 2])); S.ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } } } }
  return S.mesh(); }
// a knotted charm: a cord, a knot, a tassel
function charmMesh() { const S = Shape(); S.stick([0, 0, 0], [0, 0, -.035], .0025, [0, 0, 0, 1], 4); S.stick([0, 0, -.03], [0, 0, -.052], .011, [0, 0, 0, 1], 6, true, .011); S.stick([-.012, 0, -.041], [.012, 0, -.041], .006, [0, 1, 0, 1], 5, true); S.stick([0, 0, -.052], [0, 0, -.064], .005, [0, 1, 0, 1], 5); S.stick([0, 0, -.062], [0, 0, -.12], .007, [0, 0, 0, 1], 6, true, .013); return S.mesh(); }
// the lantern as it flies: paper wider at the top, open below
function skyMesh() { const S = Shape(); S.prism(XL, 0, 14, 0, [[.085, ZL], [.125, ZL + .17], [.135, ZL + .27], [.11, ZL + .31], [.0, ZL + .325]], .12, .7); return S.mesh(); }
function dots() { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(32, 32, 9, 20, 0, 0, 7); g.fill(); for (let i = 0; i < 30; i++) { g.globalAlpha = .12; g.beginPath(); g.arc(96 + (hash('d', i) - .5) * 30, 32 + (hash('e', i) - .5) * 30, 5 + hash('f', i) * 10, 0, 7); g.fill(); } return c; }
const flatQuad = () => Shape().quad([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]).mesh();
// a roof that sweeps down and turns up at its corners; unit footprint (x -.5….5, y 0…1, z 0…1) with eaves beyond it
function roofMesh() { const S = Shape(), nx = 14, ny = 10, ov = .09, f = (h, v) => { const x = (h - .5) * (1 + ov * 2), yy = v * 2 - 1, t = Math.abs(yy), ex = clamp((.5 + ov - Math.abs(x)) / .24, 0, 1), z = Math.pow(1 - t, 1.55) * Math.sqrt(ex) + .16 * t * t * t * Math.pow(Math.abs(x) / (.5 + ov), 4) + .03 * t * t; return [x, .5 + yy * (.5 + ov * 1.4), z]; };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const h = i / nx, v = j / ny, e = .01, p = f(h, v), nn = norm(cross(sub(f(h + e, v), f(h - e, v)), sub(f(h, v + e), f(h, v - e)))); S.v(p, nn[2] < 0 ? [-nn[0], -nn[1], -nn[2]] : nn, [h, v], [0, 0, 0, 1]); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i; S.ix.push(p, p + 1, p + nx + 2, p, p + nx + 2, p + nx + 1); } return S.mesh(); }
// a ball of few faces (blossom, far lamps)
function ballMesh(rows, segs) { const S = Shape(); for (let j = 0; j <= rows; j++) for (let i = 0; i <= segs; i++) { const t = j / rows * Math.PI, a = i / segs * 6.2832, p = [Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), Math.cos(t)]; S.v(p, p, [i / segs, j / rows], [0, 0, 0, 1]); } for (let j = 0; j < rows; j++) for (let i = 0; i < segs; i++) { const p = j * (segs + 1) + i; S.ix.push(p, p + segs + 1, p + segs + 2, p, p + segs + 2, p + 1); } return S.mesh(); }
function trunkMesh() { const S = Shape(); S.stick([0, 0, 0], [.1, 0, 1.3], .16, WOOD, 6, false, .12); S.stick([.1, 0, 1.3], [-.5, .2, 2.5], .11, WOOD, 5, false, .06); S.stick([.1, 0, 1.3], [.7, -.1, 2.6], .1, WOOD, 5, false, .05); S.stick([.1, 0, 1.3], [.2, .5, 2.8], .09, WOOD, 5, false, .05); return S.mesh(); }

/* ---------- a song's paper: the cover (left, a square) and the name for the scroll (right) ---------- */
const INK = '"Ink Free", "Segoe Print", "Segoe UI", sans-serif';
function paint(g, t, k, w, h) {
  const key = t.key, H = n => hash(key, n), m = h * .05, s = h - m * 2; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  const im = t.cover ? R.cover(t, k) : null;
  if (im) { g.globalAlpha = .95; g.drawImage(im, m, m, s, s); g.globalAlpha = 1; }
  else { g.save(); g.translate(h / 2, h / 2); g.rotate(H(41) * 6.28); g.strokeStyle = 'rgba(28,18,12,.85)'; g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const a0 = i / 26 * 5.4, a1 = a0 + .25; g.lineWidth = s * (.035 + .075 * Math.sin(i / 26 * 3.1) + H(60 + i) * .012); g.beginPath(); g.arc(0, 0, s * .3, a0, a1); g.stroke(); } g.restore(); }   // no cover: a circle drawn with one stroke of the brush
  const x0 = h + h * .1, tw = w - x0 - h * .09, title = String(t.title || ''), artist = String(t.artist || ''), top = h * .09, room = h - top * 2; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(22,13,9,.95)';
  let fs = 0, lines = [title]; const aH = h * .15;
  for (const f of [.27, .235, .205, .18, .16, .145]) { fs = h * f; g.font = `700 ${fs}px ${INK}`; const max = Math.max(1, Math.floor((room - aH * 1.2) / (fs * 1.06))); let ok = false; for (let n = 1; n <= max && !ok; n++) { lines = Rooms.lines(title, n, x => g.measureText(x).width); ok = lines.every(l => g.measureText(l).width <= tw); } if (ok) break; }
  const lh = fs * 1.06, total = lines.length * lh + aH * 1.2; let y = top + (room - total) / 2 + fs * .8;
  for (const l of lines) { g.fillText(l, x0, y, tw); y += lh; }
  g.font = `600 ${aH}px ${INK}`; g.fillStyle = 'rgba(110,38,14,.92)'; g.fillText(artist, x0, y + aH * .2, tw);
}

/* ---------- the light all round, as a small picture (2:1) ---------- */
function env() { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#04060f'); gr.addColorStop(.45, '#0b1020'); gr.addColorStop(.5, '#1a1410'); gr.addColorStop(1, '#020305'); g.fillStyle = gr; g.fillRect(0, 0, 128, 64); return c; }

const at = (k, t) => {   // where the k-th raft floats: [x, y, a seed]
  const c = Math.floor(k / L.rows), r = k % L.rows, key = t.key; return [c * PX + ((r % 2) * .5 - .25) * PX + (hash(key, 1) - .5) * .1, (L.rows - 1 - r) * GAP + (hash(key, 2) - .5) * .3, hash(key, 3)]; };
const kindOf = t => { const h = hash(t.key, 7); return h < .34 ? 0 : h < .62 ? 1 : h < .86 ? 2 : 3; };
const put = (I, o, x, y, z, yaw, sx, sy, sz, t0, t1, t2, t3) => { const c = Math.cos(yaw), s = Math.sin(yaw); I[o] = c * sx; I[o + 1] = -s * sy; I[o + 2] = 0; I[o + 3] = x; I[o + 4] = s * sx; I[o + 5] = c * sy; I[o + 6] = 0; I[o + 7] = y; I[o + 8] = 0; I[o + 9] = 0; I[o + 10] = sz; I[o + 11] = z; I[o + 12] = t0; I[o + 13] = t1; I[o + 14] = t2; I[o + 15] = t3; };

return {
  L,
  async open() {
    KINDS.forEach((k, i) => { mesh[k] = lanternOf(k, 'raft' + i); }); mesh.flat = flatQuad(); mesh.box = Shape().box(-.5, .5, 0, 1, 0, 1).mesh(); mesh.cube = Shape().box(-.5, .5, -.5, .5, 0, 1).mesh(); mesh.roof = roofMesh(); mesh.ball = ballMesh(5, 8); mesh.blossom = ballMesh(7, 10); mesh.trunk = trunkMesh(); mesh.charm = charmMesh(); mesh.sky = skyMesh(); W.sheet = { tex: W.tex(dots(), { noFlip: true }), cells: 2 };
    lightPx = new Uint8Array(256 * 4); lightBuf = new Float32Array(256 * 3); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, lightPx); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, null); lightTex = { t, ready: true, w: 256, h: 1 };
    const LG = mat.LG = { lg: [0, 1 / 64, GAP, 1], fw: [0, 0, 0, 0], fwc: [1, .6, .3] };
    mat.water = { code: WATER, map: lightTex, mirror: 1, rough: .06, name: 'water', u: LG }; mat.quay = { code: QUAY, map: lightTex, rough: .9, two: true, name: 'quay', u: LG }; mat.rail = { code: RAIL, two: true, rough: .8, name: 'rail' };
    mat.house = { code: HOUSE, rough: .85, two: true, name: 'house' }; mat.roof = { code: ROOF, rough: .5, two: true, name: 'roof' }; mat.blossom = { code: BLOSSOM, rough: .9, two: true, name: 'blossom' }; mat.glow = { code: GLOW, rough: 1, two: true, name: 'glow' }; mat.trunk = { code: TRUNK, rough: .9, two: true, name: 'trunk' }; mat.bridge = { code: BRIDGE, map: lightTex, rough: .7, two: true, name: 'bridge', u: LG }; mat.charm = { code: CHARM, rough: .6, two: true, name: 'charm' };
    W.env = W.tex(env(), { env: true }); W.envGain = 0; W.envTint = [1, 1, 1]; W.amb = [0, 0, 0]; W.shadow.on = false; W.heaven = SKY; W.heavenU = { moonD: MOON };
    W.sh = new Float32Array([.045, .058, .10, .006, .004, .0, .020, .028, .052, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    W.sun.dir = MOON; W.sun.color = [.30, .37, .52]; W.sun.disc = 0; W.fog = { color: [.03, .042, .08], density: .0035, near: 14, z: 0, fall: .02 };
    Object.assign(W.post, { bloom: .07, from: 1.0, exposure: 1, vig: .16, grain: .022, sat: 1.04, con: 1.02, blur: 0 });
  },
  size() {   // how many rows the window holds, where the eye is, how long the lens: the far bank's foot lies a little below the list's top, the nearest rafts at its bottom
    const z = R.zone, rows = clamp(Math.round(z.h / 200), 2, 5), EZ = .5 + .26 * rows, cy = R.h / 2, yh = Math.min(z.y + z.h * .12, cy - 12), yb = Math.max(z.y + z.h - 4, cy + 30), pn = Math.atan2(EZ, D - .25), want = (yb - cy) / (cy - yh);
    let lo = .001, hi = pn - .001; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (Math.tan(pn - m) / Math.tan(m) > want) lo = m; else hi = m; } const th = (lo + hi) / 2, f = (cy - yh) / Math.tan(th);
    const changed = rows !== L.rows; L.rows = rows; L.EZ = EZ; L.pitch = th; L.f = f; L.fov = 2 * Math.atan(cy / f); L.ppm = f / (Math.hypot(D, EZ) * Math.cos(pn - th)); L.half = R.w / 2 / (L.ppm * PX);
    if (!R.cards) lanMats = {}; R.sheets(CW, CH, 7, { mips: true }); if (changed) this.lay(R.n); },
  lay(n, o) { L.cols = Math.ceil(n / L.rows); if (o && o.search && !R.ctx.calm()) gather = R.t; },
  ends() { const a = Math.min(L.half - .75, (L.cols - 1) / 2), b = Math.max(a, L.cols - L.half - .25); return [a, b]; },
  see(k) { return Math.floor(k / L.rows); }, mid() { return clamp(Math.round(R.pos) * L.rows + (L.rows >> 1), 0, Math.max(0, R.n - 1)); }, page() { return Math.max(L.rows, Math.floor(L.half * 1.6) * L.rows); }, wheel() { return 1.3; }, perPx() { return 1 / (PX * L.ppm); },
  step(k, key) { return key === 'ArrowRight' ? Math.min(R.n - 1, k + L.rows) : key === 'ArrowLeft' ? (k >= L.rows ? k - L.rows : k) : key === 'ArrowDown' ? k + 1 : k - 1; },
  paint,
  hit(x, y) { const ry = R.ray(x, y); if (!ry) return null; const [o, d] = ry; if (d[1] <= 1e-4) return null;
    for (let r = L.rows - 1; r >= 0; r--) { const y0 = (L.rows - 1 - r) * GAP - .08, s = (y0 - o[1]) / d[1], wx = o[0] + d[0] * s, wz = o[2] + d[2] * s, c0 = Math.round(wx / PX); if (wz < -.03 || wz > ZL + HL + .12) continue;
      for (let c = c0 - 1; c <= c0 + 1; c++) { const k = c * L.rows + r, t = R.list[k]; if (c < 0 || !t) continue; const p = at(k, t), dx = wx - p[0]; if (dx > -.4 && dx < .36) return { k, part: Math.hypot(dx - HOOK[0], wz - HOOK[2] + .05) < .06 ? 'like' : '' }; } }
    return null; },
  frame(f) {
    const now = R.t, cx = f.pos * PX, calm = f.calm, a = f.a, LG = mat.LG; for (const k in cnt) cnt[k] = 0; let nCharm = 0;
    // the rafts in sight, and the light they throw along the river
    lightBuf.fill(0); const rush = Math.abs(f.vel) > 16, x0 = cx - 32,   // (in a rush no paper is painted: nothing can be read then anyway)
       c0 = Math.max(0, Math.floor(f.pos - L.half * 2.4 - 3)), c1 = Math.min(L.cols - 1, Math.ceil(f.pos + L.half * 2.4 + 3));
    for (let c = c0; c <= c1; c++) for (let r = 0; r < L.rows; r++) { const k = c * L.rows + r, t = R.list[k]; if (!t) break; const s = rush ? R.cards.by.get(t.key) || null : R.card(k, Math.abs(c - f.pos) + (L.rows - 1 - r) * .3), p = at(k, t), key = t.key, info = R.info(t), liked = R.ctx.liked(t);
      let v = live.get(key); if (!v) live.set(key, v = { fl: info.plays > 0 ? .8 : 0, up: 0 }); v.seen = now;
      const up = fly && fly.key === key, lit = (info.plays > 0 || k === f.cur) && !v.out, hov = k === f.hover || k === f.sel, flick = calm ? 1 : .88 + .12 * Math.sin(now * (5.1 + p[2] * 3) + p[2] * 40) * Math.sin(now * (1.7 + p[2]) + p[2] * 9), want = (lit ? .66 + .26 * hash(key, 4) + a.kick * .1 : 0) + (hov ? .32 : 0);
      v.fl += (want - v.fl) * Math.min(1, f.dt * 7); v.up += ((hov ? 1 : 0) - v.up) * Math.min(1, f.dt * 14);
      const gt = now - gather, slide = gt < 1.4 ? (1 - ss(0, 1.4, gt)) : 0; if (slide) { p[0] += (hash(key, 8) - .5) * 9 * slide; p[1] += (hash(key, 9) - .3) * 2.5 * slide; }
      const fl = v.fl * flick * (1 - slide * .8), yaw = calm ? 0 : (Math.sin(now * (.13 + p[2] * .1) + p[2] * 50) * .16 + Math.sin(now * .41 + p[2] * 20) * .04) * (1 - v.up), bob = calm ? 0 : Math.sin(now * (.8 + p[2] * .5) + p[2] * 30) * .006, sc = (.94 + .1 * hash(key, 5)) * (1 + v.up * .04);
      const id = KINDS[kindOf(t)] + (s ? s.page : 0), I = inst[id] || (inst[id] = F4(96)), o = (cnt[id] || 0) * 16; if (o >= I.length) continue;
      put(I, o, p[0], p[1], bob + v.up * .012, yaw, sc, sc, sc, s ? s.cell : -1, fl, (liked ? 1 : 0) + (up ? 2 : 0) + clamp(Math.log2(1 + info.plays) / 11, 0, .95), p[2]); cnt[id] = o / 16 + 1; if (up && !fly.set) { fly.set = 1; fly.x = p[0]; fly.y = p[1]; fly.seed = p[2]; }
      if (liked && !up && nCharm < 120) { const co = Math.cos(yaw), si = Math.sin(yaw), hx = HOOK[0] * sc, hy = HOOK[1] * sc, sw = calm ? 0 : Math.sin(now * 1.7 + p[2] * 60) * .15; put(buf.charm, nCharm++ * 16, p[0] + co * hx - si * hy, p[1] + si * hx + co * hy, HOOK[2] * sc + bob + v.up * .012, yaw + sw, sc, sc, sc, 0, .3 + fl, 0, p[2]); }
      const li = (p[0] - x0) * 4, i0 = Math.floor(li), w1 = li - i0, col = liked ? [1, .2, .08] : [1, .58, .24], e = .25 + fl * .75; for (const [i, w] of [[i0, 1 - w1], [i0 + 1, w1]]) if (i >= 0 && i < 256) { lightBuf[i * 3] += col[0] * e * w; lightBuf[i * 3 + 1] += col[1] * e * w; lightBuf[i * 3 + 2] += col[2] * e * w; } }
    for (let i = 0; i < 256; i++) { lightPx[i * 4] = Math.min(255, lightBuf[i * 3] * 48); lightPx[i * 4 + 1] = Math.min(255, lightBuf[i * 3 + 1] * 48); lightPx[i * 4 + 2] = Math.min(255, lightBuf[i * 3 + 2] * 48); lightPx[i * 4 + 3] = 255; }
    gl.bindTexture(gl.TEXTURE_2D, lightTex.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, lightPx); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, null);
    LG.lg = [x0, 1 / 64, (L.rows - 1) * GAP / 2, 1];
    for (const id in cnt) { if (!cnt[id]) continue; const kind = id.replace(/\d+$/, ''), pg = +id.slice(kind.length), page = R.cards.pages[pg]; let m = lanMats[pg]; if (!m) m = lanMats[pg] = { code: LANTERN, map: lightTex, emisMap: lightTex, two: true, rough: .9, name: 'lantern', u: {} }; if (page) m.emisMap = page.tex; m.u = { ...Rooms.cardU(R), lg: LG.lg }; W.many(mesh[kind], m, inst[id], cnt[id], { cast: false }, id); }
    if (nCharm) W.many(mesh.charm, mat.charm, buf.charm, nCharm, { cast: false }, 'charm');
    if (live.size > 600) for (const [k, v] of live) if (now - v.seen > 2) live.delete(k);
    W.add(mesh.flat, mat.water, new Float32Array([260, 0, 0, 0, 0, 60, 0, 0, 0, 0, 1, 0, cx, BANK - 60 + .5, 0, 1]), { cast: false });
    // the far bank: the quay and its rail, the town behind, cherry trees, strings of lamps
    W.add(mesh.box, mat.quay, new Float32Array([520, 0, 0, 0, 0, 14, 0, 0, 0, 0, 2, 0, cx, BANK, 0, 1]), { cast: false }); W.add(mesh.box, mat.rail, new Float32Array([520, 0, 0, 0, 0, .06, 0, 0, 0, 0, 1, 0, cx, BANK + .3, 2, 1]), { cast: false });
    let nh = 0, nt = 0, nk = 0, nb = 0, nf = 0; const span = 150, l0 = Math.floor((cx - span) / LOT), l1 = Math.ceil((cx + span) / LOT);
    for (let i = l0; i <= l1; i++) { const h = n => hash('lot' + i, n), x = i * LOT + h(1) * 1.2, wd = LOT * (.62 + .3 * h(2)), tall = h(3) < .55, ht = tall ? 6.3 + h(4) * 1.4 : 3.5 + h(4) * .8, dp = 6 + h(5) * 3, y = BANK + 4.5 + h(6) * 3, seed = h(7);
      if (nh < 60) { put(buf.house, nh * 16, x, y, 2, 0, wd, dp, ht, wd, ht, 0, seed); put(buf.roof, nh * 16, x, y, 2 + ht - .05, 0, wd, dp, 1.6 + h(8) * 1.2, wd, ht, 0, seed); nh++; }
      if (h(9) < .55 && nk < 60) { const tx = x + wd * .5 + 1 + h(10) * 1.5, ty = BANK + 1.6 + h(11) * 1.4, s = .9 + h(12) * .5; put(buf.trunk, nk++ * 16, tx, ty, 2, h(13) * 6, s, s, s, 0, 0, 0, seed); for (let j = 0; j < 6 && nt < 400; j++) { const g = n => hash('bl' + i, j * 7 + n), r = (1.1 + g(1) * .9) * s; put(buf.tree, nt++ * 16, tx + (g(2) - .5) * 3 * s, ty + (g(3) - .5) * 2 * s, 2 + (2.4 + g(4) * 1.6) * s, g(5) * 6, r * 1.25, r, r * .72, 0, .6 + .5 * g(6), 0, g(7)); } }
      for (let j = 0; j < 9 && nb < 900; j++) { const q = j / 9, sag = 4 * q * (1 - q); put(buf.ball, nb++ * 16, i * LOT + q * LOT, BANK + .9, 4.9 - sag * .7, 0, .13, .13, .16, 2.2, j % 3 === 1 ? .5 : .95, j % 3 === 1 ? .12 : .3, hash('sl' + i, j)); } }
    // a bridge every so often: an arch of dark red wood from bank to bank, lamps along it; you pass under it and the lanterns light its belly
    for (let b = Math.floor((cx - 90) / 96); b <= Math.ceil((cx + 90) / 96); b++) { const bx = b * 96 + 41 + hash('br', b) * 20, N2 = 22, y0 = -9, y1 = BANK + 1, zc = t => 2.3 + 3.6 * Math.sin(Math.PI * clamp(t, 0, 1)) ** .8; if (Math.abs(bx - cx) > 140) continue;
      for (let j = 0; j < N2; j++) { const ta = j / N2, tb = (j + 1) / N2, ya = mix(y0, y1, ta), yb = mix(y0, y1, tb), za = zc(ta), zb = zc(tb), dy = yb - ya, dz = zb - za, len = Math.hypot(dy, dz); W.add(mesh.box, mat.bridge, new Float32Array([3.4, 0, 0, 0, 0, dy, dz, 0, 0, -dz / len * .28, dy / len * .28, 0, bx, ya, za, 1]), { cast: false });
        for (const sx of [-1.7, 1.7]) { W.add(mesh.box, mat.bridge, new Float32Array([.09, 0, 0, 0, 0, dy, dz, 0, 0, -dz / len * .08, dy / len * .08, 0, bx + sx, ya, za + 1, 1]), { cast: false }); W.add(mesh.box, mat.bridge, new Float32Array([.1, 0, 0, 0, 0, .1, 0, 0, 0, 0, 1.05, 0, bx + sx, ya, za, 1]), { cast: false });
          if (nb < 900) put(buf.ball, nb++ * 16, bx + sx, ya + dy / 2, (za + zb) / 2 + .62 + (calm ? 0 : Math.sin(now * 1.3 + j * 2 + sx) * .015), 0, .15, .15, .19, 2.4, (j + (sx > 0 ? 1 : 0)) % 3 ? .42 : 1.1, (j + (sx > 0 ? 1 : 0)) % 3 ? .1 : .34, hash('bl' + b, j + sx)); } }
      for (const t of [.3, .64]) W.add(mesh.box, mat.bridge, new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, zc(t) + .3, 0, bx - 1.2, mix(y0, y1, t), -.3, 1]), { cast: false }), W.add(mesh.box, mat.bridge, new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, zc(t) + .3, 0, bx + 1.2, mix(y0, y1, t), -.3, 1]), { cast: false }); }
    // blossoms come down and are carried along
    if (!calm) for (let j = 0; j < 46; j++) { const g = n => hash('pt', j * 4 + n), T = 9 + g(0) * 8, ph = (now / T + g(1)) % 1, x = cx + ((g(2) * 16 + now * (.12 + g(3) * .2) - cx) % 16 + 16) % 16 - 8, y = -2.2 + g(3) * 9, z = 3.4 * (1 - ph) + .02, sw = Math.sin(now * (1 + g(1) * 2) + j) * .2; W.puff([x + sw, y, z], .016 + g(1) * .012, now * (1 + g(2) * 3) + j, 0, .03, 0, [.95, .62, .68, .85 * Math.min(1, ph * 8) * Math.min(1, (1 - ph) * 12)]); }
    // lanterns other people set on the water, far out
    for (let i = Math.floor((cx - 110) / 2.6); i <= Math.ceil((cx + 110) / 2.6) && nf < 700; i++) for (let j = 0; j < 7; j++) { const h = n => hash('far' + i, j * 5 + n); if (h(1) > .42) continue; const y = 7 + j * 6.5 + h(2) * 6, x = i * 2.6 + h(3) * 2.6 + Math.sin(now * .05 + h(4) * 9) * .6, s = .16 + h(4) * .1; put(buf.far, nf++ * 16, x, y, calm ? 0 : Math.sin(now + h(4) * 40) * .01, h(5) * 3, s, s, s * 1.15, 2.1, 1 * (.6 + .6 * h(5)), .32, h(4)); }
    W.many(mesh.box, mat.house, buf.house, nh, { cast: false }, 'house'); W.many(mesh.roof, mat.roof, buf.roof, nh, { cast: false }, 'roof'); W.many(mesh.trunk, mat.trunk, buf.trunk, nk, { cast: false }, 'trunk'); W.many(mesh.blossom, mat.blossom, buf.tree, nt, { cast: false }, 'tree'); W.many(mesh.ball, mat.glow, buf.ball, nb, { cast: false }, 'ball'); W.many(mesh.cube, mat.glow, buf.far, nf, { cast: false }, 'far');
    // the playing song's lantern lifts off its raft, dripping, and rises; the picture tilts up after it and comes back. Those that played before sail away
    W.lights = []; const flyOne = (q, i, leaving) => { if (!q.set) return; const u = now - q.t0, z = leaving ? q.z0 + (now - q.t1) * (1.2 + (now - q.t1) * .5) : 5.2 * ss(.3, 7, u) + .25 * ss(0, 1.2, u) + Math.sin(now * .5 + q.seed * 9) * .06 * ss(2, 6, u), dx = Math.sin(now * .31 + q.seed * 20) * .12 * ss(1, 6, u) + (leaving ? (now - q.t1) * .4 : 0); q.z = z; const s = R.cards.by.get(q.key), pg = s ? s.page : 0, m = lanMats[pg]; if (!m) return; const I = q.I || (q.I = F4(1)), fl = 1.15 + a.kick * .25 + .1 * Math.sin(now * 9 + q.seed * 30);
      put(I, 0, q.x - XL * 0 + dx, q.y, z, Math.sin(now * .4 + q.seed * 5) * .25, 1.15, 1.15, 1.15, s ? s.cell : -1, fl, q.liked ? 1 : 0, q.seed); W.many(mesh.sky, m, I, 1, { cast: false }, 'sky' + i); if (W.lights.length < 6) W.lights.push({ p: [q.x + XL + dx, q.y - .1, z + .05], c: [3.2 * fl, 1.6 * fl, .5 * fl], r: 5 });
      if (!leaving && u < 2.6 && !calm) for (let j = 0; j < 9; j++) { const ph = (u * 1.3 + hash('dr', j)) % 1, a0 = hash('da', j) * 6.28; W.puff([q.x + XL + dx + Math.cos(a0) * .09, q.y + Math.sin(a0) * .09, Math.max(.01, z + ZL - ph * ph * 1.6)], .008, 0, 0, .02, .6, [1.6, .9, .4, .8 * (1 - ph) * (1 - u / 2.6)]); } };
    if (fly) flyOne(fly, 0, false); gone = gone.filter(q => now - q.t1 < 7); gone.forEach((q, i) => flyOne(q, i + 1, true));
    const moved = Math.abs(f.vel) > .5 || f.hover !== lastHover && f.hover >= 0 || R.drag; lastHover = f.hover; if (moved && tiltT > .8) tiltT = Math.max(tiltT, 4.2); tiltT += f.dt; const tw = calm ? 0 : ss(.5, 2.2, tiltT) * (1 - ss(4.2, 6.4, tiltT)); tilt += (tw - tilt) * Math.min(1, f.dt * 5);
    // a breath of wind put a flame out: a thread of smoke
    puffsOut = puffsOut.filter(s => now - s.t < 3.5); for (const s of puffsOut) { const u = now - s.t; for (let j = 0; j < 7; j++) { const ph = u * .5 - j * .09; if (ph < 0 || ph > 1) continue; W.puff([s.x + Math.sin(ph * 7 + j) * .03 * ph + ph * ph * .25, s.y, s.z + ph * .8], .03 + ph * .09, j, 1, .05, 0, [.5, .5, .56, .32 * (1 - ph)]); } }
    // the drop: fireworks over the town, and once more in the river
    if (a.onDrop && !calm && booms.length < 4) for (let j = 0; j < 2; j++) booms.push({ t: now + j * .35, x: cx + (hash('bx', now * 10 + j | 0) - .5) * 30, z: 15 + hash('bz', now * 10 + j | 0) * 7, hue: hash('bh', now + j | 0), id: now * 100 + j | 0 });
    booms = booms.filter(b => now - b.t < 2.6); let fwS = 0, fwX = cx, fwC = [1, .6, .3]; for (const b of booms) { const u = now - b.t; if (u < 0) continue; const hc = h6 => { const k = (h6 + b.hue * 6) % 6; return 1.2 * clamp(Math.abs(k - 3) - 1, 0, 1) + .25; }, col = [hc(0), hc(4), hc(2)], fade = (1 - u / 2.6) ** 2, r = 9 * (1 - Math.exp(-u * 2.6)); fwS = Math.max(fwS, fade * 1.6); fwX = b.x; fwC = col;
      for (let j = 0; j < 70; j++) { const g = n => hash('fw' + b.id, j * 3 + n), th = Math.acos(2 * g(0) - 1), ph = g(1) * 6.283, rr = r * (.75 + .25 * g(2)); W.puff([b.x + Math.sin(th) * Math.cos(ph) * rr, BANK + 12 + Math.sin(th) * Math.sin(ph) * rr * .3, b.z + Math.cos(th) * rr - u * u * 1.1], .16 + .1 * g(2), 0, 0, .5, 1, [col[0] * 5 * fade, col[1] * 5 * fade, col[2] * 5 * fade, fade * (g(2) < u / 2.6 ? .2 : 1)]); } }
    LG.fw = [fwX, fwS, 0, 0]; LG.fwc = fwC;
    const lean = calm ? 0 : clamp(f.vel * .02, -.12, .12), eye = [cx - lean * .6 + (calm ? 0 : Math.sin(now * .23) * .02), -D, L.EZ + (calm ? 0 : Math.sin(now * .61) * .012)], yaw = lean * .35, pitch = L.pitch - tilt * .31, cp = Math.cos(pitch);
    return [{ eye, at: [eye[0] + Math.sin(yaw) * cp, eye[1] + Math.cos(yaw) * cp, eye[2] - Math.sin(pitch)], fov: L.fov, plane: [0, 0, 1, 0], near: .2, far: 900 }]; },
  on(what, t, k) { const now = R.t;
    if (what === 'play') { if (fly) { fly.t1 = now; fly.z0 = fly.z || 0; if (fly.set) gone.push(fly); fly = null; } if (t && k >= 0) { fly = { key: t.key, t0: now, liked: R.ctx.liked(t), seed: hash(t.key, 3) }; const v = live.get(t.key); if (v) v.out = false; tiltT = 0; } }
    else if (what === 'skip' && t) { const v = live.get(t.key); if (v) v.out = true; if (fly && fly.key === t.key && fly.set) { puffsOut.push({ t: now, x: fly.x + XL, y: fly.y, z: (fly.z || 0) + .3 }); fly.set = 0; fly = null; } else if (k >= 0) { const p = at(k, t); puffsOut.push({ t: now, x: p[0] + XL, y: p[1], z: .36 }); } }
    else if (what === 'like') R.fresh(t); },
  close() { fly = null; gone = []; booms = []; puffsOut = []; live.clear(); lanMats = {}; inst = {}; cnt = {}; mesh = {}; mat = {}; W.heaven = ''; W.lights = []; if (lightTex) gl.deleteTexture(lightTex.t); lightTex = null; },
};
});
