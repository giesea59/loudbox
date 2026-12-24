'use strict';
/* Lantern Festival: the river at night, seen from a low boat. Every song is a paper lantern on a little bamboo raft: the cover is printed
   on its paper, the title brushed beside it in ink, and a flame inside lights both. The list's order is the river's order: you drift along it.
   World: x down the river (the way the list goes), y across it, away from you, z up, metres; the water lies at z = 0. The lanterns float in
   L.rows loose rows; the walk is counted in columns of PX metres. */
Rooms.add('lantern', R => {
const W = R.W, gl = R.gl, { hash, clamp } = Rooms, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PX = .70, GAP = .9, PW = .58, PH = .27, PD = .24, Z0 = .075, D = 3.4, BANK = 30, MOON = (() => { const a = -.27, e = .15; return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), Math.sin(e)]; })();
const L = { rows: 3, cols: 0, EZ: 1.28, f: 1390, pitch: .13, fov: .63, half: 3, ppm: 380 };
let mesh = {}, mat = {}, pageMats = [], inst = [], lightTex = null, lightPx = null, lightBuf = null;
const live = new Map();   // what a lantern is doing just now, by the song's key: flame, turn, lift

/* ---------- the shaders ---------- */
// whole-number dice: the same on every graphics chip
const NZ = `float ih(ivec2 p){ uvec2 q = uvec2(p)*uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y)*1597334673u; n ^= n >> 15; n *= 2246822519u; n ^= n >> 13; return float(n >> 8)*(1./16777216.); }
float vn(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); ivec2 I = ivec2(i); return mix(mix(ih(I), ih(I + ivec2(1, 0)), f.x), mix(ih(I + ivec2(0, 1)), ih(I + ivec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++){ s += a*vn(p); p = p*2.03 + 17.1; a *= .5; } return s; }
`;
// the light of all the lanterns on the river, kept as one line of colors along x (a small picture with smaller copies): the farther a place is from the row, the more of the line it sees
const RIVER = `uniform vec4 lg;
vec3 river(vec3 p, vec3 n){ float dy = p.y - lg.z, dz = p.z - .2, d = sqrt(dy*dy + dz*dz) + .12; vec3 l = textureLod(map, vec2((p.x - lg.x)*lg.y, .5), log2(max(d*256.*lg.y*1.4, 1.))).rgb*4.;
  float w = max(dot(n, normalize(vec3(0., -dy, -dz)))*.7 + .3, 0.); return l*lg.w*w/(d*(1. + d*.1)); }
`;
const SKY = `uniform float time; uniform vec3 moonD; ${NZ}
void heaven(inout vec3 c, vec3 d){ float el = d.z, az = atan(d.x, d.y), up = clamp(el, 0., 1.);
  vec3 col = mix(vec3(.008, .013, .038), vec3(.040, .055, .105), pow(1. - up, 5.)); col += vec3(.11, .05, .022)*exp(-up*13.)*.55;             // the town's glow low in the air
  float ca = dot(d, moonD), ang = acos(clamp(ca, -1., 1.)); vec3 rt = normalize(cross(moonD, vec3(0., 0., 1.))), uv = cross(rt, moonD); vec2 q = vec2(dot(d, rt), dot(d, uv))/.030; float r = length(q);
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
  float h1 = .055 + .10*fb(vec2(az*2.1 + 3., 1.)) + .012*vn(vec2(az*23., 2.)), h2 = .022 + .05*fb(vec2(az*4.3 + 9., 5.)) + .004*vn(vec2(az*160., 3.));
  if (el < h1) col = mix(vec3(.030, .040, .075), vec3(.016, .023, .048), smoothstep(0., h1, el));
  if (el < h2) col = mix(vec3(.022, .028, .050), vec3(.007, .011, .022), smoothstep(0., h2, el));
  // lanterns that were let go earlier tonight, far up
  for (int l = 0; l < 3; l++){ float S = l == 0 ? 7. : l == 1 ? 15. : 34., sz = l == 0 ? .075 : .1, sp2 = l == 0 ? .008 : l == 1 ? .005 : .003; vec2 g = vec2(az*S + float(l)*3.7, el*S - time*sp2*S); ivec2 gi = ivec2(floor(g)) + ivec2(l*91, 0); float hh = ih(gi);
    if (hh > (l == 0 ? .16 : .42) || el < h1 + .01) continue; vec2 o = .2 + .6*vec2(ih(gi + 3), ih(gi + 5)); o.x += sin(time*.25 + hh*40.)*.06; vec2 p = (fract(g) - o)/sz; float w2 = .42 + .12*p.y, sd = max(abs(p.x) - w2, abs(p.y) - .62), e = max(fwidth(g.y)/sz*1.2, .06);
    float body = smoothstep(e, -e, sd), fl = mix(1.35, .32, smoothstep(-.62, .5, p.y))*(.85 + .15*sin(time*(3. + hh*5.) + hh*90.)); col = mix(col, vec3(1.9, .82, .26)*fl*(l == 0 ? 1. : .8), body*(1. - dens*.6)*smoothstep(h1 + .01, h1 + .05, el)); }
  c = col; }`;
