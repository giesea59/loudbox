'use strict';
/* A friend's phone at a Loudbox party: vote for songs, skip with the others, and use the scene's tool on the big screen.
   Everything goes through one connection to the PC (see "the party" in phone-server.js); the player there decides. */
const $ = id => document.getElementById(id), make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`; let ws = null, me = null, st = null, secret = '', tries = 0, over = false;
let toastTimer = 0; const toast = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 2600); };
const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* not on this phone */ } }, send = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };

/* ---------- joining ---------- */
function showJoin(text, askCode) { $('app').hidden = $('lost').hidden = true; $('join').hidden = false; if (text) $('joinText').textContent = text; $('codeRow').hidden = !askCode; try { $('name').value = $('name').value || localStorage.getItem('party-name') || ''; } catch (e) { /* private window */ } }
$('joinForm').addEventListener('submit', async e => {
  e.preventDefault(); const name = $('name').value.trim(); $('joinErr').textContent = ''; if (!name) return; try { localStorage.setItem('party-name', name); } catch (x) { /* private window */ }
  try { const r = await (await fetch('/party/join', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(secret ? { name, secret } : { name, code: $('code').value }) })).json(); if (r.ok) { tries = 0; connect(); } else { $('joinErr').textContent = r.message || 'That didn’t work. Try again.'; if (secret) { secret = ''; $('codeRow').hidden = false; } } }
  catch (x) { $('joinErr').textContent = 'Can’t reach the party. Are you on the same Wi-Fi?'; }
});
function connect() {
  if (over || (ws && ws.readyState < 2)) return; let opened = false; ws = new WebSocket(`ws://${location.host}/party/ws`);
  ws.onopen = () => { opened = true; tries = 0; $('join').hidden = $('lost').hidden = true; $('app').hidden = false; find(); };
  ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.t === 'me') { me = m; document.documentElement.style.setProperty('--me', m.color); } else if (m.t === 'state') { st = m; show(); } else if (m.t === 'view') { if (m.jpg) $('view').src = m.jpg; } else if (m.t === 'pool') poolHear(m.m); else if (m.t === 'found') { if (m.n === findN) showFound(m.list); } else if (m.t === 'bye') { over = true; showJoin(m.why, false); $('joinForm').hidden = true; } };
  ws.onclose = () => { ws = null; if (over) return; if (!opened && !me) { showJoin(null, !secret); return; } $('lost').hidden = false; if (++tries > 40) { showJoin('The party is gone. Scan the code on the screen to join again.', true); return; } setTimeout(connect, Math.min(4000, 500 * tries)); };
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && me && !over) connect(); });

