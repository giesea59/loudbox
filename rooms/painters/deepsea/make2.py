O=open('/home/user/lab/ds/old/deepsea.js').read()
def cut(a,b,o=O): i=o.index(a); return o[i:o.index(b,i)]
src=open('/home/user/lab/ds2/src.js').read()
parts={'consts':cut("const W = R.W","const XL ="),
 'head':cut("const HEAD = `","/* cutting: how deep"),
 'flat':cut("const FLATV","const mk = "),
 'gl':cut("const mk = ","let P = null").replace("cut > 1 ? 4 : 1);","cut > 1 ? cut > 5 ? 3 : 4 : 1);").replace("up(raw, gl.RGBA8, 1, cut > 1 ? 4 : 1)","up(raw, gl.RGBA8, 1, cut > 1 ? cut > 5 ? 3 : 4 : 1)").replace("cut > 4 ? P.raw4 : P.lay","cut > 5 ? P.raw3 : cut > 4 ? P.raw4 : P.lay"),
 'set':cut("function set(pr, o)","/* ---------- printed letters"),
 'sign':cut("const SIGN = {","/* ---------- the bronze plates"),
 'quadm':cut("  async open()","    const F3 ="),
 'raw4':cut("raw4: mk(F3",", sea: mk("),
 'lay':cut("  lay(n) {","  step(k, key)"),
 'end':cut("    gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.depthMask(true)","  /** everything that is cut")}
parts['end']='    return this.show(); },\n  /** the picture as it stands, for the window */\n  show() {\n'+parts['end']
for k,v in parts.items():
    t='//@'+k+'\n'; assert src.count(t)==1,k; src=src.replace(t,v if v.endswith('\n') else v+'\n')
open('/home/claude/loudbox/rooms/deepsea.js','w').write(src)
