'use strict';
/* Loudbox on a phone: your library, played from the PC. See phone-server.js for what the PC lets it do.
   The music is one plain <audio> element, with no Web Audio: that is what keeps playing with the screen locked,
   on iPhone above all. The next song starts in the same element, from its own "ended" event, for the same reason. */
const $ = id => document.getElementById(id);
const el = $('player');
const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const SVG = 'http://www.w3.org/2000/svg';
const svgIcon = name => { const s = document.createElementNS(SVG, 'svg'), u = document.createElementNS(SVG, 'use'); u.setAttribute('href', '#i-' + name); s.append(u); return s; };
const setIcon = (btn, name) => btn.querySelector('use').setAttribute('href', '#i-' + name);
const fmt = s => {
  s = Math.max(0, Math.floor(isFinite(s) ? s : 0));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
const plain = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
const coverUrl = t => t.c ? '/cover/' + encodeURIComponent(t.k) : '/icon.png';

/* ---------- what this phone remembers ---------- */
const mem = Object.assign({ shuffle: false, repeat: 'off', sort: 'order', likes: {}, last: null, from: '' },
  (() => { try { return JSON.parse(localStorage.getItem('loudbox') || '{}'); } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem('loudbox', JSON.stringify(mem)); } catch (e) { /* private window or full: it just forgets */ } };

let tracks = [], byKey = new Map(), playlists = [], pcLikes = new Set();
// The PC's likes, plus what you changed here. Changes made here stay on this phone: the PC's library is read-only.
const liked = t => mem.likes[t.k] != null ? mem.likes[t.k] : pcLikes.has(t.k);
const CODECS = { opus: 'audio/ogg; codecs="opus"', ogg: 'audio/ogg; codecs="vorbis"', flac: 'audio/flac', m4a: 'audio/mp4; codecs="mp4a.40.2"', mp3: 'audio/mpeg', wav: 'audio/wav', aac: 'audio/aac', webm: 'audio/webm; codecs="opus"' };
const canPlay = {};
for (const x in CODECS) canPlay[x] = !!el.canPlayType(CODECS[x]);
const playable = t => !!t && canPlay[t.x] !== false;

let now = null, order = [], pos = -1, queue = [], base = [], fromQueue = false, nexts = 0, fresh = 0;
// now: the song that's loaded; order: the list being played, pos: where in it; queue: songs you added, which go
// first (fromQueue: now is one of those); base: the list before shuffling

/* ---------- pairing ---------- */
function showPairing(text) {
  el.pause(); closeAll();
  $('app').hidden = $('bar').hidden = true; $('pairing').hidden = false;
  if (text) $('pairText').textContent = text;
  if (/Android/.test(navigator.userAgent)) fetch('/Loudbox.apk', { method: 'HEAD' }).then(r => { $('getApp').hidden = !r.ok; }, () => {});
}
async function pair(body) {
  $('pairErr').textContent = '';
  try {
    const r = await (await fetch('/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();
    if (r.ok) { location.reload(); return; }   // start afresh: covers asked for while unpaired failed
    $('pairErr').textContent = r.message || 'That didn’t work. Try again.';
  } catch (e) { $('pairErr').textContent = 'Can’t reach your PC. Check that Loudbox is open there and both are on the same Wi-Fi.'; }
}
$('pairForm').addEventListener('submit', e => {
  e.preventDefault();
  const code = $('code').value.replace(/\D/g, '');
  if (code.length === 6) pair({ code }); else $('pairErr').textContent = 'The code has 6 digits.';
});

/* ---------- the library ---------- */
let libTag = '';
// 'ok', 'same', 'unpaired' or 'away' (the PC didn't answer)
async function loadLibrary() {
  let r, lib;
  try { r = await fetch('/library', { cache: 'no-cache' }); } catch (e) { return 'away'; }
  if (r.status === 401) return 'unpaired';
  if (!r.ok) return 'away';
  const tag = r.headers.get('etag');
  if (tag && tag === libTag) return 'same';
  try { lib = await r.json(); } catch (e) { return 'away'; }
  libTag = tag;
  tracks = lib.tracks;
  for (const t of tracks) { t.artists = t.a.split(/\s*,\s*/).filter(Boolean); t.hay = plain(`${t.t} ${t.a} ${t.al}`); }
  byKey = new Map(tracks.map(t => [t.k, t]));
  pcLikes = new Set(lib.likes);
  for (const k in mem.likes) if (mem.likes[k] === pcLikes.has(k)) delete mem.likes[k];   // the PC agrees by now
  const m = new Map();
  for (const t of tracks) { if (!m.has(t.p)) m.set(t.p, []); m.get(t.p).push(t); }
  playlists = [...m].map(([name, list]) => ({ name, list: list.sort(byOrder) }));
  for (const l of lib.lists) playlists.push({ name: String(l.name), list: l.keys.map(k => byKey.get(k)).filter(Boolean) });
  playlists.sort((a, b) => collator.compare(a.name, b.name));
  const has = k => byKey.has(k), here = order[pos];
  order = order.filter(has); base = base.filter(has); nexts = queue.slice(0, nexts).filter(has).length; fresh = 0; queue = queue.filter(has); pos = Math.max(0, order.indexOf(here));
  if (now && has(now.k)) now = byKey.get(now.k);
  const cant = tracks.filter(t => !playable(t)).length;
  $('note').hidden = !cant;
  if (cant) $('note').textContent = `${plural(cant, 'song')} can’t play here, because this phone’s browser doesn’t know their format. ${/iPhone|iPad|Macintosh/.test(navigator.userAgent) ? 'iOS 18.4 and later can play them.' : 'Updating the browser usually helps.'}`;
  return 'ok';
}
const byOrder = (a, b) => collator.compare(a.p, b.p) || (a.n ?? 1e9) - (b.n ?? 1e9) || collator.compare(a.t, b.t);
const SORTS = { title: (a, b) => collator.compare(a.t, b.t), artist: (a, b) => collator.compare(a.a, b.a) || byOrder(a, b), new: (a, b) => b.at - a.at };

/* ---------- the list ---------- */
let view = 'songs', detail = null, rows = [], songsShown = [], drawn = 0;   // detail: { kind, name, list } for one artist or playlist
let artistList = null, artistsFrom = null;
function artists() {
  if (artistsFrom === tracks) return artistList;
  const m = new Map();
  for (const t of tracks) t.artists.forEach((name, i) => {
    const k = plain(name);
    let g = m.get(k); if (!g) m.set(k, g = { name, list: [], lead: 0 });
    g.list.push(t); if (!i) g.lead++;
  });
  artistsFrom = tracks;
  // like on the PC: songwriters credited on songs don't get a page unless a song is theirs first
  return artistList = [...m.values()].filter(g => g.lead).sort((a, b) => collator.compare(a.name, b.name));
}
function render(keepPlace) {
  const words = plain($('q').value).split(/\s+/).filter(Boolean), hit = s => words.every(w => s.includes(w));
  const group = kind => g => ({ kind, group: g });
  rows = []; songsShown = [];
  if (detail) songsShown = detail.list.slice();
  else if (words.length) {
    const names = artists().filter(g => hit(plain(g.name))).sort((a, b) => b.list.length - a.list.length).slice(0, 4);
    rows = [...playlists.filter(p => hit(plain(p.name))).map(group('playlist')), ...names.map(group('artist'))];
    songsShown = tracks.filter(t => hit(t.hay));
    if (rows.length && songsShown.length) rows.push({ head: 'Songs' });
  } else if (view === 'songs') songsShown = tracks.slice();
  else if (view === 'liked') songsShown = tracks.filter(liked);
  else rows = view === 'artists' ? artists().map(group('artist')) : playlists.map(group('playlist'));
  const inOrder = detail && detail.kind === 'playlist';   // an imported playlist has an order of its own
  if (SORTS[mem.sort]) songsShown.sort(SORTS[mem.sort]); else if (!inOrder) songsShown.sort(byOrder);
  for (const t of songsShown) rows.push({ song: t });
  if (!rows.length) rows.push({ none: words.length ? `Nothing matches “${$('q').value.trim()}”.` : view === 'liked' && !detail ? 'No liked songs yet. Tap the heart while a song plays.' : 'No music yet. Add some in Loudbox on your PC.' });

  $('title').textContent = detail ? detail.name : 'Music';
  $('back').hidden = !detail; $('q').hidden = $('tabs').hidden = !!detail;
  $('count').textContent = songsShown.length ? plural(songsShown.length, 'song') : '';
  $('tools').hidden = !songsShown.length; $('sort').value = mem.sort;
  for (const b of $('tabs').children) if (b.dataset.view === view && !words.length) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  $('list').textContent = '';
  const want = keepPlace ? drawn : 0; drawn = 0;
  do drawMore(); while (drawn < want && drawn < rows.length);
  if (!keepPlace) scrollTo(0, 0);
}
function pic(t) {
  const a = make('span', 'art');
  if (t) { const i = new Image(); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = coverUrl(t); a.append(i); }
  return a;
}
// a picture, two lines of text and, for songs, one button at the end
function row(cls, t, title, under, onTap, btn) {
  const li = make('li', cls), go = make('button', 'go'), what = make('span', 'what');
  what.append(make('b', '', title), make('small', '', under));
  go.append(pic(t), what); go.onclick = onTap; li.append(go);
  if (btn) { const b = make('button', 'ib'); b.setAttribute('aria-label', btn.label); b.append(svgIcon(btn.icon)); b.onclick = btn.run; li.append(b); }
  return li;
}
function drawMore() {
  const bit = document.createDocumentFragment();
  for (const r of rows.slice(drawn, drawn + 60)) {
    if (r.head || r.none) bit.append(make('li', r.head ? 'h' : 'none', r.head || r.none));
    else if (r.group) bit.append(row(r.kind === 'artist' ? 'round' : '', r.group.list.find(t => t.c), r.group.name, plural(r.group.list.length, 'song'), () => openDetail({ kind: r.kind, ...r.group })));
    else {
      const t = r.song, li = row((now && now.k === t.k ? 'on' : '') + (playable(t) ? '' : ' cant'), t, t.t, t.a, () => playFrom(songsShown.map(x => x.k), t.k), { icon: 'more', label: `Options for ${t.t}`, run: () => openMenu(t) });
      li.dataset.k = t.k; bit.append(li);
    }
  }
  drawn = Math.min(rows.length, drawn + 60);
  $('list').append(bit);
}
const fill = () => { while (drawn < rows.length && !$('app').hidden && $('end').getBoundingClientRect().top < innerHeight + 1200) drawMore(); };
addEventListener('scroll', fill, { passive: true });
addEventListener('resize', fill);
let qTimer = 0;
$('q').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(render, 120); });
$('q').addEventListener('keydown', e => { if (e.key === 'Enter') $('q').blur(); });
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-view]'); if (!b) return; view = b.dataset.view; $('q').value = ''; render(); });
$('sort').addEventListener('change', () => { mem.sort = $('sort').value; save(); render(); });
$('playAll').onclick = () => { mem.shuffle = false; playFrom(songsShown.map(t => t.k)); };
$('shuffleAll').onclick = () => { mem.shuffle = true; playFrom(songsShown.map(t => t.k)); };

/* ---------- pages on top of each other: the phone's own Back gesture closes the top one ---------- */
const layers = [];   // each one is the function that closes it
function openLayer(close) { layers.push(close); history.pushState({ depth: layers.length }, ''); }
function back() { if (layers.length) history.back(); }
let afterBack = null;
addEventListener('popstate', e => {
  const depth = e.state && e.state.depth || 0;
  while (layers.length > depth) layers.pop()();
  const go = afterBack; afterBack = null; if (go) go();
});
function closeAll() { while (layers.length) layers.pop()(); history.replaceState(null, ''); }
function openDetail(d) {
  const was = detail, at = scrollY;
  detail = d; render();
  openLayer(() => { detail = was; render(); while (drawn < rows.length && document.documentElement.scrollHeight < at + innerHeight) drawMore(); scrollTo(0, at); });
}
$('back').onclick = back;
$('barOpen').onclick = () => {
  if (!$('now').hidden) return;
  $('now').hidden = false; document.body.style.overflow = 'hidden'; showQueue(false);
  openLayer(() => { $('now').hidden = true; document.body.style.overflow = ''; });
};
$('nowClose').onclick = back;
let menuFor = null;
function openMenu(t) {
  menuFor = t;
  $('menu').querySelector('b').textContent = t.t; $('menu').querySelector('small').textContent = t.a;
  $('menu').querySelector('[data-do=like]').textContent = liked(t) ? 'Remove from liked' : 'Like';
  $('menu').querySelector('[data-do=artist]').hidden = !!detail && detail.kind === 'artist' && plain(detail.name) === plain(t.artists[0]);
  $('menu').hidden = $('shade').hidden = false;
  openLayer(() => { $('menu').hidden = $('shade').hidden = true; });
}
$('shade').onclick = back;
$('menu').addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b) return;
  const t = menuFor, what = b.dataset.do;
  if (what === 'next' || what === 'queue') {
    if (!playable(t)) toast('This phone’s browser can’t play that song’s format.');
    else if (!now) playFrom([t.k]);
    else { if (what === 'next') { queue.unshift(t.k); nexts++; } else queue.splice(nexts + fresh++, 0, t.k); remember(); toast(what === 'next' ? 'Plays next.' : 'Added to the queue.'); }
  } else if (what === 'like') toggleLike(t);
  else if (what === 'artist') afterBack = () => { const g = artists().find(x => plain(x.name) === plain(t.artists[0])); if (g) openDetail({ kind: 'artist', ...g }); };
  back();
});
addEventListener('keydown', e => { if (e.key === 'Escape') back(); });
let toastTimer = 0;
function toast(text) { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2800); }

