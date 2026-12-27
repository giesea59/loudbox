/* hang.js: who hangs where. music.js says in which land an artist lives, signs.json which things there carry a name; this puts the two together. Nothing here draws.

   TownHang.hang(town, signs, own) => { on, at, rest, hung }
     town     what TownMusic.lands gave          signs   signs.json's list (land, corner, size 1..3, from, guest, takes, view: see lab/town/signs/README.txt)
     own      { hung, fit }   hung: what came back the last time, kept by the page: whoever has a sign keeps it, unless somebody much bigger has none as good
                              fit(sign, { name }) => how high the letters come out there, in pixels of the picture (TownSign.fit), or left out
   it returns
     on       sign id -> { sign, artist, more, second, visit }      more: the other bills on the same board; second: the biggest of a land hangs once more, but only where both are never seen in
              one picture; visit: a guest in a land nobody lives in (at most two journeys each: rather a land without a name than one name everywhere). A sign that isn't in it stays as it was painted
     at       artist's key -> { sign, own }      own false: no sign of their own (a land with thirty artists has a dozen signs): the land's place for guests is put up for them when one looks for
              them or plays them: TownSign.both(S, at.sign, TownHang.card(artist, …)). So everybody can be found
     rest     land id -> the artists without a sign of their own, biggest first
     hung     to be stored and given back in own.hung (the very same object when nothing is new)
   TownHang.card(artist, { sleeve, plays, more }) => what TownSign draws: { key, name, songs, sleeve, more }. The most played song first, its title without what belongs in brackets */
