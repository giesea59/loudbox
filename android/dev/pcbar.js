// pcbar.js: the PC player's control strip in each set. node pcbar.js out.jpg set,set
const { open } = require('./cdp.js'), fs = require('fs'); const [out, sets] = process.argv.slice(2);
(async () => { const b = await open('http://127.0.0.1:43150/', 1300, 900); try { await b.sleep(4000); fs.mkdirSync('build/pcbar', { recursive: true }); const fl = [];
  for (const k of sets.split(',')) { await b.js(`pickSet(${JSON.stringify(k)})`).catch(e => console.log(k, e.message)); await b.sleep(1500); const f = `build/pcbar/${k}.jpg`; await b.shot(f); fl.push(f); } console.log(b.errs.slice(0, 3)); } finally { await b.close(); } })();