/* ---------- playing ---------- */
const mix = list => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } return list; };
function arrange(key) {
  if (mem.shuffle) { const rest = mix(base.filter(k => k !== key)); order = key == null ? rest : [key, ...rest]; pos = 0; }
  else { order = base.slice(); pos = key == null ? 0 : Math.max(0, order.indexOf(key)); }
}
function playFrom(keys, key) {
  if (key != null && !playable(byKey.get(key))) { toast('This phone’s browser can’t play that song’s format.'); return; }
  base = keys; arrange(key);
  while (pos < order.length && !playable(byKey.get(order[pos]))) pos++;
  if (pos >= order.length) { pos = 0; toast('This phone’s browser can’t play these songs’ format.'); return; }
  mem.from = detail ? detail.name : $('q').value.trim() ? 'Search' : view === 'liked' ? 'Liked songs' : 'All music';
  fromQueue = false; failures = 0; load(byKey.get(order[pos]), true);
}
let startAt = 0, lastTime = 0, failures = 0;
function load(t, play, at = 0) {
  if (!t) return;
  if (now !== t) fresh = 0; now = t; startAt = lastTime = at; stopRetry();
  el.src = '/song/' + encodeURIComponent(t.k) + (play ? '' : '?wait');   // "wait": not playing yet, so the PC needn't stay awake for it
  if (play) el.play().catch(() => { /* paused by the system, or it failed: "error" below deals with that */ });
  showNow(); remember();
}
el.addEventListener('loadedmetadata', () => { if (startAt > 1 && startAt < el.duration - 1) el.currentTime = startAt; startAt = 0; tick(); });
// songs you queue go right behind the "Play next" ones (nexts), ahead of what was queued during earlier songs; fresh: how many since this song began, they keep their order
function unqueue(at, n) { const out = queue.splice(at, n); for (let i = 0; i < out.length; i++) { if (at < nexts) nexts--; else if (at < nexts + fresh) fresh--; } return out; }
// where the next song is: { q } in the queue or { i } in the list
function upcoming(wrap) {
  const q = queue.findIndex(k => playable(byKey.get(k))); if (q >= 0) return { q };
  for (let i = pos + 1; i < order.length; i++) if (playable(byKey.get(order[i]))) return { i };
  if (wrap) for (let i = 0; i < order.length; i++) if (playable(byKey.get(order[i]))) return { i };
  return null;
}
function next(auto) {
  if (auto && mem.repeat === 'one') { el.currentTime = 0; el.play().catch(() => {}); return; }
  const n = upcoming(!auto || mem.repeat === 'all');
  if (!n) { load(now, false); return; }   // the list is over: stop, ready to play the last song again
  fromQueue = n.q != null;
  if (fromQueue) load(byKey.get(unqueue(0, n.q + 1).pop()), true);
  else { pos = n.i; load(byKey.get(order[pos]), true); }
}
function prev() {
  if (!now) return;
  let i = fromQueue ? pos : pos - 1;
  while (i >= 0 && !playable(byKey.get(order[i]))) i--;
  if (el.currentTime > 4 || i < 0) { el.currentTime = 0; tick(); return; }
  pos = i; fromQueue = false; load(byKey.get(order[pos]), true);
}
function toggle() {
  if (!now) return;
  if (!el.paused) { stopRetry(); el.pause(); } else if (el.error) load(now, true, lastTime); else el.play().catch(() => {});
}
$('barPlay').onclick = $('kPlay').onclick = toggle;
$('barNext').onclick = $('kNext').onclick = () => { failures = 0; next(false); };
$('kPrev').onclick = prev;
$('kShuffle').onclick = () => { mem.shuffle = !mem.shuffle; if (order.length) arrange(order[pos]); showModes(); remember(); };
$('kRepeat').onclick = () => { mem.repeat = { off: 'all', all: 'one', one: 'off' }[mem.repeat]; showModes(); remember(); };
function toggleLike(t) {
  const on = !liked(t);
  if (on === pcLikes.has(t.k)) delete mem.likes[t.k]; else mem.likes[t.k] = on;
  save(); showNow(); if (view === 'liked' && !detail) render(true);
  toast(on ? 'Liked on this phone.' : 'Removed from liked on this phone.');
}
$('nLike').onclick = () => now && toggleLike(now);

