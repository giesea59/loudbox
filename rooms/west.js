'use strict';
/* Wild West: the long board wall of the sheriff's office at sundown. Every song is a wanted poster: the cover is the outlaw's portrait in the
   poster's ink, the title the name, the artist the gang, a dollar of reward for every play. World: x along the wall, y away from you into
   the wall (the wall is y = 0 and looks at -y), z up, metres. The walk is counted in columns of posters. */
Rooms.add('west', R => {
const W = R.W, gl = R.gl, { hash, clamp } = Rooms, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PW = .30, PH = .45, PX = .372, PZ = .535, FOV = .72, YAW = .13;
const L = { rows: 2, cols: 0, slots: 0, slotOf: new Int32Array(0), songAt: new Int32Array(0), boards: [], D: 4, Hw: 2, half: 4, zTop: 2, zMid: 1.5, eyeZ: 1.5 };
const SPAN = 3.3; let postMesh, roofMesh, braceMesh, plain;
let wallMesh, posterMesh, shadeMesh, shadeMat, wallMat, pageMats = [], inst = [], paper = null, evening = 0;
const sun = { az: 1.02, el: .13 };

/* ---------- where everything hangs ---------- */
const colOf = s => Math.floor(s / L.rows), rowOf = s => s % L.rows;
// a poster's own crookedness: never two alike, always the same for a song
const place = (t, s, out) => { const k = t.key, c = colOf(s), r = rowOf(s), over = hash(k, 5) < .13; out.x = c * PX + (hash(k, 1) - .5) * .034 - (over ? .055 : 0); out.z = L.zTop - r * PZ + (hash(k, 2) - .5) * .05; out.rot = (hash(k, 3) - .5) * (hash(k, 4) < .2 ? .16 : .07); out.y = over ? -.007 : -.003 - hash(k, 6) * .002; return out; };
const P0 = { x: 0, y: 0, z: 0, rot: 0 };

/* ---------- the shaders ---------- */
const NOISE = `float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }`;
const WALL = `uniform float eve; ${NOISE}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  float bw = .215, x = P.x/bw, id = floor(x), f = fract(x), r1 = h1(vec2(id, 3.)), r2 = h1(vec2(id, 7.)), r3 = h1(vec2(id, 11.));
  float wdt = (.5 - abs(f - .5))*bw, gap = smoothstep(.002 + .003*r1, .0065 + .004*r1, wdt + (n2(vec2(P.z*7., id)) - .5)*.0025);          // the dark slit between two boards
  vec2 g = vec2(P.x*19. + r1*40., P.z*.8 + r2*30.); float warp = fbm(g*vec2(.4, .9)); g.x += warp*3.2; float grain = fbm(g), fine = n2(vec2(g.x*7., P.z*5.)), fine2 = n2(vec2(g.x*31., P.z*11.));
  float kn = n2(vec2(id*3.1 + P.x*3.3, P.z*1.1 + r2*8.)), knot = smoothstep(.80, .93, kn);
  vec3 sil = mix(vec3(.10, .095, .09), vec3(.36, .34, .31), smoothstep(.2, .8, grain)*.65 + fine*.35);     // silver-grey where the sun has had it for years
  vec3 brn = mix(vec3(.075, .055, .042), vec3(.27, .20, .14), grain);                                         // brown where it was sheltered
  vec3 col = mix(sil, brn, smoothstep(.35, .75, r1*.6 + fbm(vec2(P.x*.9, P.z*.6))*.6)); col *= .5 + .8*r2*r2; col = mix(col, vec3(.035, .026, .02), knot*.85);
  col *= .72 + .4*fine2; float streak = fbm(vec2(P.x*5.3 + r3*3., P.z*.3)); col *= mix(.5, 1.1, smoothstep(.22, .68, streak));     // rain has run down it for years
  float crk = smoothstep(.0035, .0, abs(fract(x*1. + (n2(vec2(P.z*1.3, id*7.)) - .5)*.18 + r3) - .5)*bw)*step(.55, r2)*smoothstep(.35, .6, n2(vec2(P.z*.8 + r1*9., id)));   // a board split along its grain
  col *= 1. - crk*.85;
  // two nails a board on each rail, each with its rust
  for (int i = 0; i < 2; i++){ float zn = (i == 0 ? .78 : 2.02) + (r3 - .5)*.05; for (int j = 0; j < 2; j++){ vec2 d = vec2((f - (j == 0 ? .2 : .8) - (r1 - .5)*.08)*bw, P.z - zn - (h1(vec2(id, float(j) + 20.)) - .5)*.03); float head = smoothstep(.0052, .0036, length(d)); col = mix(col, vec3(.028, .022, .02), head); float run = smoothstep(.006, .0, abs(d.x))*smoothstep(.0, -.012, d.y)*smoothstep(-.16 - .1*r2, -.01, d.y); col = mix(col, vec3(.20, .085, .03), run*.55); } }
  col = mix(col, vec3(.40, .30, .20), smoothstep(.95, .25, P.z)*.6*smoothstep(.25, .7, fbm(vec2(P.x*2., P.z*5.))));              // the street's dust low down
  s.base = col*mix(.03, 1., gap); s.rough = mix(.95, .72, grain*fine); s.ao = mix(.15, 1., gap)*mix(1., .5, smoothstep(2.1, 2.9, P.z));
  vec2 g2 = g + vec2(.14, 0.); float hx = fbm(g2) - grain, bev = smoothstep(.013, .0, f*bw) - smoothstep(.013, .0, (1. - f)*bw);
  s.n = normalize(s.n + vec3(1., 0., 0.)*(-hx*2.4 - (fine - .5)*.2 + bev*.9 + (r1 - .5)*.14 + crk*(fract(x + r3) < .5 ? .5 : -.5)) + vec3(0., 0., 1.)*((r3 - .5)*.07 + (fine2 - .5)*.16));
}`;
const VN = `float vh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); } float n2(vec2 x){ vec2 i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(mix(vh(i), vh(i + vec2(1, 0)), f.x), mix(vh(i + vec2(0, 1)), vh(i + vec2(1, 1)), f.x), f.y); }`;
// how far a point of the sheet stands off the wall: its own curl, the wind, the gust; flat under your hand. h, v: across and down the sheet
const LIFT = `uniform vec4 gust; ${VN}
float lift(vec3 p, float h, float v, float seed, float press){
  float wave = sin(p.x*1.7 - time*1.9 + sin(time*.37)*2.)*.5 + .5; wave *= wave;
  float fl = n2(vec2(p.x*.9 - time*.8, seed*31.)), front = exp(-pow((p.x - gust.x)/gust.z, 2.))*gust.y, amt = gust.w*(.2 + wave*.8)*(.35 + fl) + front;
  float loose = fract(seed*7.3) < .5 ? h : 1. - h, low = smoothstep(.12, 1., v), s2 = fract(seed*3.7), s3 = fract(seed*11.3);
  float cor = low*low*smoothstep(.1, 1., loose), cor2 = low*low*low*smoothstep(.3, 1., 1. - loose);
  float curl = cor*(.006 + .03*s2*s2) + cor2*(.003 + .012*s3) + sin(v*3.14159)*sin(h*3.14159)*(.002 + .006*s3) + low*.003;   // no sheet lies flat after a summer
  float wind = (cor*.085 + cor2*.03 + sin(v*3.14159)*sin(h*3.14159)*.014*low*(.6 + .4*sin(time*(2.3 + seed*2.) + seed*40.)))*amt + cor*.005*sin(time*(9. + seed*5.) + v*9.)*amt;
  return (curl + wind)*(1. - press*.93) + .0012; }`;
const PAPER_V = `${LIFT}
void bend(inout vec3 p, inout vec3 n, vec4 c){ p.y -= lift(p, u.x, u.y, TI.w, TI.z); }`;
const SHADE_V = `uniform vec2 sunS; ${LIFT}
void bend(inout vec3 p, inout vec3 n, vec4 c){ vec2 q = clamp(u*1.5 - .25, 0., 1.); float l = lift(p, q.x, q.y, TI.w, TI.z); p.x += l*sunS.x; p.z -= l*sunS.y; p.y = -.0006; }`;
const SHADE = `void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = U*1.5 - .25, d = max(abs(q - .5) - .5, 0.)*vec2(.30, .45);
  float a = smoothstep(.022, .0, length(d)); s.base = vec3(0.); s.alpha = a*a*.62; s.rough = 1.; s.sun = 0.; s.ao = 0.; s.emis = vec3(0.); }`;
const PAPER = `uniform vec4 grid; uniform vec2 pad0; uniform float eve; ${NOISE}
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){
  float cell = floor(TI.x + .5); vec2 uv = pad0 + vec2(mod(cell, grid.x), floor(cell/grid.x))*(grid.zw + pad0*2.) + U*grid.zw;
  vec4 t = texture(emap, uv); if (t.a < .4) discard;
  float tone = clamp((t.a - .55)/.3, 0., 1.), pic = 1. - smoothstep(.88, .93, t.a); vec3 paper = mix(vec3(.56, .44, .28), vec3(.90, .85, .74), tone), c = t.rgb;
  if (pic > .01){   // the portrait as the engraver cut it: black where it's dark, bare where it's light, lines of changing width between
    float l = dot(c, vec3(.3, .55, .15)); l = smoothstep(.06, .92, l); float ph = (U.y*1.5 + U.x*.42)*54., w = fwidth(ph)*.9, line = abs(fract(ph) - .5)*2., ph2 = (U.y*1.5 - U.x*.9)*54., line2 = abs(fract(ph2) - .5)*2.;
    float k = smoothstep(-w, w, line - (1. - l*1.25)); k *= mix(1., smoothstep(-w, w, line2 - (.55 - l*1.6)), step(l, .42)); k = mix(k, l, clamp(w*1.4 - .5, 0., 1.));   // (far away the lines melt into gray)
    vec3 ink = paper*mix(vec3(.15, .115, .09), vec3(1.), k), full = c*mix(vec3(1.), paper*1.2, .4); c = mix(c, mix(ink, full, TI.y), pic); }
  float seed = TI.w; vec2 q = U*vec2(2., 3.) + seed*50.; float cr = fbm(q*2.3), cr2 = fbm(q*2.3 + vec2(.02, 0.)), cr3 = fbm(q*2.3 + vec2(0., .02)), fib = n2(U*vec2(700., 90.) + seed*9.);
  s.base = c*(.93 + .07*fib)*.9; s.alpha = 1.; s.rough = .93; s.sss = .6; s.emis = vec3(0.);
  vec3 fx = dFdx(P), fy = dFdy(P), gn = normalize(cross(fx, fy)); if (dot(gn, eye - P) < 0.) gn = -gn;                 // the sheet as it really hangs, and its creases
  s.n = normalize(mix(s.n, gn, .85) + vec3(1., 0., 0.)*(cr2 - cr)*5. + vec3(0., 0., 1.)*(cr3 - cr)*5.);
}`;
/* ---------- old paper, made once: fibres and blotches every poster is rubbed with ---------- */
function makePaper() { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), d = g.createImageData(256, 256); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 65536; i++) { const v = 118 + rnd() * 30 + rnd() * rnd() * 40 | 0; d.data[i * 4] = v; d.data[i * 4 + 1] = v; d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0);
  g.globalAlpha = .5; for (let i = 0; i < 60; i++) { const x = rnd() * 256, y = rnd() * 256, r = 10 + rnd() * 50, gr = g.createRadialGradient(x, y, 0, x, y, r), v = rnd() < .5 ? 90 : 165; gr.addColorStop(0, `rgba(${v},${v},${v},.35)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { g.setTransform(1, 0, 0, 1, ox, oy); g.fillRect(x - r, y - r, r * 2, r * 2); } } g.setTransform(1, 0, 0, 1, 0, 0); return c; }

/* ---------- a poster is printed ---------- */
const FACES = [['Impact, Haettenschweiler, "Arial Narrow", sans-serif', '', .80], ['Rockwell, Cambria, Georgia, serif', 'bold ', .74], ['Georgia, "Times New Roman", serif', 'bold ', .72], ['"Arial Black", "Segoe UI Black", Impact, sans-serif', '', .74], ['Playbill, Impact, sans-serif', '', .80]];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const count = n => n <= 12 ? NUM[n] : String(n), times = n => n === 1 ? 'once' : n === 2 ? 'twice' : count(n) + ' times', hourSay = h => h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 5 ? `${h} in the morning` : h < 12 ? `${h} in the morning` : h < 18 ? `${h - 12} in the afternoon` : h < 22 ? `${h - 12} in the evening` : `${h - 12} at night`;
// the small print: real lines from what is known about the song
function smallPrint(t, f, h) { const now = Date.now() / 1000, days = f.last ? (now - f.last) / 86400 : -1, o = [];
  if (f.skips >= 2) o.push(`Skipped ${times(f.skips)} and still at large.`);
  if (f.last && days < 7 && f.hour >= 0) o.push(`Last seen ${days < 1 && new Date().getDay() === f.day ? 'today' : DAYS[f.day]}, ${hourSay(f.hour)}.`);
  if (f.last && days >= 7 && days < 60) o.push(`Not seen for ${count(Math.round(days / 7))} week${Math.round(days / 7) === 1 ? '' : 's'}.`);
  if (f.last && days >= 60 && days < 365) o.push(`Left town ${count(Math.round(days / 30))} months ago.`);
  if (f.last && days >= 365) o.push(days >= 730 ? `Not seen in ${count(Math.floor(days / 365))} years. Believed to be hiding.` : 'Not seen in over a year.');
  if (f.plays >= 25) o.push(`Heard ${f.plays} times. Never caught.`);
  if (f.hour >= 0 && f.hour < 5 && f.plays > 2) o.push('Known to ride after midnight.');
  if (!f.plays && !f.skips) { o.push('New in town. Nobody has heard a thing.'); if (t.added && now - t.added < 14 * 86400) o.push('Rode in this week.'); }
  if (t.dur >= 420) o.push(`Takes ${Math.round(t.dur / 60)} minutes to say its piece.`); if (t.dur > 0 && t.dur < 100) o.push('Gone in under two minutes.');
  if (t.album && t.album !== t.title && h < .5) o.push(`Rides with the ${t.album} outfit.`);
  if (t.year && h > .6) o.push(`At it since ${t.year}.`);
  if (!o.length) o.push(['Approach with the volume up.', 'Answers to no other name.', 'Do not hum along. It only encourages them.', 'Considered loud.'][h * 4 | 0]);
  return o[Math.floor(hash(t.key, 21) * o.length)]; }
const HEADS = ['WANTED', 'WANTED', 'WANTED', 'REWARD', 'AT LARGE', 'NOTICE'], SUBS = ['BY ORDER OF THE SHERIFF', 'FOR DISTURBING THE PEACE', 'FOR MAKING A RACKET', 'FOR STEALING THE SHOW', 'FOR LOITERING IN THE QUEUE', 'FOR ROBBING YOU OF SLEEP'];
function fitLine(g, text, face, x, y, w, h, o = {}) {   // one line as wide as the measure, like wood type locked in a frame: squeezed or stretched a little, smaller only when it must be
  let size = h / face[2]; g.font = `${face[1]}${size}px ${face[0]}`; let tw = g.measureText(text).width || 1, sx = w / tw; const lo = o.lo || .62, hi = o.hi || 1.18; if (sx < lo) { size *= sx / lo; sx = lo; } else if (sx > hi) sx = hi;
  g.font = `${face[1]}${size}px ${face[0]}`; tw = g.measureText(text).width; g.save(); g.translate(x + w / 2, y); g.rotate(o.rot || 0); g.scale(sx, 1); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(text, 0, 0); g.restore(); return size * face[2]; }
function paint(g, t, k, cw, ch) {
  const key = t.key, f = R.info(t), u = cw / 100, H = n => hash(key, n), now = Date.now() / 1000, liked = R.ctx.liked(t);
  const days = f.last ? (now - f.last) / 86400 : -1, fresh = !f.plays && t.added && now - t.added < 45 * 86400, bleached = days > 365 || (!f.last && t.added && now - t.added > 2 * 365 * 86400);
  const tone = fresh ? .97 : bleached ? .78 + H(30) * .14 : .1 + H(30) * .55, aTone = .55 + .3 * tone, pc = [mix(143, 230, tone), mix(112, 217, tone), mix(71, 189, tone)], inkA = bleached ? .5 : fresh ? .93 : .8 + H(31) * .12, ink = bleached ? `rgba(74,52,38,${inkA})` : `rgba(30,23,19,${inkA})`;
  // the sheet: its edge is never straight, a corner may be gone
  const e = u * .9, pts = []; const edge = (x0, y0, x1, y1, n, s) => { for (let i = 0; i < n; i++) { const q = i / n, w = Math.sin(q * 13 + s * 40) * .35 + (hash(key, 100 + s * 20 + i) - .5); pts.push([x0 + (x1 - x0) * q + (y1 - y0 ? w * e : 0), y0 + (y1 - y0) * q + (x1 - x0 ? w * e : 0)]); } };
  const m = u * 1.2; edge(m, m, cw - m, m, 9, 1); edge(cw - m, m, cw - m, ch - m, 13, 2); edge(cw - m, ch - m, m, ch - m, 9, 3); edge(m, ch - m, m, m, 13, 4);
  g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.save(); g.clip();
  g.fillStyle = `rgb(${pc[0] | 0},${pc[1] | 0},${pc[2] | 0})`; g.fillRect(0, 0, cw, ch);
  g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .9; g.save(); g.translate(H(32) * 256, H(33) * 256); g.scale(cw / 190, cw / 190); g.fillStyle = g.createPattern(paper, 'repeat'); g.fillRect(-256, -256, 1024, 1024); g.restore(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  // the years: darker toward the edges, a fold, rain, a ring where a cup stood
  const vg = g.createRadialGradient(cw / 2, ch / 2, cw * .3, cw / 2, ch / 2, ch * .68); vg.addColorStop(0, 'rgba(90,55,20,0)'); vg.addColorStop(1, `rgba(90,55,20,${fresh ? .08 : .34})`); g.fillStyle = vg; g.fillRect(0, 0, cw, ch);
  if (H(34) < .55 && !fresh) { const y = ch * (.3 + H(35) * .4); const fg = g.createLinearGradient(0, y - u * 1.2, 0, y + u * 1.2); fg.addColorStop(0, 'rgba(60,35,10,0)'); fg.addColorStop(.45, 'rgba(60,35,10,.22)'); fg.addColorStop(.55, 'rgba(255,240,210,.25)'); fg.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = fg; g.fillRect(0, y - u * 2, cw, u * 4); }
  if (H(36) < .3 && !fresh) { const x = cw * (.2 + H(37) * .6), y = ch * (.15 + H(38) * .7), r = u * (9 + H(39) * 5); g.strokeStyle = 'rgba(88,52,18,.32)'; g.lineWidth = u * 1.1; g.beginPath(); g.ellipse(x, y, r, r * .96, H(40) * 3, .3, 5.6 + H(41)); g.stroke(); g.strokeStyle = 'rgba(88,52,18,.12)'; g.lineWidth = u * 2.6; g.stroke(); }
  if (H(42) < .4 && !fresh) for (let i = 0; i < 3; i++) { const x = cw * H(43 + i), w = u * (3 + H(46 + i) * 7), rg = g.createLinearGradient(x, 0, x + w, 0); rg.addColorStop(0, 'rgba(70,45,20,0)'); rg.addColorStop(.5, `rgba(70,45,20,${.1 + H(49 + i) * .14})`); rg.addColorStop(1, 'rgba(70,45,20,0)'); g.fillStyle = rg; g.fillRect(x, 0, w, ch * (.4 + H(52 + i) * .6)); }
  // the print
  g.fillStyle = ink; g.strokeStyle = ink; const mx = 8 * u, mw = cw - 16 * u, crook = n => (H(n) - .5) * .028, face = n => FACES[Math.floor(H(n) * FACES.length)];
  const head = !f.plays && !f.skips ? (fresh ? 'NOTICE' : 'AT LARGE') : HEADS[Math.floor(H(60) * HEADS.length)], hf = H(61) < .5 ? FACES[0] : FACES[4];
  let y = 8.5 * u; if (H(62) < .6) { g.lineWidth = u * .5; g.strokeRect(4 * u, 4.2 * u, cw - 8 * u, ch - 8.4 * u); if (H(63) < .5) { g.lineWidth = u * .22; g.strokeRect(5.2 * u, 5.4 * u, cw - 10.4 * u, ch - 10.8 * u); } }
  y += fitLine(g, head, hf, mx, y + 19 * u, mw, 19 * u, { rot: crook(64), lo: .5, hi: 1.6 }) + 1.5 * u; y += 1.2 * u;
  g.font = `bold ${3.3 * u}px Georgia, serif`; g.textAlign = 'center'; const sub = SUBS[Math.floor(H(65) * SUBS.length)]; if (g.letterSpacing !== undefined) g.letterSpacing = `${.5 * u}px`; g.fillText(sub, cw / 2, y + 3 * u, mw); if (g.letterSpacing !== undefined) g.letterSpacing = '0px'; y += 5.2 * u;
  // the portrait: the cover in the poster's ink (the wall brings its colors back when you point at it)
  const title = String(t.title || 'No name').toLocaleUpperCase(), long = title.length > 46 ? title.length > 90 ? 2 : 1 : 0, ps = [52, 44, 34][long] * u, px = (cw - ps) / 2 + (H(66) - .5) * 1.6 * u, py = y, im = t.cover ? R.cover(t, k) : null;
  g.save(); g.translate(px + ps / 2, py + ps / 2); g.rotate(crook(67) * .7); g.translate(-ps / 2, -ps / 2);
  if (im) { g.drawImage(im, 0, 0, ps, ps); g.globalCompositeOperation = 'destination-out'; g.fillStyle = `rgba(0,0,0,${1 - aTone})`; g.fillRect(0, 0, ps, ps); g.globalCompositeOperation = 'source-over'; g.fillStyle = ink; }
  else {   // nobody has a picture of this one: a shape with a hat
    g.fillStyle = `rgba(60,40,25,.13)`; g.fillRect(0, 0, ps, ps); g.fillStyle = ink; const s = ps / 100, lean = (H(68) - .5) * 8; g.beginPath(); g.moveTo(8 * s, 100 * s); g.bezierCurveTo(10 * s, 74 * s, 30 * s, 68 * s, 42 * s, 64 * s); g.lineTo(42 * s, 56 * s); g.bezierCurveTo(30 * s, 50 * s, 30 * s, 34 * s, (34 + lean * .2) * s, 30 * s); g.lineTo(66 * s, 30 * s); g.bezierCurveTo(70 * s, 36 * s, 70 * s, 50 * s, 58 * s, 56 * s); g.lineTo(58 * s, 64 * s); g.bezierCurveTo(70 * s, 68 * s, 90 * s, 74 * s, 92 * s, 100 * s); g.closePath(); g.fill();
    g.beginPath(); g.ellipse(50 * s, 31 * s, (36 + H(69) * 8) * s, 5.5 * s, lean * .01, 0, 7); g.fill(); g.beginPath(); g.moveTo(31 * s, 30 * s); g.bezierCurveTo(32 * s, 6 * s, 44 * s, 10 * s, 50 * s, 13 * s); g.bezierCurveTo(56 * s, 10 * s, 68 * s, 6 * s, 69 * s, 30 * s); g.closePath(); g.fill(); g.fillStyle = `rgb(${pc[0] | 0},${pc[1] | 0},${pc[2] | 0})`; g.fillRect(32 * s, 24.5 * s, 36 * s, 2.2 * s); g.fillStyle = ink; }
  g.lineWidth = u * .7; g.strokeRect(-u * .35, -u * .35, ps + u * .7, ps + u * .7); g.restore(); y = py + ps + 3 * u;
  // the name: every line set by itself to the width of the sheet, broken only where a word ends
  const bottom = ch - 8.5 * u, sp = 3.2 * u, rewardH = 12.5 * u, gangH = [10.5, 9.5, 8.5][long] * u, nameH = bottom - sp - rewardH - gangH - y - 2 * u, tf = face(70), measure = s => { g.font = `${tf[1]}100px ${tf[0]}`; return g.measureText(s).width; };
  let best = null; for (let n = 1; n <= 7; n++) { const ls = Rooms.lines(title, n, measure); if (ls.length < n) break; const hs = ls.map(l => Math.min(100 * mw / measure(l) / .62 * tf[2], 100 * mw / measure(l) * tf[2] * 1.0)), cap = ls.map(l => clamp(100 * mw / measure(l) * tf[2], 0, nameH * .6)); let tot = cap.reduce((a, b) => a + b * 1.16, 0), sc = Math.min(1, nameH / tot); const small = Math.min(...cap) * sc; if (!best || small > best.small * 1.12) best = { ls, cap: cap.map(c => c * sc), small, tot: tot * sc }; }
  y += Math.max(0, (nameH - best.tot) / 2); best.ls.forEach((l, i) => { const hh = best.cap[i]; fitLine(g, l, tf, mx, y + hh, mw, hh, { rot: crook(71 + i), lo: .55, hi: 1.25 }); y += hh * 1.16; });
  // the gang
  y = bottom - sp - rewardH - gangH; g.font = `italic ${2.9 * u}px Georgia, serif`; g.textAlign = 'center'; const artist = String(t.artist || 'Unknown').toLocaleUpperCase(), lone = /^unknown/i.test(t.artist || 'unknown'); g.fillText(lone ? 'rides alone, name unknown' : H(80) < .5 ? 'of the' : 'rides with the', cw / 2, y + 2.6 * u); const gf = face(81), gl2 = Rooms.lines(lone ? 'NO KNOWN GANG' : artist + ' GANG', artist.length > 22 ? 2 : 1, s => { g.font = `${gf[1]}100px ${gf[0]}`; return g.measureText(s).width; }), gh = (gangH - 4 * u) / gl2.length; gl2.forEach((l, i) => fitLine(g, l, gf, mx + 4 * u, y + 3.6 * u + gh * (i + 1) * .98, mw - 8 * u, gh * .86, { rot: crook(82 + i), lo: .55, hi: 1.1 }));
  // a dollar for every play
  y = bottom - sp - rewardH; g.lineWidth = u * .35; g.beginPath(); g.moveTo(mx, y + u); g.lineTo(mx + mw, y + u + crook(84) * mw); g.stroke(); const rw = f.plays ? `$${f.plays.toLocaleString('en-US')} REWARD` : 'NO REWARD YET'; fitLine(g, rw, FACES[H(85) < .5 ? 0 : 3], mx, y + rewardH - 1.2 * u, mw, rewardH - 3.4 * u, { rot: crook(86), lo: .6, hi: 1.3 });
  g.font = `italic ${2.75 * u}px Georgia, serif`; g.textAlign = 'center'; g.fillText(smallPrint(t, f, H(87)), cw / 2, bottom - .2 * u, mw + 2 * u);
  // the press was never even
  g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .55; g.save(); g.translate(H(88) * 256, H(89) * 256); g.scale(cw / 330, cw / 330); g.fillStyle = g.createPattern(paper, 'repeat'); g.fillRect(-256, -256, 1400, 1400); g.restore(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  // nails with their rust
  const nails = H(90) < .3 ? [[.5, .035]] : H(90) < .75 ? [[.1, .04], [.9, .045]] : [[.1, .04], [.9, .045], [.12, .96], [.88, .965]]; for (const [nx, ny] of nails) { const x = nx * cw + (H(91) - .5) * u * 2, yy = ny * ch; const rg = g.createLinearGradient(0, yy, 0, yy + 9 * u); rg.addColorStop(0, 'rgba(110,50,15,.5)'); rg.addColorStop(1, 'rgba(110,50,15,0)'); g.fillStyle = rg; g.fillRect(x - u * .5, yy, u, 9 * u); g.fillStyle = '#1b1614'; g.beginPath(); g.arc(x, yy, u * 1.05, 0, 7); g.fill(); g.fillStyle = 'rgba(255,220,170,.55)'; g.beginPath(); g.arc(x - u * .3, yy - u * .3, u * .32, 0, 7); g.fill(); }
  g.restore();
  // a corner torn away, the holes of this evening's shots
  if (H(92) < .34 && !fresh) { const c = H(93) * 4 | 0, s = u * (7 + H(94) * 13), cx = c % 2 ? cw : 0, cy = c > 1 ? ch : 0, dx = c % 2 ? -1 : 1, dy = c > 1 ? -1 : 1; if (!(c < 2 && nails.length > 1)) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + dx * s * 1.2, cy); for (let i = 1; i < 7; i++) { const q = i / 7; g.lineTo(cx + dx * s * 1.2 * (1 - q) + (hash(key, 95 + i) - .5) * u * 2.2, cy + dy * s * q + (hash(key, 103 + i) - .5) * u * 2.2); } g.lineTo(cx, cy + dy * s); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over'; } }
  const hs = holes.get(key); if (hs) for (const [hx, hy, hr] of hs) { g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(25,15,8,.55)'; g.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, r = hr * cw * (1.35 + hash(key, 120 + i + hx * 99) * .5); g.lineTo(hx * cw + Math.cos(a) * r, hy * ch + Math.sin(a) * r); } g.fill(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, r = hr * cw * (.85 + hash(key, 140 + i + hx * 77) * .4); g.lineTo(hx * cw + Math.cos(a) * r, hy * ch + Math.sin(a) * r); } g.fill(); g.globalCompositeOperation = 'source-over'; }
}
const holes = new Map();   // this evening's shots: song -> [[x, y, r], …] on its sheet

/* ---------- shapes ---------- */
function grid(nx, nz, big = 1) { const a = [], n = [], uu = [], c = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const h = i / nx, v = j / nz; a.push((h - .5) * PW * big, 0, (.5 - v) * PH * big); n.push(0, -1, 0); uu.push(h, v); c.push(1, 1, 1, 1); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i; ix.push(p, p + nx + 1, p + 1, p + 1, p + nx + 1, p + nx + 2); } return W.mesh({ a, n, u: uu, c, i: ix }); }
function quad(x0, x1, z0, z1, y = 0) { return W.mesh({ a: [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], n: [0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0], u: [0, 1, 1, 1, 1, 0, 0, 0], c: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], i: [0, 1, 2, 0, 2, 3] }); }

/* ---------- the room ---------- */
const SHADOW = { only: 'shadow' }, M16 = new Float32Array(16), TI4 = [0, 0, 0, 0], colour = new Map(), flat = new Map();
function env() { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 128); sky.addColorStop(0, '#2a2550'); sky.addColorStop(.36, '#6a4470'); sky.addColorStop(.47, '#d8825a'); sky.addColorStop(.5, '#f2a25c'); sky.addColorStop(.52, '#70452e'); sky.addColorStop(1, '#3a281c'); g.fillStyle = sky; g.fillRect(0, 0, 256, 128);
  const sx = 256 * (.5 + Math.atan2(-Math.sin(sun.az), -Math.cos(sun.az)) / 6.283), gr = g.createRadialGradient(sx, 60, 0, sx, 60, 70); gr.addColorStop(0, 'rgba(255,220,150,1)'); gr.addColorStop(.25, 'rgba(255,150,70,.6)'); gr.addColorStop(1, 'rgba(255,120,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 128); return c; }
return {
  async open() {
    paper = makePaper(); posterMesh = grid(6, 9); shadeMesh = grid(9, 13, 1.5); wallMesh = quad(-1, 1, 0, 1); shadeMat = { code: SHADE, vcode: SHADE_V, decal: true, noShadow: true, rough: 1, u: { gust: [0, 0, 1, 0], sunS: [0, 0] } };
    wallMat = { code: WALL, rough: .9, u: { eve: 0 } };
    W.env = W.tex(env(), { env: true }); W.envGain = 0; W.envTint = [.3, .3, .36]; W.sun.color = [2.5, 1.86, 1.16]; W.sun.disc = 0; W.amb = [0, 0, 0];
    // the light from all round: violet from the evening sky, warm from the sunlit dust of the street in front of the wall and below it
    W.sh = new Float32Array([.115, .10, .155, -.085, -.05, -.012, .03, .035, .075, -.03, -.016, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    // the porch: its roof and posts are behind you and over you; you see what they do to the light
    const box = (x0, x1, y0, y1, z0, z1) => { const a = [], n = [], ix = [], f = (p, q, r, s, nn) => { const b = a.length / 3; a.push(...p, ...q, ...r, ...s); for (let i = 0; i < 4; i++) n.push(...nn); ix.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2); }; f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]); f([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]); f([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0]); f([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]); f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); f([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]); return W.mesh({ a, n, i: ix }); };
    postMesh = box(-.055, .055, -2.46, -2.35, 0, 2.8); roofMesh = box(-SPAN / 2, SPAN / 2, -2.75, .0, 2.78, 2.9); braceMesh = box(-.5, .5, -2.44, -2.37, 2.45, 2.56); plain = { color: [.1, .08, .06], rough: .9 };
    W.fog = { color: [.9, .55, .3], density: .004, near: 6, z: 0, fall: .02 }; W.shadow.near = 7; W.shadow.far = 30;
    Object.assign(W.post, { bloom: .04, exposure: 1, vig: .3, grain: .02, sat: 1.04, con: 1.05, blur: 0 });
  },
  size() {   // how many rows the window takes, how far back you stand, how big a poster is on the glass
    const z = R.zone, rows = clamp(Math.round(z.h / 262), 2, 4); L.rows = rows; L.Hw = rows * PZ * 1.03 / (z.h / R.h); L.D = L.Hw / 2 / Math.tan(FOV / 2); L.zMid = 1.52; L.zTop = L.zMid + (rows - 1) * PZ / 2;
    L.eyeZ = L.zMid + ((z.y + z.h / 2) - R.h / 2) / R.h * L.Hw; L.half = L.Hw * R.w / R.h / 2 / PX; L.px = R.h / L.Hw;   // columns to each side of the middle, pixels a metre at the wall
    const ph = PH * L.px * R.dpr, cw = ph > 500 ? 384 : ph > 360 ? 320 : ph > 260 ? 256 : 208; R.sheets(cw, cw * 1.5, 7);
    pageMats = []; W.shadow.near = L.D * 1.9; W.shadow.far = 40; this.lay(R.n, {}); },
  lay(n, o) { const rows = L.rows; L.slotOf = new Int32Array(n); for (let i = 0; i < n; i++) L.slotOf[i] = i; L.slots = n; L.cols = Math.ceil(n / rows); L.songAt = null; },
  ends() { const a = L.half - 1.2, b = Math.max(a, L.cols - 1 - L.half + 1.6); return [Math.min(a, (L.cols - 1) / 2), Math.max(b, Math.min(a, (L.cols - 1) / 2))]; },
  see(k) { return colOf(L.slotOf[k]); }, mid() { return clamp(Math.round(R.pos) * L.rows, 0, Math.max(0, R.n - 1)); }, page() { return Math.max(L.rows, Math.floor(L.half * 2 - 1) * L.rows); }, wheel() { return 1.6; }, perPx() { return 1 / (PX * L.px); },
  step(k, key) { const r = L.rows, row = k % r; return key === 'ArrowRight' ? Math.min(R.n - 1, k + r) : key === 'ArrowLeft' ? (k - r >= 0 ? k - r : k) : key === 'ArrowDown' ? k + 1 : k - 1; },
  paint,
  hit(x, y) { const ry = R.ray(x, y); if (!ry) return null; const [o, d] = ry; if (d[1] <= 1e-4) return null; const s = -o[1] / d[1], wx = o[0] + d[0] * s, wz = o[2] + d[2] * s, c0 = Math.round(wx / PX), r0 = Math.round((L.zTop - wz) / PZ); let hit = null;
    for (let c = c0 - 1; c <= c0 + 1; c++) for (let r = r0 - 1; r <= r0 + 1; r++) { if (c < 0 || r < 0 || r >= L.rows) continue; const k = c * L.rows + r; if (k >= R.n) continue; const p = place(R.list[k], k, P0), dx = wx - p.x, dz = wz - p.z; if (Math.abs(dx) < PW / 2 && Math.abs(dz) < PH / 2) { if (!hit || p.y < hit.y) hit = { k, y: p.y, part: dx > PW * .2 && dz > PH * .3 ? 'like' : '' }; } } return hit; },
  frame(f) {
    const cx = f.pos * PX, sx = Math.tan(YAW) * L.D, eye = [cx + sx * .9, -L.D, L.eyeZ], at = [cx - sx * .1, 0, L.eyeZ];
    const el = sun.el; W.sun.dir = [-Math.sin(sun.az) * Math.cos(el), -Math.cos(sun.az) * Math.cos(el), Math.sin(el)];
    // the wall, as far as you can see
    const wl = cx - L.half * PX * 2.4 - 2, wr = cx + L.half * PX * 1.6 + 2; M16.set([(wr - wl) / 2, 0, 0, 0, 0, 1, 0, 0, 0, 0, 3.2, 0, (wl + wr) / 2, 0, 0, 1]); W.add(wallMesh, wallMat, new Float32Array(M16));
    // what stands between the sun and the wall (only its shadow is seen from here)
    for (let i = Math.floor((cx - 9) / SPAN); i <= Math.ceil((cx + 14) / SPAN); i++) { const x = i * SPAN + .8 + (hash('post' + i) - .5) * .25, T = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, 0, 1]); W.add(postMesh, plain, T, SHADOW); W.add(braceMesh, plain, T, SHADOW); W.add(roofMesh, plain, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, i * SPAN, 0, 0, 1]), SHADOW); }
    // the posters in sight, each on its sheet
    const C = R.cards, c0 = Math.max(0, Math.floor(f.pos - L.half * 1.9 - 2)), c1 = Math.min(L.cols - 1, Math.ceil(f.pos + L.half * 1.35 + 2)), counts = []; let dtc = Math.min(1, f.dt * 7);
    for (let c = c0; c <= c1; c++) for (let r = 0; r < L.rows; r++) { const k = c * L.rows + r; if (k >= R.n) break; const t = R.list[k], far = Math.abs(c - f.pos) + (c > f.pos + L.half || c < f.pos - L.half * 1.5 ? 6 : 0), s = R.card(k, far), p = place(t, k, P0);
      const wantC = k === f.hover || k === f.cur || k === f.sel ? 1 : 0, wantF = k === f.hover || k === f.sel ? 1 : 0; let cl = colour.get(t.key) || 0, fl = flat.get(t.key) || 0; cl += (wantC - cl) * Math.min(1, f.dt * (wantC ? 9 : 2.5)); fl += (wantF - fl) * Math.min(1, f.dt * (wantF ? 16 : 5)); if (cl > .003 || wantC) colour.set(t.key, cl); else colour.delete(t.key); if (fl > .003 || wantF) flat.set(t.key, fl); else flat.delete(t.key);
      const pg = s ? s.page : -1; if (pg < 0) continue; const I = inst[pg] || (inst[pg] = new Float32Array(16 * 260)), n = counts[pg] || 0; if (n >= 260) continue; const co = Math.cos(p.rot), si = Math.sin(p.rot), o = n * 16;
      I[o] = co; I[o + 1] = 0; I[o + 2] = si; I[o + 3] = p.x; I[o + 4] = 0; I[o + 5] = 1; I[o + 6] = 0; I[o + 7] = p.y; I[o + 8] = -si; I[o + 9] = 0; I[o + 10] = co; I[o + 11] = p.z; I[o + 12] = s.cell; I[o + 13] = cl; I[o + 14] = fl; I[o + 15] = hash(t.key, 9); counts[pg] = n + 1; }
    const gust = [0, 0, 1, f.calm ? .15 : .55 + .25 * Math.sin(R.t * .23) + f.a.bass * .5];
    shadeMat.u.gust = gust; shadeMat.u.sunS = [Math.tan(sun.az), Math.tan(el) / Math.cos(sun.az)];
    for (let pg = 0; pg < counts.length; pg++) if (counts[pg]) { const m = pageMats[pg] || (pageMats[pg] = { emisMap: C.pages[pg].tex, code: PAPER, vcode: PAPER_V, two: true, rough: .93, u: { gust, eve: 0, grid: [C.cols, C.rows, C.cw / C.side, C.ch / C.side], pad0: [2 / C.side, 2 / C.side] } }); m.u.gust = gust; W.many(posterMesh, m, inst[pg], counts[pg], {}, 'pg' + pg); W.again(shadeMesh, shadeMat, counts[pg], { cast: false }, 'pg' + pg); }
    return [{ eye, at, fov: FOV, near: .3, far: 400 }]; },
  on(what, t, k) {},
  close() { colour.clear(); flat.clear(); holes.clear(); },
};
});
