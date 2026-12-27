/* music.js: who lives where. Every artist of the library gets a home in Vesper, in the land where their music belongs. Nothing here draws, nothing asks the internet, no name leaves the computer.

   TownMusic.lands(library, plays, sound, own) => the whole town, the same for the same library
     library   the app's songs, each with akeys, artists, title, album, pl, src (and genre, when the file has one: a text or a list)
     plays     song => how often it was played (or store.plays: key of a song -> number)
     sound     sndSpace(), with P: snd.P added, or null: { n, D, X, T, P }
     own       { put: { artist: land }, homes }   put: what the person said ("Move to …"), 'dry', or 'dry:1' for a corner of it (0 to 2). homes: what came back the last time, kept by the page
   it returns { lands, at, guests, homes, n, ms }
     lands     downtown, fair, old, sports, river, woods, mountain, dry, sea, coast -> { id, name, corners, artists, visits, songs, plays, kinds }
               artists: in order, the ones for the best places first. visits: a small library leaves lands empty; the ones who come closest hang there too
     an artist { key, name, songs (tracks), n, plays, land, corner, rank, size 0..3 (0 the land's landmark), home (where they'd belong most), away (that land was full, and here they belong only a little), kind, kindName, why, sure 0..1 }
               why: own, tag, list, folder, company, words, sound, ear, or name (nothing known, a steady choice)
     at        key of an artist -> the artist        guests: who is only heard on songs of others -> [name, the artist they are with]
     homes     to be stored and given back in own.homes (the very same object when nothing is new). Whoever has a home keeps it: new songs, new artists and more plays never move anybody.
               Only who was placed without anything known about them moves once, when their songs have been heard.
   TownMusic.because(artist)  why they live there, in plain words        TownMusic.find(town, text)  artists for a search, best first
   TownMusic.kindOf(name)  a well-known artist's kinds                   TownMusic.genreOf(text)  what a genre tag means */
(() => {
const LANDS = {
  downtown: { l: 'd', name: 'Downtown', corners: ['the street', 'the theatre', 'the underpass'] }, fair: { l: 'f', name: 'The fair', corners: ['the boardwalk', 'the pier', 'the arcade'] },
  old: { l: 'o', name: 'Old town', corners: ['the square', 'the harbor', 'the church'] }, sports: { l: 's', name: 'The sports park', corners: ['the arena', 'the ballpark', 'the fields'] },
  river: { l: 'r', name: 'The river', corners: ['the bridge', 'the gardens', 'the far bank'] }, woods: { l: 'w', name: 'The woods', corners: ['the meadow', 'the old house', 'the observatory'] },
  mountain: { l: 'm', name: 'The mountain', corners: ['the forge', 'the northern lights', 'the cabin'] }, dry: { l: 'y', name: 'The dry country', corners: ['the main street', 'the temple', 'the ranch'] },
  sea: { l: 'e', name: 'The sea', corners: ['the ship', 'the deep', 'the island'] }, coast: { l: 'c', name: 'The coast', corners: ['the road', 'the motel', 'the drive-in'] },
};
const IDS = Object.keys(LANDS), L = IDS.length, LET = IDS.map(k => LANDS[k].l), landAt = {}; IDS.forEach((k, i) => { landAt[k] = landAt[LET[i]] = i; }); landAt.harbor = landAt.oldtown = landAt.old;
// the corner of a land for guests from elsewhere, by family: rap soul pop jazz world latin asia chill elec class score rock metal folk country
const FAMS = ['rap', 'soul', 'pop', 'jazz', 'world', 'latin', 'asia', 'chill', 'elec', 'class', 'score', 'rock', 'metal', 'folk', 'country'];
const CORNER = { d: '011101112112200', f: '010011201020200', o: '000011100220110', s: '012122210110011', r: '200110012112212', w: '100000222210100', m: '021212111110022', y: '002010121110120', e: '122022211001100', c: '021221111220020' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); return ((h ^ h >>> 13) >>> 0) / 4294967296; }, dice = new Map();
const norm = s => { s = String(s || '').toLowerCase(); return /^[\x20-\x7e]*$/.test(s) ? s.replace(/[^a-z0-9$]+/g, '') : s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}$]+/gu, ''); };   // the same key as the page's normName
const plain = s => ' ' + String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';