el.addEventListener('ended', () => next(true));
el.addEventListener('playing', () => { stopRetry(); showPlaying(); });
for (const e of ['play', 'pause']) el.addEventListener(e, () => { showPlaying(); alive(); });
el.addEventListener('timeupdate', () => { if (!el.error && !startAt && el.currentTime) { lastTime = el.currentTime; if (lastTime > 2) failures = 0; } tick(); });
el.addEventListener('seeked', tick);

/* When a song stops loading, the file can be the problem (then skip it) or the way to the PC (then wait for
   it, and go on from the same second once it answers). */
let retryTimer = 0, retries = 0;
function stopRetry() { clearTimeout(retryTimer); retryTimer = 0; retries = 0; }
el.addEventListener('error', async () => {
  const t = now, at = lastTime;
  let r = null;
  try { r = await fetch('/alive?playing=1', { cache: 'no-store' }); } catch (e) { /* the PC is away */ }
  if (!t || t !== now || !el.error) return;
  if (r && r.status === 401) { showPairing('Your PC doesn’t know this phone anymore. To pair it again, open Loudbox there, click the phone button and type the code.'); return; }
  if (r && r.ok) {
    if (++failures > 5) { toast('Several songs in a row wouldn’t play, so it stopped.'); return; }
    toast(`Couldn’t play “${t.t}”.`); next(false); return;
  }
  if (!retries) toast('Can’t reach your PC. The music goes on when it answers.');
  if (++retries > 60) { retries = 0; return; }   // about five minutes
  const n = retries;
  retryTimer = setTimeout(() => { load(t, true, at); retries = n; }, 5000);
});

