O=open('/home/user/lab/ds/old/deepsea.js').read()
def cut(a,b,o=O): i=o.index(a); return o[i:o.index(b,i)]
src=open('/home/user/lab/as/src.js').read()
D=open('/home/user/lab/ds2/src.js').read()
gl=cut("const mk = ","let P = null").replace("deepsea","airship").replace("the sea's pictures","the ship's pictures")
parts={'consts':cut("const W = R.W","const XL ="),'gl':gl,
 'set':cut("function set(pr, o)","/* ---------- printed letters"),
 'quadm':cut("  async open()","    const F3 ="),
 'type':'const '+cut("mez = document.createElement","/** a stone's four corners",D),
 'end':cut("    gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.depthMask(true)","  /** everything that is cut")}
parts['set']=parts['set'].replace("co: new Float32Array(co.flat())","co: new Float32Array(co.flat())")
for k,v in parts.items():
    t='//@'+k+'\n'; assert src.count(t)==1,k; src=src.replace(t,v if v.endswith('\n') else v+'\n')
import re
src,n=re.subn(r"const mk = \(v, f\) => \{.*","const mk = (v, f) => [v, f];   // (built side by side in open: see R.programs)",src); assert n==1,n
L=src.split('\n'); seen=0; out=[]
for l in L:
    if l.startswith('const lie = '):
        seen+=1
        if seen>1: continue
    out.append(l)
open('/home/claude/loudbox/rooms/airship.js','w').write('\n'.join(out))
