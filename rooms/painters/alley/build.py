# arena.js = its own parts + the drawing helpers the pond has too
L=open('/home/user/lab/pd/pond_new.js').read().split('\n')
def ln(a,b): return '\n'.join(L[a-1:b])
helpers=ln(67,69)+'\n'+ln(70,77).replace("one of the garden's pictures","one of the valley's pictures").replace('rooms/pond-','rooms/alley-')+'\n'+ln(78,79)
helpers=helpers.replace("'pond: '","'alley: '")
def r(a,b):
    global helpers
    assert helpers.count(a)==1,(helpers.count(a),a); helpers=helpers.replace(a,b)
r("up = (tex, f, n) => {","up = (tex, f, n, q = 1) => {"); r("gl.texStorage2D(gl.TEXTURE_2D, n, f, t.w, t.h); };","gl.texStorage2D(gl.TEXTURE_2D, n, f, t.w, t.h * q); };")
r("t.h = im.naturalHeight;","t.h = im.naturalHeight / (cut > 1 ? cut : 1);"); r("up(raw, gl.RGBA8, 1);","up(raw, gl.RGBA8, 1, cut > 1 ? cut : 1);"); r("set(P.lay, { raw: { t: raw } });","set(cut > 1 ? P.stack : P.lay, { raw: { t: raw }, n: cut, h: t.h });")
helpers=helpers.replace("/** one of the valley's pictures. cut:","/** one of the alley's pictures. cut: 3 or 4 when its lights (and how solid it is) lie under each other in grey, or true:")
def grab(start):
    i=[k for k,l in enumerate(L) if l.startswith(start)][0]; return L[i]
a=[k for k,l in enumerate(L) if l.startswith('let GL_ = null')][0]; b=[k for k,l in enumerate(L) if l.startswith('const ink = (name')][0]
hand='\n'.join(L[a:b+1]); hand=hand.replace('(brush ? .06 : .15)','(brush ? .06 : .02)'); setf=grab('function set(pr, o)')
setf=setf.replace('gl.FLOAT_VEC4) gl.uniform4fv(u.at, v);','gl.FLOAT_VEC4) gl.uniform4fv(u.at, v);')
src=open('/home/user/lab/al/alley_src.js').read().replace('//@helpers',helpers).replace('//@type',open('/home/user/lab/common/type.js').read().strip()).replace('//@hand',hand).replace('//@set',setf)
open('/home/claude/loudbox/rooms/alley.js','w').write(src)