(() => {
const stage = v => v.startsWith('near-') ? v : 'ring', mute = s => !s.faces.some(f => f.draw && (f.draw !== 'sleeve' || f.look && f.look.name));   // mute: a picture and no name on it
function hang(town, signs, own) {
  const fit = own && own.fit, before = own && own.hung || {}, on = new Map(), at = new Map(), rest = {}, seen = new Map(), trips = new Map(), next = {}, by = {}; for (const s of signs) (by[s.land] = by[s.land] || []).push(s);
  const high = (s, a) => { if (!fit) return 20; const k = s.id + '|' + a.key; let h = seen.get(k); if (h == null) seen.set(k, h = fit(s, a)); return h; };
  // how little a sign suits somebody: the best places first, letters that can be read, the right corner of the land (the first of a land gets its landmark, whatever corner that is)
  const cost = (s, a, i, most = 1e9) => { const c = s.size - 1 + i * .015 + (s.guest ? .9 : 0) + (s.corner != null && s.corner !== a.corner ? a.rank ? .45 : .01 : 0) + (mute(s) ? .8 : 0); if (mute(s) || c >= most) return c; /* (how high the letters come out is the slow part) */ const h = high(s, a); return c + (h < 6 ? 6 : h < 8 ? 1.6 : h < 11 ? .5 : 0); };
  for (const id in town.lands) {
    const L = town.lands[id], A = L.artists.filter(a => a.key !== 'unknown'), n = A.length, S = (by[id] || []).filter(s => !(s.from > n)), one = S.filter(s => !s.takes), bills = S.filter(s => s.takes), has = new Map(), who = new Map(), left = [];
    const put = (a, s) => { has.set(a, s); who.set(s, a); }, second = new Map();
    for (const a of A) { const s = one.find(s => s.id === before[a.key]); if (s && !who.has(s)) put(a, s); }
    const again = a => {   // the biggest of the land once more, on another stage than the first (from far away one sees the town, from near a street: never both)
      const f = has.get(a); if (!f || second.size) return; let b = null, bc = 3.2; one.forEach((s, i) => { if (who.has(s) || second.has(s) || stage(s.view) === stage(f.view)) return; const c = before['2:' + a.key] === s.id ? -1 : cost(s, a, i, bc); if (c < bc) { bc = c; b = s; } }); if (b) second.set(b, a); };
    A.forEach((a, r) => { if (r > 3 * one.length && !has.has(a)) return;   // the big ones choose first; who comes later may take over a sign only from somebody much smaller (who then looks again, further down)
      const mine = has.get(a), now = mine ? cost(mine, a, one.indexOf(mine)) - .9 : 99; let b = null, bc = now; if (!mine || r < 12) one.forEach((s, i) => { if (s === mine || second.has(s)) return; const h = who.get(s); if (h && h.q > a.q - 2) return; const c = cost(s, a, i, bc); if (c < bc) { bc = c; b = s; } });
      if (b && bc < 5) { const h = who.get(b); if (h) has.delete(h); if (mine) who.delete(mine); put(a, b); } if (!r) again(a); });
    for (const a of A) { const s = has.get(a); if (s) { on.set(s.id, { sign: s, artist: a, more: [] }); at.set(a.key, { sign: s, own: true }); next[a.key] = s.id; } else left.push(a); }
    for (const [s, a] of second) { on.set(s.id, { sign: s, artist: a, more: [], second: true }); next['2:' + a.key] = s.id; }
    // the boards that carry several bills: for those without a sign, who hung there keeps their place
    for (const s of bills) { const q = left.filter(a => before[a.key] === s.id).slice(0, s.takes); for (const a of left) if (q.length < s.takes && !q.includes(a) && !bills.some(o => o !== s && o.id === before[a.key])) q.push(a); if (!q.length) continue; for (const a of q) { left.splice(left.indexOf(a), 1); at.set(a.key, { sign: s, own: true }); next[a.key] = s.id; } on.set(s.id, { sign: s, artist: q[0], more: q.slice(1) }); }
    // a small library: who has a sign may hang there again as a picture without a name (a round sleeve on the sail)
    if (n && n < 4) for (const a of A) { if ([...second.values()].includes(a)) continue; const f = has.get(a), m = f && (by[id] || []).find(s => mute(s) && s.view === f.view && !on.has(s.id)); if (m) on.set(m.id, { sign: m, artist: a, more: [], second: true }); }
    const guest = S.find(s => s.guest) || one[0]; if (guest) { for (const a of left) at.set(a.key, { sign: guest, own: false }); for (const a of L.artists) if (a.key === 'unknown') at.set(a.key, { sign: guest, own: false }); } rest[id] = left;
    if (!n) for (const a of L.visits) { if ((trips.get(a) || 0) > 1) continue; let b = null, bc = 5; one.forEach((s, i) => { if (on.has(s.id)) return; const c = cost(s, a, i, bc); if (c < bc) { bc = c; b = s; } }); if (b) { on.set(b.id, { sign: b, artist: a, more: [], second: true, visit: true }); trips.set(a, (trips.get(a) || 0) + 1); } }
  }
  const same = Object.keys(next).length === Object.keys(before).length && Object.keys(next).every(k => before[k] === next[k]); return { on, at, rest, hung: same ? before : next };
}
const bare = t => String(t || '').replace(/\s*[([][^)\]]*\b(?:feat|ft|featuring|with|remaster(?:ed)?|live|official|explicit|clean|bonus|deluxe|radio|single|album|version|edit|mix|prod|video|audio|lyrics?|from)\b[^)\]]*[)\]]/gi, '').replace(/\s+-\s+(?:\d{4}\s+)?(?:remaster(?:ed)?|live|single|radio|album|mono|stereo|bonus|from)\b.*$/i, '').replace(/\s+(?:feat|ft)\.?\s.*$/i, '').trim() || String(t || '');
function card(a, o) { const p = o && o.plays, T = a.songs.slice(); if (p) T.sort((x, y) => (p(y) || 0) - (p(x) || 0)); return { key: a.key, name: a.name, songs: [...new Set(T.slice(0, 8).map(t => bare(t.title)))].slice(0, 3), sleeve: o && o.sleeve || null, more: o && o.more || [] }; }
window.TownHang = { hang, card, bare };
})();