/* ---- the kinds, read once ---- */
let KS = null, byName = null, words = null; const AND = /\s+(?:and|und|et|y|'?n'?)\s+/gi, dollar = q => q.includes('$') ? q.replace(/\$/g, 's') : q;   // "Simon & Garfunkel" is "Simon and Garfunkel"
function read() {
  if (KS) return KS;
  const src = window.TOWN_KINDS || [], N = new Map(), W = [];
  KS = src.map(([id, name, fam, order, corner, tags, names], k) => {
    const cost = new Float32Array(L).fill(5); let c = 0, home = -1; for (const ch of order) { if (ch === '.') { c += .5; continue; } const l = landAt[ch]; if (home < 0) home = l; cost[l] = c; c += .5; }
    for (let t of tags.split(',')) { const wide = t[0] === '*'; t = plain(t); if (t.length > 2) W.push([t, k, wide]); }
    for (const n of names.split('|')) for (const q of new Set([norm(n), norm(n.replace(AND, ' ')), dollar(norm(n))])) { const at = N.get(q); if (at == null) N.set(q, k); else if (typeof at === 'number') { if (at !== k) N.set(q, [at, k]); } else if (!at.includes(k)) at.push(k); }
    return { id, name, fam: Math.max(0, FAMS.indexOf(fam)), cost, home, corner };
  });
  byName = N; words = W.sort((a, b) => b[0].length - a[0].length || (a[2] ? 1 : 0) - (b[2] ? 1 : 0)); return KS;
}
const kindIx = id => read().findIndex(k => k.id === id);
const look = q => { let k = byName.get(q); if (k == null && q.startsWith('the') && q.length > 5) k = byName.get(q.slice(3)); if (k == null && q.length > 2) k = byName.get('the' + q); return k; };

