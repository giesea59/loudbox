'use strict';
/* Films, on a friend's phone (the third tab of the party): bring one, vote for the next, and your car in the lot.
   A film stays in this phone. The PC says which piece it needs ("want"), and exactly that piece is sent; nothing is read before
   somebody at the PC has let the film in. While one of yours is shown, this phone is the projector: the page has to stay open. */
const films = { list: [], mine: new Map(), picked: new Map(), fly: new Map(), pics: new Map(), turn: Promise.resolve(), hiAt: 0, car: { paint: '', own: false, lights: false, hazard: false }, lot: null, sent: 0, sure: '' };   // mine: id -> { file, name, size }, as long as this page lives
const FILM = /\.(mp4|m4v|mov|3gp|webm|mkv|avi|divx|wmv|asf|flv|mpg|mpeg|vob|ts|m2ts|mts|ogv)$/i, gb = n => n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(n / 1e6))} MB`, hm = s => { const m = Math.round(s / 60); return m < 1 ? `${Math.round(s)} s` : m < 60 ? `${m} min` : `${m / 60 | 0} h ${m % 60} min`; };
const PAINTS = [['#B3262E', 'Red'], ['#D9692B', 'Orange'], ['#E3B23C', 'Yellow'], ['#3E7D4F', 'Green'], ['#2E8C8A', 'Teal'], ['#3B6FB6', 'Blue'], ['#5B4A9E', 'Violet'], ['#D98BA5', 'Pink'], ['#EDE6D6', 'Cream'], ['#3A3D44', 'Graphite']];

/* ---------- a look inside the file, here on the phone: what the picture and the sound are, how long it is, whether it's locked ---------- */
const VKIND = { avc1: 'h264', avc3: 'h264', hvc1: 'hevc', hev1: 'hevc', dvh1: 'hevc', dvhe: 'hevc', av01: 'av1', vp09: 'vp9', vp08: 'vp8', mp4v: 'mpeg4', 'jpeg': 'mjpeg', apcn: 'prores', apch: 'prores', apcs: 'prores', ap4h: 'prores' }, AKIND = { mp4a: 'aac', 'ac-3': 'ac3', 'ec-3': 'eac3', Opus: 'opus', fLaC: 'flac', '.mp3': 'mp3', dtsc: 'dts', sowt: 'pcm', twos: 'pcm', lpcm: 'pcm', samr: 'amr' };
const MKV = [[/^V_MPEG4\/ISO\/AVC/, 'h264'], [/^V_MPEGH/, 'hevc'], [/^V_AV1/, 'av1'], [/^V_VP9/, 'vp9'], [/^V_VP8/, 'vp8'], [/^V_MPEG2/, 'mpeg2video'], [/^V_/, 'mpeg4'], [/^A_AAC/, 'aac'], [/^A_AC3/, 'ac3'], [/^A_EAC3/, 'eac3'], [/^A_OPUS/, 'opus'], [/^A_VORBIS/, 'vorbis'], [/^A_FLAC/, 'flac'], [/^A_MPEG\/L3/, 'mp3'], [/^A_/, 'dts']];
async function lookInside(file) {
  const rd = async (a, n) => new DataView(await file.slice(a, Math.min(file.size, a + n)).arrayBuffer()), four = (v, at) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3)), k = { c: '', v: '', a: '', d: 0, w: 0, h: 0, pix: '', subs: 0, locked: false };
  const head = await rd(0, 16); if (head.byteLength < 12) return k;
  if (head.getUint32(0) === 0x1A45DFA3) { k.c = 'mkv'; await insideMkv(await rd(0, 1 << 20), k); return k; }
  if (!/^(ftyp|moov|mdat|wide|free|skip)$/.test(four(head, 4))) return k; k.c = 'mp4';
  async function* boxes(a, b, most) { for (let n = 0; a + 8 <= b && n < most; n++) { const v = await rd(a, 16); if (v.byteLength < 8) return; let s = v.getUint32(0), h = 8; if (s === 1 && v.byteLength >= 16) { s = Number(v.getBigUint64(8)); h = 16; } if (!s) s = b - a; if (s < h) return; yield { t: four(v, 4), at: a + h, end: Math.min(b, a + s) }; a += s; } }
  for await (const x of boxes(0, file.size, 4000)) if (x.t === 'moov') {
    for await (const y of boxes(x.at, x.end, 200)) {
      if (y.t === 'mvhd') { const v = await rd(y.at, 40), long = v.getUint8(0) === 1, s = v.getUint32(long ? 20 : 12); k.d = s ? (long ? Number(v.getBigUint64(24)) : v.getUint32(16)) / s : 0; }
      if (y.t === 'trak') { let kind = ''; for await (const z of boxes(y.at, y.end, 40)) if (z.t === 'mdia') for await (const m of boxes(z.at, z.end, 20)) {
        if (m.t === 'hdlr') kind = four(await rd(m.at, 16), 8);
        if (m.t === 'minf') for await (const s of boxes(m.at, m.end, 20)) if (s.t === 'stbl') for await (const e of boxes(s.at, s.end, 30)) if (e.t === 'stsd') {
          const v = await rd(e.at, 700); if (v.byteLength < 24) break; const f = four(v, 12); if (/^(encv|enca|drmi|drms)$/.test(f)) k.locked = true;
          if (kind === 'vide' && !k.v) { k.v = VKIND[f] || f; if (v.byteLength > 44) { k.w = v.getUint16(40); k.h = v.getUint16(42); } for (let i = 90; i < v.byteLength - 8; i++) if (four(v, i) === 'hvcC') { if ((v.getUint8(i + 5) & 31) === 2) k.pix = '10'; break; } } else if (kind === 'soun' && !k.a) k.a = AKIND[f] || f; else if (/^(sbtl|subt|text)$/.test(kind)) k.subs++;
        }
      } }
    } break;
  }
  return k;
}
async function insideMkv(v, k) {
  const name = (a, n) => { let s = ''; for (let i = 0; i < n && a + i < v.byteLength; i++) { const c = v.getUint8(a + i); if (c) s += String.fromCharCode(c); } return s; }, uint = (a, n) => { let x = 0; for (let i = 0; i < n; i++) x = x * 256 + v.getUint8(a + i); return x; };
  const el = a => { if (a >= v.byteLength - 12) return null; let b = v.getUint8(a), n = 1; while (n < 5 && !(b & 0x80 >> n - 1)) n++; const id = uint(a, n); a += n; b = v.getUint8(a); n = 1; while (n < 9 && !(b & 0x80 >> n - 1)) n++; if (n > 8) return null; let s = b & (0xFF >> n), open = s === 0xFF >> n; for (let i = 1; i < n; i++) { const c = v.getUint8(a + i); s = s * 256 + c; open &&= c === 255; } return { id, at: a + n, n: open ? Infinity : s }; };
  let scale = 1e6, d = 0; const walk = (a, b, t) => { for (let i = 0; i < 4000 && a < b; i++) { const x = el(a); if (!x) return true; const e = x.at + x.n;
    if (x.id === 0x18538067) { walk(x.at, Math.min(e, v.byteLength)); return true; } if (x.id === 0x1F43B675) return true; if (x.id === 0x1549A966 || x.id === 0x1654AE6B) { if (walk(x.at, e)) return true; } else if (x.id === 0x2AD7B1) scale = uint(x.at, x.n); else if (x.id === 0x4489) d = x.n === 8 ? v.getFloat64(x.at) : v.getFloat32(x.at);
    else if (x.id === 0xAE) { const y = {}; walk(x.at, e, y); if (y.type === 1 && !k.v) { k.v = y.codec; k.w = y.w | 0; k.h = y.h | 0; if (y.ten) k.pix = '10'; } else if (y.type === 2 && !k.a) k.a = y.codec; else if (y.type === 17) k.subs++; }
    else if (t) { if (x.id === 0x83) t.type = uint(x.at, x.n); else if (x.id === 0x86) { const s = name(x.at, x.n); t.codec = (MKV.find(m => m[0].test(s)) || [0, ''])[1]; t.hevc = /^V_MPEGH/.test(s); } else if (x.id === 0x63A2) { if (x.n > 2) t.ten = (v.getUint8(x.at + 1) & 31) === 2 && t.hevc; } else if (x.id === 0xE0) walk(x.at, e, t); else if (x.id === 0xB0) t.w = uint(x.at, x.n); else if (x.id === 0xBA) t.h = uint(x.at, x.n); }
    a = e; } return false; };
  try { walk(0, v.byteLength); } catch (e) { /* cut off: what was read counts */ } k.d = d * scale / 1e9;
}

/* ---------- bringing one ---------- */
$('filmPick').addEventListener('change', e => { const l = [...e.target.files]; e.target.value = ''; for (const f of l.slice(0, 3)) films.turn = films.turn.then(() => filmBring(f)).then(() => new Promise(r => setTimeout(r, 160))); });
for (const b of ['filmGo', 'lotScreen']) $(b).addEventListener('click', () => { awake(true); $('filmPick').click(); });
async function filmBring(file) {
  if (!FILM.test(file.name)) return filmSay(/\.(jpe?g|png|heic|webp|gif)$/i.test(file.name) ? 'That’s a photo. Pick a video.' : 'Loudbox doesn’t know that kind of file.'); let kind = {}; try { kind = await lookInside(file); } catch (e) { try { await file.slice(0, 16).arrayBuffer(); } catch (x) { return filmSay('This phone can’t read that file. If it’s in the cloud, load it onto the phone first.'); } }
  if (kind.locked) return filmSay('That film is copy-protected. It only plays in the app it was bought in.');
  const ref = Math.random().toString(36).slice(2, 10); films.picked.set(ref, file); filmSay(''); send({ t: 'film', do: 'bring', ref, name: file.name, size: file.size, kind }); buzz(12);
}
const filmSay = t => { $('filmErr').textContent = t; };
function filmHear(m) {
  if (m.do === 'no') { films.picked.delete(m.ref); filmSay(m.why); }
  else if (m.do === 'is') { const f = films.picked.get(m.ref); films.picked.delete(m.ref); if (f) films.mine.set(m.id, { file: f, name: f.name, size: f.size }); filmShow(); }
  else if (m.do === 'off') { films.mine.delete(m.id); filmShow(); }
  else if (m.do === 'other') { films.mine.delete(m.id); filmSay('That’s another file than the one that was playing. Pick the same one again.'); filmShow(); }
}
async function filmWant(m) {
  const f = films.mine.get(m.id); if (!f) return send({ t: 'film', do: 'lost', id: m.id }); const c = new AbortController(); films.fly.set(m.q, c);
  try { const r = await fetch('/party/film/' + m.q, { method: 'POST', headers: { 'content-type': 'application/octet-stream' }, body: f.file.slice(m.a, m.b), signal: c.signal }); if (r.ok) films.sent += m.b - m.a; }
  catch (e) { if (!c.signal.aborted) { try { await f.file.slice(m.a, m.a + 1).arrayBuffer(); } catch (x) { films.mine.delete(m.id); send({ t: 'film', do: 'lost', id: m.id }); filmSay('This phone can’t read the film any more. Pick it again and it goes on.'); } } }   // the line broke: the PC asks again. The file is gone: that has to be said
  films.fly.delete(m.q);
}
function filmsOpen() { films.hiAt = performance.now(); for (const id of films.mine.keys()) send({ t: 'film', do: 'back', id }); const p = films.car.paint; if (p) send(films.car.own ? { t: 'car', paint: p } : { t: 'car', paint: p, any: PAINTS.map(x => x[0]).sort(() => Math.random() - .5) }); if (films.car.lights) send({ t: 'sig', k: 'lights', on: true }); if (films.car.hazard) send({ t: 'sig', k: 'hazard', on: true }); }
/* a phone that slept, or lost the Wi-Fi for a moment, often thinks its line is still good. It asks every few seconds, and takes a new one when nothing comes back */
function filmsBeat() { if (!me || over) return; if (!document.hidden && ws && ws.readyState === 1 && performance.now() - films.hiAt > 7500) { const old = ws; old.onclose = old.onmessage = null; ws = null; for (const c of films.fly.values()) c.abort(); try { old.close(); } catch (e) { /* closed */ } $('lost').hidden = false; tries = 0; connect(); return; } send({ t: 'hi' }); }
setInterval(filmsBeat, 2500); document.addEventListener('visibilitychange', () => { if (!document.hidden && ws) { if (performance.now() - films.hiAt > 3500) films.hiAt = performance.now() - 5200; filmsBeat();   /* (an answer within two and a half seconds, or a new line) */ if (films.list.some(f => f.own)) awake(); } });
addEventListener('beforeunload', e => { if (films.list.some(f => f.own && f.on && f.state === 'ready' && !(f.keep && f.keep.state === 'done'))) e.preventDefault(); });

/* ---------- the screen stays on while this phone has a film to send ---------- */
let lock = null; async function awake(tap) {   // a page in the home network may not ask for that directly, but a phone doesn't sleep while a video runs: the little reel of light beside your film is one
  const v = $('awake'); if (!v.getAttribute('src')) v.src = '/awake.mp4'; if (v.paused) v.play().catch(() => {}); if (!tap && navigator.wakeLock && !lock) try { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => { lock = null; }; } catch (e) { /* not here */ }
}
function rest() { const v = $('awake'); if (!v.paused) v.pause(); if (lock) { lock.release().catch(() => {}); lock = null; } }

/* ---------- what there is to see ---------- */
const NEEDS = { '': 'Plays as it is', remux: 'Plays, the PC repacks it on the way', audio: 'Plays, the PC converts its sound', transcode: 'Plays, the PC converts it on the way', '?': 'The PC has a look first' };
function filmStateText(f) {
  const has = films.mine.has(f.id); if (f.keep && f.keep.state === 'done') return ['On the PC now. You can put your phone away.', 'good']; if (f.other) return ['That was another file. Pick the same one again.', 'bad']; if (!has) return ['Pick the file again and it goes on where it was.', 'bad'];
  if (f.state === 'asked') return [`Asking the PC to let it in. ${NEEDS[f.needs] || ''}.`, '']; if (f.state === 'look') return ['The PC is looking at it.', '']; if (f.state === 'bad') return [f.why, 'bad'];
  if (f.keep && f.keep.state === 'on') return [`Being copied to the PC: ${Math.round(f.keep.part * 100)} %. Keep this page open.`, '']; if (f.slow) return [`This Wi-Fi brings ${(f.rate / 1e6).toFixed(1)} MB a second, a little less than the film needs. It will stop now and then to catch up.`, 'bad'];
  return f.on ? ['On the screen now. Keep this page open: if the phone sleeps, the film waits.', 'good'] : ['Ready. Keep this page open and it can start any time.', 'good'];
}
const filmCover = () => { const f = films.list.find(x => x.on); return (f && films.pics.get(f.id)) || '/icon.png'; };
function filmPic(f) { const p = make('span', 'fpic'), src = films.pics.get(f.id); if (src) { const i = new Image(); i.alt = ''; i.src = src; p.append(i); } else p.innerHTML = '<svg><use href="#i-film"/></svg>'; return p; }
let shown = '';
function filmShow() {
  const now = JSON.stringify([films.sure, films.list.map(f => f.slow ? f : { ...f, rate: 0 }), [...films.mine.keys()], [...films.pics.keys()], st && st.film && [st.film.t, st.film.paused, st.film.asks, st.film.mine, st.film.rest]]); if (now === shown) return; shown = now;
  const L = films.list, own = L.filter(f => f.own), rest0 = L.filter(f => f.state === 'ready' && !f.on), on = L.find(f => f.on), st0 = st && st.film; $('myFilms').textContent = ''; $('nextFilms').textContent = '';
  for (const f of own) { const li = make('li', 'mine'), w = make('span', 'what'), [t, cls] = filmStateText(f), b = make('button', 'off'); w.append(make('b', '', f.title), make('small', cls, t)); if (f.on && films.mine.has(f.id) && !(f.keep && f.keep.state === 'done')) li.classList.add('live');
    if (!films.mine.has(f.id) && !(f.keep && f.keep.state === 'done')) { const a = make('button', 'again', 'Pick it again'); a.onclick = () => { awake(true); $('filmPick').click(); }; w.append(a); }
    b.innerHTML = '<svg><use href="#i-x"/></svg>'; b.setAttribute('aria-label', `Take back ${f.title}`); if (films.sure === f.id) { b.textContent = 'Stop it?'; b.classList.add('sure'); } b.onclick = () => { if (films.sure === f.id || !f.on) { films.sure = ''; send({ t: 'film', do: 'off', id: f.id }); films.mine.delete(f.id); films.list = films.list.filter(x => x !== f); filmShow(); } else { films.sure = f.id; filmShow(); setTimeout(() => { if (films.sure === f.id) { films.sure = ''; filmShow(); } }, 4000); } }; li.append(filmPic(f), w, b); $('myFilms').append(li); }
  for (const f of rest0.sort((a, b) => b.n - a.n)) { const li = make('li'), w = make('span', 'what'); w.append(make('b', '', f.title), make('small', '', `${f.own ? 'Yours' : f.by}${f.dur ? ' · ' + hm(f.dur) : ''}${f.here ? '' : ' · phone away'}`)); const b = make('button', 'vote'); b.innerHTML = '<svg><use href="#i-up"/></svg>'; b.append(f.n ? String(f.n) : 'Vote'); b.setAttribute('aria-pressed', f.mine); b.setAttribute('aria-label', `${f.mine ? 'Take back your vote for' : 'Vote for'} ${f.title}`); b.onclick = () => { f.mine = !f.mine; f.n += f.mine ? 1 : -1; send({ t: 'film', do: 'vote', id: f.id, on: f.mine }); buzz(12); filmShow(); }; li.append(filmPic(f), w, b); $('nextFilms').append(li); }
  if (st0 && $('coverPic').getAttribute('src') !== filmCover()) $('coverPic').src = filmCover(); $('nextFilmsBox').hidden = !rest0.length; $('filmGo').textContent = own.length ? 'Bring another film' : 'Bring a film'; $('filmNote').hidden = !!own.length; $('filmGo').classList.toggle('calm', own.length > 0);
  const busy = own.some(f => films.mine.has(f.id) && f.state !== 'bad' && !(f.keep && f.keep.state === 'done')); $('reel').hidden = !busy; if (busy) awake(); else rest();
  const scr = $('lotScreen'), src = on && films.pics.get(on.id), pause = !!st0 && !!st0.rest, title = pause ? rest0.length ? 'Vote for the next film' : 'Interval' : on ? on.title : st0 && st0.t; if (pause && !films.rest && rest0.length > 1) { if ($('films').hidden) toast('Interval. Vote for the next film, under Films.'); else $('nextFilmsBox').scrollIntoView({ block: 'center', behavior: 'smooth' }); } films.rest = pause; /* twenty seconds to vote: the list comes to the thumb */ $('lotPic').hidden = !src; if (src && $('lotPic').src !== src) $('lotPic').src = src; $('lotText').textContent = title || 'Bring a film'; scr.classList.toggle('lit', !!title); scr.disabled = !!title; $('lotBy').textContent = !title || pause ? '' : [on ? on.own ? 'Yours' : `Brought by ${on.by}` : '', st0 && st0.paused ? 'Paused' : ''].filter(Boolean).join(' · ');
  const ask = $('sigPause'); ask.disabled = !st0 || st0.paused; ask.setAttribute('aria-pressed', !!(st0 && st0.mine)); $('pauseN').textContent = st0 && st0.asks ? `Pause, please (${st0.asks})` : 'Pause, please';
}
setInterval(() => { const f = st && st.film; $('lotLine').style.transform = `scaleX(${f && f.dur ? Math.min(1, (f.at + (f.paused ? 0 : (performance.now() - f.got) / 1000)) / f.dur) : 0})`; }, 500);

/* ---------- your car ---------- */
function carKeep() { try { localStorage.setItem('party-car', JSON.stringify({ paint: films.car.paint })); } catch (e) { /* private window */ } }
for (const [c, n] of PAINTS) { const b = make('button'); b.type = 'button'; b.style.setProperty('--p', c); b.setAttribute('aria-label', n); b.dataset.p = c; b.onclick = () => { films.car.paint = c; films.car.own = true; carKeep(); send({ t: 'car', paint: c }); buzz(8); carShow(); }; $('paints').append(b); }
function carShow() { for (const b of $('paints').children) b.setAttribute('aria-pressed', b.dataset.p === films.car.paint); $('lot').classList.toggle('lights', films.car.lights); $('lot').classList.toggle('hazard', films.car.hazard); $('sigLights').setAttribute('aria-pressed', films.car.lights); $('sigHazard').setAttribute('aria-pressed', films.car.hazard); $('plate').textContent = me ? me.name : ''; if (films.lot) lotPaint(); }
$('sigHorn').addEventListener('pointerdown', () => { send({ t: 'sig', k: 'horn', on: true }); buzz([30, 40, 60]); const c = $('lotCar'); c.getAnimations().forEach(a => a.cancel()); c.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-1.2%) rotate(-.25deg)' }, { transform: 'translateY(.3%)' }, { transform: 'translateY(0)' }], { duration: 260, easing: 'ease-out' }); }); $('sigHorn').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') send({ t: 'sig', k: 'horn', on: true }); });
$('sigLights').onclick = () => { films.car.lights = !films.car.lights; send({ t: 'sig', k: 'lights', on: films.car.lights }); buzz(8); carShow(); }; let hazT = 0; $('sigHazard').onclick = () => { films.car.hazard = !films.car.hazard; send({ t: 'sig', k: 'hazard', on: films.car.hazard }); buzz(8); clearTimeout(hazT); if (films.car.hazard) hazT = setTimeout(() => { if (films.car.hazard) $('sigHazard').click(); }, 20000); carShow(); };   // applause ends by itself
$('sigPause').onclick = () => { const on = $('sigPause').getAttribute('aria-pressed') !== 'true'; send({ t: 'sig', k: 'pause', on }); buzz(12); if (on) toast('Asked. Snacks soon.'); };
/* the picture: the lot at dusk with a car in plain gray, a map of where its paint is, and what each of its lamps throws on it and on the ground, all from the same camera */
function lotLoad() { if (films.lot || lotLoad.busy) return; lotLoad.busy = true; const get = s => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; }); Promise.all([get('/lot.jpg'), get('/lot-paint.webp')]).then(([b, p]) => { films.lot = { b, p }; carShow(); }, () => { lotLoad.busy = false; }); }
function lotPaint() {
  const { b, p } = films.lot, c = $('lotCar'), key = films.car.paint; if (c.dataset.k === key) return; c.dataset.k = key; const W = c.width = p.width, H = c.height = p.height, g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(p, 0, 0); const d = g.getImageData(0, 0, W, H), a = d.data, hex = parseInt((key || '#B9BCC2').slice(1), 16), lin = x => Math.pow(x / 255, 2.2), P = [lin(hex >> 16), lin(hex >> 8 & 255), lin(hex & 255)], out = x => 255 * Math.pow(Math.min(1, x), 1 / 2.2);
  for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; const s = lin(a[i]) * 1.6, h = lin(a[i + 1]); for (let k = 0; k < 3; k++) a[i + k] = out(P[k] * s + h); } g.putImageData(d, 0, 0);
}
try { films.car.paint = JSON.parse(localStorage.getItem('party-car') || '{}').paint || ''; } catch (e) { /* private window */ } films.car.own = PAINTS.some(p => p[0] === films.car.paint); if (!films.car.own) films.car.paint = PAINTS[Math.random() * PAINTS.length | 0][0]; carShow();
