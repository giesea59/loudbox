// a window that opens again in the middle of a song. node test/plays3.js <port>
const { launch, sleep } = require('../tools/drive.js');
(async () => { const p = await launch({ port: +process.argv[2], W: 900, H: 600, out: '<war>/test/show26' }); try { await sleep(1500); await p.play(1);
  await p.js(`store.plays = {}; store.hist.length = 0; load(current, true); return 1`); for (let i = 0; i < 40 && !await p.js('return !act().paused && act().currentTime > .3'); i++) await sleep(250); await p.js(`act().currentTime = 60; return 1`); await sleep(6000);
  const st = () => p.js(`return { at: +act().currentTime.toFixed(1), heard: store.hist.map(h => h[2]), plays: store.plays[current.key] || 0 }`), a = await st(); console.log('from 1:00, a few seconds:', JSON.stringify(a), a.heard[0] > 3 && a.plays === 0 ? 'PASS' : 'WRONG');
  for (let i = 0; i < 60 && (await st()).heard[0] < 31.5; i++) await sleep(700); const b = await st(); console.log('after half a minute:', JSON.stringify(b), b.plays === 1 ? 'PASS' : 'WRONG');
} catch (e) { console.log('BROKE OFF', e.stack); } finally { await p.close(); } })();
