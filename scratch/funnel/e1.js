module.exports = [
["const AIR = SHAPE + `\nuniform highp", "const AIR = `\nuniform highp"],
["  const LAYF = LAND => LAND + SHAPE + `in vec2 Q; layout(location = 0) out vec4 o; uniform sampler2D land, vol, volz; void main(){ vec4 g = texture(land, Q); vec2 sz", "  const LAID = `uniform sampler2D vol, volz; vec4 laidOver(vec2 Q, vec4 g){ vec2 sz"],
["s /= w; o = vec4(g.rgb*(1. - s.a) + s.rgb, g.a); }`;", "return s/w; }`;"],
["  /** its programs, as { name: [vertex, fragment] }: hand them to R.programs with the others. LAND: the land's head (camera, sky, air, light) */\n  const programs = LAND => ({ fnNoise: [FULLV, NOISEF], fnLight: [FULLV, LIGHTF(LAND)], fnMarch: [FULLV, MARCHF(LAND)], fnLay: [FULLV, LAYF(LAND)] });",
`  /* the land's head knows an older, simpler storm: this one's shape takes its place */
  const own = src => src.replace(/vec2 axis\\(float z\\)\\{[^\\n]*\\n/, () => SHAPE), swap = (s, a, b, what) => { const n = s.replace(a, () => b); if (n === s) console.warn('storm-funnel: did not find ' + what); return n; };
  /** its programs, as { name: [vertex, fragment] }: hand them to R.programs with the others. LAND: the land's head (camera, sky, air, light), LAYF: the pass that lays the storm over the land (lightning and sparks stay as they are) */
  const programs = (LAND, LAYF) => { const L = own(LAND); return { fnNoise: [FULLV, NOISEF], fnLight: [FULLV, LIGHTF(L)], fnMarch: [FULLV, MARCHF(L)], fnLay: [FULLV, swap(own(LAYF), /vec2 e = 1\\.\\/vec2\\(textureSize\\(storm_, 0\\)\\);[^\\n]*\\n/, 'vec4 s = laidOver(Q, g);\\n', 'the place in the laid pass').replace('void main(){', () => LAID + '\\nvoid main(){')] }; };`],
["function draw(s, base, land, to, w, h, level = 2) {", "function draw(s, base, land, to, w, h, level = 2, more = {}) {"],
["use(P.fnLay, { ...U, land, vol: vol.t, volz: vol.z });", "use(P.fnLay, { ...U, ...more, land, vol: vol.t, volz: vol.z });"],
];
