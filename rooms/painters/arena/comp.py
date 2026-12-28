import numpy as np
src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D='/home/user/lab/ar/out/'
def up(a,w,h): 
    return np.stack([np.asarray(Image.fromarray(a[...,i].astype(np.float32)).resize((w,h),1)) for i in range(a.shape[2])],-1)
out=None
B,S_,F_=np.array([.35,.55,1.5]),np.array([1.5,.25,.9]),np.array([.55,.45,.38])
for n in ['bg']+[f'row{i}' for i in range(8,-1,-1)]+['st']:
    l=exp=exr(D+n+'.exr'); c=up(exr(D+'col_'+n+'.exr'),l.shape[1],l.shape[0]); a=l[...,3:4]; ca=np.maximum(c[...,3:4],.02)
    lit=(l[...,:1]*B+l[...,2:3]*S_+l[...,1:2]*F_)/.55; r=np.concatenate([lit*c[...,:3]/ca,a],-1)
    out=r if out is None else r+out*(1-a)
c=np.clip(out[...,:3]*3.0,0,None); c=np.clip(c/(1+c*.35),0,1)**(1/2.2); im=Image.fromarray((c*255).astype('uint8')); im.save('/home/user/lab/out/arfull.png'); im.resize((1600,667),1).save('/home/user/lab/out/ar.jpg',quality=92); im.crop((500,350,1700,1067)).save('/home/user/lab/out/arc.jpg',quality=92)
