import re
s=open('/home/user/lab/st/make2.py').read(); ns={}
exec(s[:s.index("import re\nsrc,n=")].replace("/home/user/lab/st/src.js","/home/user/lab/cb/src0.js"),ns) if 0 else None
O=open('/home/user/lab/ds/old/deepsea.js').read(); D=open('/home/user/lab/ds2/src.js').read()
def cut(a,b,o=O): i=o.index(a); return o[i:o.index(b,i)]
src=open('src.js').read()
parts={'consts':cut("const W = R.W","const XL ="),'gl':cut("const mk = ","let P = null").replace("deepsea","storm").replace("the sea's pictures","the storm's pictures"),'set':cut("function set(pr, o)","/* ---------- printed letters"),'quadm':cut("  async open()","    const F3 ="),'type':'const '+cut("mez = document.createElement","/** a stone's four corners",D),'end':cut("    gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.depthMask(true)","  /** everything that is cut"),'lands':open('shaders.js').read(),'world':open('world.js').read(),'wet':open('wet.js').read()}
for k,v in parts.items():
    t='//@'+k+'\n'; assert src.count(t)==1,k; src=src.replace(t,v if v.endswith('\n') else v+'\n')
src=re.sub(r"const mk = \(v, f\) => \{.*\n","",src)
L=src.split('\n'); out=[]; seen=0
for l in L:
    if l.startswith('const lie = '):
        seen+=1
        if seen>1: continue
    out.append(l)
open('/home/claude/loudbox/rooms/storm.js','w').write('\n'.join(out)); print(len('\n'.join(out))//1024,'KB')
