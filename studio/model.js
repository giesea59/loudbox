/* studio/model.js: a project of the editor as plain data, and everything that can be done to it.
   No page, no drawing, no clock in here: node can run it alone (studio/tests/model.mjs does, with thousands of random changes).

   Times are whole numbers of ticks, 240,000 to the second: a picture of 24, 25, 30, 50 and 60 a second and of the 1001 rates is a whole number
   of them, so nothing drifts however often it's moved. A project is never changed: every function takes one and gives a new one back that shares
   whatever stayed the same (or the very same one, if there was nothing to do). That's what makes undo free and endless.

   project { v, id, name, w, h, rate: [pictures, seconds], n: the last number given out, media: {id: …}, tracks: [top … bottom], clips: {id: …}, joins: {id: …}, marks: [] }
   media   { id, kind: 'video' | 'sound' | 'picture', src: {at: 'video' | 'song' | 'own', id}, name, dur, w, h, sound: has it sound, song: is it a song (then it has beats), sig }
   track   { id, kind: 'video' | 'text' | 'sound', name, lock, hide, mute, solo, vol, fx: [], auto: made by dropping something, goes when it's empty }
   clip    { id, track, kind: 'video' | 'picture' | 'text' | 'sound', media, at, len, from: where in the media it begins, speed, back, mute, fi, fo: fades of the sound, group, p: {knob: value}, fx: [{id, name, off, follow, p}], text: {…} }
   value   a number, or {k: [[t, number, curve], …]}: keyframes, t counted from the clip's beginning. curve is how it goes on from there to the next one:
           nothing = soft, 'line', 'hold', or [x1, y1, x2, y2] like in CSS
   join    { id, a, b: two clips that touch, kind, len, p }: a transition, half of it on each side of the cut */
export const TICK = 240000, V = 1;
export const ticks = s => Math.round(s * TICK), secs = t => t / TICK;
export const RATES = [[24, 1], [25, 1], [30, 1], [50, 1], [60, 1]], SHAPES = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350], '21:9': [2520, 1080] };
// what a clip has without being asked. x and y are parts of the picture's width and height away from the middle; scale 1 is as large as fits
export const BASE = { x: 0, y: 0, scale: 1, turn: 0, opacity: 1, vol: 1, cl: 0, ct: 0, cr: 0, cb: 0 };
export const LIMITS = { x: [-5, 5], y: [-5, 5], scale: [.01, 40], turn: [-36000, 36000], opacity: [0, 1], vol: [0, 4], cl: [0, .98], ct: [0, .98], cr: [0, .98], cb: [0, .98] };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, num = (v, d) => Number.isFinite(+v) ? +v : d;

/* ---------- looking ---------- */
export const frame = p => TICK * p.rate[1] / p.rate[0];                       // ticks a picture
export const fit = (p, t) => { const f = frame(p); return Math.round(Math.round(t / f) * f); };   // the nearest edge between two pictures
export const whole = (p, t) => { const f = frame(p); return Math.round(Math.max(1, Math.floor(t / f + .01)) * f); };   // as many whole pictures as fit into t
export const frameAt = (p, t) => Math.floor((t + .01) / frame(p));            // which picture is seen at t
const views = new WeakMap();
// everything that's asked all the time, worked out once a project: the clips of each track in order, the end, who touches whom
export function view(p) {
  let v = views.get(p); if (v) return v; const by = new Map(p.tracks.map(t => [t.id, []])); let end = 0;
  for (const id in p.clips) { const c = p.clips[id]; by.get(c.track)?.push(c); if (c.at + c.len > end) end = c.at + c.len; }
  for (const l of by.values()) l.sort((a, b) => a.at - b.at);
  const joinA = new Map(), joinB = new Map(); for (const id in p.joins) { const j = p.joins[id]; joinA.set(j.a, j); joinB.set(j.b, j); }
  views.set(p, v = { by, end, joinA, joinB, track: new Map(p.tracks.map((t, i) => [t.id, i])) }); return v;
}
export const on = (p, track) => view(p).by.get(track) || [], end = p => view(p).end;
export const track = (p, id) => p.tracks[view(p).track.get(id)], stop = c => c.at + c.len;
export const kindOf = c => c.kind === 'video' || c.kind === 'picture' ? 'video' : c.kind;   // which kind of track it lives on
// the clip of a track that lies at t (its end isn't part of it any more), or the last one that began before
export function at(p, tr, t) { const l = on(p, tr); let a = 0, b = l.length - 1, r = -1; while (a <= b) { const m = a + b >> 1; if (l[m].at <= t) { r = m; a = m + 1; } else b = m - 1; } return r >= 0 && t < stop(l[r]) ? l[r] : null; }
export const next = (p, c) => { const l = on(p, c.track); return l[l.indexOf(c) + 1] || null; }, prev = (p, c) => { const l = on(p, c.track); return l[l.indexOf(c) - 1] || null; };
export const free = (p, tr, a, b, but) => !on(p, tr).some(c => c.at < b && stop(c) > a && !(but && but.has(c.id)));
export const withGroups = (p, ids) => { const g = new Set(), out = new Set(ids); for (const id of ids) if (p.clips[id]?.group) g.add(p.clips[id].group); if (g.size) for (const id in p.clips) if (g.has(p.clips[id].group)) out.add(id); return [...out].filter(id => p.clips[id]); };
export const locked = (p, id) => !!track(p, p.clips[id]?.track)?.lock;
// how much of the media a clip uses up, and where in it one is, d ticks after the clip's beginning. Everybody asks here (picture, sound, little pictures):
// a speed that changes inside a clip only has to be taught to these two
export const used = c => c.media && c.kind !== 'picture' ? Math.round(c.len * (c.speed || 1)) : 0;
export const srcAt = (c, d) => c.back ? c.from + used(c) - d * (c.speed || 1) : c.from + d * (c.speed || 1);
const bounded = c => !!c.media && c.kind !== 'picture';
const mediaDur = (p, c) => bounded(c) ? p.media[c.media]?.dur ?? Infinity : Infinity;

