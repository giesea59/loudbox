import re
O=open('/home/user/lab/ds/old/deepsea.js').read(); D=open('/home/user/lab/ds2/src.js').read(); G=open('/home/claude/loudbox/rooms/storm.js').read()
def cut(a,b,o=O): i=o.index(a); return o[i:o.index(b,i)]
src=open('src.js').read(); src0=G
gl=cut("const params = ","const LAY = ",G).replace('rooms/storm-','rooms/forge-').replace("the storm's pictures","the forge's pictures").replace('function Picture(w, h) {','function Picture(w, h, mask) {').replace('lv, gl.SRGB8_ALPHA8, w, h)','lv, mask ? gl.RGBA8 : gl.SRGB8_ALPHA8, w, h)',1)
i=gl.index("      if (cut) { const raw"); j=gl.index("      else { up(t.t, gl.RGBA8",i); gl=gl[:i]+gl[j:].replace("      else { up(","      { up(",1); gl=gl.replace("function load(name, cut)","function load(name)").replace("(cut > 1 ? 4 : 1)","1").replace("im.naturalHeight / 1","im.naturalHeight"); gl=re.sub(r"/\*\* one of the forge's pictures.*\*/","/** one of the forge's pictures */",gl)
st=cut("function set(pr, o)","\n",D if 0 else src0).replace("else if (u.type === gl.FLOAT_VEC4)","else if (u.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(u.at, false, v); else if (u.type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(u.at, false, v); else if (u.type === gl.FLOAT_VEC4)")
parts={'consts':cut("const W = R.W","const XL ="),'gl':gl,'set':st,'quadm':cut("  async open()","    const F3 ="),'type':'const '+cut("mez = document.createElement","/** a stone's four corners",D),'end':cut("    gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.depthMask(true)","  /** everything that is cut"),'programs':open('shaders.js').read(),'frame':open('frame.js').read()}
for k,v in parts.items():
    t='//@'+k+'\n'; assert src.count(t)==1,k; src=src.replace(t,v if v.endswith('\n') else v+'\n')
src=src.replace('\nlet U_ = {};\n','\n'); src=re.sub(r"const mk = \(v, f\) => \{.*\n","",src)
L=src.split('\n'); out=[]; seen=0
for l in L:
    if l.startswith('const lie = '):
        seen+=1
        if seen>1: continue
    out.append(l)
open('/home/claude/loudbox/rooms/forge.js','w').write('\n'.join(out)); print(len('\n'.join(out))//1024,'KB')
if __name__=='__main__': print(gl[-900:]); print(st[:300]); print(parts['type'][:300]); print(parts['consts'])
