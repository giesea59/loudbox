'use strict';
/* Corsair Cove: the pirate machine for games/pinball.js. A captive ball in a cannon lane (five hits: BROADSIDE, multiball at the
   treasure chest), a treasure chest saucer that spins the wheel of fortune when it is lit (G-O-L-D lanes or the drop bank light it),
   a kickback in the left outlane, a spinner in the one orbit. Broadside played and three wheel spins light GHOST FLEET at the chest:
   the finale. A drop in the song starts STORM. Pictures: games/pinball-cove-*.jpg (loudbox-2/games3d/pinball2.py cove). */
(() => {
const PB = typeof Pinball !== 'undefined' ? Pinball : require('./pinball.js'), { frame, topLanes } = PB, R = Math.random;
const geo = (() => {
  const g = frame([1]); topLanes(g, [-.07, -.01, .05, .11], .92, 'GOLD');
  g.bumpers = [[-.035, .795], [.085, .795], [.025, .715]].map(([x, y]) => ({ x, y, r: .026 }));
  /* the cannon lane: a captive ball between a steel wall and the orbit guide, held in by two posts; hit it up to the top */
  g.W.push({ k: 'guide', p: [[.145, .555], [.145, .70], [.19, .70]] }); g.posts.push({ x: .145, y: .555, r: .004, k: 'post' }, { x: .1525, y: .61, r: .004, k: 'post' }, { x: .1825, y: .61, r: .004, k: 'post' });
  g.captive = { x: .1675, y: .619, top: .668 };
  g.holes = [{ x: -.15, y: .62, r: .014, v: 1.5, out: { vx: .55, vy: .95 } }];
  g.W.push({ k: 'guide', p: [[-.24, .81], [-.211, .776]] });   /* over the drop bank, so nothing rests between it and the wall */
  g.targets = [.66, .705, .75].map(y => ({ a: [-.215, y - .017], b: [-.215, y + .017], y, n: [1, 0] }));
  g.spinner = { a: [.19, .58], b: [.243, .58] };
  g.lines.push({ id: 'spin', a: [.19, .58], b: [.243, .58], spin: true }, { id: 'orbR', a: [.19, .50], b: [.243, .50], d: [0, 1] }, { id: 'kick', a: [-.24, .20], b: [-.19, .20], d: [0, -1] });
  const ins = g.ins = [];
  g.lanes.forEach((l, i) => ins.push(['lane' + i, 'disc', l.x, .9, .0125, 0, [1, .72, .2], l.l]));
  g.targets.forEach((t, i) => ins.push(['tgt' + i, 'disc', -.195, t.y, .0075, 0, [1, .25, .2]]));
  ins.push(['chest', 'disc', -.15, .62, .026, 0, [1, .6, .15]]);
  for (let i = 0; i < 5; i++) ins.push(['cann' + i, 'tri', .095 + i * .02, .505, .0085, 0, [1, .35, .15]]);
  for (let i = 0; i < 8; i++) { const a = (90 - i * 45) * Math.PI / 180; ins.push(['wh' + i, 'disc', .02 + .052 * Math.cos(a), .46 + .052 * Math.sin(a), .0085, 0, i % 2 ? [.3, .9, .8] : [1, .8, .3]]); }
  ins.push(['fleet', 'star', .02, .46, .022, 0, [.6, 1, .85], 'FLEET']);
  ins.push(['kick', 'disc', -.219, .33, .009, 0, [.3, 1, .5], 'K']);
  ['2X', '3X', '4X', '5X'].forEach((c, i) => ins.push(['mult' + i, 'disc', -.048 + i * .032, .345, .0115, 0, [1, .8, .25], c]));
  ins.push(['storm', 'oval', .005, .285, .016, 0, [.4, .7, 1], 'STORM']);
  ins.push(['again', 'oval', 0, .185, .02, 0, [1, .25, .2], 'AGAIN']);
  ins.push(['orbR', 'arrow', .158, .44, .013, -28, [.55, 1, .4]], ['spin', 'arrow', .2165, .515, .011, 0, [1, .85, .3]]);
  g.side.forEach((l, i) => ins.push(['side' + i, 'arrow', l.x, .235, .009, 180, l.k === 'out' ? [1, .3, .2] : [1, .85, .3]]));
  return g;
})();
const rules = A => {
  const AW = [['10,000', () => A.add(10000)], ['Kickback', r => { r.kick = true; }], ['25,000', () => A.add(25000)], ['Bonus +1X', () => A.mult(A.S.mult + 1)], ['Ball save', () => A.save(20)], ['Cannon +2', r => { r.cann = Math.min(5, r.cann + 2); if (r.cann >= 5) r.bs = true; }], ['50,000', () => A.add(50000)], ['Mystery', () => A.add(5000 * (1 + (R() * 15 | 0)))]];
  const check = r => { if (!r.fleet && !r.fleetOn && r.bsDone && r.spins >= 3) { r.fleet = true; A.say('Ghost Fleet is lit', 1600, true); A.chime([7, 9, 12, 14]); } };
  const endFleet = r => { r.fleetOn = 0; r.bsDone = false; r.spins = 0; A.say('The fleet sails on', 1800, true); };
  function spin(r) {
    r.wheel = false; r.spinT = 2.2; const n = R() * 8 | 0; A.chime([0, 2, 4, 7, 9, 12, 14, 16], .03, .25);
    A.later(2.2, () => { r.spinT = 0; r.last = n; AW[n][1](r); A.say(AW[n][0], 1500, true); A.chime([9, 12, 16]); r.spins++; check(r); });
  }
  return {
    fresh: () => ({ cann: 0, bs: false, bsDone: false, spins: 0, fleet: false, fleetOn: 0, kick: true, wheel: false, last: -1, spinT: 0 }),
    ball(r) { Object.assign(r, { lanes: [false, false, false, false], skill: R() * 4 | 0, spinT: 0, fleetOn: 0 }); },
    on(k, i, b) {
      const r = A.rs, S = A.S;
      if (r.fleetOn && (k === 'bumper' || k === 'sling' || k === 'target' || k === 'line')) A.add(5000);
      if (k === 'target') { S.T.up[i] = false; A.add(750, 1000); A.F('tgt' + i); A.chime([7 + i]); if (S.T.up.every(u => !u)) { r.wheel = true; r.kick = true; A.add(5000); A.say('Treasure lit · kickback lit', 1500, true); A.chime([5, 9, 12]); A.later(1, A.up); } }
      else if (k === 'captive') {
        A.F('cann' + Math.min(4, r.cann)); A.add(2500, 1000); A.gi(.6); A.shake(.35);
        if (r.fleetOn) { A.add(50000); A.say('Cannonade · 50,000', 1200, true); }
        else if (S.multi) { A.add(25000); A.say('Jackpot', 1300, true); A.chime([9, 12, 14, 16]); }
        else if (r.cann < 5) { r.cann = Math.min(5, r.cann + 2); if (r.cann >= 5) { r.bs = true; A.say('Broadside ready · sink the chest', 1600, true); A.chime([5, 9, 12, 16]); } else A.say(`Cannon ${r.cann} of 5`, 800); }
      }
      else if (k === 'hole') {
        A.F('chest');
        if (r.fleetOn) { A.add(50000); A.say('Plunder · 50,000', 1200, true); return .8; }
        if (S.multi) { A.add(10000); A.chime([9, 12]); return .8; }
        if (r.fleet) { r.fleet = false; r.fleetOn = 30; A.say('GHOST FLEET', 2200, true); A.chime([0, 4, 7, 9, 12, 14, 16], .06, .09); A.multi(3, 0); return 1.5; }
        if (r.bs) { r.bs = false; r.bsDone = true; r.cann = 0; A.say('BROADSIDE · multiball', 2000, true); A.chime([5, 9, 12, 16]); A.multi(2, 0); check(r); return 1.5; }
        if (r.wheel) { A.add(5000); A.say('Spin the wheel', 1400, true); spin(r); return 2.5; }
        A.add(3000, 500); A.chime([0, 4]); return 1;
      }
      else if (k === 'line') {
        if (i.startsWith('lane')) {
          const n = +i[4]; if (r.skill === n && !b.lane) { A.add(10000); A.say('Skill shot', 1300, true); A.chime([7, 9, 12]); }
          b.lane = true; r.skill = -1; if (!r.lanes[n]) { r.lanes[n] = true; A.add(500, 1000); } else A.add(100); A.F(i, .8); A.chime([8 + n]);
          if (r.lanes.every(x => x)) { A.add(25000 * S.mult); r.wheel = true; A.say('G · O · L · D · treasure lit', 1600, true); A.chime([5, 7, 9, 12]); A.later(1.2, () => { r.lanes = [false, false, false, false]; }); }
        } else if (i === 'kick' && r.kick && !S.tilted) { r.kick = false; b.vy = 3.3; b.vx = .05; A.F('kick'); A.say('Kickback', 1000, true); A.chime([2, 7]); A.shake(.4); }
        else if (i === 'orbR') { A.add(2000, 1000); A.F('orbR'); A.chime([9]); }
      }
      else if (k === 'multiend' && r.fleetOn) endFleet(r);
    },
    drop() { A.rs.wheel = true; },
    flip(i) { const l = A.rs.lanes; if (!l.every(x => x) && l.some(x => x)) A.rs.lanes = i ? [l[3], l[0], l[1], l[2]] : [l[1], l[2], l[3], l[0]]; },
    tick(dt) { const r = A.rs; if (r.spinT > 0) r.spinT = Math.max(0, r.spinT - dt); if (r.fleetOn > 0 && (r.fleetOn -= dt) <= 0) endFleet(r); },
    lv(id, k) {
      const r = A.rs, S = A.S, n = +id.replace(/\D/g, ''), bl = A.blink;
      if (r.fleetOn) return bl(4, (id.length * 7 + n) * .13);
      if (id.startsWith('lane')) return r.lanes[n] ? 1 : r.skill === n ? bl(4) : 0;
      if (id.startsWith('tgt')) return S.T.up[n] ? 0 : 1;
      if (id.startsWith('cann')) return r.bs ? bl(3) : n < r.cann ? 1 : 0;
      if (id.startsWith('wh')) { if (r.spinT > 0) { const p = Math.floor((2.2 - r.spinT) * (14 - 5 * (2.2 - r.spinT))) % 8; return n === p ? 1 : 0; } return r.wheel ? bl(1.5, n / 8) * .8 : n === r.last ? .6 : 0; }
      if (id === 'chest') return S.multi ? bl(5) : r.fleet ? bl(3) : r.bs ? bl(4) : r.wheel ? bl(1.5) : k * .5;
      if (id === 'fleet') return r.fleet ? bl(2) : r.bsDone ? .35 : 0;
      if (id === 'kick') return r.kick ? 1 : 0;
      if (id === 'storm') return S.dropT > 0 ? (S.dropT < 3 ? bl(6) : 1) : k * .35;
      if (id.startsWith('mult')) return S.mult >= n + 2 ? 1 : 0;
      if (id === 'again') return S.save > 0 ? (S.save < 2.5 ? bl(5) : 1) : 0;
      if (id === 'orbR') return bl(.8) * .55;
    }
  };
};
PB.add({ id: 'cove', name: 'Corsair Cove', blurb: 'A cannon lane, a wheel of fortune, a kickback and the Ghost Fleet', geo, pic: 'pinball-cove', drop: 'STORM · double points', rules });
})();
