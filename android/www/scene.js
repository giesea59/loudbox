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
  if (m.song) { const s = m.song; deck.src = 'song/' + encodeURIComponent(s.k); current = { key: s.k, src: deck.src, title: s.t, artist: s.a, album: s.al, artists: [s.a], cover: s.c, col: s.col, dur: s.d }; setCoverPic(); setAccent(s.col); partsAt.clear(); for (const k of beatMaps.keys()) if (k !== deck.src) beatMaps.delete(k); }
  if (m.clock) { const was = deck.c.paused; Object.assign(deck.c, m.clock); document.body.classList.toggle('playing', !deck.c.paused); if (was !== deck.c.paused) kickAlive(); }
  if ('light' in m) { window.sceneLight = !!m.light; since = performance.now() + 900; n = 0; }   // a list is scrolling: half the frame rate, still moving
  if ('rest' in m && m.rest !== resting) { resting = wallRest = m.rest; since = performance.now() + 900; n = 0; kickAlive(); }
});
let told = ''; setInterval(() => { const m = beatMaps.get(deck.src); if (m && m.beats && told !== deck.src) { told = deck.src; const r3 = a => a ? Array.from(a, x => +(+x).toFixed(3)) : []; say({ beats: r3(m.beats), k: current.key, chart: m.notes ? { notes: r3(m.notes), nlane: Array.from(m.nlane || []), njump: Array.from(m.njump || []), drops: r3(m.drops), bpm: m.bpm } : null }); /* the arcade plays the song's own notes */ } }, 700);
say({ up: true });
}
