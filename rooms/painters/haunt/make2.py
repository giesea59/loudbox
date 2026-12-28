O=open('/home/user/lab/ds/old/deepsea.js').read()
def cut(a,b,o=O): i=o.index(a); return o[i:o.index(b,i)]
src=open('/home/user/lab/hh/src.js').read()
D=open('/home/user/lab/ds2/src.js').read()
gl=cut("const mk = ","let P = null").replace("deepsea","haunt").replace("the sea's pictures","the house's pictures")
gl=gl.replace("im.src = R.HERE + 'rooms/haunt-' + name + '.webp'","im.src = R.HERE + (name.includes('/') ? name : 'rooms/haunt-' + name + '.webp')")
assert "name.includes" in gl
gl=gl.replace("else { up(t.t, gl.RGBA8, lv);","else { up(t.t, name.includes('/') ? gl.SRGB8_ALPHA8 : gl.RGBA8, lv);")
parts={'consts':cut("const W = R.W","const XL ="),'head':cut("const HEAD = `","/* cutting: how deep"),'flat':cut("const FLATV","const mk = "),'gl':gl,
 'set':cut("function set(pr, o)","/* ---------- printed letters"),'sign':cut("const SIGN = {","/* ---------- the bronze plates"),
 'quadm':cut("  async open()","    const F3 ="),'raw4':cut("raw4: mk(F3",", sea: mk("),
 'type':cut("mez = document.createElement","/** a stone's four corners",D).join(['const ',''])if 0 else 'const '+cut("mez = document.createElement","/** a stone's four corners",D),
 'end':cut("    gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.depthMask(true)","  /** everything that is cut")}
a=parts['head']; b="vec4 clip(vec3 p){ float d = p.y; vec2 q = vec2(p.x*FO, HV*d - p.z*FO);"; assert b in a
c="V = vec2(p.x*FO/p.y, HV - p.z*FO/p.y);"; assert c in a
parts['head']=a.replace(b,"float dep(vec3 p){ return p.y*${CP.toFixed(6)} - p.z*${SP.toFixed(6)}; } vec4 clip(vec3 p){ float d = dep(p); vec2 q = vec2(p.x*FO, .5*d - (p.y*${SP.toFixed(6)} + p.z*${CP.toFixed(6)})*FO);").replace(c,"{ float d = dep(p); V = vec2(p.x*FO/d, .5 - (p.y*${SP.toFixed(6)} + p.z*${CP.toFixed(6)})*FO/d); }")
for k,v in parts.items():
    t='//@'+k+'\n'; assert src.count(t)==1,k; src=src.replace(t,v if v.endswith('\n') else v+'\n')
open('/home/claude/loudbox/rooms/haunt.js','w').write(src)
