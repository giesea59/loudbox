const fs = require('fs'), src = fs.readFileSync('rooms/storm-funnel.js', 'utf8'), cut = (a, b) => { const i = src.indexOf(a), j = src.indexOf(b, i); if (i < 0 || j < 0) throw Error('no ' + a); return src.slice(i, j); };
module.exports = [
[cut("  /* what the air is made of at a place.", "  /* the sheet of light round the storm"), `  /* what the air is made of at a place. The noise is wound round the storm like cloth round a pole: across the way round (a whole number of times, so that it has no seam), up in breadths (so that it grows with the funnel), and climbing in the direction it turns */
  const AIR = \`
uniform highp sampler3D air3; uniform vec4 ft; uniform vec4 fo[2]; // ft: how old both copies are (seconds) and how much of each is seen; fo: where each lies in the noise, how often it goes round
float turnAt(float r, float R){ float x = r/R; return fs.x/(R*.40 + fg.x*.60)*.66*(x < 1. ? 1. : pow(x, -1.35)); }
float upOf(float z){ float a = max(fg.y*.8, 1.); return fg.w/a*log(1. + a*max(z, 0.)/(fg.w*fg.x)); }
vec3 wound(float a, float h, float x, float n, float k, float lay){ return vec3(a*n*k, h*n/(2.*PI)*lay*k - a*floor(n*lay*.30*k + .5), x*n/(2.*PI)*1.5*k); }
vec4 carried(float a, float h, float x, float om, float up, float k, float lay, float lod){ vec4 m = textureLod(air3, wound(a - om*ft.x/(2.*PI), h - up*ft.x, x, fo[0].w, k, lay) + fo[0].xyz, lod), n = textureLod(air3, wound(a - om*ft.y/(2.*PI), h - up*ft.y, x, fo[1].w, k, lay) + fo[1].xyz, lod); return .5 + ((m - .5)*ft.z + (n - .5)*ft.w)/sqrt(ft.z*ft.z + ft.w*ft.w); }
float skirtAt(float z){ return fk.y*exp(-z/(fg.x*fk.z*.42 + 1.)); }
\`;
  /* d: how thick (0 to 1), e: how earthy (0 to 1), x: how far out in breadths, s: how far from the wall (below 0: inside) */
  const BODY = \`
struct Air { float d, e, x, R, s, hol; vec4 n, m; };
/* the wall without its fine lumps: two reads. What it needs of a place it gives back, so that the fine ones needn't work it out again */
float wallAt(vec3 p, float lod, out vec4 n, out float x, out float R, out vec4 w){ vec2 v = fromMid(p); float r = length(v); R = max(girth(p.z), .01); x = r/R; float sk = skirtAt(p.z), foot = exp(-p.z/(fg.x*1.3 + 2.)), a = atan(v.y, v.x)/(2.*PI), h = upOf(p.z), om = turnAt(r, R), up = fs.x/fg.x*.16*exp(-max(0., x - .9)*1.4); n = carried(a, h, x, om, up, 1., 2.4, lod); w = vec4(a, h, om, up);
  float wh = 0.; if (fc.w > .02 && p.z < fg.x*2.2) for (int i = 0; i < 4; i++) { vec4 q = fw[i]; if (q.w < 1.) continue; float t = p.z*.045, cs = cos(t), sn = sin(t); vec2 c = q.xy - fa.xy; c = vec2(cs*c.x - sn*c.y, sn*c.x + cs*c.y); wh += exp(-dot(v - c, v - c)/(q.z*q.z*(.8 + p.z/q.w)))*smoothstep(q.w, q.w*.35, p.z); }
  return x - 1. - sk*(.55 + .9*n.r) - wh*.42 - ((n.r - .5)*1.55 + (n.g - .5)*.55)*fk.x*(.55 + .6*foot); }
Air airAt(vec3 p, float lod){ Air A; vec4 w; float s = wallAt(p, lod, A.n, A.x, A.R, w); A.m = carried(w.x, w.y, A.x, w.z, w.w, 4., 2., lod + 2.); float foot = exp(-p.z/(fg.x*1.3 + 2.)), q = p.z/fg.w; A.hol = A.x - 1. - skirtAt(p.z)*.9;
  s -= ((A.m.r - .5)*.42 + (A.m.g - .5)*.26 + (A.m.a - .5)*.12)*fk.x*(.6 + .4*foot); A.s = s; float ed = .045 + .16*smoothstep(.1, .8, q), body = smoothstep(ed, -ed, s);
  float ve = smoothstep(.58, .90, A.n.b*.55 + A.m.b*.45)*smoothstep(1.35, .05, s)*smoothstep(-.1, .1, s)*fk.w; A.d = max(body*(.70 + .6*A.m.g), ve*.30) + smoothstep(1.4, 0., s)*foot*foot*.030*fs.z*(.4 + 1.2*A.m.b); A.d *= smoothstep(-.02, .06, girth(p.z)/max(fg.x, 1.));
  A.e = clamp(foot*1.1 + skirtAt(p.z)*.8 + (1. - fs.y)*.55 - smoothstep(.0, .55, q)*.35 + (A.n.g - .5)*.5, 0., 1.); if (fe.w > .01) A.d *= mix(1., smoothstep(.0, .35, A.n.r + .25 - fe.w*(.35 + .9*sin(PI*clamp(q, 0., 1.)))), smoothstep(.05, .3, fe.w)); return A; }
float thick(float s, float z){ return smoothstep(.07, -.07, s)*.95; }
\`;
`],
["float od = 0., s = fg.x*.05 + .6, st = s*1.6; float sg = 7./(fg.x + 8.); for (int i = 0; i < 9; i++) { vec3 q = p + sun*s; if (q.z > fg.w) break; Air A = airAt(q, 1.6, false); od += A.d*st; s += st; st *= 1.42; } float ou = 0.; vec3 up = normalize(vec3(e*.75, .8)); s = fg.x*.06 + 1.; st = s*1.7; for (int i = 0; i < 4; i++) { Air A = airAt(p + up*s, 2., false); ou += A.d*st; s += st; st *= 1.7; }",
 "vec4 n, w; float x_, R_; float od = 0., s = fg.x*.05 + .6, st = s*1.6; float sg = 7./(fg.x + 8.); for (int i = 0; i < 9; i++) { vec3 q = p + sun*s; if (q.z > fg.w) break; od += thick(wallAt(q, 1.6, n, x_, R_, w), q.z)*st; s += st; st *= 1.42; } float ou = 0.; vec3 up = normalize(vec3(e*.75, .8)); s = fg.x*.06 + 1.; st = s*1.7; for (int i = 0; i < 4; i++) { vec3 q = p + up*s; ou += thick(wallAt(q, 2., n, x_, R_, w), q.z)*st; s += st; st *= 1.7; }"],
[cut("    float lod = max(0., log2(t/(lens*res.y/view.w)", "    t += dt; }\n  float al"), `    float lod = max(0., log2(t/(lens*res.y/view.w)*2.*128.*fo[0].w/(2.*PI*fg.x)*1.6)); Air A = airAt(p, lod); float a = 1. - exp(-A.d*sg*dt); if (a > .003) { a = min(a, t > maxT - dt ? a*clamp((maxT - t)/dt, 0., 1.) : a);
      vec2 v = p.xy - axis(p.z); vec3 L = litAt(v, p.z, A.R); float near_ = 1.; if (fq.z > .5) { vec4 n_, w_; float x_, R_, od = 0., s = fg.x*.06 + .7; for (int j = 0; j < 2; j++) { vec3 q = p + sun*s; od += thick(wallAt(q, lod, n_, x_, R_, w_) - ((A.m.r - .5)*.42)*fk.x*.6, q.z)*s*(j == 0 ? 1. : 1.4); s *= 2.7; } near_ = exp(-od*sg*.9); }
      float hol = clamp(.5 + A.hol/(fk.x*1.3 + .05), 0., 1.), cav = mix(.22, 1.12, hol)*(.70 + .6*A.m.r);
      vec3 al = mix(vec3(.46, .49, .52), fc.rgb, A.e), n = vec3(v/max(length(v), .1), 0.); vec3 su = SUNC*patchy(p.xy - sun.xy*p.z*3.)*(min(L.r*1.25, near_)*ph + L.g*.16)*(1. - .55*sky2.z); vec3 am = amb(vec3(n.xy, .3))*(.25 + 1.0*L.b)*cav;
      vec3 cc = al*(su*mix(.6, 1.15, cav) + am); cc += al*vec3(.62, .74, 1.)*((fl.x + fl.y + fl.z)*.30*smoothstep(0., 1., p.z/fg.w + .25) + fl.w*.55); cc += vec3(.5, 1., .92)*pw.w*exp(-length(p - pw.xyz)*.025)*.8; cc = fogged(cc, d, t*.8); C += T*a*cc; zt += T*a*t; zw += T*a; T *= 1. - a; }
`],
["float maxT = texelFetch(land, ivec2(Q*vec2(textureSize(land, 0))), 0).a;", "float maxT = farAt(Q, d);"],
["const LAID = `uniform sampler2D vol, volz; ", "const LAID = `uniform sampler2D vol, volz; ' + FAR + ' "],
["float lt = texelFetch(land, ivec2((vec2(c) + .5)/sz*vec2(textureSize(land, 0))), 0).a, e = abs(1./lt - 1./g.a)*min(lt, g.a);", "vec2 qc = (vec2(c) + .5)/sz; float lt = farAt(qc, rayAt(qc)), e = abs(1./lt - 1./g.a)*min(lt, g.a);"],
["vec4 laidOver(vec2 Q, vec4 g){ ", "vec4 laidOver(vec2 Q, vec4 g){ g.a = farAt(Q, rayAt(Q)); "],
["  /* the walk through it */", "  /* how far the land is there: from its depth, one sample a dot (the distance in its picture is a mixture wherever leaves and grass have soft edges) */\n  const FAR = `uniform highp sampler2D deep; float farAt(vec2 q, vec3 d){ float z = texelFetch(deep, ivec2(q*vec2(textureSize(deep, 0))), 0).r; return z > .99999 ? 6e4 : NR/(1. - z)/max(dot(M*d, vec3(0., 1., 0.)), .01); }`;\n  /* the walk through it */"],
["MARCHF = LAND => LAND + LIT + AIR + BODY + LITAT + `in vec2 Q;", "MARCHF = LAND => LAND + LIT + AIR + BODY + LITAT + FAR + `in vec2 Q;"],
["L: cl(R0() * 2.5, 17, 74), at: 0", "L: Math.max(1, Math.round(TAU * R0() / 88)), at: 0"],
["function draw(s, base, land, to, w, h, level = 2, more = {}) {", "function draw(s, base, land, msaa, to, w, h, level = 2, more = {}) {"],
["      if (!vol || vol.w", "      if (!deep || deep.w !== w || deep.h !== h) { dropDeep(); const t = tex2(w, h, gl.DEPTH_COMPONENT24, false), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); deep = { w, h, t, f }; } gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, deep.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST); U.deep = deep.t;\n      if (!vol || vol.w"],
["let vol = null, made = 0,", "let vol = null, deep = null, made = 0,"],
["const dropVol = () =>", "const dropDeep = () => { if (deep) { gl.deleteTexture(deep.t); gl.deleteFramebuffer(deep.f); } deep = null; }, dropVol = () =>"],
["const gone = () => { dropVol();", "const gone = () => { dropVol(); dropDeep();"],
["land: its picture with the distance in a; to:", "land: its picture; msaa: the framebuffer it was drawn in (its depth is taken from there, DEPTH_COMPONENT24); to:"],
["const { lit3, ...rest } = U;", "const { lit3, deep: d_, ...rest } = U;"],
];