// tells the PC a song is playing, so it doesn't fall asleep in the middle of it
function alive() { fetch('/alive?playing=' + (el.paused ? 0 : 1), { cache: 'no-store' }).catch(() => {}); }
setInterval(() => { if (!el.paused) alive(); }, 60000);

/* ---------- what's on screen ---------- */
// the accent follows the cover, like on the PC: its hue, as bright as reads well on the dark background
function accent(hex) {
  let h = 172, s = .62;
  if (/^#[0-9a-f]{6}$/i.test(hex)) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    const sat = d ? d / (1 - Math.abs(max + min - 1)) : 0;
    if (sat > .1) { h = ((max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360; s = Math.min(.85, Math.max(.5, sat)); }
  }
  document.documentElement.style.setProperty('--accent', `hsl(${h.toFixed(0)} ${(s * 100).toFixed(0)}% 74%)`);
}
function showNow() {
  $('bar').hidden = !now; if (!now) return;
  accent(now.col);
  const what = $('barOpen').querySelector('.what'), src = coverUrl(now);
  what.children[0].textContent = now.t; what.children[1].textContent = now.a;
  if ($('discPic').getAttribute('src') !== src) { $('discPic').src = src; $('barOpen').querySelector('.art').replaceWith(pic(now)); }
  $('nTitle').textContent = now.t; $('nArtist').textContent = now.a; $('from').textContent = fromQueue ? 'Added by you' : mem.from;
  $('nLike').setAttribute('aria-pressed', liked(now)); $('nLike').setAttribute('aria-label', liked(now) ? 'Remove from liked' : 'Like');
  document.title = now.t;
  for (const li of $('list').children) if (li.dataset.k) li.classList.toggle('on', li.dataset.k === now.k);
  if ('mediaSession' in navigator) {
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: now.t, artist: now.a, album: now.al, artwork: [{ src: new URL(src, location.href).href }] }); } catch (e) { /* no lock screen card */ }
  }
  showModes(); showPlaying(); showUpNext(); tick();
}
function showPlaying() {
  const on = !el.paused;
  for (const id of ['barPlay', 'kPlay']) { setIcon($(id), on ? 'pause' : 'play'); $(id).setAttribute('aria-label', on ? 'Pause' : 'Play'); }
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused';
}
function showModes() {
  $('kShuffle').setAttribute('aria-pressed', mem.shuffle);
  $('kRepeat').setAttribute('aria-pressed', mem.repeat !== 'off'); $('kRepeat').setAttribute('aria-label', { off: 'Repeat: off', all: 'Repeat: the list', one: 'Repeat: this song' }[mem.repeat]);
  $('kRepeat').querySelector('em').hidden = mem.repeat !== 'one';
}
let dragging = false;
function tick() {
  const known = isFinite(el.duration) && el.duration > 0, dur = known ? el.duration : now ? now.d : 0;
  const at = dragging ? $('seek').value / 1000 * dur : startAt || el.currentTime, part = dur ? Math.min(1, at / dur) : 0;
  if (!dragging) $('seek').value = Math.round(part * 1000);
  $('seek').style.setProperty('--at', (part * 100).toFixed(2) + '%'); $('seek').setAttribute('aria-valuetext', `${fmt(at)} of ${fmt(dur)}`);
  $('tNow').textContent = fmt(at); $('tAll').textContent = fmt(dur); $('barLine').style.transform = `scaleX(${part})`;
  if (known && 'mediaSession' in navigator && navigator.mediaSession.setPositionState) {
    try { navigator.mediaSession.setPositionState({ duration: el.duration, position: Math.min(el.currentTime, el.duration), playbackRate: 1 }); } catch (e) { /* between songs */ }
  }
}
$('seek').addEventListener('input', () => { dragging = true; tick(); });
$('seek').addEventListener('change', () => { dragging = false; if (isFinite(el.duration)) el.currentTime = $('seek').value / 1000 * el.duration; tick(); });