/* ---------- what's on ---------- */
const coverUrl = t => t.c ? '/cover/' + encodeURIComponent(t.k) : '/icon.png'; let nowAt = 0, nowPos = 0;
function look(l) { const s = document.documentElement.style, put = (n, v) => { if (v && CSS.supports('color', v)) s.setProperty(n, v); }; put('--night', l.night); put('--deep', l.deep); put('--raise', l.raise); put('--text', l.text); put('--muted', l.muted); put('--accent', l.accent); put('--on', l.on); document.querySelector('meta[name=theme-color]').content = l.deep || '#1C1833'; }
function row(t, btn) { const li = make('li'), p = make('span', 'pic'), i = new Image(), w = make('span', 'what'); i.alt = ''; i.loading = 'lazy'; i.src = coverUrl(t); p.append(i); w.append(make('b', '', t.t), make('small', '', t.a + (t.by ? ` · ${t.by}` : ''))); li.append(p, w, btn); return li; }
function voteBtn(t, n, on) { const b = make('button', 'vote'); b.innerHTML = '<svg><use href="#i-up"/></svg>'; b.append(n ? String(n) : on ? '1' : 'Vote'); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `${on ? 'Take back your vote for' : 'Vote for'} ${t.t}`); b.onclick = () => vote(t, !on); return b; }
function vote(t, on) {
  if (!st || !st.songs) return; if (on && !(st.list || []).some(x => x.k === t.k) && (st.list || []).filter(x => x.own).length >= 5) return toast('You have five songs waiting. Let one play first.');
  if (st.now && st.now.k === t.k) return toast('That’s playing right now.'); send({ t: 'vote', k: t.k, on }); buzz(12); const old = (st.list || []).find(x => x.k === t.k); if (old) { old.mine = on; old.n += on ? 1 : -1; } else if (on) st.list = [...(st.list || []), { ...t, n: 1, mine: true, own: true, by: me && me.name }]; st.list = (st.list || []).filter(x => x.n > 0); show(); if (on && !old) toast(`“${t.t}” is in.`);
}
function show() {
  if (!st || st.wait) { $('nowT').textContent = 'The party starts in a moment'; return; } if (st.look) look(st.look); const n = st.now;
  $('nowT').textContent = n ? n.t : 'Nothing is playing yet'; $('nowA').textContent = n ? n.a : 'Vote for a song to start with'; $('nowBy').textContent = n && n.by ? `Picked by ${n.by}` : n && n.paused ? 'Paused' : ''; const src = n ? coverUrl(n) : '/icon.png'; if ($('coverPic').getAttribute('src') !== src) $('coverPic').src = src; if (n) { nowAt = performance.now(); nowPos = n.at || 0; }
  $('skip').hidden = !st.skip; if (st.skip) { $('skipN').textContent = `${st.skip.n}/${st.skip.need}`; $('skip').setAttribute('aria-pressed', st.skip.mine); $('skip').setAttribute('aria-label', `Skip this song: ${st.skip.n} of ${st.skip.need} votes`); }
  $('vote').classList.toggle('off', !st.songs); $('q').hidden = $('findBox').hidden = !st.songs; $('next').textContent = ''; for (const t of st.list || []) $('next').append(row(t, voteBtn(t, t.n, t.mine))); if (!(st.list || []).length) $('next').append(make('li', 'none', st.songs ? 'Nobody has voted yet. Pick something below.' : 'Voting is switched off right now.')); if (foundList) showFound(foundList);
  const pl = st.pool; $('poolGo').hidden = !pl || (!pl.wait && !pl.mine); if (pl && pl.play) $('poolGo').textContent = pl.play; if (pl && !pl.mine && !pl.wait && pool && !$('pool').hidden) poolClose();
  const T = st.tool; $('tabThrow').hidden = !st.throwing; if (!st.throwing && !$('throw').hidden) tab('vote'); $('toolTab').textContent = T ? T.name : 'Big screen'; $('toolT').textContent = T ? T.name : 'Cheer'; $('toolSay').textContent = T ? T.say : 'This scene has no tool, so it’s confetti. Tap anywhere.'; $('pad').style.aspectRatio = String(Math.max(.6, Math.min(3.2, st.asp || 1.78)));
}
setInterval(() => { const n = st && st.now; if (!n || !n.dur) { $('line').style.transform = 'scaleX(0)'; return; } const t = nowPos + (n.paused ? 0 : (performance.now() - nowAt) / 1000); $('line').style.transform = `scaleX(${Math.min(1, t / n.dur)})`; }, 250);
$('skip').onclick = () => { if (st && st.skip) { send({ t: 'skip', on: !st.skip.mine }); st.skip.n += st.skip.mine ? -1 : 1; st.skip.mine = !st.skip.mine; buzz(12); show(); } };
let findN = 0, findTimer = 0, foundList = null; function find() { send({ t: 'find', q: $('q').value.trim(), n: ++findN }); } $('q').addEventListener('input', () => { clearTimeout(findTimer); findTimer = setTimeout(find, 160); });
function showFound(list) { foundList = list; const q = $('q').value.trim(); $('findH').textContent = q ? (list.length ? 'Songs' : `Nothing here matches “${q}”`) : 'How about one of these?'; $('found').textContent = ''; const have = new Map(((st && st.list) || []).map(t => [t.k, t])); for (const t of list) { const h = have.get(t.k); $('found').append(row(t, voteBtn(t, h ? h.n : 0, !!h && h.mine))); } }

