'use strict';
/* What Downhill looks down on: Loudwater, its river, the bay and the open sea, 13 km away, the fog in the valley below, the sky, the haze and the shadows of the clouds.
   const F = await Ski.far(W, L, base, gl); F.draw(views, dt) every picture. Everything that has to do with sky, distance and weather is in here.
   The view is one path-traced picture without haze (ski-view.webp, made by games3d/ski_view.py) on a net that knows how far every dot is (ski-view.bin), so it moves rightly as you ski;
   haze, fog, water and cloud shadows are worked out live. Frame of the town: X = 1200 - x, Y = 13100 - y, height over the sea = z + 1268. */
(() => { const { clamp } = Parlor, ALT = 1268;
/* the air: a layer of morning haze that thins out upward, and the blue of a long way. Everything far uses the same three functions */
const AIR = `
uniform vec4 airU; uniform vec3 airA, airB; uniform highp sampler2D puffT; uniform vec4 windU;
float thick(float a, float b, float D){ float h = airU.y, d = (b - a)/h; float ea = exp(-(a + 1268.)/h); return D*ea*(abs(d) < .001 ? 1. : (1. - exp(-d))/d); }
vec3 airC(vec3 d){ float m = max(dot(normalize(d), sunD), 0.); return airA + airB*(.28*pow(m, 2.) + .55*pow(m, 9.)); }
vec3 airy(vec3 c, vec3 P, vec3 e){ vec3 d = P - e; float D = length(d), t = thick(e.z, P.z, D)*airU.x; vec3 T = exp(-t*vec3(.92, 1., 1.12) - D*airU.z*vec3(.17, .41, 1.)); vec3 A = airC(d), blue = vec3(.20, .36, .70)*A.b; float q = t/(t + D*airU.z*.5 + 1e-6); return c*T + (1. - T)*mix(blue, A, q); }
/* where a cloud stands between the sun and a place: 0 to 1 */
float cloud(vec3 p){ vec2 q = p.xy - sunD.xy/sunD.z*(p.z + ALT_) + windU.xy; float a = texture(puffT, q/7300.).b, b = texture(puffT, q/2100. + .37).b; return smoothstep(.60, .80, a*.72 + b*.34); }
`.replace(/ALT_/g, ALT + '. - 2600.');
const VIEW = AIR + `uniform sampler2D viewT, viewB; uniform vec3 viewE, viewR;
vec2 spot(vec3 p){ vec3 d = p - viewE; float a = atan(d.x, d.y)/viewR.x, b = min(abs(a), 1.); return vec2(.5 + .5*sign(a)*(1.6*b - .6*pow(b, 1.9)), (viewR.z - atan(d.z, length(d.xy)))/(viewR.z - viewR.y)); }
void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ vec2 q = spot(P); vec4 t = texture(viewT, q), b = texture(viewB, q); if (t.a < .35) discard; vec3 c = t.rgb*t.rgb*2.; float sh = cloud(P); c *= mix(vec3(1.), vec3(.30, .36, .46), sh);
  /* the fog in the valley: a white sheet with hollows, thinner where the ground rises through it, drifting slowly */
  if (b.g > .004){ vec2 p = P.xy + windU.zw; float n = texture(puffT, p/2300.).b*.6 + texture(puffT, p/610. + .2).b*.4, k = 1. - exp(-pow(b.g, 1.4)*mix(1.2, 9., n)); vec3 f = sunC*(.30 + .34*n)*mix(1., .5, sh) + airA*.42; c = mix(c, f, k); }
  s.emis = airy(c, P, eye); s.base = vec3(0.); s.ao = 0.; s.sun = 0.; s.rough = 1.; }`;
const HEAVEN = AIR + `void heaven(inout vec3 c, vec3 d){ float z = max(d.z, 0.); vec3 A = airC(d); float l = exp(-z*13.); c = mix(c, mix(vec3(.30, .47, .80)*A.b, A, l), exp(-z*5.2)*.92); if (d.z < 0.) c = mix(c, A, 1.); }`;
const SIDE = AIR + `uniform sampler2D snowT; void surf(inout Surf s, vec3 P, vec3 O, vec2 U, vec4 C){ float a = texture(snowT, P.xy/610.).b, b = texture(snowT, P.xy/97. + .3).b; float w = smoothstep(.42, .56, a*.6 + b*.5); s.base = mix(vec3(.80, .83, .88), vec3(.10, .13, .13), w*.9); s.rough = .9; s.sun = 1. - .8*cloud(P); }`;
Ski.far = async (W, L, base, gl) => { const F = {}, buf = await Parlor.raw(await fetch(base + 'ski-view.bin')), dv = new DataView(buf), jl = dv.getUint32(4, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, jl))), o0 = 8 + jl, { nu, nv, eye: E, mid } = h, R = new Uint16Array(buf, o0 + h.at.R, nu * nv), USE = new Uint8Array(buf, o0 + h.at.U, nu * nv), M = new Uint16Array(buf, o0 + h.at.M, mid.nx * mid.ny), AZ = h.az * Math.PI / 180, E0 = h.e0 * Math.PI / 180, E1 = h.e1 * Math.PI / 180;
  const T = { viewT: W.tex(base + 'ski-view.webp', { raw: true, clamp: true, noFlip: true }), viewB: W.tex(base + 'ski-view-b.webp', { raw: true, clamp: true, noFlip: true }) }; await Promise.all(Object.values(T).map(t => t.done));
  /* the net: as many steps to the side as the picture has room for them (u), row by row down from the horizon */
  const inv = s => { let a = 0, b = 1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (1.6 * m - .6 * m ** 1.9 < s) a = m; else b = m; } return (a + b) / 2; }, st = W.tier > 0 ? 1 : 2, cu = Math.floor((nu - 1) / st) + 1, cv = Math.floor((nv - 1) / st) + 1, a = new Float32Array(cu * cv * 3), n = new Float32Array(cu * cv * 3), ix = [], lg = Math.log(h.far / h.near);
  for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) { const I = Math.min(nu - 1, i * st), J = Math.min(nv - 1, j * st), s = I / (nu - 1) * 2 - 1, az = Math.sign(s) * inv(Math.abs(s)) * AZ, el = E1 + (E0 - E1) * J / (nv - 1), r = h.near * Math.exp(R[J * nu + I] / 65535 * lg), k = (j * cu + i) * 3; a[k] = E[0] + Math.sin(az) * Math.cos(el) * r; a[k + 1] = E[1] + Math.cos(az) * Math.cos(el) * r; a[k + 2] = E[2] + Math.sin(el) * r; n[k + 2] = 1;
    if (i < cu - 1 && j < cv - 1 && (USE[J * nu + I] || USE[J * nu + Math.min(nu - 1, I + st)] || USE[Math.min(nv - 1, J + st) * nu + I] || USE[Math.min(nv - 1, J + st) * nu + Math.min(nu - 1, I + st)])) { const q = j * cu + i; ix.push(q, q + cu, q + cu + 1, q, q + cu + 1, q + 1); } }
  const net = W.mesh({ a, n, i: new Uint32Array(ix) }), snowT = L.pics.snowT, U = { airU: [1.9e-4, 430, 1.1e-5, 0], airA: [.56, .67, .84], airB: [1.05, .80, .52], windU: [0, 0, 0, 0] }, P = { puffT: snowT }; F.U = U; F.tris = ix.length / 3;
  F.M = { view: { name: 'the view', code: VIEW, noFog: true, noShadow: true, two: true, pics: { ...T, ...P }, u: { ...U, viewE: E, viewR: [AZ, E0, E1] } }, side: { name: 'our mountain', code: SIDE, two: true, pics: { ...P, snowT }, u: U } };
  /* our own mountain to both sides of the run and below it */
  const mz = (x, y) => { const u = clamp((x - mid.x0) / mid.g, 0, mid.nx - 1.001), v = clamp((y - mid.y0) / mid.g, 0, mid.ny - 1.001), i = u | 0, j = v | 0, p = u - i, q = v - j, k = j * mid.nx + i; return mid.lo + (mid.hi - mid.lo) / 65535 * ((M[k] * (1 - p) + M[k + 1] * p) * (1 - q) + (M[k + mid.nx] * (1 - p) + M[k + mid.nx + 1] * p) * q); }; F.z = mz;
  { const g = 50, nx = 81, ny = 103, a = new Float32Array(nx * ny * 3), n = new Float32Array(nx * ny * 3), ix = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = -2000 + i * g, y = -1700 + j * g, z = mz(x, y), zx = (mz(x + 25, y) - mz(x - 25, y)) / 50, zy = (mz(x, y + 25) - mz(x, y - 25)) / 50, l = Math.hypot(zx, zy, 1), k = (j * nx + i) * 3; a[k] = x; a[k + 1] = y; a[k + 2] = z; n[k] = -zx / l; n[k + 1] = -zy / l; n[k + 2] = 1 / l; const inside = x >= -200 && x < 200 && y >= -50 && y < 2450; if (i < nx - 1 && j < ny - 1 && !inside) { const q = j * nx + i; ix.push(q, q + 1, q + nx + 1, q, q + nx + 1, q + nx); } } F.side = W.mesh({ a, n, i: new Uint32Array(ix) }); }
  W.heaven = HEAVEN; W.heavenPics = P; W.heavenU = U; W.fog = { color: [.80, .92, 1.1], density: .000075, near: 200, z: -900, fall: .0009 };
  let t = 0; F.draw = (views, dt = 0) => { t += dt; U.windU[0] = -t * 9; U.windU[1] = -t * 5; U.windU[2] = -t * 2.2; U.windU[3] = t * .8; W.add(net, F.M.view, null, { cast: false }); W.add(F.side, F.M.side, null, { cast: false }); };
  return F; };
})();