function showQueue(on) { $('queue').hidden = !on; $('disc').hidden = on; $('nowQueue').setAttribute('aria-pressed', on); if (on) { showUpNext(); $('queue').scrollTop = 0; } }
$('nowQueue').onclick = () => showQueue($('queue').hidden);
function showUpNext() {
  if ($('queue').hidden || $('now').hidden) return;
  const ul = $('upnext'), say = text => { const li = make('li'); li.append(make('small', '', text)); ul.append(li); };
  ul.textContent = '';
  const add = (k, i, yours) => {
    const t = byKey.get(k); if (!t) return;
    ul.append(row(playable(t) ? '' : 'cant', t, t.t, yours ? `${t.a} · added by you` : t.a, () => {
      if (!playable(t)) return;
      fromQueue = yours; if (yours) unqueue(0, i + 1); else pos = i;
      load(t, true); $('queue').scrollTop = 0;
    }, { icon: 'close', label: `Remove ${t.t}`, run: () => { if (yours) unqueue(i, 1); else { order.splice(i, 1); base = base.filter(b => b !== k); } remember(); } }));
  };
  queue.forEach((k, i) => add(k, i, true));
  order.slice(pos + 1, pos + 61).forEach((k, i) => add(k, pos + 1 + i, false));
  const left = order.length - pos - 61;
  if (left > 0) say(`and ${plural(left, 'more song')}`);
  if (!ul.children.length) say(mem.repeat === 'all' ? 'The list starts over after this song.' : mem.repeat === 'one' ? 'This song repeats.' : 'Nothing. The music stops after this song.');
}

