O=open('/home/user/lab/ds/old/deepsea.js').read()
def cut(a,b,o=O): i=o.index(a); return o[i:o.index(b,i)]
src=open('/home/user/lab/mw/src.js').read()
D=open('/home/user/lab/ds2/src.js').read()
gl=cut("const mk = ","let P = null").replace("deepsea","meadow").replace("the sea's pictures","the meadow's pictures")
parts={'consts':cut("const W = R.W","const XL ="),'gl':gl,
 'set':cut("function set(pr, o)","/* ---------- printed letters"),'sign':cut("const SIGN = {","/* ---------- the bronze plates"),
 'quadm':cut("  async open()","    const F3 ="),
 'type':'const '+cut("mez = document.createElement","/** a stone's four corners",D),
 'end':cut("    gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.depthMask(true)","  /** everything that is cut")}
parts['set']=parts['set'].replace("co: new Float32Array(co.flat())","co: new Float32Array(co.flat())")
for k,v in parts.items():
    t='//@'+k+'\n'; assert src.count(t)==1,k; src=src.replace(t,v if v.endswith('\n') else v+'\n')
open('/home/claude/loudbox/rooms/meadow.js','w').write(src)