/* ---------- values that move ---------- */
const BEZ = [.4, 0, .6, 1];
function bez(c, x) {   // like cubic-bezier() in CSS
  const f = (a, b, t) => ((1 - 3 * b + 3 * a) * t + 3 * b - 6 * a) * t * t + 3 * a * t; let lo = 0, hi = 1, t = x;
  for (let i = 0; i < 24; i++) { const v = f(c[0], c[2], t); if (Math.abs(v - x) < 1e-6) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; } return f(c[1], c[3], t);
}
export const ease = (c, x) => c === 'line' ? x : c === 'hold' ? 0 : bez(Array.isArray(c) ? c : BEZ, x);
export function value(v, d) {
  if (typeof v === 'number') return v; const k = v.k; if (!k.length) return 0; if (d <= k[0][0]) return k[0][1]; const z = k[k.length - 1]; if (d >= z[0]) return z[1];
  let a = 0, b = k.length - 1; while (b - a > 1) { const m = a + b >> 1; if (k[m][0] <= d) a = m; else b = m; } const [t0, v0, c] = k[a], [t1, v1] = k[a + 1]; return v0 + (v1 - v0) * ease(c, (d - t0) / (t1 - t0));
}
export const knob = (c, name, d) => { const v = c.p[name]; return v === undefined ? BASE[name] : value(v, d); };
export const moving = v => !!v && typeof v === 'object';
const shiftKeys = (v, d) => moving(v) ? { k: v.k.map(x => [x[0] - d, ...x.slice(1)]) } : v;
const shiftAll = (o, d) => { let same = true; const r = {}; for (const k in o) { r[k] = shiftKeys(o[k], d); if (r[k] !== o[k]) same = false; } return same ? o : r; };
const shifted = (c, d) => d ? { ...c, p: shiftAll(c.p, d), fx: c.fx.some(f => Object.values(f.p).some(moving)) ? c.fx.map(f => ({ ...f, p: shiftAll(f.p, d) })) : c.fx } : c;

/* ---------- making ---------- */
export function blank(o = {}) {
  const [w, h] = SHAPES[o.shape || '16:9']; return { v: V, id: o.id || '', name: o.name || 'New edit', w: o.w || w, h: o.h || h, rate: o.rate || [30, 1], n: 3, media: {}, tracks: [mkTrack('t1', 'text'), mkTrack('t2', 'video'), mkTrack('t3', 'sound')], clips: {}, joins: {}, marks: [] };
}
const mkTrack = (id, kind, x) => ({ id, kind, name: '', lock: false, hide: false, mute: false, solo: false, vol: 1, fx: [], ...x });
export const clipOf = o => ({ id: '', track: '', kind: 'video', media: null, at: 0, len: TICK, from: 0, speed: 1, back: false, mute: false, fi: 0, fo: 0, group: null, p: {}, fx: [], ...o });
// numbers are given out from the project itself, so the same steps always give the same project
const take = (p, letter) => { p.n++; return letter + p.n; };
const put = (p, list) => { const clips = { ...p.clips }; for (const c of list) clips[c.id] = c; return { ...p, clips }; };
const drop = (p, ids) => { const clips = { ...p.clips }; for (const id of ids) delete clips[id]; return { ...p, clips }; };

/* After every change: transitions whose clips don't touch any more go, ones that are too long for their clips get shorter, a group of one is none, and
   tracks that were only made because something was dropped there go when they're empty. */
export function tidy(p, keepTracks) {
  let joins = p.joins, clips = p.clips, tracks = p.tracks; const f = frame(p), own = (o, k) => o === p[k] ? { ...o } : o;
  const by = {}; for (const id in clips) { const g = clips[id].group; if (g) (by[g] ||= []).push(id); } for (const g in by) if (by[g].length < 2) { clips = own(clips, 'clips'); clips[by[g][0]] = { ...clips[by[g][0]], group: null }; }
  const seen = new Set(); for (const id in joins) {
    const j = joins[id], a = clips[j.a], b = clips[j.b]; if (!a || !b || a.track !== b.track || stop(a) !== b.at || seen.has(j.a)) { joins = own(joins, 'joins'); delete joins[id]; continue; } seen.add(j.a);
  }
  for (const id in joins) {   // a clip can carry a transition at each end: together they never take more than it has
    const j = joins[id], a = clips[j.a], b = clips[j.b], half = c => Math.floor(c.len / f / (Object.values(joins).some(x => x !== j && (x.a === c.id || x.b === c.id)) ? 2 : 1)) * f, most = 2 * Math.min(half(a), half(b));
    if (most < 2 * f) { joins = own(joins, 'joins'); delete joins[id]; continue; }
    const len = clamp(Math.round(j.len / f / 2) * 2 * f, 2 * f, most); if (len !== j.len) { joins = own(joins, 'joins'); joins[id] = { ...j, len }; }
  }
  if (!keepTracks) { const full = new Set(Object.values(clips).map(c => c.track)); const goes = t => t.auto && !full.has(t.id) && tracks.some(x => x !== t && x.kind === t.kind && (!x.auto || full.has(x.id))); if (tracks.some(goes)) tracks = tracks.filter(t => !goes(t)); }
  return joins === p.joins && clips === p.clips && tracks === p.tracks ? p : { ...p, joins, clips, tracks };
}

/* ---------- media ---------- */
export function addMedia(p, m) { const same = Object.values(p.media).find(x => x.src.at === m.src.at && x.src.id === m.src.id); if (same) return [p, same.id]; const q = { ...p }, id = take(q, 'm'); q.media = { ...p.media, [id]: { ...m, id } }; return [q, id]; }
export const setMedia = (p, id, o) => p.media[id] ? { ...p, media: { ...p.media, [id]: { ...p.media[id], ...o } } } : p;
/* A file that is another one now: what's known about it is taken over, and clips that would reach past its end show what there is. */
function within(p, c) {   // a clip as far as its film goes
  const most = mediaDur(p, c); if (c.from + used(c) <= most) return c; const n = { ...c }; if (used(c) > most) { const len = Math.floor(most / (c.speed || 1)); n.len = Math.max(1, Math.min(c.len, c.kind === 'sound' || len < frame(p) ? len : whole(p, len))); if (n.fi > n.len) n.fi = n.len; if (n.fi + n.fo > n.len) n.fo = n.len - n.fi; } n.from = Math.max(0, Math.min(c.from, most - used(n))); return n;
}
export function renew(p, id, o) {
  const m = p.media[id]; if (!m) return p; p = setMedia(p, id, o); if (m.kind === 'picture') return p; const l = []; for (const k in p.clips) { const c = p.clips[k], n = c.media === id ? within(p, c) : c; if (n !== c) l.push(n); }
  return l.length ? tidy(put(p, l), true) : p;
}
export function dropMedia(p, id) { const ids = Object.keys(p.clips).filter(c => p.clips[c].media === id), q = ids.length ? drop(p, ids) : { ...p }; q.media = { ...p.media }; delete q.media[id]; return tidy(q); }

