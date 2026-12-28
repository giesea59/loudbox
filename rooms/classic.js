'use strict';
/* Classic, the look: see classic.css. This file moves the page's own buttons to their places while Classic is on and puts them back when it is off, sets the title in letters that fill
   the right side, takes the colors from the cover, and draws each song's loudness in its row. It keeps nothing of its own: what is on, what comes next and how loud it is are read from the page. */
window.Classic = (() => {
const $ = id => document.getElementById(id), root = document.documentElement, body = document.body, C = roomCtx, K = C.deck, now = document.querySelector('.now'), list = $('list'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), text = (e, s) => { if (e.textContent !== s) e.textContent = s; }, attr = (e, k, v) => { v = String(v); if (e.getAttribute(k) !== v) e.setAttribute(k, v); };
const mmss = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0'); return (h ? h + ':' + p(Math.floor(s / 60) % 60) : Math.floor(s / 60)) + ':' + p(s % 60); };
const there = e => !!e && !e.hidden, press = id => { const b = $(id); if (b) b.click(); }, view = v => document.querySelector(`.views [data-view="${v}"]`), pressed = id => { const b = $(id); return !!b && b.getAttribute('aria-pressed') === 'true'; };

/* ---------- letters that fill a box ----------
   How wide Anybody is at weight 850, in thousandths of its size, at its narrowest, its normal and its widest. Each line of a title gets the width of letter that makes it run from edge to
   edge, the way poster printers picked wood type. Letters of another alphabet come from the computer's own fonts: they are measured, and only their size changes. */
const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,\'’!?&-()/:"+#%$*;_–—…[]@=ÆØŒĐŁ', OTHER = '"Segoe UI Black", "Malgun Gothic", "Yu Gothic UI", "Microsoft YaHei UI", "Segoe UI", sans-serif';
const ADV = [[362,354,354,353,240,240,356,354,178,352,366,243,576,458,352,355,352,358,358,296,356,368,582,386,379,244,355,312,354,348,382,348,348,308,349,348,98,184,198,140,132,212,374,460,226,226,226,268,184,238,239,525,452,362,240,199,321,259,302,608,253,253,510,230,447,351,416,378,276],
  [774,722,716,715,600,558,741,736,341,714,688,546,984,850,739,690,740,710,724,679,743,738,1089,739,756,618,656,618,671,669,662,662,668,599,660,670,261,271,340,204,224,296,679,863,486,400,406,538,276,330,323,828,804,685,324,326,690,546,650,798,416,417,990,326,1062,719,1066,738,596],
  [1187,1090,1080,1078,960,876,1127,1118,503,1076,1012,850,1392,1243,1128,1024,1128,1063,1090,1062,1131,1107,1596,1093,1133,993,957,926,989,989,944,974,988,891,970,992,425,358,480,268,316,380,985,1266,746,575,584,808,370,420,407,1131,1157,1008,409,452,1060,834,998,990,580,580,1470,422,1677,1087,1714,1098,916]];
const MARK = /[\u0300-\u036f]/, plainOf = c => c.normalize('NFD')[0], EAST = /[\u2e80-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/, pen = document.createElement('canvas').getContext('2d'), wide = new Map();
const outside = c => { if (!wide.has(c)) { if (wide.size > 4000) wide.clear(); let w = .9; if (pen) { pen.font = `900 100px ${OTHER}`; w = pen.measureText(c).width / 100 || .9; } wide.set(c, w); } return wide.get(c); };
function measure(t) { const r = [0, 0, 0]; let o = false, m = false; for (const c of t) { const n = CH.indexOf(c) < 0 ? CH.indexOf(plainOf(c)) : CH.indexOf(c); if (n < 0) { const w = outside(c); o = true; for (let i = 0; i < 3; i++) r[i] += w; } else { if (c.length === 1 && MARK.test(c.normalize('NFD'))) m = true; for (let i = 0; i < 3; i++) r[i] += ADV[i][n] / 1000; } } return { r, o, m, lead: o ? 1.06 : m ? .92 : .76 }; }
// the title in pieces that may stand on a line of their own: words, and in Chinese and Japanese each sign
function pieces(title) { const out = []; for (const w of title.split(/\s+/).filter(Boolean)) { if (!EAST.test(w)) { out.push({ t: w, s: ' ' }); continue; } let first = true; for (const p of w.match(/[\u2e80-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef][\u3001\u3002\u300d\u300f\u3009\u30fc\u3063\u3083\u3085\u3087\uff01\uff09\uff1f]*|[^\u2e80-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]+/g) || [w]) { out.push({ t: p, s: first ? ' ' : '' }); first = false; } } return out; }
const join = l => l.map((p, i) => (i ? p.s : '') + p.t).join('');
// what is only a note about the recording stays off the poster: it is in the list
const shorter = s => { const t = cleanTitle(s).replace(/\s*[([]\s*(?:feat|ft|featuring|with)\b[^)\]]*[)\]]/gi, '').replace(/\s+(?:feat|ft)\.\s.*$/i, '').trim(); return t || String(s).trim(); };
function poster(title, W, H) {
  const P = pieces(shorter(title).normalize('NFC').toLocaleUpperCase()).slice(0, 60), n = P.length; if (!n || W < 20 || H < 16) return []; let best = null;
  const lay = (M, s) => M.map(({ r: [a, b, c], lead }) => { const need = W / s; let w = c - a < .01 ? 100 : need <= b ? 50 + 50 * (need - a) / (b - a) : 100 + 50 * (need - b) / (c - b); w = clamp(w, 50, 150); return { w, lead, size: W / (w <= 100 ? a + (b - a) * (w - 50) / 50 : b + (c - b) * (w - 100) / 50) }; });
  const tall = L => L.reduce((h, l) => h + l.size * l.lead, 0);
  const judge = lines => { const T = lines.map((l, i) => i < lines.length - 1 ? join(l).replace(/[,;]$/, '') : join(l)), M = T.map(measure); let lo = 2, hi = H * 1.5; for (let i = 0; i < 20; i++) { const s = (lo + hi) / 2; tall(lay(M, s)) <= H ? lo = s : hi = s; } let L = lay(M, lo); if (tall(L) > H * 1.01) { const cap = H / M.length; L = L.map((l, i) => ({ ...l, size: Math.min(l.size, cap / l.lead) })); const k = H / tall(L); if (k < 1) L = L.map(l => ({ ...l, size: l.size * k })); }   // (a title too short to fill the height at any width stands at the left)
    const h = tall(L), avg = L.reduce((x, l) => x + l.size, 0) / L.length, gone = L.reduce((x, l, i) => { const [a, b, c] = M[i].r, e = l.w <= 100 ? a + (b - a) * (l.w - 50) / 50 : b + (c - b) * (l.w - 100) / 50; return x + 1 - Math.min(1, e * l.size / W); }, 0) / L.length;
    const score = h / H - gone - .5 * Math.sqrt(L.reduce((x, l) => x + (l.size - avg) ** 2, 0) / L.length) / avg - .16 * L.reduce((x, l) => x + Math.abs(l.w - 95) / 50, 0) / L.length; if (!best || score > best.score) best = { score, lines: T.map((t, i) => ({ t, ...L[i], o: M[i].o, m: M[i].m })) }; };
  if (n <= 9) for (let m = 0; m < 1 << (n - 1); m++) { const L = [[P[0]]]; for (let i = 1; i < n; i++) m >> (i - 1) & 1 ? L.push([P[i]]) : L[L.length - 1].push(P[i]); if (L.length < 7) judge(L); }
  else {   // a long one: for each number of lines, the break that makes them most alike
    const w = P.map(p => measure(p.t).r[1]), sum = [0]; w.forEach((v, i) => sum.push(sum[i] + v + .28));
    for (let k = 2; k <= Math.min(9, n); k++) { const goal = sum[n] / k, cost = [Array(n + 1).fill(Infinity)], from = []; cost[0][0] = 0; for (let l = 1; l <= k; l++) { cost.push(Array(n + 1).fill(Infinity)); from.push([]); for (let j = l; j <= n; j++) for (let i = l - 1; i < j; i++) { const c = cost[l - 1][i] + (sum[j] - sum[i] - goal) ** 2; if (c < cost[l][j]) { cost[l][j] = c; from[l - 1][j] = i; } } }
      const cut = [n]; for (let l = k; l > 0; l--) cut.unshift(from[l - 1][cut[0]]); judge(cut.slice(1).map((e, i) => P.slice(cut[i], e))); } }
  return best.lines;
}

/* ---------- the colors of a cover ----------
   the ground, the ink on it, and a third for the letters the song has not reached. A sleeve Loudbox drew itself says which inks it used; a real cover is looked at. */
const lum = c => relLum(hexRgb(c)), con = (a, b) => contrastOf(hexRgb(a), hexRgb(b)), inks = new Map(), DEF = ['#F2542D', '#1A0F0A', '#FFE3C2'];
function read(img) {
  const N = 48, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, bins = new Map();
  for (let i = 0; i < d.length; i += 4) { const k = (d[i] >> 5) << 6 | (d[i + 1] >> 5) << 3 | d[i + 2] >> 5; let b = bins.get(k); if (!b) bins.set(k, b = [0, 0, 0, 0]); b[0]++; b[1] += d[i]; b[2] += d[i + 1]; b[3] += d[i + 2]; }
  const L = []; for (const b of [...bins.values()].sort((a, b) => b[0] - a[0])) { const p = [b[1] / b[0], b[2] / b[0], b[3] / b[0]], near = L.find(q => Math.hypot(q.p[0] - p[0], q.p[1] - p[1], q.p[2] - p[2]) < 46); if (near) { const t = near.n + b[0]; near.p = near.p.map((v, i) => (v * near.n + p[i] * b[0]) / t); near.n = t; } else if (L.length < 14) L.push({ p, n: b[0] }); }
  const all = N * N; for (const q of L) { const hi = Math.max(...q.p), lo = Math.min(...q.p); q.sat = hi ? (hi - lo) / hi : 0; q.v = hi / 255; q.hex = rgbHex(q.p); q.share = q.n / all; }
  // the ground: much of the cover, and rather a color than a grey
  const G = L.slice().sort((a, b) => Math.pow(b.share, .5) * (.22 + b.sat * b.v) - Math.pow(a.share, .5) * (.22 + a.sat * a.v))[0]; if (!G) return DEF; let gnd = G.p.slice();
  if (G.sat > .18) { const m = (Math.max(...gnd) + Math.min(...gnd)) / 2; gnd = gnd.map(v => clamp(m + (v - m) * 1.22, 0, 255)); }
  const ground = rgbHex(gnd), far = L.filter(q => q !== G), ink = far.slice().sort((a, b) => Math.pow(b.share, .25) * con(b.hex, ground) - Math.pow(a.share, .25) * con(a.hex, ground))[0], third = far.filter(q => q !== ink && q.share > .008).sort((a, b) => Math.pow(b.share, .35) * (.2 + b.sat) - Math.pow(a.share, .35) * (.2 + a.sat))[0];
  return [ground, ink ? ink.hex : lum(ground) > .3 ? '#120e10' : '#f6f1e8', third ? third.hex : ''];
}
function inksOf(t, then) {
  if (!t) return DEF; if (!t.cover) { const S = slSpec(t), d = lum(S.paper) < lum(S.ink), [, sat] = hexToHsl(S.spot); return sat > .35 ? [S.spot, d ? S.paper : S.ink, d ? S.ink : S.paper] : [S.paper, S.ink, S.spot]; }
  const had = inks.get(t.cover); if (had) return had;
  const img = new Image(); img.decoding = 'async'; img.onload = () => { let r = null; try { r = read(img); } catch (e) { /* a picture that can't be read */ } if (inks.size > 400) inks.delete(inks.keys().next().value); inks.set(t.cover, r || near(t)); then(); }; img.onerror = () => { inks.set(t.cover, near(t)); then(); }; img.src = t.cover; return null;
}
const near = t => /^#[0-9a-f]{6}$/i.test(t.col || '') ? [t.col, lum(t.col) > .3 ? '#120e10' : '#f6f1e8', ''] : DEF;
const push = (c, bg, want) => { let r = c; for (let i = 0; i < 24 && con(r, bg) < want; i++) r = mixHex(r, lum(bg) > .18 ? '#000000' : '#ffffff', .1); return r; };   // as much darker or lighter as it takes to be read
let shownInks = null, waitInk = 0;
function colors() {
  const t = C.current(); let c = inksOf(t, () => { if (on && C.current() === t) colors(); });
  if (!c) { if (shownInks) { clearTimeout(waitInk); waitInk = setTimeout(() => { if (on && C.current() === t && !inks.has(t.cover)) { shownInks = near(t); paint(shownInks); } }, 400); return; } c = near(t); } clearTimeout(waitInk); shownInks = c; paint(c);
}
function paint([p, i, x]) {
  const t0 = C.current(), own = look.theme !== '2am' || Object.keys(look.colors).length > 0, T = lookColors(), light = root.classList.contains('light'), st = body.style, set = (k, v) => { if (st.getPropertyValue(k) !== v) st.setProperty(k, v); };
  if (look.accentMode === 'fixed') { p = look.accent; i = own ? con(T.night, p) > con(T.text, p) ? T.night : T.text : lum(p) > .18 ? '#120e10' : '#ffffff'; x = ''; }
  let g = p, k = i; if (look.accentMode !== 'fixed' && t0 && t0.cover && lum(p) < .3 && lum(i) > .6) { g = i; k = p; }   // (dark covers with one light ink: the ink is the paper)
  if (con(g, k) < 5) k = push(k, g, 5);
  if (x && lum(x) > lum(g) && con(g, '#ffffff') > 1.85) for (let n = 0; n < 12 && con(g, x) < 1.85; n++) x = mixHex(x, '#ffffff', .25);   // (a light third color, light enough to be seen on the ground)
  let un = x && con(g, x) > 1.7 && con(x, k) > 1.6 && con(g, x) < con(g, k) * .8 ? x : mixHex(g, k, .36); if (con(un, k) < 1.6) un = mixHex(g, k, .3);
  let deep, lt; if (own || light) { deep = T.night; lt = T.text; } else { deep = mixHex(lum(k) < lum(g) ? k : g, '#000000', .25); for (let n = 0; n < 20 && lum(deep) > .016; n++) deep = mixHex(deep, '#000000', .2); lt = '#ffffff'; }
  const far = c => con(deep, c) > 3.2, bar = far(g) ? g : x && far(x) ? x : far(un) ? un : lt;
  set('--g', g); set('--k', k); set('--un', un); set('--night', deep); set('--deep', own || light ? T.deep : mixHex(deep, '#000000', .3)); set('--raise', own ? T.raise : mixHex(deep, lt, .11)); set('--raise-2', own ? T.raise2 || mixHex(T.raise, lt, .07) : mixHex(deep, lt, .17)); set('--line', own ? T.line : mixHex(deep, lt, .24));
  set('--text', lt); set('--muted', own ? T.muted : mixHex(deep, lt, look.contrast ? .88 : .68)); set('--dim', own ? T.dim : mixHex(deep, lt, look.contrast ? .78 : .56)); set('--accent', bar); set('--on-accent', con(bar, '#120e10') > con(bar, '#ffffff') ? '#120e10' : '#ffffff'); set('--glow', 'transparent'); set('--hover', `color-mix(in srgb, ${lt} 9%, transparent)`);
  set('--r', look.radius === 100 ? '0' : String(look.radius / 100)); set('--sans', look.font === 'bahnschrift' ? '"Loudbox Anybody", Bahnschrift, "Segoe UI", "Malgun Gothic", system-ui, sans-serif' : FONTS[look.font][1]); set('--marker', look.headFont === 'marker' ? 'var(--sans)' : HEAD_FONTS[look.headFont][1]);
  root.classList.toggle('cl-w', look.panelW !== 390);
}
const VARS = ['--g', '--k', '--un', '--night', '--deep', '--raise', '--raise-2', '--line', '--text', '--muted', '--dim', '--accent', '--on-accent', '--glow', '--hover', '--r', '--sans', '--marker'];

/* ---------- the pieces ---------- */
const P = document.createElement('div'); P.className = 'cl-p';
P.innerHTML = `<div class="cl-big" role="slider" tabindex="0" aria-valuemin="0"></div><p class="cl-who"><button type="button" class="cl-cov" aria-label="Open the album"></button><button type="button" class="cl-by"></button><span class="cl-fx"></span><span class="cl-time"></span></p><div class="cl-ctl cl-one" role="group" aria-label="Playing"></div><div class="cl-ctl cl-two" role="group" aria-label="More for this song"></div><div class="cl-vol"></div>`;
const q = s => P.querySelector(s), E = { big: q('.cl-big'), cov: q('.cl-cov'), by: q('.cl-by'), fx: q('.cl-fx'), time: q('.cl-time'), one: q('.cl-one'), two: q('.cl-two'), vol: q('.cl-vol') }, B = (w, f, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = w; if (cls) b.className = cls; b.addEventListener('click', f); return b; };
const nextB = B('Next', () => { const o = !now.classList.contains('cl-next') || now.classList.contains('lyr-on'); if (o && now.classList.contains('lyr-on')) lyrToggle(false); now.classList.toggle('cl-next', o); read1(); }), volN = document.createElement('b'), nav = document.createElement('nav'); volN.className = 'cl-n'; nextB.setAttribute('aria-expanded', 'false');
nav.id = 'clNav'; nav.setAttribute('aria-label', 'Loudbox'); const addB = B('Add music', () => press(there($('addBtn')) ? 'addBtn' : 'openBtn')), moreB = B('More', () => more()); moreB.setAttribute('aria-haspopup', 'dialog'); nav.append(B('Games', () => press('gxBtn')), addB, moreB);
const dlg = document.createElement('dialog'); dlg.id = 'clMore'; dlg.setAttribute('aria-label', 'Everything else');

/* ---------- everything else, with its key ---------- */
const run = (f, w, k, ok) => ({ f, w, k, ok }), btn = (id, w, k = '', state) => ({ id, w, k, state }), fn = (f, w, k, ok = true) => run(f, w, k, ok);
const MORE = () => [
  ['While it plays', [fn(() => showCurrentInList(), 'Show this song in the list', '', !!C.current()), btn('alikeBtn', 'Songs like this one', 'A'), fn(() => karaoke(), 'Karaoke', 'V', there($('lyrKar'))), btn('radioBtn', 'Radio host', 'U', 1), fn(() => napOpen(), 'Sleep and wake-up', ''), fn(() => press('soundBtn'), 'Sound and equalizer', 'E'), fn(() => openEdit(C.current()), 'Change what this song says', 'I', !!C.current() && !C.current().guest), fn(() => setShowcase(true, false, true), 'Only the title', 'H', !!C.current())]],
  ['Your music', [fn(() => openCk(), 'Quick search', 'Ctrl K'), fn(() => flOpen(), 'Find a line somebody said', 'Q', there(view('videos'))), btn('openBtn', 'Open files or a web address'), btn('addBtn', 'Add music'), btn('updateBtn', 'Update the library'), btn('wlBtn', 'Watch lists'), btn('vfBtn', 'Folders for videos'), btn('newVer', ($('newVer') || {}).textContent || 'New version')]],
  ['The window', [btn('lookBtn', 'Themes and looks', 'C'), btn('toyBtn', ($('toyBtn') && $('toyBtn').getAttribute('aria-label')) || 'Play with this', 'X', 1), fn(() => press('stageBtn'), 'Full screen', 'F'), fn(() => press('miniBtn'), 'Mini player', ''), btn('skyBtn', 'The sky', 'O')]],
  ['Make and share', [btn('clipBtn', 'Clips', 'G', 1), btn('fanBtn', 'Cut a film to the music', 'T'), btn('studioBtn', 'Video editor', '7'), btn('phoneBtn', 'Phones and parties'), btn('keysBtn', 'All the keys', '?')]]];
const KNOWN = 'newVer updateBtn wlBtn vfBtn openBtn addBtn lookBtn toyBtn gxBtn skyBtn radioBtn fanBtn clipBtn studioBtn phoneBtn keysBtn moreBtn'.split(' '); let acts = [];
function more() {
  const G = MORE(), extra = [...document.querySelectorAll('.head .shelf > button')].filter(b => b.id && !KNOWN.includes(b.id) && !b.hidden); if (extra.length) G[3][1].push(...extra.map(b => btn(b.id, b.getAttribute('aria-label') || b.textContent.trim() || b.title)));   // (a button somebody adds to the header later is here by itself)
  acts = []; const row = a => { acts.push(a.f || (() => press(a.id))); return `<button type="button" class="go" data-a="${acts.length - 1}"><span>${esc(a.w)}</span>${a.state && pressed(a.id) ? '<i>on</i>' : a.k ? `<kbd>${a.k}</kbd>` : ''}</button>`; };
  dlg.innerHTML = `<button type="button" class="shut">Close</button><h2>Everything else</h2><div class="cols">${G.map(([g, L]) => [g, L.filter(a => a.f ? a.ok : there($(a.id)))]).filter(g => g[1].length).map(([g, L]) => `<div><h3>${g}</h3>${L.map(row).join('')}</div>`).join('')}</div>`; if (!dlg.open) dlg.showModal(); const f = dlg.querySelector('.go'); if (f) f.focus({ preventScroll: true }); dlg.scrollTop = 0;
}
dlg.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (!a && !e.target.closest('.shut') && e.target !== dlg) return; if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientY <= r.bottom && e.clientY >= r.top) return; } dlg.close(); if (a) acts[+a.dataset.a](); });