/* ---------- the games: this phone is the other player. The table is the same program as on the PC, which has the last word ---------- */
let pool = null, poolSt = null, poolG = '', poolF = ''; const GAMES = {   // each game's programs, in the order they need each other (phone-server.js lists the same ones), and how it's made
  pool: [['pool'], o => Pool.create(o)], bowling: [['parlor', 'bowling'], o => Bowling.create(o)], darts: [['parlor', 'darts'], o => Darts.create(o)], hoops: [['parlor', 'hoops'], o => Hoops.create(o)], skee: [['parlor', 'skee'], o => Skee.create(o)],
  archery: [['parlor', 'archery'], o => Archery.create(o)], axe: [['parlor', 'axe'], o => Axe.create(o)], boxing: [['parlor', 'boxing'], o => Boxing.create(o)], claw: [['parlor', 'claw'], o => Claw.create(o)], cornhole: [['parlor', 'cornhole'], o => Cornhole.create(o)], curling: [['parlor', 'curling'], o => Curling.create(o)],
  derby: [['parlor', 'derby'], o => Derby.create(o)], discgolf: [['parlor', 'discgolf'], o => Discgolf.create(o)], dunk: [['parlor', 'dunk'], o => Dunk.create(o)], foosball: [['parlor', 'foosball'], o => Foosball.create(o)], hill: [['parlor', 'hill-kit', 'hill-road', 'hill-cars', 'hill-art', 'hill-garage', 'hill'], o => Hill.create(o)],
  horseshoes: [['parlor', 'horseshoes'], o => Horseshoes.create(o)], penalty: [['parlor', 'penalty'], o => Penalty.create(o)], pinball: [['parlor', 'pinball', 'pinball-horizon', 'pinball-cove'], o => Pinball.create(o)], plinko: [['parlor', 'plinko'], o => Plinko.create(o)], pusher: [['parlor', 'pusher'], o => Pusher.create(o)],
  range: [['parlor', 'range'], o => Range.create(o)], shootout: [['parlor', 'shootout'], o => Shootout.create(o)], shuffle: [['parlor', 'shuffle'], o => Shuffle.create(o)], striker: [['parlor', 'striker'], o => Striker.create(o)], tennis: [['parlor', 'tennis'], o => Tennis.create(o)],
}, gotJs = {}; const poolNow = () => st && st.pool && GAMES[st.pool.game] ? st.pool.game : 'pool'; const poolClose = () => { $('pool').hidden = true; if (pool && pool.mode !== 'auto') pool.stop(true); };
let poolLoop = false; function poolOpen(then) {
  const f = GAMES[poolG] ? poolG : poolNow(); $('pool').hidden = false; if (pool && poolF === f) return then(); if (poolF === f) return; if (pool) { pool.destroy(); pool = null; } poolF = f; const [files, make] = GAMES[f];
  const gone = () => { if (poolF !== f) return; poolF = ''; $('pool').hidden = true; toast('The game didn’t load. Try again.'); }, load = i => { if (poolF !== f) return; if (i === files.length) return ready(); if (gotJs[files[i]]) return load(i + 1); const s = document.createElement('script'); s.src = `/${files[i]}.js`; s.onload = () => { gotJs[files[i]] = true; load(i + 1); }; s.onerror = () => { s.remove(); gone(); }; document.head.append(s); };
  const ready = () => { pool = make({ root: $('pool'), base: '/', send: m => { send({ t: 'pool', m }); }, onMode: m => { if (m === 'auto') $('pool').hidden = true; } }); if (!pool) { poolF = ''; $('pool').hidden = true; send({ t: 'pool', m: { k: 'end' } }); return toast('This phone’s browser can’t draw the game.'); } if (!poolLoop) { poolLoop = true; let l = performance.now(), b = 0; (function f(n) { requestAnimationFrame(f); const dt = (n - l) / 1000; l = n; b += dt; const on = b > .5; if (on) b = 0; if (pool && !$('pool').hidden) pool.frame(dt, { bass: .25, kick: .5 * Math.exp(-b * 6), onKick: on }); })(l); } then(); }; load(0);
}
function poolHear(m) { if (m.k === 'end') { if (pool && !$('pool').hidden) { toast('The game is over.'); poolClose(); } return; } if (m.k === 'state') { poolSt = m.st; poolG = m.g; } else if (!poolSt || poolG !== m.g) return; poolOpen(() => { if (pool.mode === 'auto') { if (poolSt) pool.join(poolSt, 1); } else pool.hear(m); }); }
$('poolGo').onclick = () => { buzz(12); if (st && st.pool && st.pool.mine && pool) { $('pool').hidden = false; return; } send({ t: 'pool', m: { k: 'join' } }); };

