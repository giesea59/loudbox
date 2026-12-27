// node stage-two-page.cjs <index.html>: what the page gets for stage two, as exact replacements (it stops when a line isn't found exactly once)
const fs = require('fs'), F = process.argv[2]; let s = fs.readFileSync(F, 'utf8'); const nl = s.includes('\r\n') ? '\r\n' : '\n'; s = s.replace(/\r\n/g, '\n'); const rep = (a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw Error(`index.html: found ${n} times: ${a.slice(0, 110)}`); s = s.replace(a, () => b); }; if (s.includes('townPeople')) throw Error('done already');
// the switch at the top: Themes, Games, Music
rep(`<button type="button" role="radio" data-m="games">Games</button></div>`, `<button type="button" role="radio" data-m="games">Games</button><button type="button" role="radio" data-m="music">Music</button></div>`);
rep(`.find(x => x.dataset.m !== town.mode); b.click(); b.focus(); } });`, `, n = b.length, i = b.findIndex(x => x.dataset.m === town.mode), c = b[(i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? n - 1 : 1)) % n]; c.click(); c.focus(); } });`);
rep(`$('twMode').addEventListener('keydown', e => { if (/^Arrow/.test(e.key)) { e.preventDefault(); const b = [...$('twMode').children], n`, `$('twMode').addEventListener('keydown', e => { if (/^Arrow/.test(e.key)) { e.preventDefault(); const b = [...$('twMode').children], n`);
rep(`town.mode = b.dataset.m; town.inst.rename(p => townName(p.theme, p.game)); townBar(); });`, `town.mode = b.dataset.m; if (town.mode !== 'music') town.inst.rename(p => p.artist ? p : townName(p.theme, p.game)); town.inst.mode(town.mode); townBar(); if (town.mode === 'music') townHang(); });`);
rep(`function gamesOpen() { if (!store.menuList && townCan()) townOpen('games'); else townList('games'); }`, `function gamesOpen() { if (!store.menuList && townCan()) townOpen('games'); else townList('games'); }
function musicTown() { if (townCan()) townOpen('music'); else { ui.view = 'artists'; store.view = 'artists'; save(); renderView(); } }   // (a small window has the list of artists instead)`);
// the way in: everything the town calls, and the signs as soon as the land can be seen
rep(`open: townGo, left:`, `open: townGo, play: p => townPlay(p.key), left:`);
rep(`else town.inst.rename(p => townName(p.theme, p.game));`, `else town.inst.rename(p => p.artist ? p : townName(p.theme, p.game));`);
rep(`dlg.classList.add('on'); town.took = performance.now() - t0;`, `dlg.classList.add('on'); town.took = performance.now() - t0; town.inst.mode(town.mode); (window.requestIdleCallback || setTimeout)(() => townHang(), { timeout: 900 });`);
rep(`function townBar() {
  const games = town.mode === 'games', G = games ?`, `function townBar() {
  const games = town.mode === 'games', music = town.mode === 'music', G = music ? townMu.A ? Object.values(townMu.A.lands).filter(l => l.artists.length).map(l => [l.name, l.artists.map(a => 'artist:' + a.key)]) : [] : games ?`);
