/* studio/auto.js: the director: it takes a project and gives another one, made of ordinary clips. The films that lie on the timeline are cut to the song: as the song goes (long
   pictures where it's quiet, quick ones where it's loud, faster and faster towards a drop, and always a new one on the drop itself), or simply on every beat or bar. */
import * as M from './model.js';
import { ask, el, I, seg, check, long } from './ui.js';
const S = M.TICK, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dice = seed => { let z = seed * 2654435761 >>> 0; return () => { z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const nearest = (a, t) => { let k = 0; for (let i = 1; i < a.length; i++) if (Math.abs(a[i] - t) < Math.abs(a[k] - t)) k = i; return k; };

/* ---------- what the song does ---------- */
// how strong the song is from a to b (seconds of the song): its loudness and its bass, by the ear's measure (twice as strong is one step)
function strength(map, a, b) { let s = 0, n = 0; for (let i = Math.max(0, Math.round(a / map.hopS)), z = Math.min(map.loud.length, Math.max(i + 1, Math.round(b / map.hopS))); i < z; i++) { s += .6 * map.loud[i] + .4 * map.bassLv[i]; n++; } return n ? Math.log2(1 + 24 * s / n) / 4.65 : 0; }
/* The same as 0 (as quiet as this song gets) to 1 (as loud as it gets), measured on its own bars: a soft song has its loud parts, too. A song that's the same all the way
   through is lively everywhere: there'd only be noise to go by. */
function scale(map) { const l = map.bars.map((t, i) => strength(map, t, map.bars[i + 1] ?? t + 2)).sort((x, y) => x - y), lo = l[Math.floor(l.length * .08)] ?? 0, hi = l[Math.floor(l.length * .92)] ?? 1; return hi - lo < .12 ? () => .7 : (a, b) => Math.max(0, Math.min(1, (strength(map, a, b) - lo) / (hi - lo))); }
/* How long the pictures stand, in beats, over two bars, from quiet to loud. All of a kind go together: which one it is is a matter of taste, and another version takes another one. */
const RHYTHMS = [[[8]], [[4, 4]], [[4, 2, 2], [2, 2, 4], [4, 4]], [[2, 2, 2, 2], [2, 2, 2, 1, 1], [2, 1, 1, 2, 2]], [[1, 1, 2, 1, 1, 2], [2, 1, 1, 2, 1, 1], [1, 1, 1, 1, 2, 2], [2, 1, 1, 1, 1, 2]]], STEPS = [.15, .35, .6, .85], RISE = [1, 1, 1, 1, 2, 2], LAND = [[2, 1, 1, 2, 1, 1], [2, 2, 1, 1, 1, 1]], LEAST = .3, MOST = 6;
/* The moments (seconds of the song, between a and b) where a new picture comes when the cuts go as the song goes. They all lie on beats, and every drop is one of them. */
export function follow(map, a, b, version = 0) {
  const B = map.beats, R = dice(1 + version * 7919 + Math.round(B.length * 31 + (B[0] || 0) * 1000)), any = l => l[Math.floor(R() * l.length)], how = scale(map), out = []; const i0 = B.findIndex(t => t >= a - .02), first = i0 < 0 ? B.length : i0; let z = first; while (z < B.length && B[z] < b - .02) z++;
  // from drop to drop. The first stretch begins with a bar, so that the pairs of bars are the song's own
  const drops = [...new Set([...map.drops].filter(t => t > a + .02 && t < b - .02).map(t => nearest(B, t)))].filter(i => i > first && i < z).sort((x, y) => x - y), bar = B.findIndex((t, i) => i >= first && map.bars.some(x => Math.abs(x - t) < .02)), ends = [...drops, z]; let i = bar >= first && bar < (ends[0] ?? z) ? bar : first, last = null, lastOf = -1; if (i > first && B[i] - a > 1) out.push(B[i]);
  for (const e of ends) {
    const drop = drops.includes(e); let landed = drops.includes(i), run = 0; if (landed || i === bar) out.push(B[i]);
    while (i < e) {
      const n = Math.min(8, e - i), per = (B[Math.min(B.length - 1, i + n)] - B[i]) / Math.max(1, Math.min(B.length - 1, i + n) - i) || .5; let beats;
      if (drop && e - i <= 8) { beats = []; let left = n; for (const x of RISE) { if (left <= 0) break; beats.unshift(Math.min(x, left)); left -= x; } }   // towards a drop: faster and faster
      else { const lv = how(B[i], B[i] + n * per); let k = STEPS.filter(x => lv >= x).length; if (k === 4 && run++ > 1 && run % 2 === 0) k = 3; /* (a long loud part breathes now and then) */ beats = landed && k > 2 ? any(LAND) : k === lastOf && R() < .6 ? last : any(RHYTHMS[k]); lastOf = k; last = beats; if (beats[0] * per > MOST) beats = [4, 4]; }
      let at = i; for (const x of beats) { at += x; if (at >= i + n) break; out.push(B[at]); } i += n; landed = false; if (i < e || drop) out.push(B[i] ?? b);
    }
  }
  // no picture so short that it only flickers (a drop keeps its place, the one before it gives way), and none that stands forever where a song has no beat
  const top = new Set(drops.map(d => B[d])), l = []; for (const t of [...new Set(out)].filter(t => t > a + LEAST && t < b - LEAST).sort((x, y) => x - y)) { while (l.length && t - l[l.length - 1] < LEAST && top.has(t)) l.pop(); if (!l.length || t - l[l.length - 1] >= LEAST) l.push(t); }
  const all = [a, ...l, b], more = []; for (let k = 1; k < all.length; k++) { const d = all[k] - all[k - 1], n = d > 1.5 * MOST ? Math.ceil(d / MOST) : 1; for (let q = 1; q < n; q++) more.push(all[k - 1] + d * q / n); } return [...l, ...more].sort((x, y) => x - y);
}
/* The strongest `secs` seconds of the song between a and b, beginning with a bar: with a drop about a third in if there is one, else where it's loudest. null: it isn't longer than that */
export function best(map, a, b, secs) {
  if (b - a < secs + 1) return null; const how = scale(map); let top = null; for (const t of map.bars) { if (t < a - .02 || t + secs > b + .02) continue; const d = [...map.drops].map(x => (x - t) / secs).filter(k => k > .12 && k < .7).map(k => 1.5 - 2 * Math.abs(k - .35)), v = Math.max(0, ...d) + strength(map, t, t + secs) + .1 * how(t, t + secs); if (!top || v > top.v + 1e-6) top = { t, v }; } return top && top.t;
}

/* ---------- cutting ---------- */
/* o: { song: the song's clip, map: its beats, every: 'song' as it goes | 'beat' | 'bar' | 'bars', secs: how long, 0 as long as the song, part: 'best' the strongest part of the song
   instead of its beginning, version: 0, 1, 2 … other cuts and another order, quiet: only the song is heard }. Films are taken in turn; each time a film comes again, it's further on,
   so that all of it is seen from its beginning to its end. */
export function toBeat(p, o) {
  const films = Object.values(p.clips).filter(c => M.kindOf(c) === 'video' && !M.locked(p, c.id)).sort((a, b) => a.at - b.at); let c = o.song; if (!films.length || !c) return p;
  const f = M.frame(p), sp = c.speed || 1, R = o.version ? dice(o.version * 101 + 7) : null;
  if (o.part === 'best' && o.secs && !M.locked(p, c.id)) { const t = best(o.map, c.from / S, (c.from + M.used(c)) / S, o.secs * sp); if (t !== null) { const x = Math.round(c.at + (t * S - c.from) / sp), at = c.at; if (x > at) { p = M.put1(M.trim(p, c.id, 'a', x), [c.id], { at }); if (!c.fi) p = M.fades(p, c.id, Math.round(S / 5)); c = p.clips[c.id]; } } }
  const T = s => c.at + (s * S - c.from) / sp, U = t => (c.from + (t - c.at) * sp) / S; let end = Math.min(M.stop(c), o.secs ? c.at + o.secs * S : Infinity);
  if (o.every === 'song' && o.secs && end < M.stop(c)) { const bar = [...o.map.bars].filter(b => T(b) <= end + f / 2).pop(); if (bar !== undefined && end - T(bar) < 2.6 * S && T(bar) > c.at + 4 * S) end = T(bar); }   // (it ends with a bar)
  const src = o.every === 'song' ? follow(o.map, U(c.at), U(end), o.version) : o.every === 'beat' ? o.map.beats : o.every === 'bars' ? o.map.bars.filter((_, i) => i % 2 === 0) : o.map.bars, cuts = [M.fit(p, c.at)]; for (const b of src) { const t = M.fit(p, T(b)); if (t >= cuts[cuts.length - 1] + 6 * f && t < end - 6 * f) cuts.push(t); } cuts.push(M.fit(p, end)); if (cuts.length < 2) return p;
  // the parts of films there are: several clips of the same film count one after the other
  // (scraps under a sixth of a second would only flicker: they stay out, and where there's nothing else they run on in their film)
  const tiny = x => x.kind !== 'picture' && x.len < S / 6, all = films.every(tiny), pool = films.filter(x => all || !tiny(x)).map(x => all && x.back ? { ...x, from: 0 } : x).map(x => ({ x, left: x.kind === 'picture' ? Infinity : all ? p.media[x.media].dur - x.from : M.used(x), n: 0 })), n = cuts.length - 1, can = a => a.x.kind === 'picture' ? Infinity : Math.floor(a.left / (a.x.speed || 1)); let q = M.remove(p, films.map(x => x.id), false), tr = p.tracks.filter(t => t.kind === 'video' && !t.lock).pop()?.id; if (!tr) [q, tr] = M.addTrack(q, 'video');
  if (R) for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }   // (another version: another order)
  /* Whose turn is it? The next one that's long enough for the place: one that's too short would leave a hole. Is none long enough, several share the place, one after the
     other. First all turns are given out, so that each film knows in how many steps it has to come to its end. */
  const plan = []; let turn = 0; const next = want => { for (let j = 0; j < pool.length; j++) { const a = pool[(turn + j) % pool.length]; if (can(a) >= want) { turn = (turn + j + 1) % pool.length; return a; } } return null; };
  for (let i = 0; i < n; i++) { let at = cuts[i]; while (at < cuts[i + 1]) { const rest = cuts[i + 1] - at; let a = next(rest), len = rest; if (!a) { a = pool[turn % pool.length]; turn = (turn + 1) % pool.length; len = Math.min(rest, M.whole(p, can(a))); if (rest - len < f) len = rest; } const u = Math.round(len * (a.x.speed || 1)); plan.push([a, at, len, u]); a.turns = (a.turns || 0) + 1; a.all = (a.all || 0) + u; at += len; } }
  /* Where in its film each one begins: after what was seen of it already, with what stays unseen shared out between them. A film that's shorter than the time it has to fill
     goes back a little each time instead. */
  for (const [a, at, len, u] of plan) { const pic = a.x.kind === 'picture', spare = a.left - a.all, step = pic ? 0 : spare >= 0 ? a.n + spare * ((a.k || 0) + (R ? R() : 0)) / a.turns : a.all > u ? a.n * (a.left - u) / (a.all - u) : 0; a.n += u; a.k = (a.k || 0) + 1; [q] = M.add(q, { ...a.x, id: '', group: null, track: tr, at, len, from: pic ? 0 : a.x.from + clamp(Math.floor(step), 0, a.left - u), fi: 0, fo: 0, ...(o.quiet && !pic ? { mute: true } : {}) }, 'over'); }
  o.out?.push(...films.filter(x => !pool.some(a => a.x.id === x.id && a.turns)));
  // the song goes out with the last picture
  if (o.secs && M.stop(c) > end + f && !M.locked(p, c.id)) { q = M.trim(q, c.id, 'b', cuts[n]); q = M.fades(q, c.id, undefined, Math.min(1.5 * S, (cuts[n] - c.at) / 4)); } return q;
}
/* The window. It can be opened again as long as nothing was changed since: then the same films are cut once more, by other rules or as another version, and not the pieces
   that the first time left of them. (E.cutOnce: { before, after, how, version }) */
const again = E => { const x = E.cutOnce, p = E.p; return x && p.clips === x.after.clips && p.tracks === x.after.tracks && p.joins === x.after.joins && Object.values(x.before.media).every(m => p.media[m.id]?.dur === m.dur) ? { ...p, clips: x.before.clips, joins: x.before.joins, tracks: x.before.tracks } : null; };
export function autoOpen(E) {
  if (E.listening > 0) return E.toast('One moment: the song’s beats are still being found.'); const redo = again(E), p = redo || E.p, s0 = E.time.songs()[0], s = s0 && p.clips[s0[0].id] && [p.clips[s0[0].id], s0[1]], films = Object.values(p.clips).filter(c => M.kindOf(c) === 'video'), n = films.length; if (!n || !s) return E.toast(n ? 'Put a song on the timeline first: its beats are needed for it.' : 'Put your videos and a song on the timeline first.');
  const o = E.mine.auto ||= {}; if (!o.follows) Object.assign(o, { follows: true, every: 'song', secs: o.secs ?? 30, part: 'best', quiet: true }); const sp = s[0].speed || 1, rules = () => JSON.stringify([o.every, o.secs, o.secs ? o.part : '', o.quiet]), next = () => redo ? E.cutOnce.version + (E.cutOnce.how === rules() ? 1 : 0) : 0, whole = () => !o.secs || s[0].len < (o.secs + 1) * S || M.locked(p, s[0].id), cut = out => toBeat(p, { song: s[0], map: s[1], every: o.every, secs: o.secs, part: whole() ? 'start' : o.part, quiet: o.quiet, version: next(), out });
  ask(E.root, 'Cut to the beat', (box, shut) => {
    box.classList.add('st-out'); box.append(el(`<p class="say">Your ${n === 1 ? 'video is' : n + ' clips are'} cut on the beats of <b>${E.titleOf(s[0]).replace(/[<&]/g, '')}</b>. Every cut is a clip you can change afterwards.</p>`)); const row = (t, e) => { const r = el(`<div class="st-row"><span class="n">${t}</span></div>`); r.append(e); box.append(r); return r; }, set = (k, v) => { o[k] = v; E.bridge.keep(); show(); };
    row('A cut on', seg('A cut on', [['song', 'as the song goes'], ['beat', 'every beat'], ['bar', 'every bar'], ['bars', 'every 2 bars']], () => o.every, v => set('every', v))); row('How long', seg('How long', [[15, '15 s'], [30, '30 s'], [60, '1 min'], [0, 'The whole song']], () => o.secs, v => set('secs', +v)));
    const from = row('Which part', seg('Which part', [['best', s[1].drops.length ? 'Around the drop' : 'The strongest part'], ['start', 'From its beginning']], () => o.part, v => set('part', v))); if (films.some(c => p.media[c.media]?.sound)) box.append(check('Only the song is heard, not the videos', () => o.quiet, v => set('quiet', v)));
    const say = el('<p class="say" role="status"></p>'), b = el(`<div class="st-btns end"><button type="button" class="pill accent" autofocus>${I('auto')}<span></span></button></div>`); box.append(say, b);
    // what would come out, before anybody decides
    const show = () => { from.hidden = whole(); const q = cut([]), l = Object.values(q.clips).filter(c => M.kindOf(c) === 'video'), c = q.clips[s[0].id], d = [...s[1].drops].map(x => (c.at + (x * S - c.from) / sp) / S).find(t => t > 1 && t < M.end(q) / S - 1), tw = l.length ? Math.max(...l.map(M.stop)) / S : 0; say.textContent = `${l.length} ${l.length === 1 ? 'picture' : 'pictures'} in ${long(tw)}${o.every === 'song' ? ': long ones where the song is quiet, quick ones where it’s loud' + (d ? `, and a new one right on the drop at ${long(d).replace(' s', ' seconds')}` : '') : ''}.`; b.querySelector('span').textContent = redo && E.cutOnce.how === rules() ? 'Another version' : redo ? 'Cut it anew' : 'Cut it'; }; show();
    b.firstElementChild.onclick = () => { shut(); E.pick([]); const out = [], version = next(), q = cut(out); if (E.do(redo ? 'Another version' : 'Cut to the beat', () => q)) { E.cutOnce = { before: p, after: E.p, how: rules(), version }; E.mine.knows = true; E.seek(0); E.view.own = false; E.time.whole(true); E.toast(out.length ? `Done. ${out.length === 1 ? 'One clip was' : out.length + ' clips were'} too short for it and stayed out. Ctrl+Z brings back what was there.` : 'Done. Not quite it? Cut to the beat again makes another version.'); } };
  });
}
