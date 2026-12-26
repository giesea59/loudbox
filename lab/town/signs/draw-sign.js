/* draw-sign.js: one entry of signs.json + one artist -> the pieces that are laid over the picture (what is written: letters.js, how it is lit: signs.js) */
(() => {
const L = window.TownLetters, ink = {
  marquee: (w, f) => L.marquee(w, f.ink[0], f.ink[1], f.tracks, f.side), film: (w, f, o) => L.film(w, f.ink[0], f.ink[1], o.t), wall: (w, f) => L.wall(w, f.ink[0], f.ink[1], f.look), burnt: (w, f) => L.burnt(w, f.ink[0], f.ink[1], f.look),
  board: (w, f) => L.board(w, f.ink[0], f.ink[1], f.look), poster: (w, f) => L.poster(w, f.ink[0], f.ink[1], f.look), sign: (w, f) => L.sign(w, f.ink[0], f.ink[1], f.look), banner: (w, f) => L.banner(w, f.ink[0], f.ink[1], f.look) };
// where a changed screen's light falls: a soft shape in the picture
function spill(f, K) { const [bx, by, bw, bh] = f.box, c = L.cvs(bw * K, bh * K), x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.scale(K, K); x.translate(-bx, -by); for (const s of f.shapes) { x.filter = `blur(${s.soft * K}px)`; x.fillStyle = `rgba(255,255,255,${s.a})`; x.beginPath(); s.p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.fill(); } return c; }
const things = {}, load = u => new Promise(y => { const i = new Image(); i.onload = () => y(i); i.onerror = () => y(null); i.src = u; });
async function bake(S, sign, who, o = {}) { const out = [], K = o.K || 2; let seen = null;
  for (const f of sign.faces) if (f.built && !things[f.built]) { const b = (o.base || '') + f.built, j = await (await fetch(b + '.json')).json(), t = { j }; for (const n of 'algud') t[n] = j[n] || n === 'u' ? await load(`${b}-${n}.webp`) : null; things[f.built] = t; }
  o = { ...o, things };
  for (const f of sign.faces) if (f.kind === 'screen') seen = L.mean(ink[f.draw](who, f, o));
  for (const f of sign.faces) { const on = f.rest ? f.rest + (1 - f.rest) * (o.on || 0) : o.on || 0;
    if (f.kind === 'spill') { const m = seen || [.5, .5, .5], l = Math.max(...m); out.push({ c: S.face(sign.view, f, spill(f, K), { K, tint: m.map(v => (.14 + .86 * v / l) * (.62 + .30 * (o.on || 0)) * (f.gain || 1)) }), box: f.box }); continue; }
    if (f.kind === 'mirror') { out.push({ c: S.face(sign.view, f, out[f.of].c, { ...o, on, K }), box: f.box }); continue; }
    const pic = ink[f.draw](who, f, o); out.push({ c: S.face(sign.view, f, pic, { ...o, on, K }), box: f.box }); }
  return out; }
window.TownSign = { bake, ink };
})();
