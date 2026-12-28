# northern.js = its own parts + the drawing helpers the pond has too
L=open('/home/user/lab/pd/pond_new.js').read().split('\n')
def ln(a,b): return '\n'.join(L[a-1:b])
helpers=ln(67,69)+'\n'+ln(70,77).replace("one of the garden's pictures","one of the valley's pictures").replace('rooms/pond-','rooms/northern-')+'\n'+ln(78,79)
helpers=helpers.replace("'pond: '","'northern: '")
def grab(start):
    i=[k for k,l in enumerate(L) if l.startswith(start)][0]; return L[i]
a=[k for k,l in enumerate(L) if l.startswith('let GL_ = null')][0]; b=[k for k,l in enumerate(L) if l.startswith('const ink = (name')][0]
hand='\n'.join(L[a:b+1]); hand=hand.replace('(brush ? .06 : .15)','(brush ? .06 : .02)'); setf=grab('function set(pr, o)')
src=open('/home/user/lab/nl/northern_src.js').read().replace('//@helpers',helpers).replace('//@type',open('/home/user/lab/common/type.js').read().strip()).replace('//@hand',hand).replace('//@set',setf)
open('/home/claude/loudbox/rooms/northern.js','w').write(src)