/* ---------- tracks ---------- */
export function addTrack(p, kind, i, x) {   // pictures and words are above, sounds below
  const q = { ...p }, id = take(q, 't'), split = p.tracks.findIndex(t => t.kind === 'sound'), z = split < 0 ? p.tracks.length : split;
  i = kind === 'sound' ? clamp(i ?? p.tracks.length, z, p.tracks.length) : clamp(i ?? 0, 0, z); q.tracks = [...p.tracks.slice(0, i), mkTrack(id, kind, x), ...p.tracks.slice(i)]; return [q, id];
}
export const setTrack = (p, id, o) => ({ ...p, tracks: p.tracks.map(t => t.id === id ? { ...t, ...o } : t) });
export function dropTrack(p, id) { const t = track(p, id); if (!t || p.tracks.filter(x => x.kind === t.kind).length < 2) return p; const q = drop(p, on(p, id).map(c => c.id)); q.tracks = p.tracks.filter(x => x.id !== id); return tidy(q); }
export function moveTrack(p, id, i) { const t = track(p, id); if (!t) return p; const rest = p.tracks.filter(x => x !== t), z = rest.findIndex(x => x.kind === 'sound'), zz = z < 0 ? rest.length : z; i = t.kind === 'sound' ? clamp(i, zz, rest.length) : clamp(i, 0, zz); rest.splice(i, 0, t); return rest.every((x, k) => x === p.tracks[k]) ? p : { ...p, tracks: rest }; }

/* ---------- room on a track ---------- */
// a clip cut at t (between its ends): the left half keeps its number. Keyframes stay where they are in time
function halves(p, c, t) {
  const d = t - c.at, l = { ...c, len: d, fo: 0 }, r = { ...shifted(c, d), id: take(p, 'c'), at: t, len: c.len - d, fi: 0 };
  if (bounded(c)) { const u = used(c), x = Math.round(d * (c.speed || 1)); if (c.back) l.from = c.from + u - x; else r.from = c.from + x; }
  if (l.fi > l.len) l.fi = l.len; if (r.fo > r.len) r.fo = r.len; return [l, r];
}
const cutAt = (p, c, t) => { const q = { ...p }, [l, r] = halves(q, c, t), j = view(p).joinA.get(c.id); const o = put(q, [l, r]); if (j) o.joins = { ...p.joins, [j.id]: { ...j, a: r.id } }; return [o, l.id, r.id]; };
// from a to b nothing lies on this track any more (whatever did is cut off there)
export function carve(p, tr, a, b, but) {
  if (b <= a) return p; for (const c of on(p, tr)) {
    if (but && but.has(c.id) || c.at >= b || stop(c) <= a) continue;
    if (c.at >= a && stop(c) <= b) p = drop(p, [c.id]);
    else if (c.at < a && stop(c) > b) { const [q, , r] = cutAt(p, c, a); p = put(q, [headTo(p, q.clips[r], b)]); }
    else p = put(p, [c.at < a ? endTo(p, { ...c, fo: 0 }, a) : headTo(p, { ...c, fi: 0 }, b)]);
  } return p;
}
// a clip that begins later (or earlier) and keeps its end: what it shows at a time stays what it was
function headTo(p, c, t) { const d = t - c.at, n = { ...shifted(c, d), at: t, len: c.len - d }; if (bounded(c) && !c.back) n.from = clamp(c.from + Math.round(d * (c.speed || 1)), 0, Infinity); if (n.fo > n.len) n.fo = n.len; if (n.fi > n.len - n.fo) n.fi = n.len - n.fo; if (bounded(n) && !n.back) n.from = Math.min(n.from, Math.max(0, mediaDur(p, n) - used(n))); return n; }
// everything from t on moves over by d. A clip that lies across t is cut there
export function open(p, tr, t, d, but) {
  for (const c of on(p, tr)) if (!(but && but.has(c.id)) && c.at < t && stop(c) > t) { p = cutAt(p, c, t)[0]; break; }
  return put(p, on(p, tr).filter(c => c.at >= t && !(but && but.has(c.id))).map(c => ({ ...c, at: c.at + d })));
}
// closes [a, b) on a track, if nothing lies there
export const close = (p, tr, a, b) => b > a && free(p, tr, a, b) && !track(p, tr).lock ? tidy(put(p, on(p, tr).filter(c => c.at >= b).map(c => ({ ...c, at: c.at - (b - a) })))) : p;
export function gapAt(p, tr, t) { if (at(p, tr, t)) return null; const l = on(p, tr), n = l.find(c => c.at > t); if (!n) return null; const b = l[l.indexOf(n) - 1]; return [b ? stop(b) : 0, n.at]; }

/* ---------- clips ---------- */
// puts a new clip down. how: 'over' cuts away what lies there, 'push' moves the rest along, 'free' only if there's room
export function add(p, c, how = 'free') {
  c = clipOf(c); const t = track(p, c.track); if (!t || t.lock || t.kind !== kindOf(c)) return [p, null]; c = { ...c, at: Math.max(0, Math.round(c.at)), len: Math.round(c.len) }; if (!(c.len > 0)) return [p, null];
  if (bounded(c)) { const most = mediaDur(p, c); c.from = clamp(Math.round(c.from), 0, Math.max(0, most - 1)); if (c.from + used(c) > most) c.len = Math.floor((most - c.from) / (c.speed || 1)); if (!(c.len > 0)) return [p, null]; }
  if (how === 'free' && !free(p, c.track, c.at, stop(c))) return [p, null];
  let q = how === 'over' ? carve(p, c.track, c.at, stop(c)) : how === 'push' ? open(p, c.track, c.at, c.len) : p; q = { ...q }; c.id = take(q, 'c'); return [tidy(put(q, [c])), c.id];
}
/* Moves clips by d ticks and by k tracks (among the tracks of their kind). how: 'over', 'free' (null if there's no room), or 'push': they're taken out,
   the hole closes, and they go in at `to` between the others (that's how clips change places). */
