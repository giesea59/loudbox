// stand.cjs: how near the cage and the skee ball at the fair are depends on the column only, so that their posts stay straight however close the camera goes. Changes town/near-fair.json (again and again gives the same)
const fs = require('fs'), f = require('path').join(__dirname, '../../../town/near-fair.json'), J = JSON.parse(fs.readFileSync(f)), [gx, gy] = J.grid, N = J.near[3];
const at = (x, p) => { let i = 0; while (i < p.length - 2 && p[i + 1][0] < x) i++; const a = p[i], b = p[i + 1], t = Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t); };
for (let j = 0; j <= gy; j++) for (let i = 0; i <= gx; i++) { const x = i / gx * J.w; if (x > 900) continue; N[j * (gx + 1) + i] = +at(x, [[0, .905], [260, .885], [520, .76], [760, .69], [900, .69]]).toFixed(3); }
fs.writeFileSync(f, JSON.stringify(J)); console.log('the cage stands');