const LANTERN = `${NZ}${RIVER}${Rooms.CARD}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float seed = TI.w, flame = TI.y, liked = step(1., TI.z), wear = fract(TI.z); vec3 n0 = s.n;
  if (C.r > .45){   // paper, lit from inside: bright where the flame is near, dark at the frame and the folds; what is printed on it stains the light
    vec3 pr = vec3(1.); if (C.r > .9 && TI.x > -.5){ pr = card(U).rgb; }
    vec2 q = U*vec2(${(PW / PH).toFixed(2)}, 1.); float fib = vn(q*vec2(26., 210.) + seed*91.)*.6 + vn(q*vec2(9., 60.) + seed*13.)*.4, cloud = fb(q*3.1 + seed*40.), speck = smoothstep(.93, .99, vn(q*90. + seed*7.));
    float thick = .82 + .22*(fib - .5) + .26*(cloud - .5) - speck*.3;
    vec3 f = O - vec3(0., 0., ${(Z0 + .09).toFixed(3)}); float r = length(f), hot = pow(.115/max(r, .115), 2.4), glow = (.30 + 1.25*hot)*thick;
    float edge = smoothstep(.0, .05, min(min(U.x, 1. - U.x)*${(PW / PH).toFixed(2)}, min(U.y, 1. - U.y)));                                    // the frame keeps the light off the paper's rim
    float rib = C.r > .9 ? smoothstep(.006, .0, abs(U.x - .452)) : smoothstep(.01, .0, abs(fract(U.x*2. + .5) - .5)*.5); glow *= mix(.42, 1., edge)*(1. - rib*.4);
    float soot = wear*smoothstep(.55, 1., 1. - U.y + (cloud - .5)*.5)*.75 + wear*smoothstep(.75, .2, edge + cloud*.6)*.4;                    // a lantern lit often is brown at the top and along its edges
    vec3 paper = mix(vec3(1., .90, .74), vec3(1., .16, .07), liked), tint = mix(paper, paper*vec3(.72, .5, .32), soot);
    vec3 fire = mix(vec3(1., .50, .17), vec3(1., .74, .40), hot);
    s.emis = fire*tint*pr*pr*glow*flame*2.4; s.base = tint*pr*.62*(.85 + .3*(fib - .5)); s.rough = .92; s.sss = .5;
    s.n = normalize(s.n + vec3(dFdx(cloud), dFdy(cloud), 0.)*6.);
    s.emis += s.base*river(P, n0)*.5;
  } else if (C.r > .2){   // bamboo: green gone to straw, knots, wet where the water laps
    float a = C.g, id = floor(a*8. + .5), kn = smoothstep(.02, .0, abs(fract(O.x*3.1 + ih(ivec2(int(id), int(seed*99.)))) - .5)*.33), str = vn(vec2(O.x*7., id*5. + seed*31.)), fine = vn(vec2(O.x*160., id*7. + O.z*300.));
    vec3 col = mix(vec3(.34, .27, .13), vec3(.52, .44, .22), str)*(.8 + .3*fine); col = mix(col, vec3(.16, .11, .05), kn*.8); float wet = smoothstep(.035, .0, O.z); col *= mix(1., .45, wet);
    s.base = col*C.a; s.rough = mix(.6, .25, wet); s.emis = s.base*(river(P, n0) + vec3(1., .55, .22)*flame*.55*smoothstep(.3, .0, length(O.xy))*max(n0.z, 0.));
  } else {   // the thin wooden frame, dark and dry
    float g = vn(vec2(O.x*40. + O.y*40., O.z*300.) + seed*5.); s.base = mix(vec3(.05, .032, .02), vec3(.13, .085, .05), g)*C.a; s.rough = .8; s.emis = s.base*river(P, n0) + s.base*vec3(1., .5, .2)*flame*.25; }
}`;
const WATER = `${NZ}${RIVER}
float wv(vec2 q, float t){ return vn(q*vec2(.9, 2.3) + vec2(t*.22, t*.05))*.55 + vn(q*vec2(2.7, 6.1) + vec2(-t*.4, t*.21))*.3 + vn(q*vec2(8., 17.) + vec2(t*.7, -t*.5))*.15; }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = P.xy; float d = length(eye - P), far = 1./(1. + d*.06), e = .03;
  float h = wv(q, time), hx = wv(q + vec2(e, 0.), time), hy = wv(q + vec2(0., e), time); vec2 g = vec2(hx - h, hy - h)/e*.045*mix(.35, 1., far);
  s.n = normalize(vec3(-g, 1.)); s.base = vec3(.004, .009, .016); s.rough = .06; s.mirror = 1.; s.ao = 1.;
  s.emis = vec3(.02, .028, .034)*river(P, vec3(0., 0., 1.))*.5; }`;