/* ---------- a row's loudness from start to end: as long as the song, as high as it is loud ---------- */
const FULL = 420, bars = w => { let d = ''; for (let i = 0; i < 32; i++) { const h = w ? Math.max(1, parseInt(w[i], 36) / 35 * 24) : 1.2; d += `M${i} 24v-${h.toFixed(1)}h${w ? .78 : 1}v${h.toFixed(1)}z`; } return d; };   // (not listened to yet: a line as long as the song)
const row = t => { const w = slWaves[t.key]; return `<span class="clb"${w ? '' : ' data-dry'} aria-hidden="true">${t.live || !t.dur ? '' : `<svg style="width:${(clamp(t.dur / FULL, .06, 1) * 100).toFixed(1)}%" viewBox="0 0 32 24" preserveAspectRatio="none"><path d="${bars(w)}"/></svg>`}</span>`; };
function wet() { for (const e of list.querySelectorAll('.clb[data-dry]')) { const r = e.closest('.row'), t = r && tracks[+r.dataset.i], w = t && slWaves[t.key]; if (!w) continue; const p = e.querySelector('path'); if (p) p.setAttribute('d', bars(w)); e.removeAttribute('data-dry'); } }
/* Loudbox listens through every song once, to find its silence, and keeps the curve then. Songs it had checked before it kept curves get theirs here: one at a time, only those in sight,
   while nothing else is going on. */
