/* node dev/thumbs.js game,game : in-play pictures for the Games lists, without buttons, into thumbs/ and ../games/thumbs/ (needs the mock pages on 43170) */
const { open } = require('./cdp.js'), cp = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), FF = path.join(os.homedir(), 'Downloads/ytdlp-tools/ffmpeg.exe');
(async () => { const b = await open('http://127.0.0.1:43170/', 480, 746); try {
  await b.send('Emulation.setDeviceMetricsOverride', { width: 480, height: 746, deviceScaleFactor: 1.5, mobile: true });
  for (const k of process.argv[2].split(',')) {
    await b.send('Page.navigate', { url: 'http://127.0.0.1:43170/' }); await b.sleep(2200);
    await b.js(`document.getElementById('toGames').click(); return 1`); await b.sleep(900);
    await b.js(`document.querySelector('#gameList [data-game=${k}]').click(); return 1`); await b.sleep(3000);
    await b.js(`const m=[...document.querySelectorAll('#game .mn button')], x=m.find(e=>e.dataset.cpu)||m[0]; x&&x.click(); await new Promise(r=>setTimeout(r,500)); const go=[...document.querySelectorAll('#game .mn button')].find(e=>e.offsetWidth&&e.textContent.trim()==='Play'); go&&go.click(); /* the how-to card of a first game */ const s=document.createElement('style'); s.textContent='#game *{visibility:hidden!important} #game canvas{visibility:visible!important}'; document.head.append(s); return 1`);
    await b.sleep(+process.env.WAIT || 4500); const t = path.join(__dirname, '../build/th/' + k + '-new.jpg'); await b.shot(t);
    cp.execFileSync(FF, ['-y', '-v', 'error', '-i', t, '-vf', 'scale=240:373:flags=lanczos', '-quality', '86', path.join(__dirname, '../thumbs', k + '.webp')]); fs.copyFileSync(path.join(__dirname, '../thumbs', k + '.webp'), path.join(__dirname, '../../games/thumbs', k + '.webp')); }
  console.log('errors', b.errs.slice(0, 4)); } finally { await b.close(); } })();