const BANKC = `${NZ}${RIVER}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = vec2(P.x, P.z); float row = floor(q.y/.34), bx = q.x/.62 + ih(ivec2(int(row), 3))*.7, id = floor(bx), r = ih(ivec2(int(id), int(row))); vec2 f = vec2(fract(bx)*.62, fract(q.y/.34)*.34);
  float j = smoothstep(.0, .018, min(min(f.x, .62 - f.x), min(f.y, .34 - f.y))); vec3 col = mix(vec3(.05, .052, .06), vec3(.13, .125, .12), r)*(.7 + .5*fb(q*5.)); col = mix(col, vec3(.03, .05, .035), smoothstep(.5, .0, P.z)*.7*fb(q*2.));
  s.base = col*mix(.3, 1., j); s.rough = .9; s.emis = s.base*river(P, s.n)*2.; }`;

/* ---------- shapes ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const WOOD = [0, 0, 0, 1], CARD = [1, 0, 0, 1], PLAIN = [.6, 0, 0, 1];
const Shape = () => { const a = [], n = [], u = [], c = [], ix = []; const S = { a, n,
  quad(p0, p1, p2, p3, col = WOOD, uv = [0, 1, 1, 1, 1, 0, 0, 0]) { const b = a.length / 3, nn = norm(cross(sub(p1, p0), sub(p3, p0))); for (const p of [p0, p1, p2, p3]) { a.push(...p); n.push(...nn); c.push(...col); } u.push(...uv); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); return S; },
  box(x0, x1, y0, y1, z0, z1, col = WOOD) { S.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col); S.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], col); S.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], col); S.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col); S.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col); S.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], col); return S; },
  /** a round stick along x */
  stick(x0, x1, y, z, r, col, seg = 7) { const b = a.length / 3; for (let e = 0; e < 2; e++) for (let i = 0; i <= seg; i++) { const t = i / seg * 6.2832, cy = Math.cos(t), cz = Math.sin(t); a.push(e ? x1 : x0, y + cy * r, z + cz * r); n.push(0, cy, cz); u.push(e, i / seg); c.push(col[0], col[1], col[2], .55 + .45 * Math.max(cz, -.2)); }
    for (let i = 0; i < seg; i++) ix.push(b + i, b + seg + 1 + i, b + seg + 2 + i, b + i, b + seg + 2 + i, b + i + 1); for (const [x, s] of [[x0, -1], [x1, 1]]) { const m = a.length / 3; for (let i = 0; i < seg; i++) { const t = i / seg * 6.2832; a.push(x, y + Math.cos(t) * r, z + Math.sin(t) * r); n.push(s, 0, 0); u.push(0, 0); c.push(col[0] * .0 + .25, col[1], col[2], .35); } for (let i = 1; i < seg - 1; i++) s > 0 ? ix.push(m, m + i, m + i + 1) : ix.push(m, m + i + 1, m + i); } return S; },
  mesh() { return W.mesh({ a, n, u, c, i: ix }); } }; return S; };