let ear = null, earAt = 0; const deaf = new Set();
async function listen() {
  if (ear || !GRAPH || !slWavesIn || document.hidden || C.quiet() || performance.now() - earAt < 2500 || ui.view !== 'songs' && !ui.detail) return; const b = list.getBoundingClientRect();
  for (const e of list.querySelectorAll('.clb[data-dry]')) { const r = e.closest('.row'), t = r && tracks[+r.dataset.i]; if (!t || t.guest || t.live || !(t.dur > 0 && t.dur < 900) || deaf.has(t.key) || slWaves[t.key] || !store.cuts[t.key]) continue; const y = r.getBoundingClientRect(); if (y.bottom < b.top || y.top > b.bottom) continue;
    ear = t; try { const f = await fetch(t.src, { cache: 'no-store' }); if (!f.ok) throw 0; slLearn(t, await new OfflineAudioContext(1, 1, 11025).decodeAudioData(await f.arrayBuffer())); } catch (x) { /* it plays as it is, or not at all */ } if (!slWaves[t.key]) deaf.add(t.key); ear = null; earAt = performance.now(); wet(); return; }
}

/* ---------- the title ---------- */
let set = '', lines = [], lastF = -1;
function title() { const t = C.current(), s = t ? t.title : 'Pick a song', W = E.big.clientWidth - 8, H = E.big.clientHeight - 4, k = s + '|' + W + '|' + H; if (k === set || W < 20 || H < 16) return; set = k; lastF = -1;
  E.big.innerHTML = poster(s, W, H).map(l => `<span class="cl-ln${l.o ? ' o' : l.m ? ' m' : ''}" style="font-size:${l.size.toFixed(2)}px;font-variation-settings:'wdth' ${l.w.toFixed(1)},'wght' 850"><span>${esc(l.t)}</span><span class="cl-run" aria-hidden="true">${esc(l.t)}</span></span>`).join(''); lines = [...E.big.children]; fill(); }
