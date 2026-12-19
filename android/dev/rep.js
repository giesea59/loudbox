// rep.js: exact replacements. module: rep(file, [[old, new], …]); every old text must be there exactly once
const fs = require('fs'); module.exports = (f, list) => { let s = fs.readFileSync(f, 'utf8'); for (const [a, b] of list) { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`${f}: ${n}x ${a.slice(0, 80)}`); s = s.replace(a, () => b); } fs.writeFileSync(f, s); };