rep(`$('twNight').hidden = !games; $('twLook').hidden = games; $('townDlg').setAttribute('aria-label', games ? 'Vesper: games' : 'Vesper: themes');`, `$('twNight').hidden = !games; $('twLook').hidden = games || music; $('twFind').placeholder = music ? 'Find an artist' : 'Find a place'; $('townDlg').setAttribute('aria-label', music ? 'Vesper: music' : games ? 'Vesper: games' : 'Vesper: themes');`);
rep(`town.inst.find(on ? townPlaces().filter(p => list.includes(games ? p.game : p.theme)).map(p => p.key) : null, 'most'); townSay(on ? \`\${n} places shine.\` : '');`, `town.inst.find(on ? music ? list : townPlaces().filter(p => list.includes(games ? p.game : p.theme)).map(p => p.key) : null, 'most'); townSay(on ? music ? \`\${plural(list.length, 'artist', 'artists')}. Enter plays them all.\` : \`\${n} places shine.\` : ''); town.land = on && music ? g : '';`);
rep(`function townFind(q) {`, `/* ---------- the music of the town: every artist on something that carries names (town/music.js: in which land, town/hang.js: on which thing, town/signs.js: how it looks there) ---------- */
const townMu = { J: null, A: null, hang: null, H: null, inst: null, pics: new Map() };
async function townPeople() {   // cheap when nothing is new; what is new is kept (homes and signs: nobody moves because a song was added)
  for (const f of ['kinds', 'music', 'hang', 'signs']) await roomFile(\`town/\${f}.js\`); const m = townMu; if (!m.J) m.J = (await (await fetch('town/signs.json')).json()).signs; const S = sndSpace();
  m.A = TownMusic.lands(libTracks(), store.plays, S.n ? { n: S.n, D: S.D, X: S.X, T: S.T, P: snd.P } : null, { put: store.townPut || {}, homes: store.townHomes || {} }); m.hang = TownHang.hang(m.A, m.J, { fit: TownSign.fit, hung: store.townHung || {} });
  if (m.A.homes !== store.townHomes || m.hang.hung !== store.townHung) { store.townHomes = m.A.homes; store.townHung = m.hang.hung; save(); } return m;
}
function townPic(a) {   // the cover of their most played song, or the sleeve the player draws for one that has none
  const own = coverFor(a.songs, a.key), get = u => new Promise(y => { const i = new Image(); i.onload = () => y(i); i.onerror = () => y(null); i.src = u; }), P = townMu.pics; if (P.has(a.key)) return P.get(a.key);
  const p = own ? get(own.cover) : new Promise(y => { sleeve(a.songs[0], 384, u => get(u).then(y), 'bare'); setTimeout(y, 4000, null); }); P.set(a.key, p); if (P.size > 160) P.delete(P.keys().next().value); return p;
}
const townCard = async on => TownHang.card(on.artist, { plays: playsOf, sleeve: await townPic(on.artist), more: await Promise.all(on.more.map(async a => TownHang.card(a, { plays: playsOf, sleeve: await townPic(a) }))) });
function townSpot(s) { const q = s.faces.filter(f => f.quad && f.kind !== 'mirror').map(f => f.hit || f.quad), X = q.flat().map(p => p[0]), Y = q.flat().map(p => p[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y); return [(a + b) / 2, (c + d) / 2, b - a, d - c, ...q.map(p => p.flat())]; }
function townArtists() {   // everybody as a place of the town; who has no sign of their own waits for a search or for their song
  const { A, hang } = townMu, out = []; for (const [key, a] of A.at) { const h = hang.at.get(key); if (!h) continue; const extra = [...hang.on.values()].filter(o => o.second && o.artist === a).map(o => o.sign), where = {}; for (const s of [h.sign, ...extra]) if (!where[s.view]) where[s.view] = townSpot(s); const c = coverFor(a.songs, a.key), on = hang.on.get(h.sign.id);
    out.push({ key: 'artist:' + key, artist: true, district: a.land, where, name: a.name, kind: plural(a.n, 'song', 'songs'), say: plural(a.n, 'song', 'songs'), pic: c ? { src: c.cover, w: 120, h: 120 } : null, sign: h.sign.id, extra: extra.map(s => s.id), bare: h.sign.bare, waits: !h.own, on: h.own ? null : { artist: a, more: h.sign.takes && on ? [on.artist, ...on.more].slice(0, h.sign.takes - 1) : [] } }); }
  return out;
}
async function townHang() {
  const inst = town.inst; if (!inst || town.hanging) return; town.hanging = true; try { const m = await townPeople(); if (town.inst !== inst) return; if (m.inst !== inst) { m.inst = inst; m.H = TownHung.create({ draw: inst.draw, base: 'town/', who: townCard }); m.H.set(m.J, m.hang); inst.hung(m.H); } else m.H.set(m.J, m.hang);
    inst.artists(townArtists()); inst.mode(town.mode); if (town.mode === 'music') townBar(); townNow(); } catch (e) { console.warn('town: the music: ' + e.message); } finally { town.hanging = false; }
}
// who is playing now: their lamps stay up, and the land drifts that way when nobody touches it
function townNow() { const m = townMu, inst = town.inst; if (!inst || !m.hang || m.inst !== inst) return; const a = current && m.A.at.get(current.akeys[0]), h = a && m.hang.at.get(a.key); if (!h) return inst.now(null); if (h.own || !$('twFind').value) inst.guest(h.own ? null : 'artist:' + a.key); const [x] = townSpot(h.sign); inst.now({ signs: [h.sign.id, ...[...m.hang.on.values()].filter(o => o.second && o.artist === a).map(o => o.sign.id)], view: h.sign.view, x }); }
function townPlay(key) { const a = townMu.A && townMu.A.at.get(key.slice(7)); if (!a) return; playGroup(a.songs.slice().sort(byOrder), false); townSay(\`\${a.name}. \${TownMusic.because(a)}\`, 4500); }
function townMove(key, land) { (store.townPut = store.townPut || {})[key] = land; save(); townHang(); }   // "Move to …": land is an id of town/land.js, or 'dry:1' for a corner of it
function townFindMusic(q) { const hits = townMu.A ? TownMusic.find(townMu.A, q).map(a => 'artist:' + a.key) : []; town.inst.find(q.trim() ? hits : null, 'first'); townSay(!q.trim() ? '' : hits.length ? plural(hits.length, 'artist.', 'artists.') : \`Nobody called “\${q.trim()}”.\`, 5000); townNow(); return hits; }
function townFind(q) {
  if (town.mode === 'music') return townFindMusic(q);`);
