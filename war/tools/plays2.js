// old entries put right, and the pages that count from them. node test/plays2.js <port>
const { launch, sleep } = require('../tools/drive.js');
(async () => { const p = await launch({ port: +process.argv[2], W: 1100, H: 700, out: '<war>/test/show26' }); try { await sleep(2500);
  const r = await p.js(`const T = libTracks().filter(t => t.dur > 60 && t.dur < 400).slice(0, 8), now = Math.floor(Date.now() / 1000) - 86400; let at = now; const h = [], put = (t, s, gap) => { h.push([t.key, at, s]); at += gap; };
    put(T[0], 3, Math.round(T[0].dur) - 4);      // heard whole behind a game, 3 s counted
    put(T[1], 4, 4);                              // really skipped after 4 s
    put(T[2], T[2].dur * 3.05, 900);              // three times round on repeat
    put(T[3], 12, 3600);                          // 12 s, then an hour's pause: stays
    put(T[0], T[0].dur - 5, Math.round(T[0].dur) - 4);  // heard whole and counted whole
    put(T[4], .2, 1);                             // a flash
    put(T[5], 20, Math.round(T[5].dur) + 15);     // heard whole, a word from the radio after it
    put(T[6], 2, Math.round(T[6].dur * .5));      // gone after half its length: unclear, stays
    put(T[7], 40, 0);
    store.hist = h; store.plays = { [T[2].key]: 1, [T[1].key]: 6 }; store.histMended = 0; const n = histMend(), w = statsData(7), a = statsData(0), of = (d, t) => (d.topSongs.find(x => x.t.key === t.key) || { plays: 0 }).plays;
    return { mended: n, secs: store.hist.map((e, i) => [T.findIndex(t => t.key === e[0]), Math.round(e[2]), Math.round((tracks.find(t => t.key === e[0]) || {}).dur)]), week: T.map(t => of(w, t)), ever: T.map(t => of(a, t)), plays: [w.plays, a.plays], again: histMend() === undefined }`);
  console.log(JSON.stringify(r)); const ok = r.mended === 2 && JSON.stringify(r.week) === '[2,0,3,0,0,1,0,1]' && JSON.stringify(r.ever) === JSON.stringify(r.week) && r.again; console.log(ok ? 'PASS old entries' : 'WRONG old entries');
  // a window that opens in the middle of a song: no play until half a minute was heard
  const c = await p.js(`const t = libTracks().find(t => t.dur > 100); store.plays = {}; store.hist = []; load(t, true); await new Promise(r => setTimeout(r, 900)); act().currentTime = 60; await new Promise(r => setTimeout(r, 6000)); return [store.plays[t.key] || 0, store.hist.map(h => h[2])]`); console.log('opened at 1:00, 6 s heard:', JSON.stringify(c), c[0] === 0 ? 'PASS' : 'WRONG');
  await p.js(`const T = libTracks().filter(t => t.dur > 60).slice(0, 12), now = Math.floor(Date.now() / 1000); act().pause(); store.hist = []; T.forEach((t, i) => { for (let k = 0; k < 3 + i % 4; k++) store.hist.push([t.key, now - 86400 * 12 - k * 400 - i, 60]); for (let k = 0; k < 1 + (i * 7) % 5; k++) store.hist.push([t.key, now - 3600 * (k + 1) - i, 60]); }); store.hist.sort((a, b) => a[1] - b[1]); store.statRange = 7; setView('stats'); return 1`); await sleep(900); await p.shot('stats-week');
  const w = await p.js(`const s = typeof wrapData === 'function' ? wrapData(0) : null, m = buildMixes(); return [s && s.plays, m.length]`); console.log('recap counts', JSON.stringify(w)); console.log('errors', JSON.stringify(p.errors).slice(0, 200));
} catch (e) { console.log('BROKE OFF', e.stack); } finally { await p.close(); } })();