function fill() { const [a, d] = K.at(), t = C.current(), f = t && d ? clamp(a / d, 0, 1) : t ? 0 : 1, n = lines.length; if (Math.abs(f - lastF) < 2e-5) return; lastF = f; lines.forEach((l, i) => { const w = clamp(f * n - i, 0, 1), v = w >= 1 ? '100%' : (w * 100).toFixed(2) + '%', o = l.lastElementChild; if (o.v !== v) { o.v = v; o.style.width = v; } }); }
const where = e => { const n = lines.length; if (!n) return 0; let i = lines.findIndex(l => e.clientY < l.getBoundingClientRect().bottom); if (i < 0) i = n - 1; const b = lines[i].getBoundingClientRect(); return (i + clamp((e.clientX - b.left) / Math.max(1, b.width), 0, 1)) / n; };
let held = false; const go = e => { if (K.at()[1]) { K.seek(where(e)); fill(); read1(); } };
E.big.addEventListener('pointerdown', e => { if (e.button) return; held = true; try { E.big.setPointerCapture(e.pointerId); } catch (x) { /* gone already */ } go(e); }); E.big.addEventListener('pointermove', e => { if (held) go(e); }); for (const n of ['pointerup', 'pointercancel']) E.big.addEventListener(n, () => { held = false; });
E.big.addEventListener('keydown', e => { const [a, d] = K.at(), s = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5, PageUp: 30, PageDown: -30 }[e.key], to = e.key === 'Home' ? 0 : e.key === 'End' ? d - 3 : s ? a + s : null; if (to == null || !d || e.ctrlKey || e.altKey || e.metaKey) return; e.preventDefault(); e.stopPropagation(); K.seek(clamp(to / d, 0, 1)); fill(); read1(); });
E.by.addEventListener('click', () => { const t = C.current(); if (t) C.go('artist', t); }); E.cov.addEventListener('click', () => { const t = C.current(); if (t && !t.guest && t.album) C.go('album', t); });
E.vol.addEventListener('wheel', e => { e.preventDefault(); const v = clamp(Math.round(store.vol) + (e.deltaY < 0 ? 5 : -5), 0, 100); if (v !== store.vol || store.muted) setVolume(v); read1(); }, { passive: false }); E.vol.addEventListener('input', () => read1());