/* ---------- the lock screen and headphone buttons ---------- */
if ('mediaSession' in navigator) {
  // no "skip 10 seconds" handlers: an iPhone would show those instead of previous and next
  const on = {
    play: () => { if (el.paused) toggle(); }, pause: () => { stopRetry(); el.pause(); },
    nexttrack: () => { failures = 0; next(false); }, previoustrack: prev,
    seekto: d => { if (d.seekTime != null) { el.currentTime = d.seekTime; tick(); } },
  };
  for (const a in on) try { navigator.mediaSession.setActionHandler(a, on[a]); } catch (e) { /* not on this phone */ }
}

/* ---------- picking up where you stopped ---------- */
function remember() { mem.last = now && { k: now.k, at: 0, base, order, pos, queue, nexts, fromQueue }; rememberTime(); showUpNext(); }
function rememberTime() { if (mem.last && now && mem.last.k === now.k) mem.last.at = startAt || Math.floor(el.currentTime) || 0; save(); }
el.addEventListener('pause', rememberTime);
addEventListener('pagehide', rememberTime);
document.addEventListener('visibilitychange', async () => {
  if (document.hidden) { rememberTime(); return; }
  if ($('app').hidden) return;
  const r = await loadLibrary();   // new songs, likes and names from the PC
  if (r === 'ok') { render(true); showNow(); } else if (r === 'unpaired') showPairing();
});

