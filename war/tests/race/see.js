// see.js <lv> <sky> <out> : the menu, the grid, a straight, a bend, a slide
const [, , lv = 1, sky = "dry", out = ".", car = ""] = process.argv; (async () => { const K = await require("./race-kit.js").open({ lv: +lv, sky, out, car }); try {
  await K.draw(2, 1 / 30); await K.shot(`${sky}${lv}-menu`); await K.play(); await K.auto(true); await K.run(1); await K.draw(2); await K.shot(`${sky}${lv}-grid`); await K.run(9); await K.draw(2); await K.shot(`${sky}${lv}-run`);
  console.log(await K.T(`return JSON.stringify({phase:S.phase,t:S.t,s:c.s,mph:c.speed*2.237,place:c.place,lv:gx.g.T.lv,wx:T.wx,pour:T.pour})`)); await K.run(12); await K.draw(2); await K.shot(`${sky}${lv}-run2`); console.log(K.p.errors.slice(0, 6), K.p.failed.slice(0, 5));
} catch (e) { console.log('FAILED', K.sec(), e.message, K.p.errors.slice(0, 5)); } finally { await K.close(); process.exit(0); } })();
