'use strict';
/* The one you fight in the boxing gym: how they stand, wind up, throw, miss, get hurt, go down and get up again, drawn with the athletes
   of games/people.js. They throw on the song's beat, so a wind-up always ends on one. games/boxing.js holds your gloves, the score and
   the rounds, and tells this what you did. x right, y away from you, z up; meters. */
const Sparring = (() => {
const { V, mix, clamp, ease } = Parlor, R = Math.random, lin = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2)), add = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const BASE = [['neck', 'skin'], ['bare', 'skin'], ['head', 'skin'], ['eyes', 'eye'], ['brows', 'hair'], ['trunks', 'bottom'], ['legs', 'skin'], ['boot', 'shoe'], ['shoe', 'shoe'], ['sole', 'sole'], ['bglove', 'glove']], C0 = { eye: [1, 1, 1], sole: lin('#E8E4DA'), dark: [.03, .03, .035] };
/* tell: how long they wind up (× the challenge); moves, with how often; most: how many in one go; toll: how much they can take; low: how
   often their gloves drop */
const MEN = [
  { name: 'Big Eddie', k: 1.05, fat: .012, tell: 1.3, idle: [2, 4], moves: { s: 3, h: 3 }, most: 1, toll: 70, low: .6, kit: [...BASE, ['hair-buzz', 'hair'], ['beard', 'hair']], c: { ...C0, skin: lin('#D9A583'), bottom: lin('#2E6B46'), trim: lin('#E8E2D0'), stripe: .02, glove: lin('#7A1712').concat(.3), shoe: lin('#1B1B1F'), hair: lin('#6A3B1C'), iris: [.12, .22, .30], seed: 3 } },
  { name: 'Needles', k: .97, fat: -.003, tell: 1, idle: [1, 3], moves: { s: 5, h: 2, u: 1 }, most: 2, toll: 80, low: .45, kit: [...BASE, ['hair-curls', 'hair']], c: { ...C0, skin: lin('#7A4A30'), bottom: lin('#E0B020'), trim: lin('#1B1B1F'), stripe: .02, glove: lin('#1E3F94').concat(.3), shoe: lin('#F2EFE6'), hair: lin('#0E0907'), seed: 8 } },
  { name: 'The Duke', k: 1.03, fat: .004, tell: .86, idle: [1, 2], moves: { s: 3, h: 3, u: 2 }, most: 3, toll: 100, low: .4, kit: [...BASE, ['hair-quiff', 'hair']], c: { ...C0, skin: lin('#C58A64'), bottom: lin('#5A1F6E'), trim: lin('#E3B84A'), stripe: .02, glove: lin('#C9992E').concat(.28), shoe: lin('#5A1F6E'), hair: lin('#1A1210'), iris: [.10, .20, .10], seed: 5 } }];
