// kit.js: the buttons of every set, taken from the PC player's styling (index.html) for the app: kit.css, and which frame each set has.
// Only what dresses a button, the slider, the cover and the song's name comes along; where things stand is the app's own (app.css).
const fs = require('fs');
const split = (t, sep) => { const out = []; let d = 0, q = '', a = 0; for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === q && t[i - 1] !== '\\') q = ''; } else if (c === '"' || c === "'") q = c; else if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (c === sep && !d) { out.push(t.slice(a, i)); a = i + 1; } } out.push(t.slice(a)); return out.map(x => x.trim()).filter(Boolean); };
const rules = css => { const out = []; let i = 0; for (;;) { const j = css.indexOf('{', i); if (j < 0) return out; let d = 1, k = j + 1, q = ''; for (; d && k < css.length; k++) { const c = css[k]; if (q) { if (c === q && css[k - 1] !== '\\') q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '{') d++; else if (c === '}') d--; } out.push([css.slice(i, j).trim(), css.slice(j + 1, k - 1).trim()]); i = k; } };
const ID = { playBtn: 'kPlay', prevBtn: 'kPrev', nextBtn: 'kNext', shuffleBtn: 'kShuffle', repeatBtn: 'kRepeat', likeBtn: 'nLike' };
const YES = /\.(cb|play|xb|np-title|np-artist|disc|times|one)\b|\.seek input|\.extras > button/, NO = /\.(now|discwrap|pwr|knob|meta|narrow|showcase|stage|controls|row|head|hub|lyrx|sleep|npartist)\b|:hover|\.vol\b|#(glass|case|sound|sleep|mini|full|like|tDur|tCur|vol|lookBtn|toyBtn)/;
module.exports = src => {
  const css = src.slice(src.indexOf('<style>') + 7, src.indexOf('</style>')).replace(/\/\*[\s\S]*?\*\//g, ''), out = [], frames = {}, keys = {};
  const F = /FRAMES = \{([\s\S]*?)\n?\};/.exec(src)[1]; for (const m of F.matchAll(/([a-z0-9]+): \[[^\]]*?,\s*(1|0|true|false)\b/g)) keys[m[1]] = m[2] === '1' || m[2] === 'true';
  for (const [sel, body] of rules(css)) {
    if (/^@keyframes/.test(sel)) { out.push({ kf: sel.split(/\s+/)[1], t: `${sel}{${body}}` }); continue; } if (sel[0] === '@') continue;
    const self = [], parts = []; for (const s0 of split(sel, ',')) { for (const s1 of expand(s0)) { if (!/^html(\.[a-z0-9-]+)+/.test(s1) || !/\.(kit|framed|frame-[a-z0-9]+)\b/.test(s1)) continue; const s = s1.replace(/#([A-Za-z]+)/g, (m, i) => '#' + (ID[i] || i)); if (/^html(\.(kit|framed|npbar|frame-[a-z0-9]+))+$/.test(s)) self.push(s); else if (YES.test(s) || /#k(Play|Prev|Next|Shuffle|Repeat)/.test(s)) { if (!NO.test(s)) parts.push(s); } } }
    const d = split(body, ';');
    if (self.length) { const v = d.filter(x => /^--/.test(x) && !/^--(mt|ms|chin|stat|mr2?|lip|glass|plate)/.test(x)); if (v.length) out.push({ t: `${self.join(',')}{${v.join(';')}}` }); }
    for (const s of parts) { const words = /\.(np-title|np-artist|times)\b/.test(s), box = /\.disc\b/.test(s), bad = words ? /^(font-size|margin|padding|width|display|flex|min-width|white-space|overflow|text-overflow|text-align|animation|font:|-webkit-text-stroke|paint-order)/ : box ? /^(width|height|margin|animation|grid|display|position|transform)/ : /^(grid-area|margin(-top)?:|justify-self|animation: none)/; if (/\.framed (\.np-|\.times|\.disc|\.cb|\.extras|\.lyrx)/.test(s) && !/\.kit/.test(s)) continue; const v = d.filter(x => !bad.test(x)); if (v.length) out.push({ t: `${s}{${v.join(';')}}` }); }
  }
  const text = out.filter(r => !r.kf).map(r => r.t).join('\n'); return { css: out.filter(r => r.kf && new RegExp('\\b' + r.kf + '\\b').test(text)).map(r => r.t).join('\n') + '\n' + text, keys };
};
// "a :is(b, c) d" written out: "a b d", "a c d"
function expand(s) { const i = s.indexOf(':is('); if (i < 0) return [s]; let d = 1, k = i + 4; for (; d; k++) { if (s[k] === '(') d++; else if (s[k] === ')') d--; } return split(s.slice(i + 4, k - 1), ',').flatMap(x => expand(s.slice(0, i) + x + s.slice(k))); }
if (require.main === module) { const r = module.exports(fs.readFileSync(__dirname + '/../index.html', 'utf8').replace(/\r\n/g, '\n')); console.log(r.keys, r.css.length); fs.writeFileSync(__dirname + '/build/kit.css', r.css); }