// the raft every lantern stands on: six bamboo canes of uneven length, two more across
function raft(S, key) { for (let i = 0; i < 6; i++) { const y = -.2 + i * .08, l0 = .3 + hash(key, i) * .03, l1 = .3 + hash(key, i + 9) * .03; S.stick(-l0, l1, y, .012 + hash(key, 20 + i) * .008, .036, [.3, i / 8, 0]); } S.stick(-.2, .22, 0, .05, .014, [.3, .9, 0], 5); for (const x of [-.22, .2]) { const b = S.a.length; S.stick(-.23, .23, 0, .052, .016, [.3, .8, 0], 5); for (let j = b; j < S.a.length; j += 3) { const px = S.a[j], py = S.a[j + 1]; S.a[j] = x + py; S.a[j + 1] = px; const nx = S.n[j], ny = S.n[j + 1]; S.n[j] = ny; S.n[j + 1] = nx; } } }
// a long box of paper in a frame of thin sticks: the cover and the name are on the side that looks at you
function boxLantern(key) { const S = Shape(), w = PW / 2, d = PD / 2, z0 = Z0, z1 = Z0 + PH, t = .008, i = .004; raft(S, key);
  S.quad([-w, -d + i, z0], [w, -d + i, z0], [w, -d + i, z1], [-w, -d + i, z1], CARD); S.quad([w, d - i, z0], [-w, d - i, z0], [-w, d - i, z1], [w, d - i, z1], PLAIN); S.quad([-w + i, d, z0], [-w + i, -d, z0], [-w + i, -d, z1], [-w + i, d, z1], PLAIN); S.quad([w - i, -d, z0], [w - i, d, z0], [w - i, d, z1], [w - i, -d, z1], PLAIN);
  for (const x of [-w, w]) for (const y of [-d, d]) S.box(x - t, x + t, y - t, y + t, z0 - .012, z1 + .01); for (const z of [z0, z1]) { for (const y of [-d, d]) S.box(-w, w, y - t * .8, y + t * .8, z - t * .8, z + t * .8); for (const x of [-w, w]) S.box(x - t * .8, x + t * .8, -d, d, z - t * .8, z + t * .8); }
  S.box(-w - .012, w + .012, -d - .012, d + .012, z0 - .022, z0 - .008); return S.mesh(); }
const flatQuad = () => Shape().quad([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]).mesh();

