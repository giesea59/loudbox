/* hung.js: the signs at work in the town. town.js says which view is there and which signs shine; this works the signs out when there is time for it, one after another, and draw.js paints them into the view.
   const H = TownHung.create({ draw: D, base: 'town/', who })      who(on) => a promise of what stands on a sign: TownHang.card(on.artist, { sleeve, plays, more })
     H.set(signs, hang)        signs.json's list and what TownHang.hang gave: what is there already and still right stays
     H.view(id)                this view's picture is there (again): its signs are painted into it          H.near(ids)   these views first
     H.light({ sign: 0..1 })   how far the lamps of these signs are up; the others go back to rest at once (town.js lets the numbers rise and fall)
     H.guest(sign, on)         somebody else hangs there for now; null: the one who belongs there again     H.ready(sign)  whether it can be seen
     H.tick(seconds)           running lights go on by a step          H.busy()   H.free()
   The light on a sign is read off the view's own picture, so nothing has to be done here when a picture changes. */
(() => {
const idle = () => new Promise(r => window.requestIdleCallback ? requestIdleCallback(() => r(), { timeout: 250 }) : setTimeout(r, 24));
// the pieces of one sign as one picture
function join(parts, side, K) { const x0 = Math.min(...parts.map(p => p.box[0])), y0 = Math.min(...parts.map(p => p.box[1])), x1 = Math.max(...parts.map(p => p.box[0] + p.box[2])), y1 = Math.max(...parts.map(p => p.box[1] + p.box[3])), c = document.createElement('canvas'); c.width = (x1 - x0) * K; c.height = (y1 - y0) * K; const x = c.getContext('2d'); for (const p of parts) x.drawImage(p[side], (p.box[0] - x0) * K, (p.box[1] - y0) * K, p.box[2] * K, p.box[3] * K); return { box: [x0, y0, x1 - x0, y1 - y0], c }; }
function create(o) {
  const D = o.draw, K = o.K || 2, done = new Map(), guests = new Map(), level = new Map(); let S = null, signs = [], on = new Map(), queue = [], first = [], run = null, dead = false, closing = 0, turn = 0;
  const wants = id => guests.get(id) || on.get(id), name = w => w ? w.artist.key + '|' + w.more.map(a => a.key).join() : '', key = s => s.view + ' ' + s.id;
  async function one(s, w) {
    const who = await o.who(w), at = { K, base: o.base + 'signs/' }, parts = await TownSign.both(S, s, who, at), rest = join(parts, 'rest', K), lit = [join(parts, 'lit', K).c], b = s.faces.findIndex(f => f.kind === 'bulbs');
    if (b >= 0) for (const t of [.15, .29]) { const q = await TownSign.bake(S, { ...s, faces: [s.faces[b]] }, who, { ...at, on: 1, t }); lit.push(join(parts.map((p, i) => i === b ? { box: p.box, lit: q[0].c } : p), 'lit', K).c); }   // the running lights: three pictures, one after the other
    return { box: rest.box, rest: rest.c, lit, still: !s.faces.some(f => f.kind === 'light' || f.draw === 'sparks') };
  }
  async function work() {
    while (!dead) {
      const views = [...new Set(queue)].filter(id => D.has(id) && signs.some(s => s.view === id && name(wants(s.id)) !== (done.get(key(s)) || ''))); queue = views; if (!views.length) break; const id = first.find(v => views.includes(v)) || views[0]; let im = null;
      try {
        for (const s of signs) { if (dead || !D.has(id)) break; if (s.view !== id) continue; const w = wants(s.id), n = name(w); if (n === (done.get(key(s)) || '')) continue; if (!w) { D.sign(id, s.id, null); done.delete(key(s)); continue; }
          clearTimeout(closing); if (!S) S = TownSigns.create(); if (!S) return; await S.ready; if (dead || !D.has(id)) break; if (!im) { im = await createImageBitmap(await (await fetch(`${o.base}${id}.webp`)).blob(), { colorSpaceConversion: 'none' }); await idle(); S.view(id, im); }
          await idle(); const p = await one(s, w); if (dead || !D.has(id) || name(wants(s.id)) !== n) continue; D.sign(id, s.id, p, level.get(s.id) || 0); done.set(key(s), n); if (o.changed) o.changed(s.id); }
      } catch (e) { if (dead) return; console.warn('town: signs: ' + e.message); queue = queue.filter(v => v !== id); } finally { if (im) { if (S) S.free(id); im.close(); } }
    }
    if (S && !dead) closing = setTimeout(() => { if (run || !S) return; const x = S.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); S = null; }, 12000);   // its graphics are given back when nothing is left to do
  }
  const go = () => { if (!run && !dead) run = Promise.resolve().then(work).finally(() => { run = null; }); };   // (not run = work(): with nothing to do it is over before it has begun, and then it would look busy for ever)
  return {
    set(list, hang) { signs = list; on = hang.on; queue = [...new Set(signs.map(s => s.view))]; go(); }, near(ids) { first = ids; },
    view(id) { for (const k of [...done.keys()]) if (k.startsWith(id + ' ')) done.delete(k); queue.push(id); go(); },
    guest(id, w) { if (w) guests.set(id, w); else guests.delete(id); const s = signs.find(s => s.id === id); if (s) { queue.push(s.view); first = [s.view, ...first.filter(v => v !== s.view)]; go(); } },
    light(m) { for (const s of signs) { const v = m[s.id] || 0; if ((level.get(s.id) || 0) === v) continue; level.set(s.id, v); if (done.has(key(s))) D.signLit(s.view, s.id, v); } },
    tick(t) { const n = Math.floor(t * 7) % 3; if (n === turn) return; turn = n; for (const s of signs) if ((level.get(s.id) || 0) > .5 && done.has(key(s)) && s.faces.some(f => f.kind === 'bulbs')) D.signLit(s.view, s.id, level.get(s.id), n); },
    ready: id => { const s = signs.find(s => s.id === id); return !!s && done.has(key(s)); }, busy: () => !!run, state: () => ({ done: done.size, queue: queue.slice(), graphics: !!S }),
    free() { dead = true; clearTimeout(closing); if (S) { const x = S.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); S = null; } done.clear(); } };
}
window.TownHung = { create, join };
})();