export function move(p, ids, d, k = 0, how = 'over', to = null) {
  ids = withGroups(p, ids); if (!ids.length || ids.some(id => locked(p, id))) return how === 'free' ? null : p; const cs = ids.map(id => p.clips[id]).sort((a, b) => a.at - b.at), set = new Set(ids); d = Math.max(Math.round(d), -cs[0].at);
  const lane = c => { const l = p.tracks.filter(t => t.kind === kindOf(c)), i = l.findIndex(t => t.id === c.track) + k; return l[i]; };
  if (cs.some(c => !lane(c) || lane(c).lock)) return how === 'free' ? null : p; if (!d && !k && how !== 'push') return p;
  if (how === 'push') {   // (one track only)
    const src = cs[0].track, dst = lane(cs[0]).id; if (cs.some(c => c.track !== src)) return p; let q = p, len = 0, at0 = to; const off = [];
    for (const c of cs) { off.push(len); len += c.len; }
    for (const c of [...cs].reverse()) { q = drop(q, [c.id]); q = put(q, on(q, src).filter(x => x.at >= stop(c)).map(x => ({ ...x, at: x.at - c.len }))); if (src === dst && c.at < to) at0 -= Math.min(c.len, to - c.at); }
    q = open(q, dst, at0, len); return tidy(put(q, cs.map((c, i) => ({ ...c, track: dst, at: at0 + off[i] }))));
  }
  const moved = cs.map(c => ({ ...c, at: c.at + d, track: lane(c).id })); let q = drop(p, ids);
  for (const c of moved) { if (how === 'free' && !free(p, c.track, c.at, stop(c), set)) return null; if (how === 'over') q = carve(q, c.track, c.at, stop(c)); }
  return tidy(put(q, moved));
}
// how far an end of a clip can go: [earliest, latest]. ripple: the neighbors move along, so they're no limit
export function reach(p, id, side, ripple) {
  const c = p.clips[id], f = frame(p), sp = c.speed || 1, least = Math.min(c.len, Math.max(1, Math.round(f))), most = mediaDur(p, c);
  if (side === 'a') { const b = prev(p, c), room = !bounded(c) ? Infinity : c.back ? Math.floor((most - c.from - used(c)) / sp) : Math.floor(c.from / sp); return [Math.max(ripple ? -Infinity : b ? stop(b) : 0, c.at - room), stop(c) - least]; }
  const n = next(p, c), room = !bounded(c) ? Infinity : c.back ? Math.floor(c.from / sp) : Math.floor((most - c.from - used(c)) / sp); return [c.at + least, Math.min(ripple ? Infinity : n ? n.at : Infinity, stop(c) + room)];
}
function endTo(p, c, t) { const n = { ...c, len: t - c.at }; if (bounded(c)) { if (c.back) n.from = clamp(c.from + used(c) - used(n), 0, Infinity); else if (n.from + used(n) > mediaDur(p, n)) n.from = Math.max(0, mediaDur(p, n) - used(n)); } if (n.fi > n.len) n.fi = n.len; if (n.fo > n.len - n.fi) n.fo = n.len - n.fi; return n; }
// an end of a clip goes to t. ripple: what comes after follows, so no hole opens (the clip's own beginning then stays where it is)
export function trim(p, id, side, t, ripple) {
  const c = p.clips[id]; if (!c || locked(p, id)) return p; const [lo, hi] = reach(p, id, side, ripple); t = clamp(Math.round(t), lo, hi);
  if (side === 'a') { if (t === c.at) return p; const n = headTo(p, c, t); if (!ripple) return tidy(put(p, [n])); const d = t - c.at; return tidy(put(p, [{ ...n, at: c.at }, ...on(p, c.track).filter(x => x.at > c.at).map(x => ({ ...x, at: x.at - d }))])); }
  const d = t - stop(c); if (!d) return p; const n = endTo(p, c, t); return tidy(put(p, ripple ? [n, ...on(p, c.track).filter(x => x.at > c.at).map(x => ({ ...x, at: x.at + d }))] : [n]));
}
// the cut between two clips that touch goes to t: one gets longer by what the other loses
export function roll(p, a, b, t) {
  const x = p.clips[a], y = p.clips[b]; if (!x || !y || x.track !== y.track || stop(x) !== y.at || locked(p, a)) return p; const one = reach(p, a, 'b', true), two = reach(p, b, 'a', true); t = clamp(Math.round(t), Math.max(one[0], two[0]), Math.min(one[1], two[1]));
  return t === y.at ? p : tidy(put(p, [endTo(p, x, t), headTo(p, y, t)]));
}
// the clip stays where it is and shows an earlier (d < 0) or later part of its film
export function slip(p, id, d) { const c = p.clips[id]; if (!c || !bounded(c) || locked(p, id)) return p; const from = clamp(Math.round(c.from + d), 0, Math.max(0, mediaDur(p, c) - used(c))); return from === c.from ? p : put(p, [{ ...c, from }]); }
// the clip moves between its neighbors, which give way: the one before gets longer, the one after shorter
export function slide(p, id, d) {
  const c = p.clips[id]; if (!c || locked(p, id)) return p; const a = prev(p, c), b = next(p, c), ta = a && stop(a) === c.at, tb = b && b.at === stop(c); d = Math.round(d);
  if (ta) { const [lo, hi] = reach(p, a.id, 'b', true); d = clamp(d, lo - c.at, hi - c.at); } else d = Math.max(d, a ? stop(a) - c.at : -c.at);
  if (tb) { const [lo, hi] = reach(p, b.id, 'a', true); d = clamp(d, lo - b.at, hi - b.at); } else if (b) d = Math.min(d, b.at - stop(c)); if (!d) return p;
  return tidy(put(p, [{ ...c, at: c.at + d }, ...(ta ? [endTo(p, a, c.at + d)] : []), ...(tb ? [headTo(p, b, b.at + d)] : [])]));
}
// cuts clips at t. Without names: everything that lies there and isn't locked
export function split(p, t, ids) {
  t = Math.round(t); const l = (ids ? withGroups(p, ids).map(id => p.clips[id]) : Object.values(p.clips)).filter(c => c.at < t && stop(c) > t && !locked(p, c.id)); if (!l.length) return p; const groups = {};
  for (const c of l) { const [q, , r] = cutAt(p, c, t); p = q; if (c.group) { groups[c.group] ||= take(p, 'g'); p.clips[r] = { ...p.clips[r], group: groups[c.group] }; } } return tidy(p);
}
export function remove(p, ids, closing) {
  ids = withGroups(p, ids).filter(id => !locked(p, id)); if (!ids.length) return p; const cs = ids.map(id => p.clips[id]).sort((a, b) => b.at - a.at); let q = drop(p, ids);
  if (closing) for (const c of cs) q = put(q, on(q, c.track).filter(x => x.at >= stop(c)).map(x => ({ ...x, at: x.at - c.len }))); return tidy(q);
}
export function group(p, ids) { ids = withGroups(p, ids); if (ids.length < 2) return p; const q = { ...p }, g = take(q, 'g'); return put(q, ids.map(id => ({ ...p.clips[id], group: g }))); }
export const ungroup = (p, ids) => { ids = withGroups(p, ids).filter(id => p.clips[id].group); return ids.length ? put(p, ids.map(id => ({ ...p.clips[id], group: null }))) : p; };
// copying gives a small bundle of its own that later changes don't reach. Pasting keeps the tracks if they're there and free, else it makes new ones above
export function copy(p, ids) { const l = withGroups(p, ids).map(id => p.clips[id]).sort((a, b) => a.at - b.at); return l.length ? { at: l[0].at, len: Math.max(...l.map(stop)) - l[0].at, clips: l, media: Object.fromEntries(l.filter(c => c.media).map(c => [c.media, p.media[c.media]])), rows: Object.fromEntries(l.map(c => [c.id, view(p).track.get(c.track)])), joins: Object.values(p.joins).filter(j => l.some(c => c.id === j.a) && l.some(c => c.id === j.b)) } : null; }
export function paste(p, b, t) {
  if (!b) return [p, []]; t = Math.max(0, Math.round(t)); const names = {}, groups = {}, made = {}, ids = [], lanes = [...new Set(b.clips.map(c => c.track))], media = {}; let q = p;
  for (const m in b.media) { const [r, id] = addMedia(q, b.media[m]); q = r; media[m] = id; }
  for (const l of lanes) { const cs = b.clips.filter(c => c.track === l), tr0 = track(p, l), tr = tr0 && tr0.kind === kindOf(cs[0]) ? tr0 : null, ok = tr && !tr.lock && cs.every(c => free(q, l, t + c.at - b.at, t + stop(c) - b.at)); if (ok) made[l] = l; else { const kind = kindOf(cs[0]), near = q.tracks.find(x => x.kind === kind && !x.lock && !lanes.includes(x.id) && cs.every(c => free(q, x.id, t + c.at - b.at, t + stop(c) - b.at))); if (near && !Object.values(made).includes(near.id)) made[l] = near.id; else { const i = tr ? view(q).track.get(l) + (kind === 'sound' ? 1 : 0) : undefined, [r, id] = addTrack(q, kind, i, { auto: true }); q = r; made[l] = id; } } }
  q = { ...q }; const out = b.clips.map(c => { const id = take(q, 'c'); names[c.id] = id; ids.push(id); if (c.group) groups[c.group] ||= take(q, 'g'); return { ...c, id, track: made[c.track], at: t + c.at - b.at, media: c.media ? media[c.media] : null, group: c.group ? groups[c.group] : null, fx: c.fx.map(f => ({ ...f, id: take(q, 'f') })) }; });
  q = put(q, out.map(c => within(q, c))); if (b.joins.length) { q.joins = { ...q.joins }; for (const j of b.joins) { const id = take(q, 'j'); q.joins[id] = { ...j, id, a: names[j.a], b: names[j.b] }; } } return [tidy(q), ids];
}
// the sound of a video becomes a clip of its own on a sound track, at the same place, and the two are one group
export function soundOff(p, id) {
  const c = p.clips[id]; if (!c || c.kind !== 'video' || c.mute || locked(p, id) || !p.media[c.media]?.sound) return [p, null]; let q = p, tr = p.tracks.find(t => t.kind === 'sound' && !t.lock && free(p, t.id, c.at, stop(c)))?.id; if (!tr) [q, tr] = addTrack(p, 'sound', undefined, { auto: true });
  q = { ...q }; const s = take(q, 'c'), g = c.group || take(q, 'g'); return [tidy(put(q, [{ ...c, mute: true, group: g }, { ...clipOf(c), id: s, kind: 'sound', track: tr, mute: false, group: g, p: c.p.vol === undefined ? {} : { vol: c.p.vol }, fx: [], text: undefined }])), s];
}
// another speed: the clip shows the same part of its film in more or less time. ripple: what comes after moves along, else it stops at its neighbor
export function retime(p, id, speed, ripple, back) {
  const c = p.clips[id]; if (!c || !bounded(c) || locked(p, id)) return p; speed = Math.round(clamp(num(speed, 1), .1, 16) * 1e6) / 1e6; back = back === undefined ? c.back : !!back; const u = used(c), f = frame(p), n = next(p, c); let len = Math.max(1, Math.round(u / speed)); if (c.kind === 'video') len = Math.max(Math.round(f), fit(p, len)); if (Math.round(len * speed) > mediaDur(p, c)) len = Math.floor(mediaDur(p, c) / speed);
  if (!ripple && n) len = Math.min(len, n.at - c.at); const k = len / c.len, sc = v => moving(v) ? { k: v.k.map(x => [Math.round(x[0] * k), ...x.slice(1)]) } : v, all = o => Object.fromEntries(Object.entries(o).map(([a, b]) => [a, sc(b)])); if (speed === c.speed && back === c.back) return p;
  const m = { ...c, speed, back, len, p: all(c.p), fx: c.fx.map(x => ({ ...x, p: all(x.p) })), fi: Math.min(c.fi, len), fo: Math.min(c.fo, len) }; if (m.fi + m.fo > len) m.fo = len - m.fi; if (m.from + used(m) > mediaDur(p, m)) m.from = Math.max(0, mediaDur(p, m) - used(m));
  const d = len - c.len; return tidy(put(p, [m, ...(ripple && d ? on(p, c.track).filter(x => x.at > c.at).map(x => ({ ...x, at: x.at + d })) : [])]));
}