/* ---- what is known about a name ---- */
const SMALL = /^(?:the|a|an|el|la|los|las|le|les|die|der|das|dj|mc|lil'?|big|young|yung|king|kid|&|and|of)$/i, TAIL = /^(?:quintet|quartet|trio|sextet|septet|orchestra|band|group|experience|project|ensemble|all.?stars|jr\.?|sr\.?|ii|iii|live|official)\b/i;
const known = new Map(), SEP = /\s*(?:[,;/|&+、，()（）[\]【】]|\s(?:x|×|and|y|und|et|vs\.?|feat\.?|ft\.?|featuring|with|presents|starring)\s)\s*/i;
// [kinds, how sure] for a well-known artist, or null. Several artists in one name: the first one who is known
function listed(key, name) {
  read(); let r = known.get(key); if (r !== undefined) return r; r = null;
  name = String(name || ''); let k = look(key), q = norm(name); if (k == null && q !== key) k = look(q); if (k == null) k = look(norm(name.replace(AND, ' '))); if (k == null && q.includes('$')) k = look(dollar(q));
  if (k == null) { const s = key.replace(/(?:official|music|vevo|topic|tv|band|channel|records)+$/, ''); if (s !== key && s.length > 3) k = look(s); }
  if (k != null) r = [typeof k === 'number' ? [k] : k, .95];
  else {
    const parts = name.split(SEP).map(norm).filter(p => p && p !== q), w = name.split(/\s+/); for (let n = w.length - 1; n > 0; n--) if (w.slice(0, n).filter(x => !SMALL.test(x)).length > 1 || TAIL.test(w.slice(n).join(' '))) parts.push(norm(w.slice(0, n).join(' ')));   // "Miles Davis Quintet" is Miles Davis, but "The Band Camino" isn't The Band
    for (const p of parts) if (p.length > 4 || /[^\x00-\x7f]/.test(p) && p.length > 1) { const m = look(p); if (m != null) { r = [typeof m === 'number' ? [m] : m, .8]; break; } }
  }
  if (known.size > 20000) known.clear(); known.set(key, r); return r;
}
// a name with a comma in it comes in pieces: "Earth", "Wind & Fire"
const whole = ks => { let q = ks[0]; for (let i = 1; i < Math.min(4, ks.length); i++) { q += ks[i]; const k = byName.get(q); if (k != null) return [typeof k === 'number' ? [k] : k, .95]; } return null; };
// a genre tag: [kind, wide], or null when it says nothing
const tags = new Map(), NOTHING = /^ (?:music|musik|musica|other|others|unknown|unknown genre|misc|miscellaneous|genre|various|none|default|n a|people blogs|entertainment|gaming|film animation|education|howto style|news politics|science technology|autos vehicles|travel events|sports|comedy|pets animals|nonprofits activism|podcast|audiobook|speech|instrumental|audio|video|song|songs|my music|downloads?) $/;
const ID3 = 'Blues,Classic Rock,Country,Dance,Disco,Funk,Grunge,Hip-Hop,Jazz,Metal,New Age,Oldies,,Pop,R&B,Rap,Reggae,Rock,Techno,Industrial,Alternative,Ska,Death Metal,Pranks,Soundtrack,Euro-Techno,Ambient,Trip-Hop,Vocal,Jazz+Funk,Fusion,Trance,Classical,Instrumental,Acid,House,Game,Sound Clip,Gospel,Noise,Alternative Rock,Bass,Soul,Punk,Space,Meditative,Instrumental Pop,Instrumental Rock,Ethnic,Gothic,Darkwave,Techno-Industrial,Electronic,Pop-Folk,Eurodance,Dream,Southern Rock,Comedy,Cult,Gangsta,Top 40,Christian Rap,Pop/Funk,Jungle,Native American,Cabaret,New Wave,Psychedelic,Rave,Showtunes,Trailer,Lo-Fi,Tribal,Acid Punk,Acid Jazz,Polka,Retro,Musical,Rock & Roll,Hard Rock,Folk,Folk-Rock,National Folk,Swing,Fusion,Bebop,Latin,Revival,Celtic,Bluegrass,Avantgarde,Gothic Rock,Progressive Rock,Psychedelic Rock,Symphonic Rock,Slow Rock,Big Band,Chorus,Easy Listening,Acoustic,Humour,Speech,Chanson,Opera,Chamber Music,Sonata,Symphony,Booty Bass,Primus,Porn Groove,Satire,Slow Jam,Club,Tango,Samba,Folklore,Ballad,Power Ballad,Rhythmic Soul,Freestyle,Duet,Punk Rock,Drum Solo,A Cappella,Euro-House,Dance Hall,Goa,Drum & Bass,Club-House,Hardcore Techno,Terror,Indie,BritPop,,Polsk Punk,Beat,Christian Gangsta Rap,Heavy Metal,Black Metal,Crossover,Contemporary Christian,Christian Rock,Merengue,Salsa,Thrash Metal,Anime,JPop,Synthpop'.split(',');
function genre(text) {
  read(); let r = tags.get(text); if (r !== undefined) return r; r = null; let best = null; const num = /^\s*\(?(\d{1,3})\)?\s*$/.exec(text);
  for (const part of (num ? ID3[+num[1]] || '' : String(text)).split(/\s*[;,|\\\0]\s*|\s+\/\s+/)) {
    const p = plain(part); if (p.length < 3 || NOTHING.test(p)) continue;
    const w = words.find(w => p.includes(w[0])); if (w && (!best || best[1] && !w[2])) best = [w[1], w[2]];   // the first exact word counts, a wide one only when nothing better stands there
  }
  r = best; if (tags.size > 4000) tags.clear(); tags.set(text, r); return r;
}
// what a name gives away by itself: its words and its letters
const HINT = [[/orchest|philharmon|symphon|quartet|sinfoni|ensemble|consort|kammer|conservator/i, 'classical'], [/worship|hillsong|ministr|praise/i, 'worship'], [/\bchoir\b|gospel|tabernacle/i, 'gospel'], [/big band|\bjazz|swing|\btrio\b|bebop/i, 'jazz'], [/blues|\bjuke\b/i, 'blues'], [/bluegrass|string band|ramblers|mountain boys/i, 'bluegrass'], [/cowboy|outlaw|honky|rodeo|\bcountry\b/i, 'outlaw'],
  [/reggae|\bdub\b|\bjah\b|rasta|\bska\b/i, 'reggae'], [/^(?:banda|mariachi|conjunto|grupo|los de|norte)/i, 'mexico'], [/^(?:los|las|orquesta|sonora|trio los)\s/i, 'latinold'], [/\bcast\b|musical|broadway/i, 'stage'], [/sound ?track|\bscore\b|\bost\b|film orch/i, 'score'], [/lo-?fi|chillhop|\bchill\b|\bbeats?$/i, 'lofi'], [/sleep|meditat|\brelax|\byoga|\bspa\b|nature sounds|white noise|rain sounds/i, 'ambient'], [/nursery|lullab|kinderlied|for kids|kids songs|children/i, 'kids'],
  [/phonk/i, 'phonk'], [/^(?:mc|lil'?|yung|young|big|king|kid)\s|\$/i, 'rap'], [/^dj\s/i, 'edm'], [/synth|\b19[789]\d$|\bfm\b/i, 'synthwave'], [/corpse|slaughter|funeral|crypt|\bdoom|necro|\bgoat|witch|carnage|\bgrave\b/i, 'metal'], [/^the\s.*s$/i, 'indie']];
const LETTERS = [[/\p{Script=Hangul}/u, 'kpop'], [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, 'jpop'], [/\p{Script=Han}/u, 'cpop'], [/[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Armenian}\p{Script=Georgian}\p{Script=Greek}]/u, 'orient'], [/[\p{Script=Devanagari}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Bengali}\p{Script=Gurmukhi}\p{Script=Gujarati}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Sinhala}]/u, 'india'], [/[\p{Script=Thai}\p{Script=Khmer}\p{Script=Lao}\p{Script=Myanmar}]/u, 'cpop'], [/\p{Script=Ethiopic}/u, 'africa'], [/\p{Script=Cyrillic}/u, 'world']];
const hints = new Map(), letters = s => /^[\x00-\u024f\u2000-\u206f]*$/.test(s) ? null : LETTERS.find(l => l[0].test(s));
function hinted(a) {
  let r = hints.get(a.key); if (r !== undefined) return r; r = null;
  let l = letters(a.name), n = 0; const T = a.songs.slice(0, 8);
  if (!l || l[1] === 'cpop') { const m = {}; for (const t of T) { const x = letters(t.title); if (x) m[x[1]] = (m[x[1]] || 0) + 1; } const top = Object.keys(m).sort((x, y) => m[y] - m[x])[0]; if (m.jpop && l) l = LETTERS[1]; else if (!l && top && m[top] >= T.length * .6) { l = LETTERS.find(x => x[1] === top); n = 1; } }
  if (l) r = [kindIx(l[1]), n ? .5 : .55]; else { const h = HINT.find(h => h[0].test(a.name)); if (h) r = [kindIx(h[1]), h[1] === 'indie' ? .2 : h[1] === 'metal' || h[1] === 'rap' ? .4 : .5]; }
  if (hints.size > 20000) hints.clear(); hints.set(a.key, r); return r;
}
const mixCost = (ks, w) => { const c = new Float32Array(L); let s = 0; ks.forEach((k, i) => { const q = w ? w[i] : 1; s += q; for (let l = 0; l < L; l++) c[l] += KS[k].cost[l] * q; }); for (let l = 0; l < L; l++) c[l] /= s || 1; return c; };
const least = c => { let b = 0; for (let l = 1; l < L; l++) if (c[l] < c[b] - 1e-6) b = l; return b; };

/* ---- the sound: an artist is where their songs lie on the average ---- */
function heard(A, S) {
  if (!S || !S.n || !S.T) return null; const D = S.D, at = new Map(), sum = new Float32Array(A.length * D), cnt = new Int32Array(A.length); A.forEach((a, i) => at.set(a.key, i));
  for (let r = 0; r < S.n; r++) { const i = at.get(S.T[r].akeys[0]); if (i == null) continue; cnt[i]++; for (let d = 0, o = i * D, p = r * D; d < D; d++) sum[o + d] += S.X[p + d]; }
  for (let i = 0; i < A.length; i++) if (cnt[i]) for (let d = 0, o = i * D; d < D; d++) sum[o + d] /= cnt[i];
  return { D, sum, cnt, enough: i => cnt[i] >= Math.min(3, A[i].n) || cnt[i] >= A[i].n * .5 };
}
// the known artists who sound most like this one say where it belongs: [cost, how sure, the kind most of them are]
function alike(H, i, base) {
  const { D, sum } = H, K = 9, near = []; let worst = Infinity;
  for (const j of base) { if (j === i) continue; let d = 0; for (let q = 0, p = i * D, o = j * D; q < D && d < worst; q++) { const e = sum[p + q] - sum[o + q]; d += e * e; } if (d >= worst) continue; near.push([d, j]); near.sort((a, b) => a[0] - b[0]); if (near.length > K) near.length = K; if (near.length === K) worst = near[K - 1][0]; }
  return near;
}
// nobody known to compare with: the library's own spread of loud, dense, bright, deep and quick. One line a land.
const EAR = { //  loud noisy busy bright bass tight quick moves
  d: [.2, -.1, .2, -.1, 1, .5, -.2, 0], f: [.3, 0, .2, .5, 0, .8, .4, -.3], o: [-.3, -.2, -.2, -.2, -.1, -.4, -.1, .5], s: [.8, .3, .4, .2, .2, .2, .5, -.3], r: [-.4, .1, -.1, -.5, .3, .2, -.5, -.1],
  w: [-.6, -.3, -.5, 0, -.5, -.3, 0, .4], m: [.6, .9, .6, .3, -.4, -.3, .4, -.4], y: [0, -.4, 0, .3, -.2, 0, .1, 0], e: [0, .2, .3, .2, .4, .6, .3, .3], c: [.4, .4, .1, .3, -.3, .1, .4, -.1],
};
function byEar(A, S) {
  const P = S.P; if (!P || S.n < 6) return null; const F = [[6], [10], [5, 17], [4, 9, 13], [8], [14], [0], [7]], v = new Float32Array(A.length * 8), cnt = new Int32Array(A.length), at = new Map(); A.forEach((a, i) => at.set(a.key, i));
  for (let r = 0; r < S.n; r++) { const i = at.get(S.T[r].akeys[0]), p = P.get(S.T[r].src); if (i == null || !p) continue; cnt[i]++; F.forEach((c, q) => { let s = 0; for (const x of c) s += p[x]; v[i * 8 + q] += s / c.length; }); }
  const on = []; for (let i = 0; i < A.length; i++) if (cnt[i]) { on.push(i); for (let q = 0; q < 8; q++) v[i * 8 + q] /= cnt[i]; } if (on.length < 4) return null;
  const z = new Float32Array(A.length * 8); for (let q = 0; q < 8; q++) { const o = on.slice().sort((a, b) => v[a * 8 + q] - v[b * 8 + q]); o.forEach((i, k) => { z[i * 8 + q] = 2 * k / (o.length - 1) - 1; }); }
  return i => { if (!cnt[i]) return null; const c = new Float32Array(L); let hi = -9; IDS.forEach((_, l) => { const w = EAR[LET[l]]; let s = 0, u = 0; for (let q = 0; q < 8; q++) { s += w[q] * z[i * 8 + q]; u += w[q] * w[q]; } c[l] = s / Math.sqrt(u); hi = Math.max(hi, c[l]); }); for (let l = 0; l < L; l++) c[l] = Math.min(4, (hi - c[l]) * 2); return c; };
}

/* ---- the town ---- */
const HOME = /^([a-z])([0-2])(~?)(?:([se])(?:\.(\w+))?)?$/;   // land, corner, ~ nothing known yet, s.kind it sounded like that, e it was put there by its own sound
function lands(library, plays, sound, own) {
  const t0 = performance.now(); read(); const playsOf = typeof plays === 'function' ? plays : plays && plays.get ? t => plays.get(t.key) || 0 : t => plays && plays[t.key] || 0;
  const put = own && own.put || {}, before = own && own.homes || {}, m = new Map(), A = [], extra = new Map();
  for (const t of library || []) {
    if (!t || t.guest || !t.akeys || !t.akeys.length) continue; const k = t.akeys[0]; let a = m.get(k);
    if (!a) { m.set(k, a = { key: k, name: t.artists && t.artists[0] || k, songs: [], n: 0, plays: 0 }); A.push(a); }
    a.songs.push(t); a.n++; a.plays += playsOf(t); for (let j = 1; j < t.akeys.length; j++) if (!extra.has(t.akeys[j])) extra.set(t.akeys[j], [t.artists && t.artists[j] || t.akeys[j], a]);
  }
  const N = A.length; A.sort((a, b) => b.n - a.n || (a.key < b.key ? -1 : 1)); if (dice.size > 20000) dice.clear(); A.forEach((a, i) => { a.i = i; a.h = dice.get(a.key); if (a.h == null) dice.set(a.key, a.h = hash(a.key)); a.w = 1 + Math.log2(a.n); });

  // 1. what is known about each: cost (how little they'd belong into each land), sure, why, kind
  for (const a of A) {
    a.cost = null; a.sure = 0; a.why = 'name'; a.kind = -1; const ks = a.songs[0].akeys, l = ks.length > 1 && ks[0] === a.key && whole(ks) || listed(a.key, a.name); let g = null, gn = 0, wide = false;
    if (a.songs.some(t => t.genre)) { const m = new Map(); for (const t of a.songs) { const x = t.genre && genre(Array.isArray(t.genre) ? t.genre.join(';') : String(t.genre)); if (x) { const k = x[0] * 2 + (x[1] ? 1 : 0); m.set(k, (m.get(k) || 0) + (x[1] ? .6 : 1)); } } for (const [k, c] of m) if (c > gn) { gn = c; g = k >> 1; wide = !!(k & 1); } if (gn < a.n * .25) g = null; }
    if (g != null) {   // the file's word counts more than the list, but a wide word ("Rock") only when the list says something far away from it
      const far = l ? mixCost(l[0])[KS[g].home] : 9, near = l && l[0].includes(g);
      if (l && (near || wide && far <= 1.5)) { a.cost = mixCost(l[0]); a.kind = l[0][0]; a.sure = .95; a.why = 'list'; }
      else if (l && far <= 1) { a.cost = mixCost([g, l[0][0]], [.65, .35]); a.kind = g; a.sure = .95; a.why = 'tag'; }
      else { a.cost = KS[g].cost; a.kind = g; a.sure = wide ? .7 : .9; a.why = 'tag'; }
    } else if (l) { a.cost = l[0].length > 1 ? mixCost(l[0]) : KS[l[0][0]].cost; a.kind = l[0][0]; a.sure = l[1]; a.why = 'list'; }
  }
  const H = heard(A, sound), base = H ? A.filter(a => a.cost && H.cnt[a.i] && a.sure >= .8).slice(0, 400).map(a => a.i) : [], ear = H && base.length < 12 ? byEar(A, sound) : null, many = new Float32Array(L).fill(1); for (const i of base) many[least(A[i].cost)]++;
  const folder = new Map(), friends = new Map(); for (const a of A) for (const t of a.songs) { if (t.pl && !folder.has(t.pl)) { const g = genre(t.pl); folder.set(t.pl, g && !NOTHING.test(plain(t.pl)) ? g[0] : -1); } if (t.akeys.length > 1) { const all = t.akeys.map(k => m.get(k) || { key: k, name: extra.has(k) ? extra.get(k)[0] : k }); for (const x of all) for (const y of all) if (x !== y && x.songs && !x.cost) { const k = y.cost ? y.kind : (listed(y.key, y.name) || [[-1]])[0][0]; if (k >= 0) { let f = friends.get(x.key); if (!f) friends.set(x.key, f = new Map()); f.set(k, (f.get(k) || 0) + 1); } } } }
  for (const a of A) {
    const was = HOME.exec(before[a.key] || ''); a.was = was && landAt[was[1]] != null ? was : null; if (a.cost) continue;
    const E = [], f = new Map(); for (const t of a.songs) { const k = folder.get(t.pl); if (k >= 0) f.set(k, (f.get(k) || 0) + 1); }
    for (const [k, c] of f) if (c >= a.n * .5) { E.push([KS[k].cost, .6, 'folder', k]); break; }
    const fr = friends.get(a.key); if (fr) { const ks = [...fr.keys()], v = [...fr.values()], c = mixCost(ks, v); E.push([c, clamp(.2 + .5 * v.reduce((x, y) => x + y, 0) / a.n, .25, .6), 'company', ks.sort((x, y) => fr.get(y) - fr.get(x) || x - y)[0]]); }
    const h = hinted(a); if (h && h[0] >= 0) E.push([KS[h[0]].cost, h[1], 'words', h[0]]);
    if (a.was && a.was[4]) { const k = a.was[5] ? kindIx(a.was[5]) : -1; if (k >= 0) E.push([KS[k].cost, .45, 'sound', k]); else E.push([Float32Array.from(LET, l => l === a.was[1] ? 0 : 2), .4, 'ear', -1]); }
    else if (H && H.cnt[a.i] && !(a.was && !a.was[3])) {   // (whoever has a home for good isn't listened to again)
      if (base.length >= 12) { const near = alike(H, a.i, base), c = new Float32Array(L), v = new Map(); let s = 0; for (const [d, j] of near) { const w = 1 / (d + .05) / Math.sqrt(many[least(A[j].cost)]); s += w;   // (the commonest music of a library would win too often)
        for (let l = 0; l < L; l++) c[l] += A[j].cost[l] * w; v.set(A[j].kind, (v.get(A[j].kind) || 0) + w); } for (let l = 0; l < L; l++) c[l] /= s; const [k, w] = [...v].sort((x, y) => y[1] - x[1])[0]; E.push([c, H.enough(a.i) ? .35 + .25 * w / s : .2, 'sound', k]); }
      else { const c = ear && ear(a.i); if (c) E.push([c, H.enough(a.i) ? .4 : .2, 'ear', -1]); }
    }
    if (!E.length) { a.cost = new Float32Array(L); continue; }
    const c = new Float32Array(L); let s = 0, no = 1, top = E[0]; for (const e of E) { s += e[1]; no *= 1 - e[1]; if (e[1] > top[1]) top = e; for (let l = 0; l < L; l++) c[l] += e[0][l] * e[1]; } for (let l = 0; l < L; l++) c[l] /= s;
    a.cost = c; a.sure = Math.min(.85, 1 - no); a.why = top[2]; a.kind = top[3];
  }
  for (const a of A) a.home = a.sure ? least(a.cost) : -1;

  // 2. who has a home keeps it; the person's own word counts most
  const corner = (a, l) => { const k = a.kind >= 0 ? KS[a.kind] : null; return k ? k.home === l ? k.corner : +CORNER[LET[l]][k.fam] : Math.floor(a.h * 3); };
  const load = new Float32Array(L), num = new Int32Array(L), corners = new Float32Array(L * 3), loose = []; let all = 0;
  const into = (a, l, c) => { a.l = l; a.c = c == null ? -1 : c; load[l] += a.w; num[l]++; all += a.w; if (a.c >= 0) corners[l * 3 + a.c]++; }, outof = a => { load[a.l] -= a.w; num[a.l]--; all -= a.w; if (a.c >= 0) corners[a.l * 3 + a.c]--; };
  for (const a of A) {
    const [w, wc] = String(put[a.key] || '').split(':'), l = w ? landAt[w] : null;
    if (l != null) { a.fix = true; a.said = true; a.why = 'own'; a.sure = 1; into(a, l, wc >= 0 && wc < 3 ? +wc : w === 'harbor' ? 1 : corner(a, l)); }
    else if (a.was && !(a.was[3] && a.sure >= .4)) { a.fix = true; into(a, landAt[a.was[1]], +a.was[2]); }
    else loose.push(a);
  }
  // 3. the others: where they belong, but a land gets dearer the fuller it is. The big ones choose first, so every land gets its share of them
  const lean = H && leaning(A, H), price = (l, w) => { const T = Math.max(6, (all + w) / L), x = load[l] / T; return .2 * x * x; };
  const feel = (a, l) => a.cost[l] * (.15 + .85 * a.sure) + (lean ? lean(a, l) : 0) + .22 * hash(a.key + LET[l]) * (1.2 - a.sure);
  for (const a of loose) { let b = 0, bc = Infinity; for (let l = 0; l < L; l++) { const c = feel(a, l) + price(l, a.w); if (c < bc) { bc = c; b = l; } } into(a, b); }
  // 4. no land stays empty: the ones who mind least go there, and every land has at least one of the bigger names
  const floor = N >= L ? Math.max(Math.min(6, Math.floor(N / L)), Math.floor(.3 * N / L)) : 0;
  if (loose.length) for (let round = 0; round < floor; round++) for (let l = 0; l < L; l++) {
    if (num[l] > round) continue; let b = null, bc = Infinity;
    for (const a of loose) { if (a.l === l || num[a.l] <= Math.max(round + 1, floor)) continue; const c = feel(a, l) - feel(a, a.l) - .3 * price(a.l, 0) - (round < 2 ? .6 * Math.min(3, Math.log2(a.n)) : 0); if (c < bc) { bc = c; b = a; } }
    if (!b) { for (const a of loose) { if (a.l === l || num[a.l] <= round + 1) continue; const c = feel(a, l) - feel(a, a.l); if (c < bc) { bc = c; b = a; } } }
    if (b) { outof(b); into(b, l); }
  }
  if (loose.length && N >= 3 * L) { const big = new Int32Array(L), top = Math.min(N / 4, 3 * L); for (const a of A) if (a.i < top) big[a.l]++; for (let l = 0; l < L; l++) { if (big[l]) continue; let b = null, bc = Infinity; for (const a of loose) { if (a.i >= top || big[a.l] < 3 || num[a.l] <= floor) continue; const c = feel(a, l) - feel(a, a.l); if (c < bc) { bc = c; b = a; } } if (b) { big[b.l]--; big[l]++; outof(b); into(b, l); } } }
  // 5. the corner: their kind's own, unless that one is crowded
  for (const a of A) if (a.c < 0) { const l = a.l, w = corner(a, l); let b = 0, bc = Infinity; for (let c = 0; c < 3; c++) { const x = corners[l * 3 + c] / (num[l] / 3 + 1), v = (c === w ? 0 : 1) + .55 * x * x; if (v < bc) { bc = v; b = c; } } a.c = b; corners[l * 3 + b]++; }

  // 6. in order, and what to remember
  const out = {}, at = new Map(); let homes = before; const keep = (k, v) => { if (before[k] === v) return; if (homes === before) homes = { ...before }; homes[k] = v; }; IDS.forEach(id => { out[id] = { id, name: LANDS[id].name, corners: LANDS[id].corners, artists: [], visits: [], songs: 0, plays: 0, kinds: [] }; });
  for (const a of A) {
    const id = IDS[a.l], known = a.kind >= 0 ? KS[a.kind] : null; a.q = a.key === 'unknown' ? -1 : Math.round((Math.log2(1 + a.n) + .8 * Math.log2(1 + a.plays)) * 2) / 2;   // in steps, so that one more play doesn't change the order; songs without a name on them come last
    if (!a.said && !(a.fix && !a.was[3])) keep(a.key, LET[a.l] + a.c + (a.sure < .4 ? '~' : a.why === 'sound' && known ? 's.' + known.id : a.why === 'ear' ? 'e' : ''));
    const r = { key: a.key, name: a.name, songs: a.songs, n: a.n, plays: a.plays, land: id, corner: a.c, rank: 0, size: 3, home: a.home < 0 ? id : IDS[a.home], away: a.home >= 0 && !a.said && a.cost[a.l] - a.cost[a.home] > .7, kind: known ? known.id : '', kindName: known ? known.name : '', why: a.why, sure: Math.round(a.sure * 100) / 100, q: a.q, h: a.h };
    a.r = r; at.set(a.key, r); const o = out[id]; o.artists.push(r); o.songs += a.n; o.plays += a.plays;
  }
  const hung = new Map(), hang = a => hung.get(a) || 0;
  for (const id of IDS) {
    const o = out[id], c = new Map(); o.artists.sort((a, b) => b.q - a.q || a.h - b.h); o.artists.forEach((r, k) => { r.rank = k; r.size = k < 1 ? 0 : k < 4 ? 1 : k < 12 ? 2 : 3; if (r.kindName) c.set(r.kindName, (c.get(r.kindName) || 0) + r.n); }); o.kinds = [...c].sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (!o.artists.length && N) { const l = landAt[id]; const g = A.filter(a => a.key !== 'unknown' || N < 2).sort((x, y) => x.cost[l] - y.cost[l] + hang(x) - hang(y) - .2 * (x.w - y.w) + (x.h - y.h) * .1).slice(0, 2); for (const a of g) hung.set(a, hang(a) + 1); o.visits = g.map(a => a.r); }
  }
  if (homes !== before && Object.keys(homes).length > 4 * N + 4000) homes = Object.fromEntries(A.filter(a => homes[a.key]).map(a => [a.key, homes[a.key]]));   // the ones who left long ago are forgotten
  const guests = new Map(); for (const [k, [name, a]] of extra) if (!at.has(k)) guests.set(k, [name, a.r]);
  return { lands: out, at, guests, homes, n: N, ms: performance.now() - t0 };
}
// every land has a sound of its own, from the ones who are at home there; two artists of the same kind part by it
function leaning(A, H) {
  const { D, sum, cnt } = H, C = new Float32Array(L * D), n = new Int32Array(L); for (const a of A) if (a.home >= 0 && a.sure >= .7 && cnt[a.i]) { n[a.home]++; for (let d = 0, o = a.home * D, p = a.i * D; d < D; d++) C[o + d] += sum[p + d]; }
  if (n.filter(x => x >= 3).length < 3) return null; for (let l = 0; l < L; l++) for (let d = 0; d < D; d++) C[l * D + d] /= n[l] || 1;
  const memo = new Map(); return (a, l) => {
    if (!cnt[a.i]) return 0; let v = memo.get(a.i); if (!v) { v = new Float32Array(L); let lo = Infinity, s = 0, u = 0; for (let k = 0; k < L; k++) { if (n[k] < 3) { v[k] = -1; continue; } let d = 0; for (let q = 0, p = a.i * D, o = k * D; q < D; q++) { const e = sum[p + q] - C[o + q]; d += e * e; } v[k] = d; lo = Math.min(lo, d); s += d; u++; } const mid = s / u; for (let k = 0; k < L; k++) v[k] = v[k] < 0 ? .4 : Math.min(1, .5 * (v[k] - lo) / (mid - lo + 1e-6)); memo.set(a.i, v); } return .5 * v[l];
  };
}

const LIKE = { own: () => 'You put them here.', tag: a => `${a.kindName}, says the file.`, list: a => `${a.kindName}.`, folder: a => `${a.kindName}, says your folder.`, company: a => `${a.kindName}, going by the company they keep.`, words: a => `${a.kindName}, going by the name.`, sound: a => `${a.kindName}, by the sound of it.`, ear: () => 'They sound like this place.', name: () => 'New in town.' };
const because = a => (LIKE[a.why] || LIKE.name)(a) + (a.away ? ` ${LANDS[a.home].name} was full.` : '');
function find(town, text) {
  const q = norm(text); if (!q) return []; const r = []; for (const a of town.at.values()) { const k = norm(a.name), i = k.indexOf(q); if (i >= 0 || a.key.includes(q)) r.push([k === q || a.key === q ? 0 : i === 0 ? 1 : 2, a]); }
  for (const [k, [name, a]] of town.guests) { const i = norm(name).indexOf(q); if (i >= 0 || k.includes(q)) r.push([i === 0 ? 3 : 4, a]); }
  const seen = new Set(); return r.sort((x, y) => x[0] - y[0] || y[1].q - x[1].q).map(x => x[1]).filter(a => !seen.has(a.key) && seen.add(a.key));
}
window.TownMusic = { LANDS, lands, because, find, kindOf: name => { const r = listed(norm(name), name); return r ? r[0].map(k => KS[k].id) : null; }, genreOf: text => { const g = genre(String(text)); return g ? { kind: KS[g[0]].id, wide: g[1] } : null; }, ready: () => { read(); return KS.length; } };
})();
