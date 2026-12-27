/* studio/out-worker.js: draws the finished file, picture by picture, in a worker of its own, so that one can go on editing or listening. The same shelf of pictures and
   the same compositor as in the preview; every picture waits until its films are really there. The pictures go to the helper as plain yuv, where x264 packs them:
   exact colors, no holes (Intel's own encoder left black tiles while films were decoded on the same chip), and better pictures at the same size. */
import { frame, end, on, stop, srcAt, used } from './model.js';
import { Painter } from './draw.js';
import { Pics } from './pics.js';
import { filmNow, film, Wants, lines, get } from './media.js';
import { music } from './sound.js';
let stopped = false, kick = null; const nap = ms => new Promise(r => setTimeout(r, ms));
onmessage = e => { if (e.data.stop) { stopped = true; kick?.(); } else go(e.data).catch(x => postMessage({ bad: String(x?.message || x) })); };
async function go({ p, job, W, H, maps }) {
  lines(2); const cv = new OffscreenCanvas(16, 16), pt = new Painter(cv, () => { stopped = true; postMessage({ bad: 'The graphics stopped. Try again.' }); }), f = frame(p), N = Math.max(1, Math.ceil(end(p) / f - .01)); pt.size(W, H); let news = false;
  const wake = () => { news = true; kick?.(); }, pics = new Pics(pt, { news: wake, most: 5e8, reads: 10 }), kinds = F => F.config ? ['film'] : ['full', 'small'], song = src => maps?.[src.at + ' ' + src.id]; let at = 0;
  // films Edge can't decode come in full pieces from the helper: the ones that are needed next
  const wants = new Wants(() => { const l = [], seen = new Set(), t = at * f, cs = Object.values(p.clips).filter(c => c.kind === 'video' && stop(c) > t - 480000).sort((a, b) => a.at - b.at); for (const c of cs) { const F = filmNow(p.media[c.media]?.src); if (!F || F.config) continue; const a = F.at(srcAt(c, Math.max(0, t - c.at))), b = F.at(c.back ? c.from : c.from + used(c)); for (let k = F.full.piece(Math.min(a, b)); k <= F.full.piece(Math.max(a, b)); k++) if (!seen.has(F.key + k)) { seen.add(F.key + k); l.push([F, k, 'full']); if (l.length > 8) return l; } } return l; }, wake);
  await Promise.all([...new Set(Object.values(p.clips).filter(c => c.kind === 'video').map(c => c.media))].map(m => film(p.media[m].src).catch(() => null))); wants.look(0); pt.warm([...new Set(Object.values(p.clips).flatMap(c => c.fx.map(x => x.name)))], Object.values(p.joins).map(j => j.kind));
  const bytes = W * H * 1.5, per = Math.max(1, Math.min(12, Math.floor(14e6 / bytes))), jobs = [], full = []; let batch = new Uint8Array(bytes * per), have = 0, first = 0, sending = null, said = 0; const t0 = performance.now(), lost = new Set(), away = new Set();
  const send = async () => { if (!have) return; const b = have === per ? batch : batch.subarray(0, bytes * have), n = first; if (sending) await sending; first += have; have = 0; batch = full.pop() || new Uint8Array(bytes * per); sending = fetch(`/api/studio/out/pics?job=${job}&n=${n}`, { method: 'POST', headers: { 'x-music-player': '1' }, body: b }).then(r => r.json()).then(r => { if (!r.ok) throw new Error(r.message || 'The video couldn’t be written.'); if (b.length === batch.length) full.push(b); }); sending.catch(() => {}); };
  const take = async () => { const j = jobs[0]; while (!pt.poll(j)) { await nap(1); if (stopped) return; } jobs.shift(); if (pt.gone) return; pt.read(j, new Uint8Array(batch.buffer, have * bytes, bytes)); if (++have === per) await send(); };
  for (let n = 0; n < N && !stopped; n++) {
    at = n; if (n % 30 === 0) { wants.look(0); pics.tidy(6000); } let list, tries = performance.now();
    for (;;) {   // until every picture of this moment is there
      news = false; const say = { need: [], away }; list = pics.at(p, n, kinds, say); for (const [l, r] of [...pics.ahead(p, n, 14, 7)]) { const kind = kinds(r.F)[0]; if (kind === 'full' && !r.F.full.is(r.ds[0])) { if (r.F.full.none.has(r.F.full.piece(r.ds[0])) && !lost.has(l)) { lost.add(l); away.add(p.media[p.clips[l].media].name); } continue; } const s = pics.shelf(r.F)[kind], want = new Set(r.ds), lo = Math.min(...r.ds); pics.reel(l, r.F, kind).need(lo, Math.max(...r.ds) - lo, d => !want.has(d) || s.has(d)); }
      const wait = say.need.filter(([l]) => !lost.has(l.c.id)); if (!say.rough || say.need.length && !wait.length || stopped) break; if (performance.now() - tries > 45000) { for (const [l] of wait) { lost.add(l.c.id); away.add(p.media[l.c.media].name); } if (!wait.length) break; } if (!news) await new Promise(r => { kick = r; setTimeout(r, 400); }); kick = null;
    }
    if (stopped) break; pt.paint(list, n, music(p, (n + .5) * f, song)); jobs.push(pt.pack(n)); while (jobs.length > 3 && !stopped) await take(); if (performance.now() - said > 250) { said = performance.now(); postMessage({ n, N, secs: (said - t0) / 1000 }); }
  }
  while (jobs.length && !stopped) await take(); if (!stopped) { await send(); await sending; } wants.stop(); pics.close(); pt.close(); postMessage(stopped ? { stopped: true } : { done: true, N, secs: (performance.now() - t0) / 1000, lost: [...away] });
}