/* ---------- knobs, keyframes, effects, transitions, words, marks ---------- */
const setIn = (v, d, x) => { if (!moving(v)) return x; const k = v.k.filter(y => y[0] !== d), old = v.k.find(y => y[0] === d); k.push(old ? [d, x, ...old.slice(2)] : [d, x]); k.sort((a, b) => a[0] - b[0]); return { k }; };
const lim = (name, x) => LIMITS[name] ? clamp(num(x, BASE[name]), ...LIMITS[name]) : num(x, 0);
const alter = (p, ids, fn) => { const l = []; for (const id of ids) { const c = p.clips[id]; if (!c || locked(p, id)) continue; const n = fn(c); if (n && n !== c) l.push(n); } return l.length ? put(p, l) : p; };
// o: {x: .2, scale: 1.4}. A knob with keyframes gets one at t (time on the timeline), any other is just set
export const set = (p, ids, o, t = null) => alter(p, ids, c => { const n = { ...c, p: { ...c.p } }; let ch = false; for (const k in o) { const x = lim(k, o[k]), was = n.p[k]; if (was === undefined ? x === BASE[k] : was === x) continue; n.p[k] = moving(was) ? t === null ? x : setIn(was, Math.round(clamp(t - c.at, 0, c.len)), x) : x; ch = true; } return ch ? n : c; });
export const put1 = (p, ids, o) => alter(p, ids, c => ({ ...c, ...o }));   // everything of a clip that isn't a knob: mute, name …
export const words = (p, id, o) => alter(p, [id], c => c.text ? { ...c, text: { ...c.text, ...o } } : c);
export const fades = (p, id, fi, fo) => alter(p, [id], c => { fi = clamp(Math.round(fi ?? c.fi), 0, c.len); fo = clamp(Math.round(fo ?? c.fo), 0, c.len - fi); return fi === c.fi && fo === c.fo ? c : { ...c, fi, fo }; });
/* Keyframes of a knob: fx is the number of an effect of the clip, or null for the clip's own knobs. */
const box = (c, fx) => fx ? c.fx.find(f => f.id === fx)?.p : c.p, boxed = (c, fx, o) => fx ? { ...c, fx: c.fx.map(f => f.id === fx ? { ...f, p: o } : f) } : { ...c, p: o };
export const key = (p, id, fx, name, t, x, curve) => alter(p, [id], c => { const b = box(c, fx); if (!b) return c; const d = Math.round(clamp(t - c.at, 0, c.len)), was = b[name] ?? BASE[name] ?? 0, v = fx ? num(x, 0) : lim(name, x), n = setIn(moving(was) ? was : { k: [] }, d, v); if (curve !== undefined) n.k = n.k.map(y => y[0] === d ? curve === null ? [d, y[1]] : [d, y[1], curve] : y); return boxed(c, fx, { ...b, [name]: n }); });
export const unkey = (p, id, fx, name, t) => alter(p, [id], c => { const b = box(c, fx), v = b?.[name]; if (!moving(v)) return c; const d = t === null ? null : Math.round(t - c.at), k = d === null ? [] : v.k.filter(y => Math.abs(y[0] - d) > 1); return boxed(c, fx, { ...b, [name]: k.length ? { k } : value(v, d ?? 0) }); });
export const keysOf = (c, fx, name) => { const v = box(c, fx)?.[name]; return moving(v) ? v.k : []; };
export function addFx(p, id, name, o = {}) { const c = p.clips[id]; if (!c || locked(p, id)) return [p, null]; const q = { ...p }, f = take(q, 'f'); return [put(q, [{ ...c, fx: [...c.fx, { id: f, name, off: false, follow: null, p: o }] }]), f]; }
export const setFx = (p, id, f, o, t = null) => alter(p, [id], c => { const x = c.fx.find(y => y.id === f); if (!x) return c; const n = { ...x.p }; for (const k in o) n[k] = moving(n[k]) && t !== null ? setIn(n[k], Math.round(clamp(t - c.at, 0, c.len)), o[k]) : o[k]; return { ...c, fx: c.fx.map(y => y === x ? { ...x, p: n } : y) }; });
export const tuneFx = (p, id, f, o) => alter(p, [id], c => ({ ...c, fx: c.fx.map(y => y.id === f ? { ...y, ...o } : y) }));   // off, follow
export const dropFx = (p, id, f) => alter(p, [id], c => c.fx.some(y => y.id === f) ? { ...c, fx: c.fx.filter(y => y.id !== f) } : c);
export const moveFx = (p, id, f, i) => alter(p, [id], c => { const x = c.fx.find(y => y.id === f); if (!x) return c; const l = c.fx.filter(y => y !== x); l.splice(clamp(i, 0, l.length), 0, x); return l.every((y, k) => y === c.fx[k]) ? c : { ...c, fx: l }; });
export function join(p, a, b, kind, len, o = {}) {
  const x = p.clips[a], y = p.clips[b]; if (!x || !y || x.track !== y.track || stop(x) !== y.at || locked(p, a) || kindOf(x) !== 'video') return [p, null]; const old = view(p).joinA.get(a), q = { ...p }, id = old ? old.id : take(q, 'j');
  q.joins = { ...p.joins, [id]: { id, a, b, kind, len: Math.round(len || TICK / 2), p: o } }; return [tidy(q), id];
}
export const setJoin = (p, id, o) => p.joins[id] ? tidy({ ...p, joins: { ...p.joins, [id]: { ...p.joins[id], ...o } } }) : p;
export const unjoin = (p, id) => { if (!p.joins[id]) return p; const joins = { ...p.joins }; delete joins[id]; return { ...p, joins }; };
export const joinSpan = (p, j) => { const t = p.clips[j.b].at; return [t - j.len / 2, t + j.len / 2]; };
export function mark(p, t, name = '') { t = Math.round(t); if (p.marks.some(m => m.at === t)) return p; const q = { ...p }, id = take(q, 'k'); q.marks = [...p.marks, { id, at: t, name }].sort((a, b) => a.at - b.at); return q; }
export const setMark = (p, id, o) => ({ ...p, marks: p.marks.map(m => m.id === id ? { ...m, ...o } : m).sort((a, b) => a.at - b.at) }), unmark = (p, id) => p.marks.some(m => m.id === id) ? { ...p, marks: p.marks.filter(m => m.id !== id) } : p;
export const name = (p, s) => s === p.name ? p : { ...p, name: s };
export function format(p, o) { const q = { ...p, w: Math.round((o.w || p.w) / 2) * 2, h: Math.round((o.h || p.h) / 2) * 2, rate: o.rate || p.rate }; return q.w === p.w && q.h === p.h && q.rate[0] === p.rate[0] && q.rate[1] === p.rate[1] ? p : tidy(q); }

