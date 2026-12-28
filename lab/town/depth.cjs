// node lab/town/depth.cjs <view> … : run once after a view was taken in anew (it changes town/<view>.json in place). What stands free (rails, ships, palms, bushes) gets nearly the depth of the ground behind it wherever
// both are almost as near: then hardly anything that was never painted is seen beside it when the camera comes close. Against the sky and the far land the depth stays: that is what one sees when the town drifts.
// 1-town: its front layer (rails and quay) goes toward the town above and halfway toward the water below.
const fs = require('fs'), T = require('path').join(__dirname, '..', '..', 'town') + '/', q = v => Math.round(v * 1000) / 1000, sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
for (const id of process.argv.slice(2)) {
  const J = JSON.parse(fs.readFileSync(T + id + '.json', 'utf8')), n = J.grid[0] + 1; if (J.level) { console.log(id, 'was done already'); continue; } J.level = 1;
  if (id === '1-town') { const A = J.near[2], B = J.near[3]; J.ys.forEach((y, j) => { for (let i = 1; i < n - 1; i++) { const k = j * n + i, a = A[k], b = B[k], low = sm(1180, 1350, y); B[k] = q(b + (a - b) * (.62 * (1 - low) + .5 * low)); A[k] = q(a + (b - a) * (.12 * (1 - low) + .5 * low)); } }); }
  else for (let k = 1; k < J.near.length; k++) J.ys.forEach((y, j) => { for (let i = 1; i < n - 1; i++) { const a = j * n + i; let b = -1; for (let l = k - 1; l >= 0; l--) if (y >= J.rows[l] - 60 && y <= J.ends[l] + 60) { b = l; break; } if (b < 0) continue; const d = Math.abs(J.near[k][a] - J.near[b][a]), w = .96 * sm(.38, .26, d) * sm(560, 760, y); J.near[k][a] = q(J.near[k][a] + (J.near[b][a] - J.near[k][a]) * w); } });
  fs.writeFileSync(T + id + '.json', JSON.stringify(J)); console.log(id, 'done');
}