/* ---------- a song's paper: the cover printed on the left, the name brushed beside it ---------- */
const INK = '"Ink Free", "Segoe Print", "Segoe UI", sans-serif';
function paint(g, t, k, w, h) {
  const key = t.key, H = n => hash(key, n), m = h * .085, s = h - m * 2; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  const im = t.cover ? R.cover(t, k) : null;
  if (im) { g.save(); g.beginPath(); const e = s * .018; for (let i = 0; i < 40; i++) { const a = i / 40, side = Math.floor(a * 4), q = a * 4 - side, j = (H(40 + i) - .5) * e * 2, x = side === 0 ? m + q * s : side === 1 ? m + s + j : side === 2 ? m + s - q * s : m + j, y = side === 0 ? m + j : side === 1 ? m + q * s : side === 2 ? m + s + j : m + s - q * s; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); g.clip(); g.globalAlpha = .93; g.drawImage(im, m, m, s, s); g.restore(); }
  else { g.save(); g.translate(m + s / 2, m + s / 2); g.rotate(H(41) * 6.28); g.strokeStyle = 'rgba(28,18,12,.85)'; g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const a0 = i / 26 * 5.4, a1 = a0 + .25; g.lineWidth = s * (.035 + .075 * Math.sin(i / 26 * 3.1) + H(60 + i) * .012); g.beginPath(); g.arc(0, 0, s * .33, a0, a1); g.stroke(); } g.restore(); }   // no cover: a circle drawn with one stroke of the brush
  const x0 = m + s + h * .11, tw = w - x0 - m * 1.1, title = String(t.title || ''), artist = String(t.artist || ''); g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(24,15,10,.93)';
  let fs = 0, lines = [title]; const aH = h * .135;
  for (const f of [.235, .2, .172, .15, .132]) { fs = h * f; g.font = `700 ${fs}px ${INK}`; const max = Math.max(1, Math.floor((h - m * 2 - aH * 1.25) / (fs * 1.08))); let ok = false; for (let n = 1; n <= max && !ok; n++) { lines = Rooms.lines(title, n, x => g.measureText(x).width); ok = lines.every(l => g.measureText(l).width <= tw); } if (ok) break; }
  const lh = fs * 1.08, total = lines.length * lh + aH * 1.25; let y = (h - total) / 2 + fs * .82;
  for (const l of lines) { g.fillText(l, x0, y, tw); y += lh; }
  g.font = `600 ${aH}px ${INK}`; g.fillStyle = 'rgba(96,40,18,.9)'; g.fillText(artist, x0, y + aH * .15, tw);
}