// only what lies before t, for the finished file: sound that would go on is faded out over its last second
export function until(p, t) { const cs = Object.values(p.clips).filter(c => stop(c) > t && c.at < t); let q = drop(p, Object.keys(p.clips).filter(id => p.clips[id].at >= t)); q = put(q, cs.map(c => { const n = endTo(p, { ...c, fo: 0 }, t); if (c.kind === 'sound') n.fo = Math.min(TICK, Math.round(n.len / 3)); if (n.fi > n.len - n.fo) n.fi = n.len - n.fo; return n; })); return tidy(q, true); }
// only what lies between a and b, moved to the beginning
export function part(p, a, b) { let q = p; for (const tr of p.tracks) { q = carve(q, tr.id, b, Infinity); q = carve(q, tr.id, 0, a); } return tidy(put(q, Object.values(q.clips).map(c => ({ ...c, at: c.at - a }))), true); }

/* ---------- what's seen and heard: the preview and the finished file both ask here ---------- */
/* The layers of picture number n, from the lowest to the highest. A layer is { c, d, st } (clip, how far in it, where in its media) or, in a transition, { join, k, a: layer, b: layer }.
   st is asked for the middle of the picture: at an edge a rounding would sometimes show the picture before. */
export function layers(p, n) {
  const f = frame(p), t = n * f, mid = t + f / 2, out = [], one = c => { const d = mid - c.at; return { c, d, st: c.media ? c.kind === 'picture' ? 0 : clamp(srcAt(c, d), 0, mediaDur(p, c) - 1) : 0 }; }, v = view(p);
  for (let i = p.tracks.length - 1; i >= 0; i--) {
    const tr = p.tracks[i]; if (tr.kind === 'sound' || tr.hide) continue; const c = at(p, tr.id, mid); if (!c) continue;
    const ja = v.joinA.get(c.id), jb = v.joinB.get(c.id), j = ja && mid >= joinSpan(p, ja)[0] ? ja : jb && mid < joinSpan(p, jb)[1] ? jb : null;
    if (j) { const [s, e] = joinSpan(p, j); out.push({ join: j, k: (mid - s) / (e - s), a: one(p.clips[j.a]), b: one(p.clips[j.b]), track: tr }); } else out.push({ ...one(c), track: tr });
  }
  return out;
}
/* Everything that sounds: { c, m, a, b: from when to when, gain(t): how loud at t }. In a transition both clips sound, one going, one coming. */
export function sounds(p) {
  const solo = p.tracks.some(t => t.solo), v = view(p), out = [];
  for (const tr of p.tracks) { if (tr.mute || solo && !tr.solo || tr.kind === 'text') continue; for (const c of on(p, tr.id)) {
    if (c.mute || !c.media || c.kind === 'picture' || !p.media[c.media]?.sound || p.media[c.media].lost) continue; const ja = v.joinA.get(c.id), jb = v.joinB.get(c.id), a = jb ? joinSpan(p, jb)[0] : c.at, b = ja ? joinSpan(p, ja)[1] : stop(c);
    out.push({ c, a, b, vol: tr.vol, in: jb ? [a, joinSpan(p, jb)[1]] : c.fi ? [c.at, c.at + c.fi] : null, out: ja ? [joinSpan(p, ja)[0], b] : c.fo ? [stop(c) - c.fo, stop(c)] : null });
  } } return out;
}
export const loud = (s, t) => { let g = s.vol * knob(s.c, 'vol', t - s.c.at); if (s.in && t < s.in[1]) g *= Math.sin(clamp((t - s.in[0]) / (s.in[1] - s.in[0]), 0, 1) * Math.PI / 2); if (s.out && t > s.out[0]) g *= Math.cos(clamp((t - s.out[0]) / (s.out[1] - s.out[0]), 0, 1) * Math.PI / 2); return g; };