/* ---------- what the pieces say, read from the page ---------- */
let song = null, songCov = '', covAt = '';
function read1() {
  const t = C.current(), [a, d] = K.at(); if (t !== song || t && t.cover !== songCov) { song = t; songCov = t ? t.cover : ''; colors(); } title(); fill();
  text(E.by, $('npArtist').textContent); const can = !!t && !t.guest && !!(t.akeys && t.akeys.length); if (E.by.disabled === can) E.by.disabled = !can;
  const c = t ? t.cover || 'sleeve ' + t.key : ''; if (c !== covAt) { covAt = c; E.cov.hidden = !t; E.cov.style.backgroundImage = t && t.cover ? `url("${t.cover}")` : ''; if (t && !t.cover) sleeve(t, 96, u => { if (covAt === c) E.cov.style.backgroundImage = `url("${u}")`; }, 'bare'); }
  text(E.time, !t ? '' : t.live || !d ? t.live ? 'Live' : t.dur ? mmss(t.dur) : '' : mmss(a) + ' of ' + mmss(d)); attr(E.big, 'aria-valuemax', Math.round(d || 0)); attr(E.big, 'aria-valuenow', Math.round(a)); attr(E.big, 'aria-valuetext', d ? mmss(a) + ' of ' + mmss(d) : ''); attr(E.big, 'aria-label', t ? 'Place in ' + t.title : 'No song yet');
  text(volN, store.muted ? 'off' : String(Math.round(store.vol))); text(nextB, queue.length ? 'Next ' + queue.length : 'Next'); attr(nextB, 'aria-expanded', now.classList.contains('cl-next') && !now.classList.contains('lyr-on')); text(addB, there($('addBtn')) ? $('addBtn').textContent.trim() || 'Add music' : 'Open music');
  root.classList.toggle('cl-all', $('plName').textContent === 'All music' || ui.view === 'videos'); const s = $('q'); if (s.placeholder !== 'Type to find') s.placeholder = 'Type to find';
}

