// Cora's recordings, listed for the page: node lab/cora-lines.mjs stories.txt folder-with-the-opus-files
// Copies cora-<id>.opus into cora/ as <id>.opus and writes cora/lines.js. Only what is recorded gets in, so a half finished set works too.
// A story takes over the kind and the conditions of the old line it replaces (stories.txt names its first words); short lines give theirs as @kind:conditions.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), [list, from, to = path.join(root, 'cora')] = process.argv.slice(2); if (!from) { console.log('node lab/cora-lines.mjs stories.txt folder-with-the-opus-files [where to]'); process.exit(1); }
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), R = new Function(page.slice(page.indexOf('const RadioBrain = (() => {'), page.indexOf('/* /radio:brain */')) + ';return RadioBrain')();
const plain = t => t.replace(/\[p+\] ?/g, ''), old = Object.keys(R.LIFE).flatMap(k => R.DESK.cora[k].filter(l => l.by === 'c')), bad = [], lines = [], without = [], ids = new Set(); fs.mkdirSync(to, { recursive: true });
for (const b of fs.readFileSync(list, 'utf8').replace(/\r/g, '').split(/\n\s*\n/)) {
  const [head, text] = b.trim().split('\n').filter(x => x[0] !== '#'); if (!head || !/^\w+ \| /.test(head)) continue; const [id, , mood, was] = head.split('|').map(x => x.trim()); let k, cond;
  if (ids.has(id)) bad.push(id + ' is there twice'); ids.add(id); if (/[[\]{}–—…;]|\d/.test(text)) bad.push(id + ' has a sign or a number she can\'t read');
  if (was[0] === '@') { const i = was.indexOf(':'); k = was.slice(1, i); cond = was.slice(i + 1); } else if (was[0] === '=') { k = 'town'; cond = was; } else { const m = old.filter(l => plain(l.text).startsWith(was)); if (m.length !== 1) { bad.push(`${id}: ${m.length} old lines begin like that`); continue; } k = m[0].k; cond = m[0].cond.filter(q => q !== 'ls').join(','); }   // (nobody has to wait for a voice any more, so the long ones aren't only for "Long stories")
  if (k !== 'hear' && !R.LINES[k]) { bad.push(`${id}: no kind of line is called ${k}`); continue; }
  const f = path.join(from, `cora-${id}.opus`); if (!fs.existsSync(f)) { without.push(id); continue; }
  const secs = +(+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f])).toFixed(2); fs.copyFileSync(f, path.join(to, id + '.opus')); lines.push({ id, k, cond, mood, text, secs });
}
if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
fs.writeFileSync(path.join(to, 'lines.js'), '// Made by lab/cora-lines.mjs: what is recorded, what it is for, how long it is\nwindow.CORA_LINES = [\n' + lines.map(l => '  ' + JSON.stringify(l)).join(',\n') + '\n];\n');
console.log(`${lines.length} recorded, ${(lines.reduce((a, l) => a + l.secs, 0) / 60).toFixed(1)} minutes${without.length ? `; not recorded yet: ${without.length}` : ''}`);