/* ---------- the light all round, as a small picture (2:1) ---------- */
function env() { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#04060f'); gr.addColorStop(.45, '#0b1020'); gr.addColorStop(.5, '#1a1410'); gr.addColorStop(1, '#020305'); g.fillStyle = gr; g.fillRect(0, 0, 128, 64); return c; }

const at = (k, t) => {   // where the k-th lantern floats: [x, y, a seed]
  const c = Math.floor(k / L.rows), r = k % L.rows, key = t.key; return [c * PX + (r * .37 % 1 - .3) * PX * .6 + (hash(key, 1) - .5) * .1, (L.rows - 1 - r) * GAP + (hash(key, 2) - .5) * .26, hash(key, 3)]; };

return {
  L,
  async open() {
    mesh.box = boxLantern('a'); mesh.flat = flatQuad(); mesh.bank = Shape().box(-1, 1, 0, 1, 0, 1).mesh();
    lightPx = new Uint8Array(256 * 4); lightBuf = new Float32Array(256 * 3); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, lightPx); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, null); lightTex = { t, ready: true, w: 256, h: 1 };
    const LG = mat.LG = { lg: [0, 1 / 64, GAP, 1] };
    mat.water = { code: WATER, map: lightTex, mirror: 1, rough: .06, name: 'water', u: LG }; mat.bank = { code: BANKC, map: lightTex, rough: .9, two: true, name: 'bank', u: LG };
    W.env = W.tex(env(), { env: true }); W.envGain = 0; W.envTint = [1, 1, 1]; W.amb = [0, 0, 0]; W.shadow.on = false; W.heaven = SKY; W.heavenU = { moonD: MOON };
    W.sh = new Float32Array([.020, .027, .048, .004, .003, .0, .010, .014, .028, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    W.sun.dir = MOON; W.sun.color = [.30, .37, .52]; W.sun.disc = 0; W.fog = { color: [.03, .042, .08], density: .006, near: 12, z: 0, fall: .02 };
    Object.assign(W.post, { bloom: .07, from: 1.0, exposure: 1, vig: .16, grain: .022, sat: 1.04, con: 1.02, blur: 0 });
  },
  size() {   // how many rows the window holds, where the eye is, how long the lens: the far bank's foot lies a little below the list's top, the nearest lanterns at its bottom
    const z = R.zone, rows = clamp(Math.round(z.h / 200), 2, 5), EZ = .5 + .26 * rows, cy = R.h / 2, yh = Math.min(z.y + z.h * .13, cy - 12), yb = Math.max(z.y + z.h - 6, cy + 30), pn = Math.atan2(EZ - .02, D), want = (yb - cy) / (cy - yh);
    let lo = .001, hi = pn - .001; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (Math.tan(pn - m) / Math.tan(m) > want) lo = m; else hi = m; } const th = (lo + hi) / 2, f = (cy - yh) / Math.tan(th);
    const changed = rows !== L.rows; L.rows = rows; L.EZ = EZ; L.pitch = th; L.f = f; L.fov = 2 * Math.atan(cy / f); L.ppm = f / (Math.hypot(D, EZ) * Math.cos(pn - th)); L.half = R.w / 2 / (L.ppm * PX);
    if (!R.cards) pageMats = []; R.sheets(384, 176, 7, { mips: true }); if (changed) this.lay(R.n); },
  lay(n) { L.cols = Math.ceil(n / L.rows); },
  ends() { const a = Math.min(L.half - .9, (L.cols - 1) / 2), b = Math.max(a, L.cols - L.half - .1); return [a, b]; },
  see(k) { return Math.floor(k / L.rows); }, mid() { return clamp(Math.round(R.pos) * L.rows + (L.rows >> 1), 0, Math.max(0, R.n - 1)); }, page() { return Math.max(L.rows, Math.floor(L.half * 1.6) * L.rows); }, wheel() { return 1.4; }, perPx() { return 1 / (PX * L.ppm); },
  step(k, key) { return key === 'ArrowRight' ? Math.min(R.n - 1, k + L.rows) : key === 'ArrowLeft' ? (k >= L.rows ? k - L.rows : k) : key === 'ArrowDown' ? k + 1 : k - 1; },
  paint,
  hit(x, y) { const ry = R.ray(x, y); if (!ry) return null; const [o, d] = ry; if (d[1] <= 1e-4) return null;
    for (let r = L.rows - 1; r >= 0; r--) { const y0 = (L.rows - 1 - r) * GAP - PD / 2, s = (y0 - o[1]) / d[1], wx = o[0] + d[0] * s, wz = o[2] + d[2] * s, c0 = Math.round(wx / PX); if (wz < -.05 || wz > Z0 + PH + .1) continue;
      for (let c = c0 - 1; c <= c0 + 1; c++) { const k = c * L.rows + r, t = R.list[k]; if (c < 0 || !t) continue; const p = at(k, t), dx = wx - p[0]; if (Math.abs(dx) < PW / 2 + .02 && wz > 0) return { k, part: '' }; } }
    return null; },
  frame(f) {
    const now = R.t, cx = f.pos * PX, calm = f.calm, a = f.a, LG = mat.LG, n = [];
    // the lanterns in sight, and the light they throw along the river
    lightBuf.fill(0); const x0 = cx - 32, c0 = Math.max(0, Math.floor(f.pos - L.half * 2.2 - 3)), c1 = Math.min(L.cols - 1, Math.ceil(f.pos + L.half * 2.2 + 3));
    for (let c = c0; c <= c1; c++) for (let r = 0; r < L.rows; r++) { const k = c * L.rows + r, t = R.list[k]; if (!t) break; const s = R.card(k, Math.abs(c - f.pos) + (L.rows - 1 - r) * .3), p = at(k, t), key = t.key, info = R.info(t);
      let v = live.get(key); if (!v) live.set(key, v = { fl: 0, yaw: 0, up: 0 }); v.seen = now;
      const lit = info.plays > 0 || k === f.cur, hov = k === f.hover || k === f.sel, flick = calm ? 1 : .86 + .14 * Math.sin(now * (5.1 + p[2] * 3) + p[2] * 40) * Math.sin(now * (1.7 + p[2]) + p[2] * 9), want = (lit ? .62 + .3 * hash(key, 4) + a.kick * .12 : hov ? .1 : 0) + (hov && lit ? .3 : 0);
      v.fl += (want - v.fl) * Math.min(1, f.dt * 6); v.up += ((hov ? 1 : 0) - v.up) * Math.min(1, f.dt * 14);
      const fl = v.fl * flick, yaw = calm ? 0 : (Math.sin(now * (.13 + p[2] * .1) + p[2] * 50) * .22 + Math.sin(now * .41 + p[2] * 20) * .05) * (1 - v.up), bob = calm ? 0 : Math.sin(now * (.8 + p[2] * .5) + p[2] * 30) * .006, sc = 1 + v.up * .04, co = Math.cos(yaw) * sc, si = Math.sin(yaw) * sc;
      const pg = s ? s.page : 0, I = inst[pg] || (inst[pg] = new Float32Array(16 * 160)), o = (n[pg] || 0) * 16; if (o >= I.length) continue;
      I[o] = co; I[o + 1] = -si; I[o + 2] = 0; I[o + 3] = p[0]; I[o + 4] = si; I[o + 5] = co; I[o + 6] = 0; I[o + 7] = p[1]; I[o + 8] = 0; I[o + 9] = 0; I[o + 10] = sc; I[o + 11] = bob + v.up * .012; I[o + 12] = s ? s.cell : -1; I[o + 13] = fl; I[o + 14] = (R.ctx.liked(t) ? 1 : 0) + clamp(Math.log2(1 + info.plays) / 10, 0, .95); I[o + 15] = p[2]; n[pg] = o / 16 + 1;
      const li = (p[0] - x0) * 4, i0 = Math.floor(li), w1 = li - i0, col = R.ctx.liked(t) ? [1, .22, .1] : [1, .58, .24]; for (const [i, w] of [[i0, 1 - w1], [i0 + 1, w1]]) if (i >= 0 && i < 256) { lightBuf[i * 3] += col[0] * fl * w; lightBuf[i * 3 + 1] += col[1] * fl * w; lightBuf[i * 3 + 2] += col[2] * fl * w; } }
    for (let i = 0; i < 256; i++) { lightPx[i * 4] = Math.min(255, lightBuf[i * 3] * 48); lightPx[i * 4 + 1] = Math.min(255, lightBuf[i * 3 + 1] * 48); lightPx[i * 4 + 2] = Math.min(255, lightBuf[i * 3 + 2] * 48); lightPx[i * 4 + 3] = 255; }
    gl.bindTexture(gl.TEXTURE_2D, lightTex.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, lightPx); gl.generateMipmap(gl.TEXTURE_2D); gl.bindTexture(gl.TEXTURE_2D, null);
    LG.lg = [x0, 1 / 64, (L.rows - 1) * GAP / 2, 1]; mat.water.u = mat.bank.u = LG;
    n.forEach((c, pg) => { if (!c) return; const m = pageMats[pg] || (pageMats[pg] = { code: LANTERN, map: lightTex, emisMap: R.cards.pages[pg] ? R.cards.pages[pg].tex : lightTex, two: true, rough: .9, name: 'lantern', u: {} }); if (R.cards.pages[pg]) m.emisMap = R.cards.pages[pg].tex; m.u = { ...Rooms.cardU(R), lg: LG.lg }; W.many(mesh.box, m, inst[pg], c, { cast: false }, 'l' + pg); });
    if (live.size > 600) for (const [k, v] of live) if (now - v.seen > 2) live.delete(k);
    W.add(mesh.flat, mat.water, new Float32Array([220, 0, 0, 0, 0, 60, 0, 0, 0, 0, 1, 0, cx, BANK - 60 + .5, 0, 1]), { cast: false });
    W.add(mesh.bank, mat.bank, new Float32Array([220, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1.7, 0, cx, BANK, 0, 1]), { cast: false });
    const lean = calm ? 0 : clamp(f.vel * .02, -.12, .12), eye = [cx - lean * .6 + (calm ? 0 : Math.sin(now * .23) * .02), -D, L.EZ + (calm ? 0 : Math.sin(now * .61) * .012)], yaw = lean * .35, cp = Math.cos(L.pitch);
    return [{ eye, at: [eye[0] + Math.sin(yaw) * cp, eye[1] + Math.cos(yaw) * cp, eye[2] - Math.sin(L.pitch)], fov: L.fov, plane: [0, 0, 1, 0], near: .2, far: 900 }]; },
  on(what, t, k) { if (what === 'like') R.fresh(t); },
  close() { live.clear(); pageMats = []; inst = []; mesh = {}; mat = {}; W.heaven = ''; W.lights = []; if (lightTex) gl.deleteTexture(lightTex.t); lightTex = null; },
};
});
