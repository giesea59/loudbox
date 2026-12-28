module.exports = [
// longer steps where the front already covers, no shade tap for what is hardly seen
["*mix(2.2, 1., smoothstep(gap*.3, gap, t)); if (out_ > dt)", "*mix(2.2, 1., smoothstep(gap*.3, gap, t))*(1. + 1.7*(1. - T)); if (out_ > dt)"],
["float near_ = 1.; if (fq.z > .5) {", "float near_ = 1.; if (fq.z > .5 && T > .12) {"],
["float lod = log2(t/(lens*res.y/view.w)*2.*128.*fo[0].w/(2.*PI*fg.x)*1.6);", "float lod = max(log2(t/(lens*res.y/view.w)*2.*128.*fo[0].w/(2.*PI*fg.x)*1.6), 1. - fq.z);"],
// the veil: thinner, and smooth
["+ ve*.16 +", "+ ve*.10 +"],
["carried1(P, 1., 9., max(lod + 1.5, 0.), dice)", "carried1(P, 1., 9., max(lod + 2., 0.), dice)"],
// cloud and rain: fewer steps on the small chip, the rain in real curtains instead of a weave of dots
["{ const int N = 9; float dt = (c1 - c0)/float(N);", "{ int N = fq.z > .5 ? 9 : 5; float dt = (c1 - c0)/float(N);"],
["if (fe.z > .01) { const int N = 9; float dt = (b - a)/float(N); for (int i = 0; i < N; i++) { float t = a + (float(i) + jit)*dt;", "if (fe.z > .01) { int N = fq.z > .5 ? 9 : 6; float dt = (b - a)/float(N); for (int i = 0; i < N; i++) { float t = a + (float(i) + .5 + (jit - .5)*.16)*dt;"],
// distance: from the depth, or (smallest level) from the land's picture itself, which saves the copy
["const FAR = `uniform highp sampler2D deep; float farAt(vec2 q, vec3 d){ float z", "const FAR = `uniform highp sampler2D deep, farl; uniform float quick; float farAt(vec2 q, vec3 d){ if (quick > .5) { float a = texelFetch(farl, ivec2(q*vec2(textureSize(farl, 0))), 0).a; return a > 5e4 ? 6e4 : a; } float z"],
["if (!deep || deep.w !== w || deep.h !== h) {", "U.farl = land; U.quick = Lv.quick || 0; if (Lv.quick) U.deep = tabT; else { if (!deep || deep.w !== w || deep.h !== h) {"],
["gl.DEPTH_BUFFER_BIT, gl.NEAREST); U.deep = deep.t;", "gl.DEPTH_BUFFER_BIT, gl.NEAREST); U.deep = deep.t; }"],
["const { lit3, deep: d_, ...rest } = U; use(P.fnLight, rest);", "const { lit3, deep: d_, farl: l_, ...rest } = U; use(P.fnLight, rest);"],
// the wide, soft look at the small picture where the land isn't in the way
["s /= w; z /= max(own_, 1e-4);", "s /= w; if (s.a > .004) { float e = 0.; for (int k = 0; k < 4; k++) { vec2 q = Q + (vec2(k & 1, k >> 1)*2. - 1.)*1.5/sz; e = max(e, abs(texture(volz, q).z - g.a)/max(g.a, .1)); } if (e < .04) { vec2 o1 = vec2(.70, .28)/sz, o2 = vec2(-.28, .70)/sz; s = (texture(vol, Q + o1) + texture(vol, Q - o1) + texture(vol, Q + o2) + texture(vol, Q - o2))*.25; } } z /= max(own_, 1e-4);"],
// the levels
["{ part: .22, fine: 0, chips: [1800, 260], steps: 22, long: 2.1, relief: 0, light: 2 }", "{ part: .20, fine: 0, chips: [1500, 220], steps: 20, long: 2.2, relief: 0, light: 3, quick: 1 }"],
["{ part: .36, fine: 1, chips: [9000, 900], steps: 44, long: 1.2,", "{ part: .33, fine: 1, chips: [9000, 900], steps: 44, long: 1.2,"],
["{ part: .42, fine: 1, chips: [20000, 1800], steps: 60, long: 1,", "{ part: .40, fine: 1, chips: [20000, 1800], steps: 60, long: 1,"],
// chips: spindles, not little boards
["vec2 p = abs(q_); float a = smoothstep(1., .45, p.y)*smoothstep(1., .55, p.x)*c_.a;", "vec2 p = abs(q_); p.y /= max(1. - .82*p.x*p.x*p.x, .05); float a = smoothstep(1., .45, p.y)*smoothstep(1., .7, p.x)*c_.a;"],
// the barn roof: sheets missing, every sheet its own shade, dull tin and rust; the ribs melt away with the distance
["if (rag > 0. && abs(p.x) > h.x - rag*h1(floor(vec2(p.y/h.y*3.5 + 9., part + k_.y*77.)))*2.) return;", "if (rag > 0. && abs(p.x) > h.x - rag*h1(floor(vec2(p.y/h.y*3.5 + 9., part + k_.y*77.)))*2.) return; if (part > 3.5 && part < 5.5) { float u = h1(vec2(floor(p.x/.86 + 40.), k_.y*31. + part)); if (u < .30 && p.y/h.y*(part > 4.5 ? 1. : -1.) > u*5. - .9) return; }"],
["al = mix(tin*(.75 + .5*q.r), vec3(.23, .10, .045), smoothstep(.50, .66, q.g + (q.r - .5)*.5)*.85); n = normalize(n + fore(vec3(0., w*.45, 0.)));", "if (k == 4) { tin = vec3(.20, .195, .185)*(.62 + .7*h1(vec2(floor(bu.x/.86 + 40.), 3.))); } al = mix(tin*(.75 + .5*q.r), vec3(.17, .075, .036), smoothstep(k == 4 ? .42 : .50, .66, q.g + (q.r - .5)*.5)*.85); n = normalize(n + fore(vec3(0., w*.45*smoothstep(80., 20., length(c_ - cam)), 0.)));"],
];
