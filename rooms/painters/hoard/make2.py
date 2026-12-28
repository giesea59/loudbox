O=open('/home/user/lab/ds/old/deepsea.js').read()
def cut(a,b,o=O): i=o.index(a); return o[i:o.index(b,i)]
src=open('/home/user/lab/dh/src.js').read()
D=open('/home/user/lab/ds2/src.js').read()
gl=cut("const mk = ","let P = null").replace("deepsea","hoard").replace("the sea's pictures","the hoard's pictures")
gl=gl.replace("im.src = R.HERE + 'rooms/hoard-' + name + '.webp'","im.src = R.HERE + (name.includes('/') ? name : 'rooms/hoard-' + name + '.webp')")
assert "name.includes" in gl
gl=gl.replace("else { up(t.t, gl.RGBA8, lv);","else { up(t.t, name.includes('/') ? gl.SRGB8_ALPHA8 : gl.RGBA8, lv);")
parts={'consts':cut("const W = R.W","const XL ="),'head':cut("const HEAD = `","/* cutting: how deep"),'flat':cut("const FLATV","const mk = "),'gl':gl,
 'set':cut("function set(pr, o)","/* ---------- printed letters"),'sign':cut("const SIGN = {","/* ---------- the bronze plates"),
 'quadm':cut("  async open()","    const F3 ="),'raw4':cut("raw4: mk(F3",", sea: mk("),
 'type':cut("mez = document.createElement","/** a stone's four corners",D).join(['const ',''])if 0 else 'const '+cut("mez = document.createElement","/** a stone's four corners",D),
 'end':cut("    gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.depthMask(true)","  /** everything that is cut")}
for k in('head','flat'): del parts[k]
for k,v in parts.items():
    t='//@'+k+'\n'; assert src.count(t)==1,k; src=src.replace(t,v if v.endswith('\n') else v+'\n')
open('/home/claude/loudbox/rooms/hoard.js','w').write(src)
