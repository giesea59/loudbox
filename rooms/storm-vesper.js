'use strict';
/* The land round the chase (rooms/storm.js): hills, mesas and snow mountains, and Vesper itself on the horizon. All of it is real and stands where it stands: nothing here follows the truck.
   Places are metres from the middle of the city (its tower): x right (east), y ahead (north), z up. The chase runs north along x = -1700, give or take 200 m, from about 8.5 km to 4 km before the tower.
   V.k says where the city's middle lies in the road's own metres: a place p of this land is p + V.k out there. The road starts again at 0 whenever the storm has thrown the truck, and V.k is set anew then.
   Everything in rooms/storm-vesper.bin and rooms/storm-far-*.webp was made by programs (the hills are noise with water run down them, the light was worked out for the one sun of this place). */
(() => {
/* what the card is told: LAND is the storm's own list of tools (rooms/storm.js) */
const FARV = LAND => LAND + `uniform vec4 at; layout(location = 0) in vec4 aP; layout(location = 1) in vec2 aU; out vec3 W_; out vec2 U; out float K_; void main(){ W_ = vec3(aP.xy + at.xy, aP.z*.1); U = aU; K_ = aP.w; gl_Position = toClip(W_); }`;
const FARF = LAND => LAND + `in vec3 W_; in vec2 U; in float K_; layout(location = 0) out vec4 o; uniform vec4 at; uniform sampler2D farT;
float hi(vec2 c){ uvec2 q = uvec2(ivec2(c) + 32768); q *= uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y)*1597334677u; return float(n >> 8)*(1./16777216.); }
/* holes in the clouds: where the sun gets down to the far land. They drift */
float hole(vec2 k){ return .10 + 1.10*smoothstep(.47, .60, textureLod(nz, k*.000155 + vec2(.0011, .0006)*time, 0.).r*.72 + textureLod(nz, k*.00058 - vec2(.0010, .0014)*time, 0.).g*.28); }
void main(){ vec3 v = W_ - cam; float t = length(v); v /= t; vec2 k = W_.xy - at.xy; vec4 b = texture(farT, U); float s = b.r*b.r, ao = b.g; vec3 al; vec4 n1 = texture(nz, k*.0013), n2 = texture(nz, k*.011); float bl = 1.;
  if (K_ < .5) { vec2 c = vec2(320., 210.), f = k/c, i = floor(f); float sd = hi(i), w = max(fwidth(f.x), fwidth(f.y)); vec3 fi = sd < .40 ? vec3(.40, .275, .115) : sd < .56 ? vec3(.105, .130, .045) : sd < .68 ? vec3(.115, .082, .052) : sd < .84 ? vec3(.33, .245, .130) : vec3(.165, .155, .072); fi = mix(fi, vec3(.27, .20, .095), smoothstep(.5, 1.3, w)); vec2 e = min(fract(f), 1. - fract(f))*c; float ln = min(e.x, e.y); fi *= 1. - .45*smoothstep(9., 3., ln)*smoothstep(1.2, .3, w); fi *= .80 + .45*n2.r; float g = clamp(b.b*2., 0., 1.), wo = clamp(b.b*2. - 1., 0., 1.); vec3 wi = mix(vec3(.25, .185, .098), vec3(.150, .130, .066), smoothstep(.42, .62, n1.g)); wi *= .68 + .7*n2.g; al = mix(fi, wi, smoothstep(.15, .5, g)); vec3 fo = vec3(.032, .044, .020)*(.55 + 1.1*n2.r); wo = smoothstep(.35, .62, wo + (n2.g - .5)*.5); al = mix(al, fo, wo); s *= mix(1., .72, wo); }
  else if (K_ < 1.5) { float sn = smoothstep(.52, .86, b.b), fo = 1. - smoothstep(.18, .46, b.b); vec3 ro = mix(vec3(.125, .115, .115), vec3(.205, .175, .155), n1.r); al = mix(mix(ro, vec3(.036, .050, .030), fo), vec3(.80, .83, .88), sn); bl = 1. + .35*sn; }
  else if (K_ > 1999.) { float q = (K_ - 2000.)*.001; float st = b.b; vec3 ro = mix(vec3(.225, .092, .052), vec3(.52, .275, .155), smoothstep(.25, .80, st)); ro = mix(ro, vec3(.60, .40, .27), smoothstep(.55, .60, q)*smoothstep(.70, .62, q)*.55); ro *= .82 + .36*texture(nz, vec2(U.x*46., q*1.1)).r; vec3 ta = mix(vec3(.300, .165, .095), vec3(.165, .135, .070), smoothstep(.38, .66, n2.r*.6 + n1.g*.4)); al = mix(ta, ro, smoothstep(.385, .405, q)); al = mix(al, vec3(.215, .160, .085)*(.7 + .6*n2.g), smoothstep(.885, .92, q)); }
  else { al = vec3(.070, .058, .055)*(.7 + .6*n1.r); s = .5*clamp(U.x, 0., 1.); ao = .7; }
  float hs = hole(k); vec3 c = al*(SUNC*s*hs*(1. - .75*sky2.z) + mix(vec3(.100, .092, .082), vec3(.165, .200, .230), .55)*ao*1.35*bl*mix(1., .72, sky2.z) + bolted(vec3(0., 0., 1.))*ao*.9);
  o = vec4(mix(fogged(c, v, t), hazeAt(v), core.y), t); }`;
const lands = (LAND, APART) => ({ far: [FARV(LAND), FARF(LAND)] });

/** gl: the card; T: pictures (nz and what load() brings); P: programs; use: sets a program's values; m: dice and small sums of the ride */
function make(gl, T, P, use, m) {
  const { cl, ss, U } = m, V = { ready: false, k: [1700, 8500], veil: 1, core: 0, lit: .3, J: null, gone: false }, bufs = [], vaos = [], pics = [];
  const buf = (kind, d) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, d, gl.STATIC_DRAW); bufs.push(b); return b; }, vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); vaos.push(v); return v; }, at = (l, n, ty, nm, st, o, d = 0) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, ty, nm, st, o); if (d) gl.vertexAttribDivisor(l, d); };
  let far = null;
  /** the numbers and the pictures have come: from now on the land comes out of the haze */
  V.fill = (bin, pic) => { if (V.gone) return; const dv = new DataView(bin), len = dv.getUint32(0, true), J = V.J = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, len))), of = (name, C) => { const [o, n] = J.table[name]; return new C(bin, 4 + len + o, n / C.BYTES_PER_ELEMENT); }; Object.assign(T, pic); gl.bindVertexArray(null);
    { const vb = buf(gl.ARRAY_BUFFER, of('farV', Uint8Array)), ib = buf(gl.ELEMENT_ARRAY_BUFFER, of('farI', Uint16Array)); far = J.far.parts.map(p => ({ ...p, vao: vao(() => { gl.bindBuffer(gl.ARRAY_BUFFER, vb); at(0, 4, gl.SHORT, false, 12, p.v * 12); at(1, 2, gl.UNSIGNED_SHORT, true, 12, p.v * 12 + 8); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); }) })); }
    gl.bindBuffer(gl.ARRAY_BUFFER, null); V.ready = true; };
  /** where the road starts in this land */
  V.start = (x, y) => { V.k = [-x, -y]; };
  V.step = (dt, st) => { if (V.ready) V.veil += (0 - V.veil) * Math.min(1, dt * .9); };
  V.air = () => [V.core, V.ready ? V.veil : 1, 0, 0];
  /** the far land, over the ground and before the sky */
  V.draw = base => { if (!V.ready || V.veil > .995) return; use(P.far, { ...base, at: [V.k[0], V.k[1], V.lit, 0], farT: T.farland }); for (const p of far) { gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.k, gl.UNSIGNED_SHORT, p.i * 2); } };
  V.close = () => { V.gone = true; for (const b of bufs) gl.deleteBuffer(b); for (const v of vaos) gl.deleteVertexArray(v); };
  return V;
}
Rooms.StormVesper = { lands, make };
})();
