'use strict';
/* Bass Hills, the vehicles drawn: each body once at the size it is on the screen (a few sizes, scaled between), its driver's head
   apart (it bobs), and its wheels. Drawn in meters with y up, light from the upper left, a dark outline, shading top to bottom. */
const HillCars = (() => {
const { hex, rgb, mixC, shade, mk } = HillKit;
const SKIN = '#D9A27A', SUIT = '#323848', DARK = '#1C1F26', METAL = '#B7BEC8', LINE = 'rgba(14,10,8,.8)';
const vg = (x, y0, y1, c, a = .3, b = -.42) => { const g = x.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, shade(c, a)); g.addColorStop(.45, c); g.addColorStop(1, shade(c, b)); return g; };
const P = (x, pts, close = true) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (close) x.closePath(); };
const tube = (x, path, w, col = METAL) => { x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#2B2F36'; x.lineWidth = w * 1.55; path(); x.stroke(); x.strokeStyle = col; x.lineWidth = w; path(); x.stroke(); x.save(); x.translate(-.01, w * .25); x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = w * .3; path(); x.stroke(); x.restore(); };
const disc = (x, cx, cy, r, f, s, lw) => { x.beginPath(); x.arc(cx, cy, r, 0, 7); if (f) { x.fillStyle = f; x.fill(); } if (s) { x.strokeStyle = s; x.lineWidth = lw || .02; x.stroke(); } };
const glass = (x, pts, hd) => { const sky = '#9FC6E0'; x.save(); x.globalCompositeOperation = 'destination-out'; P(x, pts); x.fill(); x.globalCompositeOperation = 'source-over'; if (hd) { x.save(); P(x, pts); x.clip(); x.fillStyle = 'rgba(20,24,32,.35)'; x.fill(); x.fillStyle = hd[2] || SUIT; x.beginPath(); x.ellipse(hd[0] - .06, hd[1] - .36, .2, .22, 0, 0, 7); x.fill(); x.strokeStyle = DARK; x.lineWidth = .05; x.beginPath(); x.ellipse(hd[0] + .24, hd[1] - .3, .04, .13, -.3, 0, 7); x.stroke(); x.restore(); } P(x, pts); x.fillStyle = rgb(hex(sky), .38); x.fill(); x.clip(); x.fillStyle = 'rgba(255,255,255,.35)'; const b = pts.reduce((m, p) => [Math.min(m[0], p[0]), Math.max(m[1], p[0]), Math.min(m[2], p[1]), Math.max(m[3], p[1])], [9, -9, 9, -9]); x.beginPath(); x.moveTo(b[0] + (b[1] - b[0]) * .25, b[3]); x.lineTo(b[0] + (b[1] - b[0]) * .45, b[3]); x.lineTo(b[0] + (b[1] - b[0]) * .15, b[2]); x.lineTo(b[0] - .05, b[2]); x.fill(); x.restore(); x.strokeStyle = '#22262C'; x.lineWidth = .045; P(x, pts); x.stroke(); };
const lamp = (x, cx, cy, r) => { disc(x, cx, cy, r, '#FFF0C0', '#2A2420', .025); disc(x, cx - r * .25, cy + r * .25, r * .35, 'rgba(255,255,255,.9)'); };
const arch = (x, cx, cy, r, body) => { x.save(); x.fillStyle = '#17120F'; x.beginPath(); x.moveTo(cx + r, cy); x.arc(cx, cy, r, 0, Math.PI, false); x.closePath(); x.fill(); x.strokeStyle = shade(body, -.55); x.lineWidth = .06; x.beginPath(); x.arc(cx, cy, r, .12, Math.PI - .12); x.stroke(); x.restore(); };
const shine = (x, path) => { x.save(); x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = .025; path(); x.stroke(); x.restore(); };

/* ---------- the bodies ---------- */
const BODY = {
  buggy(x, C) {
    const tub = () => { x.beginPath(); x.moveTo(-1.2, -.3); x.lineTo(.98, -.3); x.quadraticCurveTo(1.32, -.28, 1.42, .06); x.lineTo(1.38, .2); x.quadraticCurveTo(1.0, .3, .56, .36); x.lineTo(.4, .26); x.lineTo(-.48, .26); x.lineTo(-.6, .4); x.quadraticCurveTo(-1.05, .47, -1.28, .38); x.quadraticCurveTo(-1.38, .1, -1.2, -.3); x.closePath(); };
    x.fillStyle = '#2A2E36'; P(x, [[-.56, .26], [-.5, .8], [-.38, .8], [-.34, .26]]); x.fill();
    x.fillStyle = SUIT; x.beginPath(); x.moveTo(-.42, .28); x.quadraticCurveTo(-.44, .62, -.3, .7); x.lineTo(-.06, .66); x.quadraticCurveTo(.02, .5, .06, .3); x.closePath(); x.fill();
    x.strokeStyle = '#3A4154'; x.lineWidth = .1; x.beginPath(); x.moveTo(-.16, .6); x.quadraticCurveTo(.05, .52, .24, .56); x.stroke(); disc(x, .25, .56, .055, DARK);
    x.strokeStyle = DARK; x.lineWidth = .05; x.beginPath(); x.moveTo(.42, .3); x.lineTo(.3, .56); x.stroke(); x.lineWidth = .045; x.beginPath(); x.ellipse(.29, .58, .035, .11, -.35, 0, 7); x.stroke();
    x.save(); tub(); x.clip(); x.fillStyle = vg(x, .44, -.3, C.b); x.fillRect(-1.6, -.5, 3.2, 1.1); x.fillStyle = C.s; P(x, [[-1.4, .06], [1.45, .02], [1.45, .1], [-1.4, .15]]); x.fill(); x.fillStyle = shade(C.s, -.25); x.fillRect(-1.4, .045, 2.9, .018);
    disc(x, .02, -.1, .11, 'rgba(255,255,255,.9)', shade(C.b, -.5), .025); arch(x, -.84, -.56, .55, C.b); arch(x, .88, -.56, .55, C.b); x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(-1.6, -.36, 3.2, .1); x.restore();
    shine(x, () => { x.beginPath(); x.moveTo(1.36, .2); x.quadraticCurveTo(1.0, .3, .56, .36); x.moveTo(-.6, .4); x.quadraticCurveTo(-1.05, .47, -1.26, .38); });
    x.strokeStyle = LINE; x.lineWidth = .035; tub(); x.stroke(); lamp(x, 1.33, .14, .065); x.fillStyle = '#E2342C'; x.fillRect(-1.33, .16, .07, .1);
    tube(x, () => { x.beginPath(); x.moveTo(-1.1, .13); x.lineTo(-1.46, .25); }, .05, '#8D949D');
    tube(x, () => { x.beginPath(); x.moveTo(-.64, .36); x.lineTo(-.45, 1.04); x.lineTo(.22, 1.04); x.lineTo(.52, .34); x.moveTo(-.45, 1.04); x.lineTo(-.04, .3); x.moveTo(-.64, .36); x.lineTo(-1.08, .44); }, .06);
  },
  bike(x, C) {
    tube(x, () => { x.beginPath(); x.moveTo(.2, .02); x.quadraticCurveTo(-.2, -.18, -.55, .12); x.quadraticCurveTo(-.75, .32, -.92, .42); }, .055, '#8D949D'); x.fillStyle = '#3A3E46'; P(x, [[-.8, .36], [-1.02, .46], [-1.0, .52], [-.76, .44]]); x.fill();
    tube(x, () => { x.beginPath(); x.moveTo(.44, .56); x.lineTo(.02, .05); x.lineTo(-.12, .1); x.moveTo(.44, .54); x.lineTo(-.5, .44); }, .05, '#565C66');
    x.fillStyle = vg(x, .3, -.06, '#5D636C', .25, -.35); x.beginPath(); x.roundRect ? x.roundRect(-.2, -.06, .44, .34, .06) : x.rect(-.2, -.06, .44, .34); x.fill(); x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = .02; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(-.16, .02 + i * .065); x.lineTo(.2, .02 + i * .065); x.stroke(); }
    x.fillStyle = vg(x, .62, .38, C.b); x.beginPath(); x.moveTo(.0, .42); x.quadraticCurveTo(.1, .64, .4, .6); x.lineTo(.42, .48); x.quadraticCurveTo(.2, .38, .0, .42); x.fill(); x.strokeStyle = LINE; x.lineWidth = .025; x.stroke();
    x.fillStyle = '#20232A'; x.beginPath(); x.moveTo(-.62, .46); x.quadraticCurveTo(-.3, .56, .04, .5); x.lineTo(.02, .44); x.quadraticCurveTo(-.3, .48, -.6, .41); x.fill();
    x.fillStyle = vg(x, .5, .28, C.b); x.beginPath(); x.moveTo(-.48, .44); x.quadraticCurveTo(-.85, .44, -1.08, .3); x.lineTo(-1.04, .26); x.quadraticCurveTo(-.8, .36, -.5, .36); x.fill(); x.strokeStyle = LINE; x.lineWidth = .02; x.stroke();
    x.fillStyle = vg(x, .2, .04, C.b); x.beginPath(); x.moveTo(.5, .14); x.quadraticCurveTo(.72, .24, .98, .1); x.lineTo(.96, .06); x.quadraticCurveTo(.72, .17, .52, .09); x.fill(); x.stroke();
    x.fillStyle = '#F4F1E8'; P(x, [[.42, .5], [.56, .74], [.62, .7], [.5, .46]]); x.fill(); x.strokeStyle = LINE; x.lineWidth = .02; x.stroke();
    tube(x, () => { x.beginPath(); x.moveTo(.44, .56); x.lineTo(.34, .86); x.lineTo(.22, .9); }, .035, '#3C4048');
    /* the rider standing on the pegs: boots, knees bent, leaning over the bars */
    x.lineCap = 'round'; x.strokeStyle = '#2C3140'; x.lineWidth = .15; x.beginPath(); x.moveTo(-.28, .74); x.lineTo(.1, .56); x.lineTo(-.04, .18); x.stroke();
    x.fillStyle = DARK; x.beginPath(); x.roundRect ? x.roundRect(-.12, .06, .22, .14, .04) : x.rect(-.12, .06, .22, .14); x.fill();
    x.fillStyle = vg(x, 1.18, .66, C.b, .25, -.3); x.beginPath(); x.moveTo(-.36, .7); x.quadraticCurveTo(-.3, 1.08, -.02, 1.16); x.lineTo(.12, 1.06); x.quadraticCurveTo(-.02, .86, -.16, .66); x.closePath(); x.fill(); x.strokeStyle = LINE; x.lineWidth = .02; x.stroke();
    x.strokeStyle = shade(C.b, -.2); x.lineWidth = .09; x.beginPath(); x.moveTo(.0, 1.1); x.lineTo(.2, .96); x.lineTo(.3, .87); x.stroke(); disc(x, .3, .87, .045, DARK);
  },
  pickup(x, C) {
    const bod = () => { x.beginPath(); x.moveTo(-1.85, -.34); x.lineTo(1.82, -.34); x.quadraticCurveTo(1.95, -.3, 1.94, .06); x.lineTo(1.9, .3); x.quadraticCurveTo(1.6, .38, .9, .4); x.lineTo(.78, .42); x.lineTo(.6, .96); x.lineTo(-.32, .98); x.lineTo(-.38, .4); x.lineTo(-1.86, .4); x.closePath(); };
    x.save(); bod(); x.clip(); x.fillStyle = vg(x, .98, -.34, C.b); x.fillRect(-2, -.5, 4, 1.6); x.fillStyle = shade(C.b, -.12); x.fillRect(-2, -.05, 4, .04); x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(-2, .3, 4, .05);
    arch(x, -1.2, -.6, .6, C.b); arch(x, 1.25, -.6, .6, C.b); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(-2, -.4, 4, .1); x.restore();
    glass(x, [[.52, .9], [.68, .46], [.3, .46], [.3, .9]], [.44, .72, '#7A5A3A']); glass(x, [[.2, .9], [.2, .46], [-.26, .46], [-.24, .9]]);
    x.strokeStyle = LINE; x.lineWidth = .035; bod(); x.stroke(); shine(x, () => { x.beginPath(); x.moveTo(1.88, .3); x.quadraticCurveTo(1.6, .38, .9, .4); x.moveTo(-.38, .4); x.lineTo(-1.84, .4); });
    x.strokeStyle = shade(C.b, -.4); x.lineWidth = .02; x.beginPath(); x.moveTo(-.38, .4); x.lineTo(-.38, -.3); x.moveTo(.25, .44); x.lineTo(.25, -.3); x.stroke(); x.fillStyle = '#C9CED6'; x.fillRect(.08, .2, .1, .03);
    x.fillStyle = '#C5CBD2'; x.fillRect(1.82, -.36, .18, .16); x.fillRect(-1.98, -.36, .16, .16); x.fillStyle = '#7C838C'; x.fillRect(1.82, -.24, .18, .04); lamp(x, 1.86, .18, .08); x.fillStyle = '#E2342C'; x.fillRect(-1.9, .12, .07, .18);
    tube(x, () => { x.beginPath(); x.moveTo(-1.82, .4); x.lineTo(-.45, .4); }, .035, '#9AA1AB');
  },
  monster(x, C) {
    tube(x, () => { x.beginPath(); x.moveTo(-1.35, -.06); x.lineTo(1.4, -.06); }, .09, '#3C4048');
    const bod = () => { x.beginPath(); x.moveTo(-1.5, .05); x.lineTo(1.5, .05); x.quadraticCurveTo(1.62, .1, 1.6, .38); x.lineTo(1.55, .6); x.lineTo(.92, .66); x.lineTo(.74, 1.36); x.lineTo(-.28, 1.4); x.lineTo(-.36, .66); x.lineTo(-1.5, .66); x.closePath(); };
    x.save(); bod(); x.clip(); x.fillStyle = vg(x, 1.4, .05, C.b); x.fillRect(-2, 0, 4, 1.5);
    x.fillStyle = C.s; x.beginPath(); x.moveTo(-1.6, .2); for (let i = 0; i < 6; i++) { x.lineTo(-1.2 + i * .5, .42); x.lineTo(-.95 + i * .5, .26); } x.lineTo(1.7, .2); x.fill();
    arch(x, -1.1, -.06, .58, C.b); arch(x, 1.15, -.06, .58, C.b); x.restore();
    glass(x, [[.66, 1.28], [.82, .7], [.3, .7], [.3, 1.28]], [.5, 1.0]); glass(x, [[.2, 1.28], [.2, .7], [-.26, .7], [-.22, 1.28]]);
    x.strokeStyle = LINE; x.lineWidth = .04; bod(); x.stroke(); shine(x, () => { x.beginPath(); x.moveTo(1.55, .6); x.lineTo(.92, .66); x.moveTo(-.36, .66); x.lineTo(-1.48, .66); });
    for (const px of [-.1, .3, .6]) { x.fillStyle = '#F2D45C'; x.fillRect(px, 1.4, .14, .07); x.strokeStyle = '#2A2420'; x.lineWidth = .015; x.strokeRect(px, 1.4, .14, .07); }
    lamp(x, 1.56, .45, .07); x.fillStyle = '#E2342C'; x.fillRect(-1.55, .4, .07, .16);
  },
  snowcat(x, C) {
    x.fillStyle = vg(x, .3, -.55, '#8A9099', .3, -.4); P(x, [[1.62, -.55], [1.82, -.5], [1.86, .25], [1.66, .3]]); x.fill(); x.strokeStyle = LINE; x.lineWidth = .03; x.stroke(); tube(x, () => { x.beginPath(); x.moveTo(1.2, -.05); x.lineTo(1.66, -.1); }, .06, '#6A7079');
    const bod = () => { x.beginPath(); x.moveTo(-1.55, -.12); x.lineTo(1.4, -.12); x.lineTo(1.5, .38); x.lineTo(1.15, .42); x.lineTo(1.05, 1.28); x.lineTo(-.55, 1.3); x.lineTo(-.62, .5); x.lineTo(-1.55, .5); x.closePath(); };
    x.save(); bod(); x.clip(); x.fillStyle = vg(x, 1.3, -.12, C.b); x.fillRect(-2, -.2, 4, 1.6); x.fillStyle = '#F2F2EE'; x.fillRect(-2, .08, 4, .1); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(-2, -.2, 4, .12); x.restore();
    glass(x, [[.98, 1.2], [1.06, .5], [.5, .5], [.5, 1.2]], [.72, .86, '#2B3A55']); glass(x, [[.4, 1.2], [.4, .5], [-.48, .5], [-.46, 1.2]]);
    x.strokeStyle = LINE; x.lineWidth = .04; bod(); x.stroke(); shine(x, () => { x.beginPath(); x.moveTo(1.05, 1.28); x.lineTo(-.55, 1.3); });
    x.fillStyle = '#2A2E36'; x.fillRect(-.3, 1.3, .9, .08); for (let i = 0; i < 3; i++) { x.fillStyle = i === 1 ? '#F28C28' : '#F2D45C'; x.fillRect(-.22 + i * .28, 1.38, .16, .08); }
    x.fillStyle = '#3A3F47'; x.fillRect(-1.45, .5, .55, .18); tube(x, () => { x.beginPath(); x.moveTo(-1.2, .68); x.lineTo(-1.2, 1.0); }, .05, '#6A7079'); lamp(x, 1.42, .2, .07);
  },
  rover(x, C) {
    x.save(); x.translate(-.85, .62); x.rotate(.35); x.fillStyle = '#1E2C5C'; x.fillRect(-.55, -.04, 1.0, .08); x.strokeStyle = '#8FA4D8'; x.lineWidth = .012; for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(-.55 + i * .18, -.04); x.lineTo(-.55 + i * .18, .04); x.stroke(); } x.restore(); tube(x, () => { x.beginPath(); x.moveTo(-.85, .62); x.lineTo(-.7, .14); }, .035);
    tube(x, () => { x.beginPath(); x.moveTo(.95, .14); x.lineTo(1.0, 1.08); }, .03); x.save(); x.translate(1.0, 1.12); x.rotate(-.5); x.fillStyle = '#E8E8E2'; x.beginPath(); x.ellipse(0, 0, .2, .07, 0, 0, 7); x.fill(); x.strokeStyle = LINE; x.lineWidth = .015; x.stroke(); x.restore();
    const deck = () => { x.beginPath(); x.moveTo(-1.38, -.26); x.lineTo(1.34, -.26); x.lineTo(1.42, .02); x.lineTo(1.3, .16); x.lineTo(-1.3, .16); x.lineTo(-1.42, .0); x.closePath(); };
    x.save(); deck(); x.clip(); x.fillStyle = vg(x, .16, -.26, C.b, .2, -.35); x.fillRect(-1.5, -.3, 3, .5); x.fillStyle = '#D9A440'; x.fillRect(-1.5, -.3, 3, .12); x.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 9; i++) x.fillRect(-1.3 + i * .3, -.28, .12, .08); x.restore(); x.strokeStyle = LINE; x.lineWidth = .03; deck(); x.stroke();
    x.fillStyle = '#B9B9B2'; P(x, [[-.55, .16], [-.5, .62], [-.36, .62], [-.3, .16]]); x.fill();
    x.fillStyle = vg(x, .78, .16, '#F2F2EC', .1, -.3); x.beginPath(); x.moveTo(-.42, .18); x.quadraticCurveTo(-.48, .66, -.28, .76); x.lineTo(.0, .7); x.quadraticCurveTo(.06, .4, .1, .18); x.closePath(); x.fill(); x.strokeStyle = LINE; x.lineWidth = .02; x.stroke();
    x.strokeStyle = '#E2E2DA'; x.lineWidth = .1; x.lineCap = 'round'; x.beginPath(); x.moveTo(-.2, .62); x.quadraticCurveTo(.05, .52, .3, .45); x.stroke(); tube(x, () => { x.beginPath(); x.moveTo(.42, .16); x.lineTo(.32, .44); }, .03, '#3C4048');
    x.fillStyle = '#5A606A'; x.fillRect(-1.46, -.16, .1, .2); x.fillRect(1.36, -.16, .08, .16);
  },
};
/* ---------- the heads: they ride on a spring of their own ---------- */
const HEAD = {
  helmet(x, C, r) { const g = x.createRadialGradient(-.07, .08, .02, 0, 0, r); g.addColorStop(0, shade(C.h, .5)); g.addColorStop(1, shade(C.h, -.3)); disc(x, 0, 0, r, g); x.save(); x.beginPath(); x.arc(0, 0, r, 0, 7); x.clip(); x.fillStyle = C.b; x.fillRect(-.3, .07, .6, .055); x.fillStyle = '#1B2634'; x.beginPath(); x.moveTo(-.02, .04); x.lineTo(.25, .05); x.lineTo(.25, -.09); x.quadraticCurveTo(.05, -.1, -.02, -.05); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; x.fillRect(.06, .005, .1, .022); x.restore(); disc(x, 0, 0, r, null, 'rgba(0,0,0,.45)', .02); },
  moto(x, C, r) { x.fillStyle = vg(x, r, -r, C.h, .4, -.3); x.beginPath(); x.ellipse(0, 0, r * 1.05, r, 0, 0, 7); x.fill(); x.fillStyle = C.b; P(x, [[-.05, r * .95], [r * 1.45, r * .5], [r * 1.3, r * .3], [0, r * .62]]); x.fill(); x.fillStyle = DARK; P(x, [[r * .55, -r * .05], [r * 1.3, -r * .15], [r * 1.2, -r * .7], [r * .5, -r * .5]]); x.fill(); x.fillStyle = '#F28C28'; x.beginPath(); x.roundRect ? x.roundRect(r * .3, -r * .05, r * .7, r * .32, r * .1) : x.rect(r * .3, -r * .05, r * .7, r * .32); x.fill(); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(r * .45, r * .12, r * .3, r * .06); x.strokeStyle = LINE; x.lineWidth = .018; x.beginPath(); x.ellipse(0, 0, r * 1.05, r, 0, 0, 7); x.stroke(); },
  cap(x, C, r) { disc(x, 0, -.02, r * .95, SKIN, 'rgba(60,30,20,.5)', .015); disc(x, r * .45, .02, .022, '#2A1C14'); x.fillStyle = '#B8785A'; x.beginPath(); x.arc(r * .7, -.08, .04, 0, Math.PI); x.fill(); x.fillStyle = vg(x, r * 1.1, 0, C.b); x.beginPath(); x.arc(0, .02, r * 1.0, 0, Math.PI); x.fill(); x.fillStyle = shade(C.b, -.3); P(x, [[0, .02], [r * 1.65, .0], [r * 1.6, .06], [0, .1]]); x.fill(); disc(x, -r * .6, -.05, .06, SKIN); },
  beanie(x, C, r) { disc(x, 0, -.02, r * .95, SKIN, 'rgba(60,30,20,.5)', .015); x.fillStyle = '#2B3A55'; x.beginPath(); x.arc(0, .04, r * 1.02, -.15, Math.PI + .15); x.fill(); x.fillStyle = '#F2F2EE'; x.fillRect(-r, .0, r * 2.02, .06); disc(x, 0, r * 1.05, .05, '#F2F2EE'); x.fillStyle = '#1B2634'; x.beginPath(); x.roundRect ? x.roundRect(r * .2, -.06, r * .85, .09, .03) : x.rect(r * .2, -.06, r * .85, .09); x.fill(); x.fillStyle = 'rgba(160,210,255,.8)'; x.fillRect(r * .35, -.04, r * .3, .04); },
  astro(x, C, r) { disc(x, 0, 0, r, '#F4F4EE', LINE, .02); const g = x.createLinearGradient(0, r, 0, -r); g.addColorStop(0, '#F6D27A'); g.addColorStop(1, '#8A5A14'); x.fillStyle = g; x.beginPath(); x.ellipse(r * .3, .0, r * .62, r * .55, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.7)'; x.beginPath(); x.ellipse(r * .15, r * .22, r * .18, r * .08, -.4, 0, 7); x.fill(); x.fillStyle = '#C9CED6'; x.fillRect(-r * .9, -r * .2, r * .2, r * .4); },
};
const HEADOF = { buggy: 'helmet', bike: 'moto', pickup: 'cap', monster: 'helmet', snowcat: 'beanie', rover: 'astro' };
/* ---------- the wheels, drawn around their middle with radius 1, scaled by the vehicle's own ---------- */
const WHEEL = {
  buggy(x) { x.fillStyle = '#18181C'; for (let i = 0; i < 16; i++) { x.save(); x.rotate(i / 16 * 6.2832); x.fillRect(-.11, -1.08, .22, .22); x.restore(); } const g = x.createRadialGradient(-.18, -.22, .2, 0, 0, 1); g.addColorStop(0, '#3D3D46'); g.addColorStop(.75, '#2A2A30'); g.addColorStop(1, '#151518'); disc(x, 0, 0, .98, g); hub(x, .57, 5, '#878E98'); },
  bike(x) { disc(x, 0, 0, 1.02, '#18181C'); x.fillStyle = '#121215'; for (let i = 0; i < 22; i++) { x.save(); x.rotate(i / 22 * 6.2832); x.fillRect(-.06, -1.08, .12, .12); x.restore(); } disc(x, 0, 0, .78, null, '#9AA1AB', .07); x.strokeStyle = '#C9CED6'; x.lineWidth = .025; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.2832; x.beginPath(); x.moveTo(Math.cos(a) * .12, Math.sin(a) * .12); x.lineTo(Math.cos(a + .3) * .76, Math.sin(a + .3) * .76); x.stroke(); } disc(x, 0, 0, .14, '#6A7079', DARK, .03); },
  pickup(x) { const g = x.createRadialGradient(-.15, -.2, .2, 0, 0, 1); g.addColorStop(0, '#3A3A42'); g.addColorStop(1, '#141417'); disc(x, 0, 0, 1, g); x.strokeStyle = '#0E0E10'; x.lineWidth = .05; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832; x.beginPath(); x.moveTo(Math.cos(a) * .86, Math.sin(a) * .86); x.lineTo(Math.cos(a) * .99, Math.sin(a) * .99); x.stroke(); } const c = x.createRadialGradient(-.1, -.12, .05, 0, 0, .55); c.addColorStop(0, '#FFFFFF'); c.addColorStop(1, '#8C939C'); disc(x, 0, 0, .55, c, '#4A4F57', .04); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; disc(x, Math.cos(a) * .3, Math.sin(a) * .3, .06, '#5C626B'); } disc(x, 0, 0, .13, '#D9DDE2', '#4A4F57', .03); },
  monster(x) { x.fillStyle = '#141417'; for (let i = 0; i < 14; i++) { x.save(); x.rotate(i / 14 * 6.2832); P(x, [[-.16, -.86], [.16, -.86], [.2, -1.07], [-.08, -1.07]]); x.fill(); x.restore(); } const g = x.createRadialGradient(-.15, -.2, .2, 0, 0, .96); g.addColorStop(0, '#3E3E46'); g.addColorStop(.8, '#26262C'); g.addColorStop(1, '#151518'); disc(x, 0, 0, .95, g); x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = .05; x.beginPath(); x.arc(0, 0, .78, 3.4, 4.6); x.stroke(); hub(x, .46, 8, '#9AA1AB'); },
  snowcat(x) { const g = x.createRadialGradient(-.15, -.2, .1, 0, 0, 1); g.addColorStop(0, '#9AA1AB'); g.addColorStop(1, '#4A4F57'); disc(x, 0, 0, .78, g, DARK, .06); x.fillStyle = '#2A2E35'; for (let i = 0; i < 10; i++) { x.save(); x.rotate(i / 10 * 6.2832); x.fillRect(-.1, -.92, .2, .18); x.restore(); } disc(x, 0, 0, .3, '#5C626B', DARK, .04); disc(x, 0, 0, .1, '#C9CED6'); },
  rover(x) { disc(x, 0, 0, 1, '#BFC3C8', '#5A606A', .06); x.save(); x.beginPath(); x.arc(0, 0, .94, 0, 7); x.clip(); x.strokeStyle = 'rgba(70,76,86,.55)'; x.lineWidth = .03; for (let i = -10; i <= 10; i++) { x.beginPath(); x.moveTo(i * .2 - 1, -1); x.lineTo(i * .2 + 1, 1); x.moveTo(i * .2 + 1, -1); x.lineTo(i * .2 - 1, 1); x.stroke(); } x.restore(); x.fillStyle = '#7C838C'; for (let i = 0; i < 12; i++) { x.save(); x.rotate(i / 12 * 6.2832); P(x, [[-.05, -.98], [.12, -.98], [.05, -.8], [-.12, -.8]]); x.fill(); x.restore(); } disc(x, 0, 0, .28, '#E6E6E0', '#5A606A', .04); },
};
function hub(x, r, n, c) { const g = x.createRadialGradient(-.1, -.12, .04, 0, 0, r); g.addColorStop(0, '#F2F4F7'); g.addColorStop(1, c); disc(x, 0, 0, r, g, '#4A4F57', .05); for (let i = 0; i < n; i++) { const a = i / n * 6.2832; disc(x, Math.cos(a) * r * .6, Math.sin(a) * r * .6, r * .17, '#3A3E46'); } disc(x, 0, 0, r * .28, '#5C626B'); disc(x, -.03, -.03, r * .13, '#D9DDE2'); }

