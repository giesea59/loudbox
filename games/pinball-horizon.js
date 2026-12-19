'use strict';
/* Event Horizon: the deep-space machine for games/pinball.js. A shield of three drop targets guards a black hole; knock the shield
   down to light a lock, sink the ball to lock it; three locks start SUPERNOVA, three-ball multiball. Orbit loops round the top, a warp
   ramp on the right, three star lanes. Supernova played, six warps and five loops light BIG BANG at the black hole: the finale.
   A drop in the song starts GRAVITY SURGE. Pictures: games/pinball-horizon-*.jpg (loudbox-2/games3d/pinball2.py horizon). */
(() => {
const PB = typeof Pinball !== 'undefined' ? Pinball : require('./pinball.js'), { frame, topLanes } = PB, R = Math.random;
const geo = (() => {
  const g = frame([-1, 1]); topLanes(g, [-.06, .02, .10], .92, '   ');
  /* the warp ramp's mouth, its right wall the orbit guide */
  g.W.push({ k: 'guide', p: [[.125, .585], [.125, .668], [.1575, .705], [.19, .705]] }); g.posts.push({ x: .125, y: .585, r: .006, k: 'post' });
  g.bumpers = [[-.125, .80], [-.04, .80], [-.0825, .72]].map(([x, y]) => ({ x, y, r: .026 }));
  /* the shield: three drop targets in a row, facing down the table, the black hole behind them */
  g.targets = [-.04, .005, .05].map(x => ({ a: [x - .017, .545], b: [x + .017, .545], y: .545, x, n: [0, -1] }));
  g.holes = [{ x: .005, y: .625, r: .016, v: 1.8, out: { vx: -.75, vy: .85 } }];
  g.spinner = { a: [-.24, .58], b: [-.19, .58] };
  g.ramp = { x0: .125, x1: .19, y: .60, path: [[.1575, .60, .006], [.1575, .70, .035], [.16, .79, .062], [.175, .85, .075], [.205, .868, .075], [.226, .83, .07], [.228, .70, .062], [.226, .55, .052], [.222, .42, .042], [.212, .33, .03], [.182, .29, .012]], out: { x: .180, y: .285, vx: -.12, vy: -.55 } };
  g.ramps = [g.ramp];
  g.lines.push({ id: 'spin', a: [-.24, .58], b: [-.19, .58], spin: true }, { id: 'orbL', a: [-.24, .62], b: [-.19, .62] }, { id: 'orbR', a: [.19, .62], b: [.243, .62] }, { id: 'ramp0', a: [.131, .60], b: [.184, .60], d: [0, 1], ramp: 0, min: .85 });
  const ins = g.ins = [];
  g.lanes.forEach((l, i) => ins.push(['lane' + i, 'star', l.x, .9, .013, 0, [.55, .8, 1]]));
  g.targets.forEach((t, i) => ins.push(['tgt' + i, 'disc', t.x, .515, .0075, 0, [1, .5, .2]]));
  [-.035, .005, .045].forEach((x, i) => ins.push(['lock' + i, 'disc', x, .44, .012, 0, [.75, .4, 1], String(i + 1)]));
  ins.push(['bh', 'disc', .005, .625, .03, 0, [.6, .3, 1]]);
  ins.push(['bang', 'star', .005, .385, .022, 0, [1, .85, .3], 'BIG BANG']);
  ['2X', '3X', '4X', '5X'].forEach((c, i) => ins.push(['mult' + i, 'disc', -.048 + i * .032, .33, .0115, 0, [.4, .9, 1], c]));
  [.522, .548, .574].forEach((y, i) => ins.push(['warp' + i, 'arrow', .1575, y, .014, 0, [.3, 1, .75]]));
  ins.push(['orbL', 'arrow', -.158, .44, .013, 28, [1, .55, .9]], ['orbR', 'arrow', .158, .44, .013, -28, [1, .55, .9]], ['spin', 'arrow', -.215, .515, .011, 0, [1, .85, .3]]);
  ins.push(['surge', 'oval', .005, .27, .016, 0, [1, .3, .6], 'SURGE']);
  ins.push(['again', 'oval', 0, .185, .02, 0, [1, .25, .2], 'AGAIN']);
  g.side.forEach((l, i) => ins.push(['side' + i, 'arrow', l.x, .235, .009, 180, l.k === 'out' ? [1, .3, .2] : [.4, .9, 1]]));
  return g;
})();
const rules = A => {
  const check = r => { if (!r.bang && !r.bangOn && r.nova && r.warpsTot >= 6 && r.loops >= 5) { r.bang = true; A.say('Big Bang is lit', 1600, true); A.chime([7, 9, 12, 14]); } };
  function loop(r, side) { r.loops++; A.add(3000 * Math.min(r.loops, 10), 1000); A.F('orb' + side); A.say(`Orbit ${r.loops}`, 900); A.chime([9, 12].concat(r.loops > 4 ? [14] : [])); check(r); }
  return {
    fresh: () => ({ locks: 0, lockLit: false, loops: 0, warpsTot: 0, nova: false, bang: false, bangOn: 0 }),
    ball(r) { Object.assign(r, { lanes: [false, false, false], skill: R() * 3 | 0, warps: 0, lockLit: false, bang: r.bang, bangOn: 0 }); },
    on(k, i, b) {
      const r = A.rs, S = A.S;
      if (r.bangOn && (k === 'bumper' || k === 'sling' || k === 'target' || k === 'line')) A.add(5000);
      if (k === 'target') { S.T.up[i] = false; A.add(750, 1000); A.F('tgt' + i); A.chime([7 + i]); if (S.T.up.every(u => !u) && !r.lockLit) { r.lockLit = true; A.add(5000); A.say('Shield down · lock is lit', 1500, true); A.chime([5, 9, 12]); } }
      else if (k === 'hole') {
        A.F('bh');
        if (r.bangOn) { A.add(50000); A.say('Singularity · 50,000', 1200, true); A.chime([12, 14, 16]); return .8; }
        if (S.multi) { A.add(30000); A.say('Jackpot', 1300, true); A.chime([9, 12, 14, 16]); return .8; }
        if (r.bang) { r.bang = false; r.bangOn = 30; A.say('BIG BANG', 2200, true); A.chime([0, 4, 7, 9, 12, 14, 16], .06, .09); A.multi(2, 0); return 1.4; }
        if (r.lockLit) {
          r.lockLit = false; r.locks++; A.up(); A.add(10000, 2000);
          if (r.locks < 3) { A.say(`Ball ${r.locks} locked`, 1500, true); A.chime([2, 5, 9].slice(0, r.locks + 1)); return 'lock'; }
          r.locks = 0; r.nova = true; A.say('SUPERNOVA · multiball', 2000, true); A.chime([5, 9, 12, 16]); A.multi(2, 0); check(r); return 1.6;
        }
        A.add(5000 + 1000 * r.loops, 500); A.chime([0, 4]); return 1;
      }
      else if (k === 'line') {
        if (i.startsWith('lane')) {
          const n = +i[4]; if (r.skill === n && !b.lane) { A.add(10000); A.say('Skill shot', 1300, true); A.chime([7, 9, 12]); }
          b.lane = true; r.skill = -1; if (!r.lanes[n]) { r.lanes[n] = true; A.add(500, 1000); } else A.add(100); A.F(i, .8); A.chime([8 + n]);
          if (r.lanes.every(x => x)) { A.mult(A.S.mult + 1); A.add(10000); A.later(1.2, () => { r.lanes = [false, false, false]; }); }
        } else if (i === 'orbL' || i === 'orbR') {
          const s = i === 'orbL' ? 'L' : 'R'; A.add(500, 500);
          if (b.vy > 0) b.orb = [s, A.time]; else if (b.orb && b.orb[0] !== s && A.time - b.orb[1] < 3) { b.orb = null; loop(r, s); }
        }
      }
      else if (k === 'ramp') {
        r.warps++; r.warpsTot++; A.F('warp' + Math.min(2, r.warps - 1)); A.add(2500, 2000);
        if (S.multi) { A.add(15000); A.say('Super jackpot', 1300, true); A.chime([12, 14, 16]); }
        else if (r.warps >= 3) { r.warps = 0; A.say('Warp speed', 1300, true); A.mult(S.mult + 1); A.chime([7, 9, 12, 14]); } else { A.say(`Warp ${r.warps} of 3`, 900); A.chime([5, 7, 9].slice(0, r.warps)); }
        check(r);
      }
      else if (k === 'multiend' && r.bangOn) { r.bangOn = 0; r.nova = false; r.warpsTot = 0; r.loops = 0; A.say('Big Bang complete', 1800, true); }
    },
    flip(i) { const l = A.rs.lanes; if (!l.every(x => x) && l.some(x => x)) A.rs.lanes = i ? [l[2], l[0], l[1]] : [l[1], l[2], l[0]]; },
    tick(dt) { const r = A.rs; if (r.bangOn > 0 && (r.bangOn -= dt) <= 0) { r.bangOn = 0; r.nova = false; r.warpsTot = 0; r.loops = 0; A.say('Big Bang complete', 1800, true); } },
    lv(id, k) {
      const r = A.rs, S = A.S, n = +id.replace(/\D/g, ''), bl = A.blink;
      if (r.bangOn) return bl(4, (id.length * 7 + n) * .13);
      if (id.startsWith('lane')) return r.lanes[n] ? 1 : r.skill === n ? bl(4) : 0;
      if (id.startsWith('tgt')) return S.T.up[n] ? 0 : r.lockLit ? bl(3) : 1;
      if (id.startsWith('lock')) return n < r.locks ? 1 : n === r.locks && r.lockLit ? bl(3) : 0;
      if (id === 'bh') return S.multi ? bl(5) : r.bang ? bl(3) : r.lockLit ? bl(1.5) : k * .5;
      if (id === 'bang') return r.bang ? bl(2) : r.nova ? .35 : 0;
      if (id.startsWith('warp')) return S.multi ? bl(5, n * .33) : n < r.warps ? 1 : n === r.warps ? bl(1.5) * .9 : 0;
      if (id === 'surge') return S.dropT > 0 ? (S.dropT < 3 ? bl(6) : 1) : k * .35;
      if (id.startsWith('mult')) return S.mult >= n + 2 ? 1 : 0;
      if (id === 'again') return S.save > 0 ? (S.save < 2.5 ? bl(5) : 1) : 0;
      if (id === 'orbL' || id === 'orbR') return bl(.8, id === 'orbR' ? .5 : 0) * .55;
    }
  };
};
PB.add({ id: 'horizon', name: 'Event Horizon', blurb: 'A black hole behind a shield, orbit loops, lock three for Supernova', geo, pic: 'pinball-horizon', drop: 'GRAVITY SURGE · double points', rules });
})();