/* ---------- the big screen: the phone's picture of it is the whole window there ---------- */
function tab(which) { $('vote').hidden = which !== 'vote'; $('throw').hidden = which !== 'throw'; for (const [b, w] of [['tabVote', 'vote'], ['tabThrow', 'throw']]) if (w === which) $(b).setAttribute('aria-current', 'true'); else $(b).removeAttribute('aria-current'); scrollTo(0, 0); } $('tabVote').onclick = () => tab('vote'); $('tabThrow').onclick = () => tab('throw');
const pad = $('pad'), tr = $('trail'); let g = null, ready = 0, sentAim = 0; const at = e => { const r = pad.getBoundingClientRect(); return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))]; };
pad.addEventListener('pointerdown', e => { if (g || performance.now() < ready) return; e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (x) { /* fine without */ } const p = at(e); g = { id: e.pointerId, t0: performance.now(), pts: [[...p, 0]] }; aim(p, true); draw(); });
pad.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; const p = at(e), l = g.pts[g.pts.length - 1], t = performance.now() - g.t0; if (Math.hypot(p[0] - l[0], p[1] - l[1]) > .006 || t - l[2] > 120) g.pts.push([...p, t]); aim(p, false); });
for (const ev of ['pointerup', 'pointercancel']) pad.addEventListener(ev, e => {
  if (!g || e.pointerId !== g.id) return; const t = performance.now() - g.t0; let P = g.pts; P.push([...(ev === 'pointerup' ? at(e) : P[P.length - 1].slice(0, 2)), t]); g.gone = performance.now(); const last = g; setTimeout(() => { if (g === last) g = null; }, 380);
  const cut = t - 1750; if (cut > 0) { const i = P.findIndex(p => p[2] >= cut); P = P.slice(Math.max(0, i - 1)).map(p => [p[0], p[1], Math.max(0, p[2] - cut)]); } while (P.length > 56) P = P.filter((p, i) => i % 2 === 0 || i === P.length - 1);   // a long press counts for its last second and three quarters
  send({ t: 'fire', pts: P.map(p => [+p[0].toFixed(4), +p[1].toFixed(4), Math.round(p[2])]) }); buzz(25); ready = performance.now() + 1250; pad.classList.add('busy'); $('wait').animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 1250 }).onfinish = () => pad.classList.remove('busy');
});
function aim(p, now) { const t = performance.now(); if (!now && t - sentAim < 85) return; sentAim = t; send({ t: 'aim', on: true, x: +p[0].toFixed(3), y: +p[1].toFixed(3) }); }
function draw() {   // the line your finger leaves
  const r = pad.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), c = tr.getContext('2d'); if (tr.width !== Math.round(r.width * d)) { tr.width = Math.round(r.width * d); tr.height = Math.round(r.height * d); } c.clearRect(0, 0, tr.width, tr.height); if (!g) return; const W = tr.width, H = tr.height, out = g.gone ? Math.max(0, 1 - (performance.now() - g.gone) / 360) : 1;
  c.globalAlpha = out; c.strokeStyle = c.fillStyle = (me && me.color) || '#fff'; c.lineCap = c.lineJoin = 'round'; c.lineWidth = 5 * d; c.beginPath(); g.pts.forEach((p, i) => i ? c.lineTo(p[0] * W, p[1] * H) : c.moveTo(p[0] * W, p[1] * H)); c.stroke(); const l = g.pts[g.pts.length - 1]; c.beginPath(); c.arc(l[0] * W, l[1] * H, (g.gone ? 12 + 34 * (1 - out) : 12) * d, 0, 7); g.gone ? c.stroke() : c.fill(); requestAnimationFrame(draw);
}

(() => { secret = /^#([0-9a-f]{20})$/.exec(location.hash)?.[1] || ''; history.replaceState(null, '', location.pathname); fetch('/party/ws', { cache: 'no-store' }).then(r => { if (r.status === 401) showJoin(null, !secret); else if (r.status === 404) showJoin('There’s no party right now. Ask whoever has the music to start one.', true); else connect(); }, () => showJoin(null, !secret)); })();
