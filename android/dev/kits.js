// kits.js: Now Playing and the list in each set, a song playing, upright. node kits.js outdir set,set [now|home]
const { open } = require('./cdp.js'), fs = require('fs'); const [dir, sets, where = 'now'] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
(async () => { const b = await open('http://127.0.0.1:43170/', 412, 915); try { await b.send('Emulation.setDeviceMetricsOverride', { width: 412, height: 915, deviceScaleFactor: 1.75, mobile: true }); await b.sleep(800);
  await b.js(`play(songs.map(t=>t.k),songs[2].k)`); await b.sleep(900); if (where === 'now') await b.js(`document.getElementById('barOpen').click();document.getElementById('toast').style.display='none'`); await b.sleep(2500);
  for (const k of sets === 'all' ? await b.js('return Object.keys(KIT)') : sets.split(',')) { await b.js(`sceneShown=0;setSet(${JSON.stringify(k)})`); for (let i = 0; i < 90 && !await b.js('return sceneShown'); i++) await b.sleep(100); await b.sleep(1300); await b.shot(`${dir}/${k}.jpg`); }
  console.log('errors', b.errs); } finally { await b.close(); } })().catch(e => { console.error('STOPPED', e.message); process.exit(1); });