rep(`function townFind(q) {
  if (town.mode === 'music') return townFindMusic(q);   // the same rules`, `function townFind(q) {   // the same rules`);
rep(`  const text = q.trim().toLowerCase().replace(/[’']/g, ''), words = text.split(/[\\s-]+/).filter(Boolean), one = w => [w, w.replace(/ies$/, 'y')`, `  if (town.mode === 'music') return townFindMusic(q);
  const text = q.trim().toLowerCase().replace(/[’']/g, ''), words = text.split(/[\\s-]+/).filter(Boolean), one = w => [w, w.replace(/ies$/, 'y')`);
rep(`if (h.length) town.inst.go(h[0]); }`, `if (h.length) town.inst.go(h[0]); else if (town.mode === 'music' && town.land) { const l = Object.values(townMu.A.lands).find(l => l.name === town.land); playGroup(l.artists.flatMap(a => a.songs), true); townSay(l.name + '.'); } }`);
// a new song: its light goes on. Two computers become one: whoever has a home keeps it
rep(`  showNow(); markCurrent(); renderUpNext();
  store.last = { key: t.key, time: 0 }; save();`, `  showNow(); markCurrent(); renderUpNext(); if (town.on) townNow();
  store.last = { key: t.key, time: 0 }; save();`);
rep(`for (const k of ['edits', 'merge', 'cuts', 'lyrOff', 'podPos'])`, `for (const k of ['edits', 'merge', 'cuts', 'lyrOff', 'podPos', 'townPut', 'townHomes', 'townHung'])`);
rep(`a('Games', 'i-pad', () => gamesOpen(), 'games play arcade all town vesper');`, `a('Games', 'i-pad', () => gamesOpen(), 'games play arcade all town vesper'); a('Your music in Vesper', 'i-palette', () => musicTown(), 'town vesper music artists map signs lands');`);
rep(`townSay('Drag to look around. Click a place to go there.', 6500);`, `townSay(town.mode === 'music' ? 'Drag to look around. Click a name to play it.' : 'Drag to look around. Click a place to go there.', 6500);`);
fs.writeFileSync(F, s.replace(/\n/g, nl)); console.log('index.html: done');