/* sprites, made once per vehicle, colors and size; s is pixels a meter, k the screen's pixel ratio */
const cache = new Map(), qs = s => Math.pow(2, Math.ceil(Math.log2(Math.max(s, 1)) * 3) / 3);
function body(V, C, s, k) {
  s = qs(s); const id = 'b' + V.id + C.b + s.toFixed(2) + k; let o = cache.get(id); if (o) return o; const [X0, X1, Y0, Y1] = V.box, PD = .12, c = mk((X1 - X0 + 2 * PD) * s * k, (Y1 - Y0 + 2 * PD) * s * k), x = c.getContext('2d');
  x.scale(s * k, -s * k); x.translate(-(X0 - PD), -(Y1 + PD)); x.lineJoin = 'round'; BODY[V.kind](x, C);
  o = { c, ox: PD - X0, oy: Y1 + PD, w: c.width / k / s, h: c.height / k / s }; cache.set(id, o); return o;
}
function head(V, C, s, k) {
  s = qs(s); const id = 'h' + V.id + C.b + s.toFixed(2) + k; let o = cache.get(id); if (o) return o; const r = V.head[2], R = r * 2.2, c = mk(2 * R * s * k, 2 * R * s * k), x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.scale(s * k, -s * k); x.lineJoin = 'round'; HEAD[HEADOF[V.kind]](x, C, r);
  o = { c, R }; cache.set(id, o); return o;
}
function wheel(V, s, k) {
  s = qs(s); const id = 'w' + V.kind + V.rw + s.toFixed(2) + k; let o = cache.get(id); if (o) return o; const R = V.rw * 1.1, c = mk(2 * R * s * k, 2 * R * s * k), x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.scale(s * k * V.rw, s * k * V.rw); x.lineJoin = 'round'; WHEEL[V.kind](x);
  o = { c, R }; cache.set(id, o); if (cache.size > 160) cache.clear(); return o;
}
/* a layer of the cake (0 the widest, at the bottom): sponge with a line of cream, icing that runs down over the edge, a cherry on the top one.
   Its origin is the middle of its bottom edge; flat: how it lies on the road once it has fallen */
