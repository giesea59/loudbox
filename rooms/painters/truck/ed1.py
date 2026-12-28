import re
s=open('src.js').read(); w=open('world.js').read(); h=open('shaders.js').read(); m=open('make.py').read()
def rs(a,b,c=1):
    global s; assert s.count(a)==c,(a[:80],s.count(a)); s=s.replace(a,b)
def rw(a,b,c=1):
    global w; assert w.count(a)==c,(a[:80],w.count(a)); w=w.replace(a,b)
def rh(a,b,c=1):
    global h; assert h.count(a)==c,(a[:80],h.count(a)); h=h.replace(a,b)
if "'wet'" not in m: m=m.replace("'world':open('world.js').read()","'world':open('world.js').read(),'wet':open('wet.js').read()"); open('make.py','w').write(m)
rs("//@gl\n","//@gl\n//@wet\n")
# the glass
i=s.index("const GLASSF = HEAD"); j=s.index("/* the cab itself, by the evening")
s=s[:i]+'''const GLASSF = HEAD + `in vec2 V; out vec4 o; uniform sampler2D land, crack, still, runs; uniform vec4 at, st, wt; uniform vec4 wa, wb; uniform vec2 res;
vec3 seen(vec2 v, float lod){ vec2 q = (v - at.xy)/at.zw; return textureLod(land, vec2(clamp(q.x, .002, .998), 1. - clamp(q.y, .002, .998)), lod).rgb; }
/* how long ago a blade went over this place, and whether its rubber reaches it */
float dry(vec2 v, vec4 w, out float on){ vec2 d = (v - w.xy)*vec2(1., -1.); float r = length(d), a = atan(d.y, d.x)/3.14159; float x = clamp((.965 - a)/.72, 0., 1.); x = .5 - sin(asin(1. - 2.*x)/3.); on = smoothstep(.13, .15, r)*smoothstep(.50, .485, r)*smoothstep(-.01, .02, .965 - a)*smoothstep(-.01, .02, a - .24); float up = wt.x + x*wt.z, dn = wt.x + wt.z*(2. - x); float s = time > dn ? time - dn : time > up ? time - up : time - (wt.y + wt.z*(2. - x)); return max(s, 0.); }
void main(){ vec2 v = V; if (v.y > .47) { o = vec4(0., 0., 0., 1.); return; } float oa, ob, ta = dry(v, wa, oa), tb = dry(v, wb, ob); float since = min(oa > .5 ? ta : 60., ob > .5 ? tb : 60.), wiped = max(oa, ob);
  vec2 off = vec2(0.), mid = vec2(0., .52), out_ = normalize(v - mid + vec2(0., -.02)); vec2 g_ = vec2((v.x + 1.2)/2.4, (v.y + .17)/.64); vec4 a = textureLod(still, g_, 0.), b = textureLod(runs, g_, 0.), w_ = b + a*(1. - b.a); float m = smoothstep(.34, .62, w_.a), thick = w_.b/max(w_.a, .01); vec2 n = w_.rg/max(w_.a, .01)*2. - 1.; float nl = length(n);   // two drops that touch are one: their waters add up
  off -= n*(.35 + .65*nl)*mix(.055, .125, thick)*m; float rim = m*smoothstep(.45, 1., nl), top = clamp(.5 - n.y*.8, 0., 1.);
  // the film a blade leaves behind, that breaks up and is gone in a second; and water in sheets where no blade comes
  float film = exp(-since*2.6)*wiped*st.x; vec2 w2 = vec2(dot(v - mid, vec2(-out_.y, out_.x))*60., length(v - mid)*3. + time*st.y*.6*-1.); float str = ns(w2)*ns(w2*vec2(2.3, 1.7) + 4.); off += vec2(-out_.y, out_.x)*(str - .25)*.0045*(1. - wiped)*st.x*(1. - m); vec2 dw = v - (ob > oa ? wb.xy : wa.xy); float rr = length(dw); off += normalize(dw)*(ns(vec2(rr*420., atan(dw.y, dw.x)*3.)) - .5)*.010*film + (vec2(ns(v*vec2(300., 20.)), ns(v*vec2(40., 200.) + 7.)) - .5)*.006*film;
  float cr = 0.; if (st.w > .01) { vec4 c = texture(crack, plate(v)); vec2 g = vec2(texture(crack, plate(v) + vec2(.0012, 0.)).r - c.r, texture(crack, plate(v) + vec2(0., .0021)).r - c.r); off += g*.035 + (c.ba - .5)*.05*st.w; cr = c.r*st.w; }
  float mist = st.z*(.25 + .9*smoothstep(.25, .95, abs(v.x) + max(0., .10 - v.y)))*mix(1., .55, wiped) + st.x*.05*(1. - wiped); mist *= 1. - m*.8; float lod = mist*3.2 + m*(1.2 + 1.2*rim); vec3 c = seen(v + off, lod)*1.22; if (mist > .03) c = mix(c, (seen(v + vec2(.012, .009), 3.5) + seen(v - vec2(.014, .006), 3.5))*.5 + vec3(.012, .014, .015), clamp(mist*.8, 0., .7)); c *= 1. - rim*mix(.12, .50, top)*smoothstep(.15, .5, thick); c += m*(smoothstep(.24, .0, length(n - vec2(-.38, -.50)))*.34*thick + smoothstep(.55, .95, nl)*(1. - top)*.10)*(vec3(.46, .50, .52)*lamp.x + vec3(.8, .9, 1.)*lamp.y*.6); c = mix(c, vec3(.52, .60, .64)*(.35*lamp.x + lamp.y*.8), cr*.75);
  o = vec4(c, 1.); }`;
'''+s[j:]
# the mirror: the land behind, drawn for it
i=s.index("/* the mirror: what lies behind"); j=s.index("/* the pages: what is printed on them")
s=s[:i]+'''/* the mirror: the land behind the truck, drawn for it, through the back window */
const MIRRF = HEAD + `in vec2 U, Q; out vec4 o; uniform sampler2D pic; uniform vec4 st; void main(){ vec3 c = texture(pic, vec2(Q.x, 1. - Q.y)).rgb*.80; vec2 q = (Q - .5)*2.; vec2 b = abs(q - vec2(.05, -.10))/vec2(.86, .80); float win = 1. - smoothstep(.94, 1.02, pow(pow(b.x, 6.) + pow(b.y, 6.), 1./6.)); float seat = max(smoothstep(.21, .18, length((q - vec2(-.62, 1.02))*vec2(1., .26))), smoothstep(.21, .18, length((q - vec2(.52, 1.02))*vec2(1., .26)))); vec3 in_ = vec3(.020, .018, .016)*(1. + .6*(1. - Q.y)); c = mix(in_, c, win*(1. - seat)); vec2 e = abs(q); float a = smoothstep(1., .985, e.x)*smoothstep(1., .96, e.y); o = vec4(c*(.92 - .22*e.x*e.x) + vec3(.010, .012, .014)*lamp.x, 1.)*a; }`;
'''+s[j:]
rs("lie(P.mirror, MIR, { far: T.far, st: [Math.atan2(Math.sin(st.h - st.az), Math.cos(st.h - st.az)), st.r * .5, st.pitch, st.u / 26] });","lie(P.mirror, MIR, { pic: { t: rear }, st: [0, 0, 0, 0] });")
rs("shade: [PAGEV, SHADEF],","shade: [PAGEV, SHADEF], bead: [BEADV, BEADF], sweep: [SWEEPV, SWEEPF],")
# the blades: how far up they are now and were before
rs("const foot = J.pivots.map(p => pic(...p)); full(P.glass, { land: { t: out }, crack: this.crack(),","const [dropsA, dropsB] = water; full(P.glass, { land: { t: out }, crack: this.crack(), still: dropsA, runs: dropsB,")
rs("{ const q = (now / 1000 - wipe[0]) / wipe[2], x = q < 1 ? smooth(0, 1, q) : q < 2 ? 1 - smooth(0, 1, q - 1) : 0; for (const w of foot) bit([w[0], w[1], .245, -(Math.PI * (.965 - .72 * clamp(x, 0, 1)))]","{ for (const w of foot) bit([w[0], w[1], .245, -bladeAt]")
rs("    const ov = Math.min(SILL,","""    // the water on the glass, and what the blades do to it
    const foot = J.pivots.map(p => pic(...p)), qb = (now / 1000 - wipe[0]) / wipe[2], blade = Math.PI * (.965 - .72 * clamp(qb < 1 ? smooth(0, 1, qb) : qb < 2 ? 1 - smooth(0, 1, qb - 1) : 0, 0, 1)), blades = qb < 2.4 ? foot.map(w => [w, bladeAt, blade]) : []; if (!calm) wet.step(dt, rain, smooth(2, 28, Math.hypot(st.u, st.v)) + (st.air ? .5 : 0), blades, (st.air ? 1.2 : 0) + Math.abs(st.hv || 0) * .2 + (cr ? 2 * Math.exp(-cr.t * 4) : 0)); const water = wet.paint(Math.min(2560, Math.round(R.w * Math.min(2, R.dpr) / view[2] * 2.4 * .85)), rain, calm ? [] : blades); bladeAt = blade;
    const ov = Math.min(SILL,""")