/* ---------- is it whole? ---------- */
// what's wrong with a project (nothing, if every function above does its work): for the tests, and when a file is opened
export function check(p) {
  const bad = [], whole = (x, w) => Number.isInteger(x) || bad.push(w + ' is ' + x); const ids = new Set();
  for (const t of p.tracks) { if (ids.has(t.id)) bad.push('track twice: ' + t.id); ids.add(t.id); } let snd = false; for (const t of p.tracks) { if (t.kind === 'sound') snd = true; else if (snd) bad.push('a picture track below a sound track'); }
  for (const id in p.clips) { const c = p.clips[id], tr = track(p, c.track); if (c.id !== id) bad.push('number ' + id); if (!tr) { bad.push(id + ' lies nowhere'); continue; } if (tr.kind !== kindOf(c)) bad.push(id + ' on a ' + tr.kind + ' track'); whole(c.at, id + '.at'); whole(c.len, id + '.len'); whole(c.from, id + '.from'); if (c.at < 0 || c.len <= 0) bad.push(id + ' at ' + c.at + ' len ' + c.len); if (c.fi < 0 || c.fo < 0 || c.fi + c.fo > c.len) bad.push(id + ' fades ' + c.fi + ' ' + c.fo + ' of ' + c.len);
    if (c.media && !p.media[c.media]) bad.push(id + ' has no media'); else if (bounded(c) && (c.from < 0 || c.from + used(c) > mediaDur(p, c) + 1)) bad.push(id + ' reaches past its film: ' + c.from + '+' + used(c) + ' of ' + mediaDur(p, c));
    for (const b of [c.p, ...c.fx.map(f => f.p)]) for (const k in b) if (moving(b[k])) { let l = -Infinity; for (const y of b[k].k) { if (!(y[0] > l) || !Number.isFinite(y[1])) bad.push(id + ' keyframes of ' + k); l = y[0]; } } else if (!Number.isFinite(b[k]) && b === c.p) bad.push(id + '.' + k + ' = ' + b[k]); }
  for (const t of p.tracks) { const l = on(p, t.id); for (let i = 1; i < l.length; i++) if (l[i].at < stop(l[i - 1])) bad.push(l[i - 1].id + ' lies over ' + l[i].id); }
  for (const id in p.joins) { const j = p.joins[id], a = p.clips[j.a], b = p.clips[j.b]; if (!a || !b || stop(a) !== b.at || a.track !== b.track) bad.push(id + ' joins nothing'); else { whole(j.len / 2, id + '.len/2'); if (j.len / 2 > a.len || j.len / 2 > b.len) bad.push(id + ' is longer than its clips'); const o = view(p).joinB.get(j.a); if (o && o.len / 2 + j.len / 2 > a.len + 1) bad.push(id + ' and ' + o.id + ' meet'); } }
  const g = {}; for (const id in p.clips) if (p.clips[id].group) g[p.clips[id].group] = (g[p.clips[id].group] || 0) + 1; for (const k in g) if (g[k] < 2) bad.push('group of one ' + k); return bad;
}
// a project out of a file: what's missing gets its usual value, what can't be right goes
export function mend(x) {
  if (!x || typeof x !== 'object' || !Array.isArray(x.tracks) || typeof x.clips !== 'object') return null; const b = blank(), p = { ...b, ...x, media: { ...x.media }, clips: {}, joins: { ...x.joins }, marks: Array.isArray(x.marks) ? x.marks : [], v: V };
  if (!(p.rate?.[0] > 0 && p.rate[1] > 0)) p.rate = [30, 1]; p.tracks = x.tracks.map(t => mkTrack(t.id, t.kind, t)); let n = num(p.n, 0); const seen = i => { const k = +String(i).slice(1); if (k > n) n = k; };
  for (const id in x.clips) { const c = clipOf(x.clips[id]); seen(id); if (Number.isInteger(c.at) && Number.isInteger(c.len) && c.len > 0 && c.at >= 0 && p.tracks.some(t => t.id === c.track && t.kind === kindOf(c)) && (!c.media || p.media[c.media])) p.clips[id] = { ...c, id, group: c.group || null }; } for (const id of [...Object.keys(p.media), ...Object.keys(p.joins), ...p.tracks.map(t => t.id)]) seen(id); for (const id in p.clips) { p.clips[id].fx.forEach(f => seen(f.id)); if (p.clips[id].group) seen(p.clips[id].group); } p.n = n;
  for (const id in p.media) { const { looked, lostNow, ...m } = p.media[id]; p.media[id] = m; }   // (what was only known in that window)
  for (const t of p.tracks) { let z = -1; for (const c of Object.values(p.clips).filter(c => c.track === t.id).sort((a, b) => a.at - b.at)) if (c.at < z) delete p.clips[c.id]; else z = stop(c); }
  return tidy(p, true);
}

