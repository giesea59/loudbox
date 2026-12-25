/* The scene page's side of the app (see "sets" in app.js): told which set, which song and where in it; works out the beats itself; and
   draws less sharply, set by set, when this phone can't keep up. */
{
const deck = decks[0].el, say = m => parent.postMessage({ scene: m }, '*'); let set = '', fixed = false, shown = false, t0 = 0, n = 0, since = 0, good = 0, most = 1, resting = false;
window.sceneScale = 1; store.mix = [100, 100, 100, 100];
const ready = () => { const k = paintedKey(), p = PAINTED[k], need = p ? (p.part ? p.part() : p.gl || 'painted') : ''; return need ? !!glS.prog[need] && !!glPic.tex : glCv.classList.contains('on') || !!pool.up || !!(FX[k] && !FX[k].gl) || performance.now() - t0 > 2500; };
window.sceneDrew = (now, kind) => {
  if (!shown && kind !== 'none' && ready()) { shown = true; since = now + 700; n = 0; setTimeout(() => say({ shown: true }), 60); }
  if (!shown || now < since) return; n++; const dt = now - since; if (dt < 1400) return; const fps = n / dt * 1000; since = now; n = 0; if (fixed) return;
  if (fps < 41 && sceneScale > .34) { good = 0; most = Math.min(most, sceneScale * .97); sceneScale = Math.max(.34, sceneScale * (fps < 20 ? .6 : fps < 30 ? .75 : .86)); since = now + 350; say({ set, scale: +sceneScale.toFixed(2) }); }
  else if (fps > 57 && sceneScale * 1.12 < most) { if (++good > 8) { good = 0; sceneScale *= 1.12; since = now + 350; say({ set, scale: +sceneScale.toFixed(2) }); } } else good = 0;   // room to spare: sharper again, but not back to where it was too much
};
addEventListener('message', e => {
  const m = e.data && e.data.loudbox; if (!m) return;
  if (m.set && SETS[m.set]) { set = m.set; shown = false; t0 = performance.now(); sceneScale = m.scale || 1; fixed = !!m.fixed; most = 1.13; good = 0; look = Object.assign({}, look, { frame: 'none', silkMode: 'accent', silkA: '', silkB: '', silkC: '', silkD: '', silkE: '', arcadeGame: 'lanes' }, JSON.parse(JSON.stringify(SETS[set].look)), { set, fx: 'moving', fxDetail: 'mid', bg: 'plain', zoom: 100 }, m.look); if (pool.up && !(GAMES[look.pattern] && GAMES[look.pattern].file === pool.f)) poolHide(); applyLook(); if (current) setAccent(current.col); kickAlive(); say({ fluid: FLUID.includes(look.pattern) }); }
  if (m.song) { const s = m.song; deck.src = 'song/' + encodeURIComponent(s.k); current = { key: s.k, src: deck.src, title: s.t, artist: s.a, album: s.al, artists: [s.a], cover: s.c, col: s.col, dur: s.d }; if (S0.on) current = S0.at.get(s.k) || current; setCoverPic(); setAccent(s.col); partsAt.clear(); for (const k of beatMaps.keys()) if (k !== deck.src) beatMaps.delete(k); }
  if (m.clock) { const was = deck.c.paused; Object.assign(deck.c, m.clock); document.body.classList.toggle('playing', !deck.c.paused); if (was !== deck.c.paused) kickAlive(); }
  if ('light' in m) { window.sceneLight = !!m.light; since = performance.now() + 900; n = 0; }   // a list is scrolling: half the frame rate, still moving
  if ('rest' in m && m.rest !== resting) { resting = wallRest = m.rest; since = performance.now() + 900; n = 0; kickAlive(); }
});
let told = ''; setInterval(() => { const m = beatMaps.get(deck.src); if (m && m.beats && told !== deck.src) { told = deck.src; const r3 = a => a ? Array.from(a, x => +(+x).toFixed(3)) : []; say({ beats: r3(m.beats), k: current.key, chart: m.notes ? { notes: r3(m.notes), nlane: Array.from(m.nlane || []), njump: Array.from(m.njump || []), drops: r3(m.drops), bpm: m.bpm } : null }); /* the arcade plays the song's own notes */ } }, 700);
/* ---------- the set's room (rooms.js and rooms/<set>.js, the PC's own files): your songs as things in a place, walked with a finger ---------- */
const R0 = { on: false, up: false, set: '', by: new Map(), likes: new Set(), hold: 0, had: 0 }, css = document.createElement('style'); css.textContent = `html.wall.roomon body > #roomCv { display: block !important; z-index: 1; } html.wall.roomon body > #list { display: block !important; position: fixed; left: 0; right: 0; width: auto; height: auto; margin: 0; padding: 0; z-index: 2; background: none; border: 0; box-shadow: none; -webkit-user-select: none; user-select: none; } html.wall.insky body > #skyDlg[open] { display: block !important; -webkit-user-select: none; user-select: none; } #skyDlg #skyAlike { display: none; } #skyDlg .skytop { top: calc(10px + var(--st, 0px)); left: 14px; right: 14px; } #skyDlg .skynow { left: 14px; right: 14px; max-width: none; bottom: calc(12px + var(--sb, 0px)); } #skyDlg .skynow > span:nth-child(2) { flex: 1; } #skyDlg .skynote { bottom: calc(92px + var(--sb, 0px)); } #skyDlg .skyhole { left: 14px; right: 14px; width: auto; top: calc(110px + var(--st, 0px)); } #skyDlg .skyb { width: 44px; height: 44px; } .skyview:focus-visible::after { display: none; }`; document.head.append(css);
const roomSong = s => ({ key: s.k, src: 'song/' + encodeURIComponent(s.k), title: s.t || '', artist: s.a || '', album: s.al || '', artists: (s.a || '').split(/\s*,\s*/).filter(Boolean), akeys: [(s.a || '').toLowerCase()], cover: s.c || '', col: s.col, dur: s.d || 0, year: s.y || '', added: s.at || 0, playlist: s.p || '' });
const rctx = { ...roomCtx, tier: 1, play: t => say({ room: 'play', k: t.key }), menu: t => say({ room: 'menu', k: t.key }), go: (kind, t) => say({ room: 'go', k: t.key, kind }), tip() {}, like: t => { const on = !R0.likes.has(t.key); R0.likes[on ? 'add' : 'delete'](t.key); say({ room: 'like', k: t.key }); }, queue: t => say({ room: 'queue', k: t.key }), liked: t => R0.likes.has(t.key),
  current: () => current && R0.by.get(current.key) || null, playing: () => !!current && !deck.c.paused, info: () => new Map(), focus() {}, focused: () => -1, quiet: () => document.hidden || !R0.on, sort: () => R0.sort || 'order', say: t => say({ room: 'say', text: t }), bar: () => null };
async function roomIn(m) {
  Object.assign(R0, { on: true, set: m.set, sort: m.sort }); R0.likes = new Set(m.likes); const list = m.songs.map(roomSong); R0.by = new Map(list.map(t => [t.key, t])); if (listEl.parentNode !== document.body) document.body.append(listEl); listEl.replaceChildren(); listEl.style.top = m.top + 'px'; listEl.style.bottom = m.bottom + 'px'; listEl.classList.add('roomed'); document.documentElement.classList.add('roomon');
  try { await gxScript('parlor'); await gxScript('gl3d'); await roomFile('rooms.js'); await roomFile(`rooms/${m.set}.js`); } catch (e) { return roomFail(); } if (!R0.on || R0.set !== m.set) return;
  if (!Rooms.show(m.set, list, rctx, { query: '', detail: false, top: 0 })) return roomFail(); room.on = true; const R = Rooms.now; document.body.append(R.cv); const t0 = performance.now(); (function look() { if (!R0.on || Rooms.now !== R) return; if (R.fail || R.cv.width > 2 && R.gl.isContextLost()) return roomFail(); if (R.first) { say({ room: 'here' }); setTimeout(() => { if (R0.on && Rooms.now === R && !R.drag && !R.fling) R.go(R.cur >= 0 ? R.cur : 0); }, 500); return; }   /* and then a walk to the song that plays, or to the first */ if (performance.now() - t0 > 40000) return roomFail(); setTimeout(look, 120); })();
}
function roomOut() { if (T0.on) toyOut(false); R0.on = false; clearTimeout(R0.hold); if (window.Rooms) Rooms.hide(true); room.on = false; listEl.classList.remove('roomed'); document.documentElement.classList.remove('roomon'); kickAlive(); }
function roomFail() { roomOut(); say({ room: 'fail' }); }
// the room's own toy (X on the PC): six-shooter, flood, polymorph, lanterns set free. While it is out, a finger plays with it and doesn't walk
const T0 = { on: false, id: null, marked: false, t: 0, st: {} };
function toyOut(on) { on = !!on && R0.on && !!window.Rooms; if (T0.id != null) { Rooms.up(...T0.at, T0.st); T0.id = null; } T0.on = on && Rooms.arm(true, T0.st = {}); if (!on && window.Rooms && Rooms.armed) Rooms.arm(false, T0.st); const r = T0.on && Rooms.now.room; say({ room: 'toy', on: T0.on, name: r ? r.toyName : '', text: r ? String(r.toySay || '').split(/(?<=\.) /)[0].replace(/^Click/, 'Tap') : '' }); }
listEl.addEventListener('pointerdown', e => { if (!T0.on) return; e.stopImmediatePropagation(); e.preventDefault(); if (T0.id != null) return; T0.id = e.pointerId; T0.at = [e.clientX, e.clientY]; Rooms.down(...T0.at, T0.st); }, true);
listEl.addEventListener('pointermove', e => { if (!T0.on) return; e.stopImmediatePropagation(); if (e.pointerId !== T0.id) return; T0.at = [e.clientX, e.clientY]; Rooms.move(...T0.at, T0.st); }, true);
for (const k of ['pointerup', 'pointercancel']) listEl.addEventListener(k, e => { if (!T0.on) return; e.stopImmediatePropagation(); if (e.pointerId !== T0.id) return; T0.id = null; Rooms.up(e.clientX, e.clientY, T0.st); }, true);
setInterval(() => { const m = R0.on && !!window.Rooms && !!Rooms.marked(); if (m !== T0.marked) say({ room: 'marked', on: T0.marked = m }); }, 500);
// a finger that stays on a song gets its menu
listEl.addEventListener('pointerdown', e => { clearTimeout(R0.hold); R0.p = [e.clientX, e.clientY]; R0.hold = setTimeout(() => { const R = window.Rooms && Rooms.now, h = R0.on && R && R.ready && R.room.hit(...R0.p), t = h && R.list[h.k]; if (!t) return; listEl.dispatchEvent(new PointerEvent('pointercancel', { pointerId: e.pointerId, pointerType: 'touch', bubbles: true })); say({ room: 'menu', k: t.key }); }, 480); }, true);
listEl.addEventListener('pointermove', e => { if (R0.p && Math.hypot(e.clientX - R0.p[0], e.clientY - R0.p[1]) > 9) clearTimeout(R0.hold); }, true); for (const k of ['pointerup', 'pointercancel']) listEl.addEventListener(k, () => clearTimeout(R0.hold), true);
// two fingers on the chart: nearer and farther (what the wheel does on the PC); in a room you walk through, they do nothing
const two = new Map(); let apart = 0; const spread = () => { const [a, b] = [...two.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
listEl.addEventListener('pointerdown', e => { two.set(e.pointerId, [e.clientX, e.clientY]); if (two.size !== 2) return; clearTimeout(R0.hold); apart = spread(); for (const id of two.keys()) if (id !== e.pointerId) listEl.dispatchEvent(new PointerEvent('pointercancel', { pointerId: id, pointerType: 'pinch', bubbles: true })); e.stopImmediatePropagation(); }, true);
listEl.addEventListener('pointermove', e => { if (!two.has(e.pointerId)) return; two.set(e.pointerId, [e.clientX, e.clientY]); if (two.size < 2 && !apart) return; e.stopImmediatePropagation(); if (two.size < 2) return; const R = window.Rooms && Rooms.now, s = spread(), d = Math.log(s / apart); if (!R || !R.ready || R.room.wheel() || Math.abs(d) < .02) return; apart = s; const [a, b] = [...two.values()]; listEl.dispatchEvent(new WheelEvent('wheel', { deltaY: -d * 520, clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2, bubbles: true, cancelable: true })); }, true);
for (const k of ['pointerup', 'pointercancel']) listEl.addEventListener(k, e => { if (e.pointerType === 'pinch') return; two.delete(e.pointerId); if (!apart) return; e.stopImmediatePropagation(); if (!two.size) apart = 0; }, true);
addEventListener('contextmenu', e => { e.preventDefault(); e.stopImmediatePropagation(); }, true);
addEventListener('message', e => { const m = e.data && e.data.loudbox; if (!m) return; if ('toy' in m) toyOut(m.toy); if (m.mend && R0.on && window.Rooms) Rooms.mend(); if (m.room) roomIn(m.room); else if (m.room === null && R0.on) roomOut(); if (m.zone && R0.on) { listEl.style.top = m.zone[0] + 'px'; listEl.style.bottom = m.zone[1] + 'px'; } if (m.liked) { const t = R0.by.get(m.liked[0]); R0.likes[m.liked[1] ? 'add' : 'delete'](m.liked[0]); if (t && room.on && window.Rooms) Rooms.tell('like', t); } });
/* ---------- songs like this: the phone listens to its own songs with the PC's ear (soundPrint), one at a time while the app is open; never
   during a game and not on a low battery. The app keeps what was heard; the PC's own soundsLike picks the songs and puts them in order ---------- */
const E0 = { all: [], i: 0, add: {}, n: 0, quiet: false, bat: null, w: null, bad: new Set(), chain: Promise.resolve() }, alikePC = soundsLike, srcOf = k => 'song/' + encodeURIComponent(k), rest = ms => new Promise(r => setTimeout(r, ms)); renderUpNext = () => {}; /* the app has that list */ if (navigator.getBattery) navigator.getBattery().then(b => { E0.bat = b; }, () => {});
const earOff = () => { if (E0.w) { E0.w.terminate(); E0.w = null; } }, earKeep = () => { if (E0.n) { say({ heard: E0.add }); E0.add = {}; E0.n = 0; } };
const earAsk = x => new Promise(done => {
  if (!E0.w) { const u = URL.createObjectURL(new Blob([`${buildBeatMap}\n${soundPrint}\nonmessage = e => { let v = null; try { v = soundPrint(e.data, 22050, buildBeatMap); } catch (err) {} postMessage(v); };`], { type: 'text/javascript' })); E0.w = new Worker(u); URL.revokeObjectURL(u); }
  const late = setTimeout(() => { earOff(); done(null); }, 40000); E0.w.onmessage = e => { clearTimeout(late); done(e.data); }; E0.w.onerror = () => { clearTimeout(late); earOff(); done(null); }; E0.w.postMessage(x, [x.buffer]);
});
const hear = (k, dur) => E0.chain = E0.chain.then(async () => {
  const src = srcOf(k), SR = 22050; if (snd.P.has(src)) return true; if (E0.bad.has(src) || dur > 1500) return false;
  try {
    const r = await fetch(src, { cache: 'no-store' }); if (!r.ok) throw 0; const au = await new OfflineAudioContext(1, 1, SR).decodeAudioData(await r.arrayBuffer()), n = au.length, s = au.duration, C = au.numberOfChannels;
    const cuts = (s > 80 ? [[Math.round(s * .25), 30], [Math.round(s * .58), 30]] : [[0, 70]]).map(([a, l]) => [a * SR, Math.max(0, Math.min(l * SR, n - a * SR))]), x = new Float32Array(cuts.reduce((a, c) => a + c[1], 0)); if (x.length < SR * 5) throw 0;   // the same minute the PC listens to
    for (let c = 0; c < C; c++) { const d = au.getChannelData(c); let o = 0; for (const [a, l] of cuts) { for (let i = 0; i < l; i++) x[o + i] += d[a + i] / Math.sqrt(C); o += l; } }
    const v = await earAsk(x); if (!v) throw 0; snd.P.set(src, v); snd.S = null; E0.add[k] = btoa(String.fromCharCode(...v)); if (++E0.n >= 6) earKeep(); skyHeard(); return true;
  } catch (e) { E0.bad.add(src); return false; }
});
async function earStep() {
  const low = E0.bat && !E0.bat.charging && E0.bat.level < .3; let wait = deck.c.paused ? 700 : 1600;
  if (document.hidden || E0.quiet || low || window.sceneLight || mapping) wait = 3000; else { while (E0.i < E0.all.length && (snd.P.has(srcOf(E0.all[E0.i][0])) || E0.bad.has(srcOf(E0.all[E0.i][0])))) E0.i++; if (E0.i < E0.all.length) await hear(...E0.all[E0.i++]); else { earKeep(); earOff(); wait = 20000; } }
  setTimeout(earStep, wait);
}
setTimeout(earStep, 8000);
// the songs that fit t, in the PC's order, out of T. A song nobody has listened to yet gets five seconds
async function lineUp(T, t) {
  if (!snd.P.has(t.src)) await Promise.race([hear(t.key, t.dur), rest(5000)]); if (!snd.P.has(t.src)) snd.bad.set(t.src, Date.now()); const was = [tracks, current, base, order, pos]; let p; tracks = T; current = t;
  try { p = alikePC(t, true); } finally { [tracks, current, base, order, pos] = was; } return (await p) || [];
}
async function alikeIn(m) { const T = m.songs.map((s, i) => ({ ...roomSong(s), i, pl: s.p || '' })), t = T.find(x => x.key === m.k); if (!t) return; store.hist = m.late; const list = await lineUp(T, t); say({ alike: m.k, ks: list.map(x => x.key), n: T.filter(x => snd.P.has(x.src)).length, all: T.length }); earKeep(); }
addEventListener('message', e => { const m = e.data && e.data.loudbox; if (!m) return; if ('quiet' in m) E0.quiet = m.quiet; if (m.ear) { E0.all = m.ear.songs; E0.i = 0; for (const [k] of E0.all) { const h = m.ear.have[k]; if (h && !snd.P.has(srcOf(k))) { const v = Uint8Array.from(atob(h), c => c.charCodeAt(0)); if (v.length === 74 && v[3] === 1) snd.P.set(srcOf(k), v); } } snd.S = null; } if (m.alike) alikeIn(m.alike); });
/* ---------- the sky (the PC's sky.js and its window): every song a star. What is picked there, the app plays ---------- */
const S0 = { on: false, at: new Map(), next: [] }, skyDlg = $('skyDlg');
soundsLike = async t => { say({ sky: 'play', k: t.key, ks: [t.key], line: true }); const T = tracks, list = await lineUp(T, t); if (S0.on && tracks === T && list.length) say({ sky: 'line', k: t.key, ks: [t.key, ...list.map(x => x.key)] }); return list; }; startWith = (list, t) => say({ sky: 'play', k: t.key, ks: list.map(i => tracks[i].key) }); next = () => say({ sky: 'next' }); playActive = () => say({ sky: 'toggle' });
upcoming = n => S0.next.slice(0, n).map(k => S0.at.get(k)).filter(Boolean).map(t => ({ i: t.i }));
skyDlg.addEventListener('click', e => { if (!e.target.closest('#skyPlay')) return; e.stopImmediatePropagation(); say({ sky: 'toggle' }); }, true);
skyDlg.addEventListener('close', () => { document.documentElement.classList.remove('insky'); tracks = []; if (S0.on) { S0.on = false; say({ sky: 'closed' }); } kickAlive(); });
async function skyIn(m) {
  S0.on = true; S0.next = m.next || []; tracks = m.songs.map((s, i) => ({ ...roomSong(s), i, pl: s.p || '', hay: [s.t, s.a, s.al].join(' ').toLowerCase() })); S0.at = new Map(tracks.map(t => [t.key, t])); store.likes = Object.fromEntries(m.likes.map(k => [k, 1])); if (current) current = S0.at.get(current.key) || current;
  const D = document.documentElement; D.classList.add('insky'); D.style.setProperty('--st', m.top + 'px'); D.style.setProperty('--sb', m.bottom + 'px');
  await skyOpen(S0.at.get(current && current.key) || null); if (!S0.on) { if (sky.on) skyDlg.close(); return; } if (!sky.on) { S0.on = false; D.classList.remove('insky'); return say({ sky: 'fail' }); }
  document.activeElement.blur(); if (!m.tip) $('skyNote').textContent = ''; else setTimeout(() => { if ($('skyNote').textContent.startsWith('Drag')) $('skyNote').textContent = ''; }, 9000);
  const t = performance.now(); (function look() { if (!S0.on || !sky.on) return; if (sky.inst.state().frames > 2) return say({ sky: 'here' }); if (performance.now() - t > 40000) { S0.on = false; skyDlg.close(); return say({ sky: 'fail' }); } setTimeout(look, 120); })();
}
addEventListener('message', e => { const m = e.data && e.data.loudbox; if (!m) return; if (m.sky) skyIn(m.sky); else if (m.sky === null) { S0.on = false; if (sky.on) skyDlg.close(); } if (m.next && S0.on) S0.next = m.next; if (m.liked && S0.on) { if (m.liked[1]) store.likes[m.liked[0]] = 1; else delete store.likes[m.liked[0]]; } if (m.back && sky.on) { if (!$('skyHole').hidden) $('skyHole').hidden = true; else if (!sky.inst.back()) skyDlg.close(); } });
say({ up: true });
}
