import sys,os,shutil,glob; S='-'+sys.argv[1] if len(sys.argv)>1 else ''; sys.argv=['x','/dev/null.jpg']
src=open('../mw/see.py').read(); exec(src[:src.index("o=None")])
OUT='/home/claude/loudbox/rooms/streamroom'; rg=np.random.default_rng(1)
for n in('room','screen','lamp'):
    a=rd(f'r/{n}{S}.exr')[...,:3]; c=np.clip(a/2,0,1)**.5; m=np.clip(c*255+rg.random(c.shape)*.999,0,255).astype(np.uint8); Image.fromarray(m).save(f'{OUT}-{n}.webp',quality=97,method=6); print(n,m.shape,os.path.getsize(f'{OUT}-{n}.webp')//1024,'KB',np.percentile(a,[50,99,99.9]))
from fontTools.ttLib import TTFont
for f,o,fam in(('vt323','dots','Loudbox Dots'),('jersey-15','jersey','Loudbox Jersey')):
    d=glob.glob(f'font/fontsource-{f}/package/')[0]; t=TTFont(f'font/{f}.ttf'); t.flavor='woff2'; t.save(f'{OUT}-{o}.woff2'); shutil.copy(d+'LICENSE',f'{OUT}-{o}-LICENSE.txt')
    t=TTFont(f'font/{f}.ttf')
    for r in t['name'].names:
        if r.nameID in(1,4,16): r.string=fam
        if r.nameID==6: r.string=fam.replace(' ','')
    t.save(os.path.expanduser('~/.fonts/')+fam.replace(' ','')+'.ttf'); print(o,os.path.getsize(f'{OUT}-{o}.woff2'))