const CAKE = [['#F7A8C4', '#FFD9E6'], ['#FFF3DC', '#FFFFFF'], ['#7A4630', '#A8694C'], ['#A9E3CF', '#DDF8EE'], ['#FFD466', '#FFF0B8']], CAKEW = i => 1.0 - i * .135, CAKEH = .27;
function layer(i, s, k, flat) {
  s = qs(s); const id = 'cake' + i + (flat ? 'f' : '') + s.toFixed(2) + k; let o = cache.get(id); if (o) return o; const w = CAKEW(i), h = CAKEH, W = w * (flat ? 1.7 : 1.16), H = h * (i === 4 ? 2.2 : 1.35), c = mk(W * s * k, H * s * k), x = c.getContext('2d'), [ic, il] = CAKE[i];
  x.scale(s * k, s * k); x.translate(W / 2, H - .03); x.lineJoin = 'round'; x.lineCap = 'round';
  if (flat) { x.fillStyle = shade(ic, -.25); x.beginPath(); x.ellipse(0, -.03, W * .47, .075, 0, 0, 7); x.fill(); x.fillStyle = '#D9A05C'; for (const [px, r] of [[-.22, .11], [.06, .15], [.27, .09]]) { x.beginPath(); x.ellipse(px * w * 1.4, -.05, r * 1.25, r * .85, 0, Math.PI, 0); x.fill(); } x.fillStyle = ic; for (const [px, r] of [[-.3, .08], [-.08, .12], [.16, .1], [.34, .06]]) { x.beginPath(); x.ellipse(px * w * 1.3, -.11, r * 1.3, r * .7, 0, 0, 7); x.fill(); } x.fillStyle = il; x.beginPath(); x.ellipse(-.1, -.15, .07, .03, 0, 0, 7); x.fill(); }
  else {
    const g = x.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, '#F0C27E'); g.addColorStop(.35, '#E2AC64'); g.addColorStop(1, '#B4783C'); x.fillStyle = g; x.beginPath(); x.roundRect(-w / 2, -h, w, h, [.05, .05, .035, .035]); x.fill(); x.strokeStyle = LINE; x.lineWidth = .028; x.stroke();
    x.fillStyle = 'rgba(255,248,232,.95)'; x.fillRect(-w / 2 + .015, -h * .4, w - .03, h * .13); x.fillStyle = 'rgba(120,70,30,.35)'; for (let j = 0; j < 9; j++) x.fillRect(-w / 2 + .05 + ((j * .37) % 1) * (w - .1), -h * (.12 + .16 * (j % 2)), .02, .012);
    const n = Math.round(w / .115), st = w / n, top = -h - .035, dr = j => .05 + .075 * Math.abs(Math.sin(j * 2.3 + i)); x.beginPath(); x.moveTo(-w / 2 - .03, -h + .03); x.quadraticCurveTo(-w / 2 - .03, top, -w / 2 + .04, top); x.lineTo(w / 2 - .04, top); x.quadraticCurveTo(w / 2 + .03, top, w / 2 + .03, -h + .03);
    for (let j = n - 1; j >= 0; j--) { const a = -w / 2 + j * st, y = -h + dr(j); x.lineTo(a + st * .95, y); x.quadraticCurveTo(a + st * .5, y + .075, a + st * .1, y); x.quadraticCurveTo(a, y - .05, a - st * .03, -h + .035); } x.closePath();
    const q = x.createLinearGradient(0, top, 0, -h + .16); q.addColorStop(0, il); q.addColorStop(.4, ic); q.addColorStop(1, shade(ic, -.18)); x.fillStyle = q; x.fill(); x.strokeStyle = LINE; x.lineWidth = .02; x.stroke(); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = .02; x.beginPath(); x.moveTo(-w / 2 + .06, top + .025); x.lineTo(-w * .1, top + .025); x.stroke();
    if (i === 4) { const cy = top - .075; x.strokeStyle = '#4E6B2A'; x.lineWidth = .022; x.beginPath(); x.moveTo(0, cy - .05); x.quadraticCurveTo(.03, cy - .16, .1, cy - .18); x.stroke(); const r = x.createRadialGradient(-.03, cy - .03, .01, 0, cy, .09); r.addColorStop(0, '#FF8A8A'); r.addColorStop(.4, '#D8262E'); r.addColorStop(1, '#8C1018'); disc(x, 0, cy, .085, r, LINE, .018); disc(x, -.03, cy - .035, .018, 'rgba(255,255,255,.9)'); }
  }
  o = { c, w: W, h: H }; cache.set(id, o); return o;
}
return { body, head, wheel, qs, layer, CAKEW, CAKEH };
})();
if (typeof module !== 'undefined') module.exports = HillCars;
