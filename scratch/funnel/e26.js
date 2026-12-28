const fs = require('fs'), src = fs.readFileSync('rooms/storm-funnel.js', 'utf8'), i = src.indexOf("  else { egg(o_, r, vec3(0.), vec3(.86, .34, .42), 7.);"), j = src.indexOf('\n', i); if (i < 0) throw Error('no eggs');
module.exports = [
[src.slice(i, j), "  else kine(o_, r); }"],
// far wires lie closer together: look less far aside then
["f = min(farAt(Q + e*5., d), farAt(Q - e*5., d)); if (n < f*.8 && n < 400.) {", "f = min(farAt(Q + e*5., d), farAt(Q - e*5., d)); if (n < f*.8 || n > 400.) {} else { n = min(g.a, min(farAt(Q + e, d), farAt(Q - e, d))); f = min(farAt(Q + e*2.5, d), farAt(Q - e*2.5, d)); e *= .5; } if (n < f*.8 && n < 400.) { step_ = e.y*5.;"],
["float wire = 1e9; vec3 dim = vec3(1.);", "float wire = 1e9, step_ = 0.; vec3 dim = vec3(1.);"],
["vec2 e = vec2(0., 5./float(textureSize(farl, 0).y)); c0 =", "vec2 e = vec2(0., step_); c0 ="],
["(.25 + 1.0*L.b)*cav;", "(.30 + 1.0*L.b)*cav;"],
];
