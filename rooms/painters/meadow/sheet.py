import sys; sys.argv=['x','/dev/null.jpg']
src=open('see.py').read(); exec(src[:src.index("o=None")])
import glob,os
def tone(o,bg=(.14,.13,.08)):
    c=o[...,:3]+np.array(bg)*(1-o[...,3:4]); x=np.maximum(c,0); x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); return (np.clip(x,0,1)**(1/2.2)*255).astype(np.uint8)
O=Image.new('RGB',(1500,900)); x=y=mh=0
for n in ['label','wheel','daisy','bug','stem']:
    p='r/p_%s.exr'%n
    if not os.path.exists(p): continue
    im=Image.fromarray(tone(rd(p))); im.thumbnail((560,440) if n!='stem' else (300,880))
    if x+im.width>1500: x=0; y+=mh; mh=0
    O.paste(im,(x,y)); x+=im.width; mh=max(mh,im.height if n!='stem' else 0)
O.save('r/sheet.jpg',quality=92)