/* ---------- undo ---------- */
/* The project that's open, with everything that was done to it. do() is one step. While a hand moves, show() tries things out from where it began and
   keep() makes one step of it; let() puts it back. tag: steps with the same tag in a row (typing, a knob that's turned) are one. */
export class Store {
  constructor(p) { this.now = p; this.past = []; this.later = []; this.base = null; this.tag = ''; this.heard = new Set(); this.kept = p; }
  listen(f) { this.heard.add(f); return () => this.heard.delete(f); }
  say(why) { for (const f of this.heard) f(this.now, why); }
  open(p) { Object.assign(this, { now: p, past: [], later: [], base: null, tag: '', kept: p }); this.say('open'); }
  do(what, fn, tag = '') {
    if (this.base) this.keep(what); const q = typeof fn === 'function' ? fn(this.now) : fn; if (!q || q === this.now) return false;
    if (!(tag && tag === this.tag && this.past.length)) this.past.push([what, this.now]); this.tag = tag; this.later = []; this.now = q; this.kept = q; this.say('do'); return true;
  }
  show(fn) { this.base ||= this.now; const q = fn(this.base); if (q && q !== this.now) { this.now = q; this.say('show'); } }
  keep(what) { const b = this.base; this.base = null; if (!b || b === this.now) return false; this.past.push([what, b]); this.later = []; this.tag = ''; this.kept = this.now; this.say('do'); return true; }
  let() { const b = this.base; this.base = null; if (b && b !== this.now) { this.now = b; this.say('show'); } }
  // something about the project that isn't a step (a file that moved): it's put right in everything that can be undone or done again, too
  amend(fn) { const m = new Map(), g = p => { if (!p) return p; if (!m.has(p)) m.set(p, fn(p)); return m.get(p); }; this.now = g(this.now); this.kept = g(this.kept); this.base = g(this.base); for (const l of [this.past, this.later]) for (const x of l) x[1] = g(x[1]); this.say('do'); }
  undo() { this.let(); const l = this.past.pop(); if (!l) return ''; this.later.push([l[0], this.now]); this.now = this.kept = l[1]; this.tag = ''; this.say('undo'); return l[0]; }
  redo() { this.let(); const l = this.later.pop(); if (!l) return ''; this.past.push([l[0], this.now]); this.now = this.kept = l[1]; this.tag = ''; this.say('undo'); return l[0]; }
}