async function start() {
  const r = await loadLibrary();
  if (r === 'unpaired') { showPairing(); return false; }
  $('pairing').hidden = true; $('app').hidden = false;
  if (r === 'away') {
    $('tools').hidden = true; $('list').textContent = '';
    $('list').append(make('li', 'none', 'Can’t reach your PC. Open Loudbox there, and check that this phone is on the same Wi-Fi.'));
    setTimeout(start, 5000); return true;
  }
  const l = mem.last, has = k => byKey.has(k);
  if (!now && l && has(l.k) && Array.isArray(l.order)) {
    const here = l.order[l.pos];
    base = (l.base || []).filter(has); nexts = (l.queue || []).slice(0, l.nexts || 0).filter(has).length; queue = (l.queue || []).filter(has); fromQueue = !!l.fromQueue;
    order = l.order.filter(has); pos = Math.max(0, order.indexOf(here));
    load(byKey.get(l.k), false, l.at || 0);
  }
  render(); showNow();
  return true;
}
(async () => {
  // the QR code's secret comes after the #, so it never travels with the address; take it out of the address bar too
  const secret = /^#([0-9a-f]{20})$/.exec(location.hash)?.[1];
  history.replaceState(null, '', location.pathname);
  if (!(await start()) && secret) await pair({ secret });
})();