/* ---------- on and off ---------- */
let on = false, busy = false, once = false, quick = 0, slow = 0; const seen = new ResizeObserver(() => { if (on) { title(); } });
/* The page's own pieces. Moving one that has the focus makes the browser run other code at once, in the middle of the move, and that may choose another set. So: they are all taken in hand before the first one is moved and never looked for again
   while they are on their way; each leaves a mark where it belongs and finds home by it, whatever stands beside it by then; and whoever calls in the middle of a move waits until it is done (sync). */
const ONE = ['playBtn', 'prevBtn', 'nextBtn', 'likeBtn'], TWO = ['shuffleBtn', 'repeatBtn', 'lyrBtn2', 'alikeBtn2', 'soundBtn', 'sleepBtn', 'miniBtn', 'stageBtn'], pieces_ = {}, marks = new Map();
const take = () => { for (const id of [...ONE, ...TWO, 'muteBtn', 'mFx']) pieces_[id] = pieces_[id] || $(id); pieces_.vol = pieces_.vol || document.querySelector('.now .vol'); pieces_.views = pieces_.views || document.querySelector('.views'); };
const move = (e, to) => { let m = marks.get(e); if (!m) marks.set(e, m = document.createComment('')); if (!m.isConnected) e.before(m); to.append(e); };
const home = () => { for (const [e, m] of marks) if (m.isConnected) m.replaceWith(e); };
function mount() {
  on = true; take(); if (!P.isConnected) { now.prepend(P); body.append(nav, dlg); }
  for (const id of ONE) move(pieces_[id], E.one); E.one.append(nextB); for (const id of TWO) move(pieces_[id], E.two); move(pieces_.vol, E.vol); pieces_.muteBtn.after(volN); move(pieces_.mFx, E.fx);
  for (const e of document.querySelectorAll('.head .tucked')) e.classList.remove('tucked');   // (what the old header had put behind its More button)
  move(pieces_.views, nav); nav.prepend(pieces_.views);
  song = undefined; set = covAt = ''; root.classList.add('cl-on'); spillOff(); paint(shownInks || near(C.current() || {})); read1(); seen.observe(E.big); quick = setInterval(() => { if (!document.hidden && (K.playing() || C.current() !== song)) read1(); }, 100); slow = setInterval(() => { if (document.hidden) return; read1(); wet(); listen(); }, 1000);
  vlDraw(true); if (document.fonts && document.fonts.load) document.fonts.load('850 40px "Loudbox Anybody"').then(() => { if (on) { set = ''; title(); } }, () => {});
}
function unmount() {
  on = false; clearInterval(quick); clearInterval(slow); seen.disconnect(); if (dlg.open) dlg.close(); home(); volN.remove(); nextB.remove(); P.remove(); nav.remove(); dlg.remove(); now.classList.remove('cl-next'); root.classList.remove('cl-on', 'cl-all', 'cl-w');
  for (const v of VARS) body.style.removeProperty(v); for (const e of document.querySelectorAll('[data-clt]')) { if (!e.title) e.title = e.dataset.clt; delete e.dataset.clt; } syncTools(); vlDraw(true); if (typeof fitSoon === 'function') fitSoon();
}
// the words say what the buttons do: no hint boxes over them
document.addEventListener('pointerover', e => { if (!on) return; const b = e.target.closest && e.target.closest('.now [title], .head [title], #clNav [title], #list [title]'); if (!b) return; if (!b.getAttribute('aria-label') && !b.textContent.trim()) b.setAttribute('aria-label', b.title); b.dataset.clt = b.title; b.removeAttribute('title'); }, true);
// a click on a song's loudness starts it there
list.addEventListener('click', e => {
  if (!on) return; const s = e.target.closest('.clb'), r = s && s.closest('.row'), v = s && s.firstElementChild, t = r && tracks[+r.dataset.i]; if (!t || !v || s.hasAttribute('data-dry')) return; const b = v.getBoundingClientRect(), f = (e.clientX - b.left) / Math.max(1, b.width); if (f > 1) return;
  if (t === C.current()) { e.stopPropagation(); K.seek(clamp(f, 0, 1)); if (!K.playing()) K.toggle(); read1(); return; }
  setTimeout(() => { if (C.current() !== t) return; const a = act(), to = () => { if (C.current() === t && act() === a) { K.seek(clamp(f, 0, 1)); read1(); } }; if (isFinite(a.duration) && a.duration) to(); else a.addEventListener('loadedmetadata', to, { once: true }); });
}, true);
function sync() {
  if (busy) { once = true; return; } busy = true; try { do { once = false; const want = root.classList.contains('classic'); if (want && !on) { try { mount(); } catch (e) { unmount(); throw e; } } else if (!want && on) unmount(); else if (on) { colors(); set = ''; read1(); } } while (once); } finally { busy = false; }   // (half built is worse than not at all: then everything goes back)
}
return { sync, row, poster, read, get on() { return on; } };
})();
