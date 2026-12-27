// look0.js [W] [H] [tier]: the race's menu and a picture of the race itself
const { launch, sleep } = require('../../../../tools/drive.js'); const [, , W = 1280, H = 720, tier = ''] = process.argv;
(async () => { const t0 = Date.now(), say = t => console.log(((Date.now() - t0) / 1000).toFixed(1), t); const p = await launch({ port: 43845, W: +W, H: +H, dpr: 1, out: __dirname + '/../pics', storage: { 'loudbox-how-race': '1', ...(tier !== '' ? { 'loudbox-race-tier': tier } : {}) } }); try {
  await sleep(1500); say('page'); await p.js(`gxOpen('race'); return 1`); for (let i = 0; i < 80; i++) { await sleep(700); if (await p.js(`return !!(gx.g && gx.g.T.ready)`)) break; } say('ready'); await sleep(2500); await p.shot('menu'); say('menu');
  await p.js(`gx.g.start('cpu','normal'); return 1`); await sleep(6000); const st = await p.js(`const T = gx.g.T; return { lv: T.lv, t: T.S.t, kind: T.S.kind, scale: T.W.scale }`); say(JSON.stringify(st)); await p.shot('race'); say('race'); console.log(p.errors.slice(0, 6), p.failed || '');
} catch (e) { console.log('BROKE OFF', e.stack); } finally { await p.close(); } })();