function body(pel, A, L, F, hands, feet, k) {
  const ik = (a, b, l1, l2, hint) => { let d = V.sub(b, a), l = V.len(d); const m = (l1 + l2) * .996; if (l > m) { b = add(a, d, m / l); d = V.sub(b, a); l = m; } const u = V.norm(d), c = clamp((l1 * l1 + l * l - l2 * l2) / (2 * l1 * l || 1), -1, 1), h = V.norm(V.sub(hint, u.map(v => v * V.dot(hint, u)))); return [add(add(a, u, l1 * c), h, l1 * Math.sqrt(1 - c * c)), b]; };
  const neck = add(pel, A, .52 * k), head = add(neck, A, .16 * k), n1 = add(neck, A, -.05 * k), sh = [add(n1, L, -.19 * k), add(n1, L, .19 * k)], hip = [add(pel, L, -.1 * k), add(pel, L, .1 * k)];
  const arm = [0, 1].map(i => ik(sh[i], hands[i], .29 * k, .3 * k, add(add(L.map(v => v * (i ? .8 : -.8)), A, -1), F, -.35))), leg = [0, 1].map(i => ik(hip[i], feet[i], .44 * k, .44 * k, add(F, L, i ? .28 : -.28)));
  return { pel, A, L, F, neck, head, sh, el: arm.map(a => a[0]), ha: arm.map(a => a[1]), hip, kn: leg.map(a => a[0]), an: leg.map(a => a[1]) };
}
/* a stance: where the hips are, the lean, the turn, where each glove is from the neck, the head's roll, the eyelids, the mouth */
const Q0 = { x: 0, y: -.16, z: .91, lx: 0, ly: -.10, yw: .30, ax: -.105, ay: -.27, az: .035, bx: .115, by: -.31, bz: .02, ro: 0, ld: 0, sm: .1 };
const LOWG = { ax: -.21, ay: -.25, az: -.37, bx: .23, by: -.29, bz: -.39, ly: -.05, sm: .5 };
/** h: { now(), beat(after), per(), ch, bot(), level(), hit(points, word, x), hurt(damage, move), word(text, good), over(), P (you: x, d, hp, star) } */
function make(G, snd, h) {
  const E0 = [0, -1.35, 1.5], shift = () => [h.P.x * -.36, 0, h.P.y * .27]; let P = null, base = '', E = null, man = null; const O = { m: 0, st: 'idle', t: 0, hp: 1, g: 'high', gt: 2, wait: 2, mv: null, q: [], downs: 0, blink: 2, bt: 0, count: 0 }, Q = Object.assign({}, Q0), K = { x: 0, vx: 0, y: 0, vy: 0, r: 0, vr: 0 }; let time = 0, pose = null, ranAt = 0;
  const load = b => { base = b; if (!P && Parlor.people) P = Parlor.people(G, b); };
  function face(i) { O.m = i % MEN.length; man = MEN[O.m]; Object.assign(O, { st: 'idle', t: 0, hp: 1, g: 'high', gt: 1.6, wait: 1.6, mv: null, q: [], downs: 0, count: 0, ko: false }); Object.assign(Q, Q0); K.x = K.y = K.r = K.vx = K.vy = K.vr = 0; }
  const go = (st, x) => { O.st = st; O.t = 0; Object.assign(O, x || {}); };
  /** what they'll throw: s straight, h hook, u uppercut; e: which hand, -1 the one on your left */
  function pick() { const M = man.moves, sum = Object.values(M).reduce((a, b) => a + b, 0); let r = R() * sum, k = 's'; for (const x in M) { r -= M[x]; if (r <= 0) { k = x; break; } } return { k, e: R() < .5 ? -1 : 1 }; }
  const tellT = () => [.92, .68, .54, .44][h.ch()] * man.tell;
  function wind(first) { const mv = O.q.shift(), now = h.now(); let at = h.beat(now + (first ? tellT() : Math.max(.40, tellT() * .62)) - .02); if (at - now > 2.4) at = now + tellT(); mv.at = at; mv.from = now; mv.done = false; mv.botAt = null; go('tell', { mv }); const v = h.loud ? h.loud() : 1; snd.tone(.035 * v, mv.k === 'u' ? 150 : mv.k === 'h' ? 210 : 280, .10, { type: 'triangle', to: mv.k === 'u' ? 95 : mv.k === 'h' ? 150 : 230 }); snd.noise(.03 * v, 700, .10, { to: 380 }); }
  /** did you get out of the way? */
  const clear = mv => { const d = h.P.d, t = h.P.dt; if (!d || t < .03 || t > (d === 'd' ? 1 : .46)) return false; return mv.k === 's' ? true : mv.k === 'h' ? d === 'd' || d === (mv.e < 0 ? 'r' : 'l') : d !== 'd'; };
  function land() {
    const mv = O.mv; mv.done = true; if (clear(mv)) { const p = h.P.dt < .24; snd.noise(.06, 1500, .16, { to: 500, q: .8 }); h.dodged(p, mv); go('open', { mv, len: (p ? 1.75 : 1.3) * [1.25, 1, .85, .75][h.ch()] }); if (O.q.length && !p) { O.len = .3; O.more = true; } else { O.q = []; O.more = false; } }
    else { h.hurt({ s: 9, h: 14, u: 20 }[mv.k], mv); go(O.q.length ? 'open' : 'back', { mv, len: .25, more: O.q.length > 0 }); }
  }
  /** your glove gets there. s: which hand (0, 1), high: at the head, big: the uppercut you saved */
  function struck(s, high, big) {
    const x = s ? -1 : 1, st = O.st; if (st === 'down' || st === 'up' || st === 'throw' && !big) return 'air';
    const open = st === 'open' && !O.more, free = open || st === 'back', shut = !big && !free && st !== 'tell' && (O.g === 'high') === high; if (shut) { K.vy += .5; K.vx += x * .3; snd.noise(.12, 900, .06, { type: 'lowpass', to: 400 }); if (st === 'idle') O.wait = Math.min(O.wait, .55); return 'block'; }
    const dmg = (big ? 24 : open ? 5.2 : st === 'tell' ? 1.6 : 3) * (high ? 1 : .9) / man.toll; O.hp -= dmg; O.face = .5; if (big || high) { K.vr += x * (big ? 9 : 5); K.vx += x * (big ? 3.4 : 1.7); K.vy += big ? 5 : 2.4; } else { K.vy -= 3.4; K.vx += x * .8; }
    if (O.hp <= 0) { O.downs++; O.ko = O.downs > 2 || O.last; go('down', { mv: null, q: [], count: 0, y0: Q.y, fall: x }); snd.tone(.16, 120, .4, { to: 45 }); h.down(O.ko, O.downs); return big ? 'big' : 'open'; }
    if (st === 'back' || st === 'taunt') go('open', { len: .9, more: false, mv: { k: 's', e: x } }); if (open) O.t = Math.min(O.t, O.len - .12); return big ? 'big' : open ? 'open' : st === 'taunt' ? 'taunt' : st === 'tell' ? 'graze' : 'land';
  }
  function tick(dt, beat) {
    time += dt; O.t += dt; if (!man) face(0); const now = h.now(), slow = h.P.hp <= 0; O.face = Math.max(0, (O.face || 0) - dt);
    if (O.st === 'idle') { O.wait -= dt; O.gt -= dt; if (O.gt <= 0) { O.g = O.g === 'low' ? 'high' : R() < man.low + .15 ? 'low' : 'high'; O.gt = O.g === 'low' ? .8 + R() * .7 : .9 + R() * 1.4; } if (O.wait <= 0 && !slow) { if (R() < .13 && !h.P.d) go('taunt'); else { const n = 1 + Math.floor(R() * man.most); O.q = Array.from({ length: n }, pick); wind(true); } } if (slow && O.t > .6) go('taunt'); }
    else if (O.st === 'taunt') { if (O.t > 1.1 && !slow) idle(); }
    else if (O.st === 'tell') { if (now > O.mv.at - .115) go('throw'); }
    else if (O.st === 'throw') { if (now >= O.mv.at - .005 && !O.mv.done) land(); }
    else if (O.st === 'open') { if (O.t > O.len) { if (O.more && O.q.length) wind(false); else idle(); } }
    else if (O.st === 'back') { if (O.t > .35) idle(); }
    else if (O.st === 'down') { const c = Math.floor((O.t - .9) / .62) + 1; if (O.t > .9 && c > O.count) { O.count = c; if (O.ko ? c <= 10 : true) h.count(c, O.ko); if (O.ko ? c >= 10 : c >= 3 + O.downs * 2) { if (O.ko) { O.gone = true; h.over(); } else go('up', { hp: [0, .62, .42][O.downs] || .4 }); } } }
    else if (O.st === 'up') { if (O.t > .9) { idle(); O.wait = 1.4; } }
    // where the body wants to be
    const T = Object.assign({}, Q0), b = beat, mv = O.mv, e = mv ? mv.e : 0, hand = (s, x, y, z) => { const p = s < 0 ? 'a' : 'b'; T[p + 'x'] = x; T[p + 'y'] = y; T[p + 'z'] = z; }; let r = 9;
    if (O.st === 'idle') { if (O.g === 'low') Object.assign(T, LOWG); T.x = .07 * Math.sin(time * 1.5) + .02 * Math.sin(time * 3.1); T.z += .014 * Math.cos(b * 6.2832); T.az += .01 * Math.sin(time * 5); T.bz -= .012 * Math.sin(time * 4.3); T.ro = .05 * Math.sin(time * 1.5 + 1); }
    else if (O.st === 'taunt') { Object.assign(T, LOWG); T.ly = .06; T.ro = .16 * Math.sin(time * 5); T.sm = 1; hand(1, .26, -.42 + .05 * Math.sin(time * 11), -.12 + .06 * Math.sin(time * 11)); T.z += .02 * Math.sin(time * 6); T.x = .05 * Math.sin(time * 3); }
    else if (O.st === 'tell') { r = 11; const u = clamp((now - mv.from) / .22, 0, 1), sh = .008 * Math.sin(time * 40) * clamp(O.t * 2, 0, 1); T.sm = -.2; if (mv.k === 's') { hand(e, e * .30, .06, -.09 + sh); T.lx = e * .13; T.ly = .07; T.yw = .30 - e * .50; T.y = -.10; } else if (mv.k === 'h') { hand(e, e * .56, -.03, -.03 + sh); T.lx = e * .24; T.ly = -.02; T.yw = .30 - e * .62; T.ro = e * .12; } else { hand(e, e * .25, -.02, -.56 + sh); T.z -= .17; T.ly = -.20; T.lx = e * .16; T.yw = .30 - e * .4; } T.z -= .02 * u; }
    else if (O.st === 'throw' || O.st === 'open' && O.t < .10 && mv && mv.done) { r = 34; const u = clamp(1 - (mv.at - now) / .115, 0, 1.12), w = ease(clamp(u, 0, 1)), n = Q.nk || [0, -.2, 1.5], to = [E0[0], E0[1] + .30, E0[2] - .07], from = mv.k === 'h' ? [to[0] + e * .55 * (1 - w) - e * .10 * w, to[1] + .16 * (1 - w), to[2]] : mv.k === 'u' ? [to[0] + e * .12 * (1 - w), to[1] + .06, to[2] - .62 * (1 - w) + .04] : [mix(e * .24, to[0], w), mix(-.55, to[1], w), to[2]]; T.y = -.50; T.ly = -.36; T.lx = -e * .10; T.yw = .30 + e * .55; T.z = .89; T.sm = -.4; if (mv.k === 'u') { T.z = .95; T.ly = -.22; } hand(e, from[0] - n[0], from[1] - n[1], from[2] - n[2]); hand(-e, -e * .13, -.20, .02); }
    else if (O.st === 'open') { r = O.more ? 9 : 8; T.y = -.24; const s = Math.sin(time * 5.2); if (O.more) { T.lx = -e * .1; } else { Object.assign(T, LOWG); T.ax = -.24 + .02 * s; T.bx = .25 + .02 * s; T.az = T.bz = -.44; T.ay = T.by = -.17; T.lx = -e * .13 + .05 * s; T.ly = -.22; T.ro = -e * .10 + .17 * s; T.ld = .42; T.sm = -.1; T.x = .03 * s; T.z -= .03; } }
    else if (O.st === 'down') { const f = O.fall || 1; r = 8; T.y = (O.y0 || -.2) + .78; T.z = O.t < .22 ? .72 : .17; T.lx = -f * .22; T.ly = O.t < .16 ? .7 : 5; T.yw = .30 - f * .2; T.ld = 1; T.ro = -f * .3; T.sm = -.2; if (O.t < .3) { hand(-1, -.42, -.32, .20); hand(1, .42, -.32, .20); } else { hand(-1, -.52, .05, .10); hand(1, .50, .18, .10); } if (!O.ko && O.t > 1 && O.count > 2) { T.ly = 2.2; T.ld = .5; } }
    else if (O.st === 'up') { r = 5; const u = O.t / .9; T.z = mix(.45, .91, ease(clamp(u, 0, 1))); T.ly = -.34 * (1 - u); T.y = mix(.42, -.16, u); T.ld = .35; T.ro = .1 * Math.sin(time * 7); }
    const kr = 1 - Math.exp(-dt * r), fast = 1 - Math.exp(-dt * (O.st === 'throw' ? 42 : r * 1.25)); for (const k in T) Q[k] = mix(Q[k], T[k], k[0] === 'a' || k[0] === 'b' ? fast : kr);
    for (const [p, v, s, d] of [['x', 'vx', 90, 11], ['y', 'vy', 85, 11], ['r', 'vr', 110, 9]]) { K[v] += (-s * K[p] - d * K[v]) * dt; K[p] += K[v] * dt; }
    O.blink -= dt; if (O.blink < -.12) O.blink = 1.4 + R() * 3; bot(dt, now);
  }
  function idle() { const [a, b] = man.idle; go('idle', { mv: null, q: [], wait: (a + R() * (b - a)) * clamp(h.per(), .4, .75) * [1.3, 1, .8, .65][h.ch()] + .25, g: 'high', gt: .5 + R() * .8 }); }
  /** the computer's turn: it gets out of the way about as often as its level says, and hits back when there is something open */
  let next = 0; function bot(dt, now) { if (!h.bot()) return; const L = h.level(); next -= dt; if (O.st === 'tell' || O.st === 'throw') { const mv = O.mv; if (mv.botAt == null) { mv.botAt = mv.at - .13 - R() * .12; mv.will = R() < L; } if (mv.will && now >= mv.botAt && !mv.moved) { mv.moved = true; h.move(mv.k === 'u' || mv.k === 's' ? (R() < .5 ? 'l' : 'r') : R() < .5 ? 'd' : mv.e < 0 ? 'r' : 'l'); } return; }
    if (next > 0 || h.P.hp <= 0) return; if (O.st === 'open' && !O.more) { next = .2 + R() * .12; if (h.P.star && R() < .4) h.punch(1, true, true); else h.punch((ranAt = 1 - ranAt), R() < .7); } else if (O.st === 'idle' && O.wait > .4) { next = .5 + R() * .9; h.punch((ranAt = 1 - ranAt), O.g === 'low' ? R() < .85 : R() > .8); } }
  const mvHand = i => O.mv && (O.mv.e < 0) === (i === 0) && O.mv.k !== 'u';
  function build() {
    if (!man) face(0); const k = man.k, yw = Q.yw, A = V.norm([Q.lx + K.x * .22, Q.ly + K.y * .2, 1]), F0 = [Math.sin(yw) * -1, -Math.cos(yw), 0], F = V.norm(V.sub(F0, A.map(v => v * V.dot(F0, A)))), L = V.norm(V.cross(A, F)), lay = clamp((.6 - Q.z) / .42, 0, 1), pel = [Q.x, Q.y, Q.z * k];
    const sg = L[0] < 0 ? L.map(v => -v) : L, nk = add(pel, A, .52 * k); Q.nk = nk; const H = [add(nk, [Q.ax + K.x * .06, Q.ay + K.y * .03, Q.az * k]), add(nk, [Q.bx + K.x * .06, Q.by + K.y * .03, Q.bz * k])]; for (const p of H) p[2] = Math.max(.10, p[2]);
    const ft = [[pel[0] - .17 + (Q.x < 0 ? .01 : 0) - Q.x * .7, mix(.10, pel[1] - .72, lay), .085 * k + .02 * lay], [pel[0] + .20 - Q.x * .7, mix(-.24, pel[1] - .66, lay), .085 * k + .06 * lay]]; if (lay < .5) { ft[0][1] = .02 + (Q.y + .16) * .35; ft[1][1] = -.30 + (Q.y + .16) * .75; }
    const j = body(pel, A, sg, F, H, ft, k), hd = j.head, dirs = [0, 1].map(i => V.norm(V.sub(j.ha[i], j.el[i])));
    return (pose = { j, rig: P.rig(j, { k, look: lay > .5 || Q.ld > .3 ? add(hd, F, 2) : G.eye, roll: clamp(Q.ro + K.r * .16, -.7, .7), tilt: lay > .3 ? 0 : .4, foot: lay > .5 ? [[-.2, -.35, 1], [.25, -.3, 1]] : [[-.5, -.85, 0], [.05, -1, 0]], flat: lay < .5, palm: [0, 1].map(i => O.st === 'throw' && mvHand(i) ? [0, 0, -1] : null) }), c: man.c }); }
  return { O, K, MEN, load, face, struck, tick, get man() { return man; }, get ok() { return !!(P && P.ok); }, at: high => { const j = pose && pose.j; return add(j ? high ? add(j.head, [0, -.13, .01]) : add(add(j.pel, j.A, .25), [0, -.14, 0]) : [0, -.35, high ? 1.6 : 1.15], shift()); },
    draw(o = {}) { if (!P || !P.ok) return; const t = shift(), vp = G.VP, ey = G.eye, m = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, ...t, 1]); G.VP = Parlor.mul(vp, m); G.eye = add(ey, t, -1); const lt = G.lights; G.lights = lt.map(l => l[3] < 0 ? l : [l[0] - t[0], l[1], l[2] - t[2], l[3], l[4]]); const p = build(), kit = P.kit(man.kit), sh = o.light; if (sh) P.shadow([{ kit, rig: p.rig, c: p.c }], sh, .012, .55, .03, 7); G.solid(); P.draw(kit, p.rig, p.c, { lid: Math.max(Q.ld, O.blink < 0 ? 1 : 0, O.face > .3 ? .75 : 0), smile: O.face > 0 ? -.4 : Q.sm, wet: .18 + .25 * (1 - clamp(O.hp, 0, 1)) }); G.VP = vp; G.eye = ey; G.lights = lt; },
    beatIn: () => O.mv && (O.st === 'tell' || O.st === 'throw') ? O.mv.at - h.now() : null };
}
return { make, MEN };
})();
if (typeof module !== 'undefined') module.exports = Sparring;
