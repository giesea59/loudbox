// back.js <port> <lv> <out> <name> : the car from behind and from the side, standing at 60 mph, by a camera of our own
const [, , port, lv = 1, out = '.', name = 'x'] = process.argv; (async () => { const K = await require('./race-kit.js').open({ port: +port, lv: +lv, out, store: { 'loudbox-race-tier': lv, 'loudbox-race-top': '1' } }); try {
  await K.play(); await K.auto(true); await K.run(7); await K.draw(2); await K.shot(name + '-game'); await K.eye([0, -5, .8], [0, 0, .5], .7); await K.draw(2); await K.shot(name + '-back'); await K.eye([4.6, -2.4, .7], [0, 0, .5], .75); await K.draw(2); await K.shot(name + '-side'); console.log(K.p.errors.slice(0, 6));
} catch (e) { console.log('FAILED', K.sec(), e.message, K.p.errors.slice(0, 5)); } finally { await K.close(); process.exit(0); } })();
