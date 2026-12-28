import sys,os,shutil; from see import *; from scipy.ndimage import gaussian_filter as G
OUT='/home/claude/loudbox/rooms/dojo'; rg=np.random.default_rng(1)
def save(n,x,q): 
    m=(np.clip(x,0,1)*255+rg.random(x.shape)*.999).astype(np.uint8) if x.shape[-1]==3 else (np.clip(x,0,1)*255+.5).astype(np.uint8); Image.fromarray(m).save(f'{OUT}-{n}.webp',quality=q,method=6,alpha_quality=90,exact=False); print(n,m.shape,os.path.getsize(f'{OUT}-{n}.webp')//1024,'KB')
def flat(a):
    al=np.clip(a[...,3:4],0,1); c=a[...,:3]/np.maximum(al,.02); f=np.stack([G(a[...,k],4) for k in range(3)],-1)/np.maximum(G(al[...,0],4),.01)[...,None]; c=np.where(al>.06,c,f); return np.concatenate([np.clip(c/1.6,0,1)**.5,al],-1)
p=lambda n: f'r/{n}.exr'
D=sys.argv[1:] or ['day','night','mask']
for n,s in(('day',4.),('night',1.2)):
    src=n if n in D else {'day':'d1','night':'n1'}[n]; a=rd(p(src))[...,:3]; save(n,np.clip(a/s,0,1)**.5,90)
if os.path.exists(p('mask')): save('paper',np.repeat(np.clip(rd(p('mask'))[...,:1],0,1),3,2),80)
for n,e in(('blade','b1'),('bladenight','b2')): save(n,flat(np.maximum(rd(p(e)),0)),90)
for n,o in(('east-sea-dokdo','brush'),('yuji-syuku','book'),('caveat-brush','marks')): shutil.copy(f'font/fontsource-{n}/package/files/{n}-latin-400-normal.woff2',f'{OUT}-{o}.woff2')
[shutil.copy(f'font/fontsource-{n}/package/LICENSE',OUT+f'-{o}-LICENSE.txt') for n,o in(('east-sea-dokdo','brush'),('yuji-syuku','book'),('caveat-brush','marks'))]
