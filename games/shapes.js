'use strict';
/* Shapes for the 3D worlds, made here so there's nothing to load: the Lab and the places you walk around in are built from them.
   const K = Shapes.shapes(W): K.box(…), K.cyl(…), K.lathe(…) … give meshes of W = Parlor.world(…), each made once.
   Shapes.raw: the same as plain numbers { a, n, u, i }; Shapes.join([{ d, m, c }, …]) puts several into one, each with its own place and
   its own four numbers a corner (c), so a whole machine is a single thing to draw. x right, y away, z up; metres. */
const Shapes = (() => {
const { clamp, mix, V } = Parlor, TAU = Math.PI * 2, { cross, norm, sub } = V;
/** a shape turned on a lathe. pr: [radius, height, nr, nz] from bottom to top, the normal in the same two numbers */
const lathe = (pr, seg = 40) => { const a = [], n = [], u = [], i = []; pr.forEach(([r, z, nr, nz], j) => { for (let s = 0; s <= seg; s++) { const t = s / seg * TAU, c = Math.cos(t), q = Math.sin(t); a.push(c * r, q * r, z); n.push(c * nr, q * nr, nz); u.push(s / seg, j / (pr.length - 1)); if (j && s) { const k = j * (seg + 1) + s, d = k - seg - 1; i.push(d - 1, d, k, d - 1, k, k - 1); } } }); return { a, n, u, i }; };
/** a flat outline [[y, z], …] (either way round) pulled w wide along x. Its edges carry how far along they are in u */
function extrude(poly, w) { let A = 0; poly.forEach(([y, z], i) => { const q = poly[(i + 1) % poly.length]; A += y * q[1] - q[0] * z; }); const P = A > 0 ? poly : poly.slice().reverse(), a = [], n = [], u = [], i = [], N = P.length;
  /* the two flat sides, cut into triangles ear by ear */
  const left = P.map((_, k) => k), T = [], turn = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); let guard = 0;
  while (left.length > 3 && guard++ < 999) for (let k = 0; k < left.length; k++) { const l = left.length, p = P[left[(k + l - 1) % l]], q = P[left[k]], r = P[left[(k + 1) % l]]; if (turn(p, q, r) <= 1e-9 || left.some(j => { const x = P[j]; return x !== p && x !== q && x !== r && turn(p, q, x) >= 0 && turn(q, r, x) >= 0 && turn(r, p, x) >= 0; })) continue; T.push([left[(k + l - 1) % l], left[k], left[(k + 1) % l]]); left.splice(k, 1); break; }
  T.push(left.slice(0, 3)); for (const s of [1, -1]) { const at = a.length / 3; for (const [y, z] of P) { a.push(s * w / 2, y, z); n.push(s, 0, 0); u.push(y, z); } for (const [p, q, r] of T) s > 0 ? i.push(at + p, at + q, at + r) : i.push(at + p, at + r, at + q); }
  let d = 0; for (let k = 0; k < N; k++) { const p = P[k], q = P[(k + 1) % N], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ny = (q[1] - p[1]) / l, nz = -(q[0] - p[0]) / l, at = a.length / 3; for (const [e, dd] of [[p, d], [q, d + l]]) for (const x of [-1, 1]) { a.push(x * w / 2, e[0], e[1]); n.push(0, ny, nz); u.push(dd, x * .5 + .5); } i.push(at, at + 2, at + 3, at, at + 3, at + 1); d += l; }
  return { a, n, u, i }; }
/** a pipe along points in space, r thick; u goes from 0 to 1 along it */
function tube(pts, r, seg = 10, round = false) { const a = [], n = [], u = [], i = [], N = pts.length; let up = [0, 0, 1]; pts.forEach((p, k) => { const q0 = pts[round ? (k + N - 1) % N : Math.max(0, k - 1)], q1 = pts[round ? (k + 1) % N : Math.min(N - 1, k + 1)], t = norm(sub(q1, q0)); let x = cross(up, t); if (Math.hypot(...x) < .05) x = cross([1, 0, 0], t); x = norm(x); const y = cross(t, x); up = y; for (let s = 0; s <= seg; s++) { const f = s / seg * TAU, c = Math.cos(f), q = Math.sin(f), v = [0, 1, 2].map(j => x[j] * c + y[j] * q); a.push(...p.map((e, j) => e + v[j] * r)); n.push(...v); u.push(k / (N - 1), s / seg); if (k && s) { const o = k * (seg + 1) + s, d = o - seg - 1; i.push(d - 1, d, o, d - 1, o, o - 1); } } });
  if (round) for (let s = 1; s <= seg; s++) { const d = (N - 1) * (seg + 1) + s; i.push(d - 1, d, s, d - 1, s, s - 1); } return { a, n, u, i }; }
/** four corners: bottom left, bottom right, top right, top left, seen from the front */
const quad = (p, q, r, s) => { const n = norm(cross(sub(q, p), sub(s, p))); return { a: [...p, ...q, ...r, ...s], n: [...n, ...n, ...n, ...n], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 1, 2, 0, 2, 3] }; };
/** several shapes as one. m: where it stands (at(…)), c: four numbers for all of its corners */
function join(parts) { const a = [], n = [], u = [], c = [], i = []; for (const { d, m, c: k = [1, 1, 1, 1] } of parts) { const o = a.length / 3, N = d.a.length / 3; for (let v = 0; v < N; v++) { const x = d.a[v * 3], y = d.a[v * 3 + 1], z = d.a[v * 3 + 2], X = d.n[v * 3], Y = d.n[v * 3 + 1], Z = d.n[v * 3 + 2]; if (m) { a.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); const e = [m[0] * X + m[4] * Y + m[8] * Z, m[1] * X + m[5] * Y + m[9] * Z, m[2] * X + m[6] * Y + m[10] * Z], l = Math.hypot(...e) || 1; n.push(e[0] / l, e[1] / l, e[2] / l); } else { a.push(x, y, z); n.push(X, Y, Z); } c.push(...k); } u.push(...d.u); for (const q of d.i) i.push(q + o); } return { a, n, u, c, i }; }
function shapes(W) {
  const kept = new Map(), once = (k, f) => { let m = kept.get(k); if (!m) kept.set(k, m = W.mesh(f())); return m; };
  const K = {
    cyl: (r, h, b = Math.min(r, h) * .12, seg = 40) => once(`c${r},${h},${b},${seg}`, () => { const p = [[0, 0, 0, -1], [r - b, 0, 0, -1]], q = 4; for (let i = 0; i <= q; i++) { const t = i / q * Math.PI / 2; p.push([r - b + b * Math.sin(t), b - b * Math.cos(t), Math.sin(t), -Math.cos(t)]); } for (let i = 0; i <= q; i++) { const t = i / q * Math.PI / 2; p.push([r - b + b * Math.cos(t), h - b + b * Math.sin(t), Math.cos(t), Math.sin(t)]); } p.push([r - b, h, 0, 1], [0, h, 0, 1]); return lathe(p, seg); }),
    ball: (seg = 32) => once('b' + seg, () => lathe(Array.from({ length: seg / 2 + 1 }, (_, i) => { const t = i / (seg / 2) * Math.PI; return [Math.sin(t), -Math.cos(t), Math.sin(t), -Math.cos(t)]; }), seg)),
    cone: () => once('cone', () => lathe([[0, 0, 0, -1], [1, 0, 0, -1], [1, 0, .7, .7], [0, 1, .7, .7]], 24)),
    /** a ring lying flat, R across the middle of its rim, r thick */
    ring: (R, r, seg = 64, w = 12) => once(`r${R},${r},${seg}`, () => lathe(Array.from({ length: w + 1 }, (_, i) => { const t = i / w * TAU - Math.PI / 2; return [R + r * Math.cos(t), r * Math.sin(t), Math.cos(t), Math.sin(t)]; }), seg)),
    shade: () => once('shade', () => lathe([[.40, 0, .8, .6], [.20, .24, .8, .6], [.07, .30, .3, .9], [.07, .36, 1, 0], [0, .36, 0, 1]], 40)),
    /** a box with soft edges, standing in the middle of its place */
    box: (w, d, h, b = .012) => once(`x${w},${d},${h},${b}`, () => { const a = [], n = [], u = [], i = [], H = [w / 2, d / 2, h / 2], B = Math.min(b, ...H), T = [-1, -.999, 0, .999, 1]; for (let f = 0; f < 6; f++) { const ax = f >> 1, s = f & 1 ? 1 : -1, p = (ax + 1) % 3, q = (ax + 2) % 3, at = a.length / 3, e = k => { const v = []; for (let j = 0; j <= 4; j++) v.push(-H[k] + B * j / 4 * 1); for (let j = 0; j <= 4; j++) v.push(H[k] - B + B * j / 4); return v; }, P = e(p), Q = e(q); for (const y of Q) for (const x of P) { const v = [0, 0, 0]; v[ax] = s * H[ax]; v[p] = x; v[q] = y; const c = v.map((t, k) => clamp(t, -H[k] + B, H[k] - B)), dd = v.map((t, k) => t - c[k]), l = Math.hypot(...dd) || 1; a.push(...c.map((t, k) => t + dd[k] / l * B)); n.push(...dd.map(t => t / l)); u.push(x / H[p] * .5 + .5, y / H[q] * .5 + .5); } for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { const o = at + y * 10 + x; s > 0 ? i.push(o, o + 1, o + 11, o, o + 11, o + 10) : i.push(o, o + 11, o + 1, o, o + 10, o + 11); } } return { a, n, u, i }; }),
    /** a gear with t teeth, thin way along z, tooth 0 at the angle 0; the pitch circle has the radius t * m */
    gear: (t, m, h) => once(`g${t},${m},${h}`, () => { const a = [], n = [], u = [], i = [], R = t * m, N = t * 16, out = [], hole = Math.min(.028, R * .34), web = R - m * 3.4; for (let k = 0; k < N; k++) { const f = ((k / 16 + .5) % 1) - .5, x = Math.abs(f), r = R + m * (x < .13 ? .92 : x < .36 ? mix(.92, -1.12, (x - .13) / .23) : -1.12), an = k / N * TAU; out.push([Math.cos(an) * r, Math.sin(an) * r]); }
      const rings = [[hole, h * .5], [hole, h * .5 + .012], [Math.min(web, hole + .035), h * .5 + .012], [Math.min(web, hole + .036), h * .32], [web, h * .32], [web + .001, h * .5]]; const put = (x, y, z, nx, ny, nz) => { a.push(x, y, z); n.push(nx, ny, nz); u.push(x / R * .5 + .5, y / R * .5 + .5); };
      for (const s of [1, -1]) { const at = a.length / 3; for (const [r, z] of rings) for (let k = 0; k < N; k++) { const an = k / N * TAU; put(Math.cos(an) * r, Math.sin(an) * r, s * z, 0, 0, s); } for (const [x, y] of out) put(x, y, s * h * .5, 0, 0, s); for (let j = 0; j < rings.length; j++) for (let k = 0; k < N; k++) { const p = at + j * N + k, q = at + j * N + (k + 1) % N; s > 0 ? i.push(p, p + N, q + N, p, q + N, q) : i.push(p, q + N, p + N, p, q, q + N); } }
      for (let k = 0; k < N; k++) { const [x, y] = out[k], [X, Y] = out[(k + 1) % N], l = Math.hypot(X - x, Y - y) || 1, nx = (Y - y) / l, ny = -(X - x) / l, at = a.length / 3; put(x, y, -h / 2, nx, ny, 0); put(X, Y, -h / 2, nx, ny, 0); put(X, Y, h / 2, nx, ny, 0); put(x, y, h / 2, nx, ny, 0); i.push(at, at + 1, at + 2, at, at + 2, at + 3); } return { a, n, u, i }; }),
    pane: () => once('pane', () => ({ a: [-.5, 0, -.5, .5, 0, -.5, .5, 0, .5, -.5, 0, .5], n: [0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0], u: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 1, 2, 0, 2, 3] })),
    disc: () => once('disc', () => lathe([[0, 0, 0, 1], [1, 0, 0, 1]].reverse().map(p => p), 64)),
    /** a shape of your own: made by f the first time, kept under the name k */
    once,
  }; return K;
}
/** where a thing stands: place, turned (about x, then y, then z; or one number: about z), size */
function at(p, t, s) { const [a, b, c] = typeof t === 'number' ? [0, 0, t] : t || [0, 0, 0], S = typeof s === 'number' ? [s, s, s] : s || [1, 1, 1], ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c); return new Float32Array([cc * cb * S[0], sc * cb * S[0], -sb * S[0], 0, (cc * sb * sa - sc * ca) * S[1], (sc * sb * sa + cc * ca) * S[1], cb * sa * S[1], 0, (cc * sb * ca + sc * sa) * S[2], (sc * sb * ca - cc * sa) * S[2], cb * ca * S[2], 0, p[0], p[1], p[2], 1]); }
/** a thing whose own z goes from a to b */
function along(a, b, r) { const d = sub(b, a), l = Math.hypot(...d) || 1e-4, z = d.map(v => v / l), x = norm(cross(Math.abs(z[2]) > .9 ? [1, 0, 0] : [0, 0, 1], z)), y = cross(z, x); return new Float32Array([x[0] * r, x[1] * r, x[2] * r, 0, y[0] * r, y[1] * r, y[2] * r, 0, z[0] * l, z[1] * l, z[2] * l, 0, a[0], a[1], a[2], 1]); }
/** the same shapes as numbers, for join */
const raw = { ...shapes({ mesh: d => d }), extrude, tube, quad, lathe };
return { shapes, at, along, raw, join, extrude, tube, quad, lathe };
})();
