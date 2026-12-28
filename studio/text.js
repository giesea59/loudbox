/* studio/text.js: words as a picture. A title is drawn on a canvas in the size it will have, so its edges are sharp at any size, in the preview and in the file.
   text of a clip: { words, font, weight, size: height of a line as part of the frame's height, color, align, line, edge, edgeColor, shadow, box, boxColor, way, inn, out }
   A way to come in and go out: k goes from 0 (gone) to 1 (there); it gives how much of the words is there. More of them: add to WAYS. */
import { TICK } from './model.js';
export const FONTS = {
  plain: { name: 'Bahnschrift', css: 'Bahnschrift, "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif' }, soft: { name: 'Segoe UI', css: '"Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif' }, heavy: { name: 'Impact', css: 'Impact, "Arial Black", sans-serif' },
  book: { name: 'Georgia', css: 'Georgia, "Times New Roman", serif' }, old: { name: 'Palatino', css: '"Palatino Linotype", Palatino, Georgia, serif' }, hand: { name: 'Ink Free', css: '"Ink Free", "Segoe Print", cursive' }, type: { name: 'Consolas', css: 'Consolas, "Courier New", monospace' },
};
export const WAYS = { none: { name: 'Just there', op: () => 1 }, fade: { name: 'Fade', op: k => k * k * (3 - 2 * k) } };
export const TITLE = { words: 'Your title', font: 'plain', weight: 700, size: .12, color: '#ffffff', align: 'center', line: 1.12, edge: 0, edgeColor: '#000000', shadow: .45, box: 0, boxColor: '#000000', way: 'fade', inn: TICK * .3, out: TICK * .3 };
// what stands under Text in the material. show: the words on its card
export const PRESETS = [{ name: 'Title', show: 'Title', text: {}, p: {} }, { name: 'Name line', show: 'Name', text: { words: 'A name', size: .06, weight: 700, align: 'left', box: .72, shadow: 0, boxColor: '#101018' }, p: { x: -.3, y: .34 } }, { name: 'Loud', show: 'LOUD', text: { words: 'LOUD', font: 'heavy', weight: 400, size: .34, shadow: .2, way: 'none' }, p: {} }, { name: 'By hand', show: 'by hand', text: { words: 'by hand', font: 'hand', weight: 400, size: .15 }, p: {} }];
// how much of the words is there, d ticks into their clip
export function there(c, d) { const t = c.text, w = WAYS[t.way] || WAYS.none; let k = 1; if (t.inn && d < t.inn) k = d / t.inn; if (t.out && d > c.len - t.out) k = Math.min(k, (c.len - d) / t.out); return w.op(Math.max(0, Math.min(1, k))); }
const mk = (w, h) => typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
let probe = null;
// H: how many pixels the frame is high. sharp: how many times finer it's drawn than it will be shown at scale 1. Gives { cv, w, h: size in the frame }
export function draw(t, H, sharp = 1) {
  t = { ...TITLE, ...t }; const px = Math.max(4, t.size * H * sharp), font = `${t.weight} ${px}px ${(FONTS[t.font] || FONTS.plain).css}`, lines = String(t.words || ' ').split('\n'), g0 = (probe ||= mk(8, 8).getContext('2d')); g0.font = font;
  const wide = lines.map(l => g0.measureText(l || ' ')), m = g0.measureText('Mg'), up = m.fontBoundingBoxAscent || px * .95, down = m.fontBoundingBoxDescent || px * .3, lh = px * t.line, edge = t.edge * px * .16, sh = t.shadow * px * .22, pad = Math.ceil(Math.max(edge, sh * 1.6, 2) + (t.box ? px * .34 : px * .06)), w = Math.max(...wide.map(x => x.width)), h = lh * (lines.length - 1) + up + down, W = Math.min(8192, Math.ceil(w + pad * 2)), Hh = Math.min(8192, Math.ceil(h + pad * 2)), cv = mk(W, Hh), g = cv.getContext('2d');
  if (t.box) { g.globalAlpha = t.box; g.fillStyle = t.boxColor; const e = Math.max(0, pad - px * .3), r = px * .16; g.beginPath(); g.roundRect(e, e + px * .1, W - e * 2, Hh - e * 2 - px * .2, r); g.fill(); g.globalAlpha = 1; }
  g.font = font; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; const at = (i, fn) => { const x = t.align === 'left' ? pad : t.align === 'right' ? W - pad - wide[i].width : (W - wide[i].width) / 2; fn(lines[i], x, pad + up + lh * i); }, each = fn => lines.forEach((_, i) => at(i, fn));
  if (t.shadow) { g.save(); g.shadowColor = `rgba(0,0,0,${Math.min(1, t.shadow * 1.3)})`; g.shadowBlur = sh * 1.5; g.shadowOffsetY = sh * .35; g.fillStyle = t.color; each((l, x, y) => g.fillText(l, x, y)); g.restore(); } if (edge) { g.strokeStyle = t.edgeColor; g.lineWidth = edge * 2; each((l, x, y) => g.strokeText(l, x, y)); }
  g.fillStyle = t.color; each((l, x, y) => g.fillText(l, x, y)); return { cv, w: W / sharp, h: Hh / sharp };
}
