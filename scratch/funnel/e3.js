module.exports = [
["function wind(x, y, z = 1.5) { const c = near(x, y, z), k = S.k,", "function wind(x, y, z = 1.5) { const s = apart(z); if (s < .05) return round(near(x, y, z), x, y, z); const a = axis(z), R = girth(z), t = turnT() + z * .012, o = [0, 0, 0], two = [-1, 1].map(g => { const cx = a[0] + g * s * Math.cos(t), cy = a[1] + g * s * Math.sin(t), r = Math.hypot(x - cx, y - cy); return { d: r - R, r, R, cx, cy }; }), q = 1 / (1 + Math.exp(cl((two[0].d - two[1].d) / 7, -40, 40))); two.forEach((c, i) => { const w = i ? 1 - q : q; round(c, x, y, z).forEach((v, j) => o[j] += v * w); }); return o; }\n    const round = (c, x, y, z) => { const k = S.k,"],
["return [wx + S.vx * far, wy + S.vy * far, up]; }", "return [wx + S.vx * far, wy + S.vy * far, up]; };"],
];
