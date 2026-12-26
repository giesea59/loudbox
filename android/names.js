// names.js: what the themes are called and how they stand in groups comes from the PC player (SETS and THEME_GROUPS in index.html), so both always say the same.
// build-www.js uses it for the app; "node android/names.js" writes sets.js and sets.json anew after a name has changed.
const fs = require('fs'), path = require('path');
// a room full of songs is only on the PC: on the phone these four are places like the others
const HERE = { west: 'Town', pirate: 'Adventure', wizard: 'Adventure', lantern: 'Town' };
function names(src) {
  const cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw new Error('names.js: ' + a); return src.slice(i + a.length, j); }, G = new Function('return {' + cut('const THEME_GROUPS = {', '};') + '}')(), all = {};
  for (const m of cut('const SETS = {', '\n};').matchAll(/([a-z_]+): +\{ name: ('(?:[^'\\]|\\.)*'), group: '([^']+)'/g)) all[m[1]] = { name: new Function('return ' + m[2])(), group: HERE[m[1]] || m[3] };
  return { G, all };
}
function put(S, src) { const { G, all } = names(src), o = {}, order = [...Object.keys(G).filter(g => g !== 'Simple'), 'Simple'];   // (on the phone the plain ones have no picture worth the first place)
  for (const k in S) if (!all[k]) throw new Error('names.js: the PC player has no theme ' + k); const at = k => { const i = order.indexOf(all[k].group); return i < 0 ? 99 : i; }, pc = Object.keys(all);
  for (const k of Object.keys(S).sort((a, b) => at(a) - at(b) || pc.indexOf(a) - pc.indexOf(b))) o[k] = { ...S[k], name: all[k].name, group: G[all[k].group] || all[k].group }; return o; }
const read = () => new Function(fs.readFileSync(path.join(__dirname, 'sets.js'), 'utf8') + ';return SETS')(), text = o => '/* The sets and their colors, taken from the PC player (dev/sets.js, dev/pick.js); names and groups: names.js. */\nconst SETS = ' + JSON.stringify(o).replace(/\},"/g, '},\n"') + ';\n';
exports.setsJs = src => text(put(read(), src.replace(/\r\n/g, '\n')));
if (require.main === module) { const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8').replace(/\r\n/g, '\n'), f = path.join(__dirname, 'sets.json'); fs.writeFileSync(path.join(__dirname, 'sets.js'), exports.setsJs(src)); fs.writeFileSync(f, JSON.stringify(put(JSON.parse(fs.readFileSync(f, 'utf8')), src))); console.log('names and groups written'); }