rs("time: calm ? 10 : st.time });\n    gl.disable(gl.DEPTH_TEST);","time: calm ? 10 : st.time }); if (!rear || rearW !== mw_ || ++rearN % (R.fine < .7 ? 9 : 3) === 0) { rearW = mw_; rear = land.draw([-.36, .37, .72, .222], mw_, Math.round(mw_ * .31), FO, -.012, { rain, wreck: !!SW_.wreck, ms: 2, tufts: 0, time: calm ? 10 : st.time, back: true }); }\n    gl.disable(gl.DEPTH_TEST);")
rs("const out = land.draw(at,","const mw_ = Math.max(96, Math.round((MIR_W * px * dp) * 1.25)); const out = land.draw(at,")
rs("const rain_ = () =>","const MIR_W = .27, rain_ = () =>")
rs("mapFor = '', nextBolt = 5,","mapFor = '', nextBolt = 5, wet = null, bladeAt = Math.PI * .965, rear = null, rearW = 0, rearN = 0,")
rs("st.events.length = 0; for (const t of land.things())","wet = Wet(P); for (let i = 0; i < 110; i++) wet.step(1 / 22, .55, .9, [], 0); st.events.length = 0; for (const t of land.things())")
rs("if (land) land.gone(); land = null;","if (land) land.gone(); land = null; if (wet) wet.gone(); wet = null; rear = null; rearW = 0;")
# words by the knobs stand over them
rs("g.font = F_(w * .105); g.textAlign = 'center'; g.fillStyle = hv ? '#ffb45a' : '#c9bfae'; g.fillText(i ? 'TUNE' : 'VOLUME', 0, w * .455);","g.font = F_(w * .088); g.textAlign = 'center'; g.fillStyle = hv ? '#ffb45a' : '#c9bfae'; g.fillText(i ? 'TUNE' : 'VOLUME', 0, -w * .345);")
# ---- the land
rw("let out = null; const dropOut = () => { if (!out) return;","let out = null; const outs = [null, null], dropOut = k => { out = outs[k]; if (!out) return;"); rw("gl.deleteFramebuffer(out.m); out = null; };","gl.deleteFramebuffer(out.m); outs[k] = out = null; };")
rw("function size(w, h, ms) { if (out && out.w === w && out.h === h && out.ms === ms) return; dropOut(); out = {","let mapAt0 = [0, 0, MW]; function size(w, h, ms, k) { out = outs[k]; if (out && out.w === w && out.h === h && out.ms === ms) return; dropOut(k); out = outs[k] = {")
rw("const gone = () => { dropOut();","const gone = () => { dropOut(0); dropOut(1);")
rw("size(w, h, o.ms || 4); const ch","size(w, h, o.ms || 4, o.back ? 1 : 0); const ch")
rw("pt = st.pitch - tilt,","pt = (o.back ? -st.pitch : st.pitch) - tilt, fw = o.back ? -1 : 1,")
rw("let f = [sh * cp, ch * cp, sp], r0 = [ch, -sh, 0], u0 = [-sh * sp, -ch * sp, cp];","let f = [sh * cp * fw, ch * cp * fw, sp], r0 = [ch, -sh, 0], u0 = [-sh * sp * fw, -ch * sp * fw, cp];")
rw("const live = k => kinds[k]; for","if (!o.back) { const live = k => kinds[k]; for"); rw("gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(k.list), gl.DYNAMIC_DRAW); }\n    const all","gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(k.list), gl.DYNAMIC_DRAW); } }\n    const all")
rw("    gl.bindFramebuffer(gl.FRAMEBUFFER, shd.f); gl.viewport(0, 0, SS, SS);","    base.mapAt = mapAt0; if (!o.back) { gl.bindFramebuffer(gl.FRAMEBUFFER, shd.f); gl.viewport(0, 0, SS, SS);")
rw("mx = Math.round((st.x + sh * 380) / mt) * mt, my = Math.round((st.y + ch * 380) / mt) * mt; base.mapAt = [mx, my, MW];","mx = Math.round((st.x + sh * 330) / mt) * mt, my = Math.round((st.y + ch * 330) / mt) * mt; base.mapAt = mapAt0 = [mx, my, MW];")
rw("gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true); }\n    gl.bindFramebuffer(gl.FRAMEBUFFER, out.m)","gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.colorMask(true, true, true, true); } }\n    gl.bindFramebuffer(gl.FRAMEBUFFER, out.m)")
rw("if ((o.rain ?? .5) > .02 &&","if (!o.back && (o.rain ?? .5) > .02 &&")
rw("cnt: [o.wreck","cnt: [o.back ? 0 : o.wreck") if 0 else None
# ---- no headlights behind; the storm's body is known to all
rh("if (sky2.z < .02 || cam.z > 12.) return vec3(0.);","if (sky2.z < .02 || cam.z > 12. || determinant(M) < 0.) return vec3(0.);")
a="vec2 axis(float z){"; i=h.index(a); j=h.index("\nfloat way(",i); ax=h[i:j]; h=h[:i]+h[j+1:]
rh("const FULLV = LAND","const FULLV = LAND",1)
k=h.index("`;\nconst FULLV"); h=h[:k]+ax+"\n/* the storm in a wet road */\nvec4 stormIn(vec3 p, vec3 d){ vec2 e = d.xy; float l = max(length(e), 1e-3); e /= l; float tc = dot(tw.xy - p.xy, e); if (tc < 1.) return vec4(0.); float z = d.z/l*tc; if (z > tw.w*1.1) return vec4(0.); vec2 v = p.xy + e*tc - axis(z); float s = dot(v, vec2(e.y, -e.x)), R = girth(z)*.86, a = smoothstep(1.08, .70, abs(s)/R); float li = clamp(dot(normalize(vec2(e.y, -e.x)*s/R - e*sqrt(max(0., 1. - s*s/(R*R)))), normalize(sun.xy))*.5 + .5, 0., 1.); vec3 c = mix(vec3(.038, .048, .058), vec3(.70, .54, .40)*(1. - .74*sky2.z), li*li*.8)*mix(vec3(.90, .78, .64), vec3(1.), smoothstep(0., .4, z/tw.w)); return vec4(fogged(c, d, tc*.8), 1.)*a; }\n"+h[k:]
# ---- the wet road: a thin sheen on the stone, flat water in the ruts and hollows, rings where drops fall
i=h.index("wetR = a*(.25 + .75*rain)"); j=h.index("n = normalize(vec3((rn.xy - .5)*.10",i); h=h[:i]+"wetR = a*(.35 + .65*rain); pud = a*smoothstep(.505, .56, texture(nz, P*.028).r*.55 + r2.r*.30 + .15*wh + .10*rain - .045*smoothstep(1.2, 0., al)); grain = rn.xy - .5; "+h[j:]
rh("float wetR = 0.;","float wetR = 0., pud = 0.; vec2 grain = vec2(0.);")
i=h.index("  if (wetR > .01) { vec3 rd"); j=h.index("  o = vec4(fogged(c, d, t), t); gl_FragDepth",i)
h=h[:i]+'''  if (wetR > .01) { vec2 dn = d.xy/max(length(d.xy), 1e-3), rg_ = vec2(0.); if (t < 34. && rain > .05) for (int k = 0; k < 2; k++) { vec2 q = P*(k == 0 ? 3.1 : 4.7), i = floor(q), f = fract(q) - .5; float ph = fract(time*1.5 + h1(i + float(k)*9.)); if (h1(i + floor(time*1.5 + h1(i + float(k)*9.)) + 3.) > rain*.8) continue; f -= (vec2(h1(i + 5.), h1(i + 6.)) - .5)*.5; float r = length(f), x = (r - ph*.42)*34.; rg_ += f/max(r, .01)*sin(x)*exp(-x*x*.25)*(1. - ph)*.13; } rg_ *= smoothstep(34., 12., t);
    float fr = .02 + .98*pow(1. - max(-d.z, 0.), 5.); float fa = smoothstep(4., 60., t); vec3 nw = normalize(vec3(grain*mix(.060, .012, fa)*(1. - pud) + rg_*mix(.25, 1., pud), 1.)); vec3 rd = reflect(d, nw); rd.z = abs(rd.z); float ro = mix(3.8, 1.2, pud); vec3 sk = (skyAt(rd, ro) + skyAt(normalize(rd + vec3(0., 0., mix(.16, .015, pud))), ro))*.5*dim(); vec4 fu = stormIn(vec3(P, 0.), normalize(rd + vec3(0., 0., .012))); sk = mix(sk, fu.rgb/max(fu.a, .01), fu.a*mix(.75, 1., pud)); float tree = smoothstep(.016, .004, rd.z)*.5; sk *= 1. - tree; c = mix(c, c*.55, pud); c += sk*fr*mix(wetR*.42, .96*wetR, pud)*mix(.7, 1., L_) + vec3(.66, .78, 1.)*fl.w*fr*wetR*.5; }
'''+h[j:]
open('src.js','w').write(s); open('world.js','w').write(w); open('shaders.js','w').write(h)
