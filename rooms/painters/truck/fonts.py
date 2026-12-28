from fontTools.ttLib import TTFont; from fontTools.merge import Merger; import shutil,glob,os
OUT='/home/claude/loudbox/rooms/storm'; P='/home/user/lab/st/font/fontsource-overpass-6.0.1/package/'; g=[TTFont(P+f'files/overpass-{k}-600-normal.woff2') for k in('latin','latin-ext')]
for i,x in enumerate(g): x.flavor=None; x.save(f'/tmp/q{i}.ttf')
def name(f,n):
    for r in f['name'].names:
        if r.nameID in(1,3,4,6,16): r.string=n if r.nameID!=6 else n.replace(' ','')
try: m=Merger().merge(['/tmp/q0.ttf','/tmp/q1.ttf'])
except Exception as e: print(e); m=TTFont('/tmp/q0.ttf')
name(m,'Loudbox Atlas'); m.flavor='woff2'; m.save(OUT+'-atlas.woff2'); Q=glob.glob('/home/user/lab/dj/font/fontsource-caveat-brush/**/caveat-brush-latin-400-normal.woff2',recursive=True)[0]; c=TTFont(Q); name(c,'Loudbox Pen'); c.flavor='woff2'; c.save(OUT+'-pen.woff2'); lic=glob.glob('/home/user/lab/dj/font/fontsource-caveat-brush/**/LICENSE',recursive=True)[0]; shutil.copy(lic,OUT+'-pen-LICENSE.txt'); print([ (f,os.path.getsize(f)//1024) for f in glob.glob(OUT+'-*.woff2')])
