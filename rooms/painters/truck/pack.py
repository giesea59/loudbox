# the cab's pictures for the page
import sys,os,json; sys.path.insert(0,'/home/user/lab/fg'); from see import *
OUT='/home/claude/loudbox/rooms/storm'; rg=np.random.default_rng(1); best=lambda n: next(q for q in(f'f2/{n}.exr',f'r/{n}-n.exr',f'r/{n}-p.exr') if os.path.exists(q))
def cut(a,s=4): al=np.clip(a[...,3:4],0,1); return np.concatenate([np.clip(a[...,:3]/s/np.maximum(al,.004),0,1)**.5*(al>.004),al],-1)
def put(n,c,q): m=np.clip(c*255+rg.random(c.shape)*np.array([1,1,1,0])*.999+np.array([0,0,0,.5]),0,255).astype(np.uint8); m[...,:3]*=(m[...,3:]>0); Image.fromarray(m).save(f'{OUT}-{n}.webp',quality=q,method=6,alpha_quality=95); print(n,m.shape,os.path.getsize(f'{OUT}-{n}.webp')//1024,'KB')
def rs(a,w,h): return np.stack([np.asarray(Image.fromarray(np.ascontiguousarray(a[...,k])).resize((w,h),Image.LANCZOS)) for k in range(4)],-1)
a=rd(best('bare')); put('cab',cut(a),90); f=rd(best('bareflash')); put('cabflash',cut(rs(f,1200,round(1200*f.shape[0]/f.shape[1]))),80)
A=np.zeros((1024,1024,4),np.float32); W_,H_=1024,1024; cell=lambda x,y,w,h:[round(v,5) for v in(x/W_,y/H_,w/W_,h/H_)]; C={}
def lay(n,p,x,y,w,h): A[y:y+h,x:x+w]=np.maximum(rs(p,w-4,h-4) if 0 else np.pad(rs(p,w-4,h-4),((2,2),(2,2),(0,0))),0); C[n]=cell(x+2,y+2,w-4,h-4)
lay('wheel',rd(best('wheel')),0,0,512,512); lay('die0',rd(best('die0')),512,0,256,256); lay('die1',rd(best('die1')),768,0,256,256); lay('lever',rd(best('lever')),768,256,128,256); lay('wiper',rd(best('wiper')),0,512,1024,128)
h=rd(best('head')); H,W=h.shape[:2]; ys,xs=np.where(h[...,3]>.02); print('head',xs.min(),xs.max(),ys.min(),ys.max(),W,H); cx,cy=(xs.min()+xs.max())/2,(ys.min()+ys.max())/2; s=int(max(np.ptp(xs),np.ptp(ys))/2*1.12)+2; cx,cy=int(cx),int(cy); lay('head',h[cy-s:cy+s,cx-s:cx+s],512,256,256,256); C['headBox']=[round(cx/W*2.4-1.2,5),round(cy/H*1.34-.17,5),round(s/W*2.4*1.0,5),round(s/W*2.4*1.0,5)]
yy,xx=np.mgrid[-1:1:124j,-1:1:124j]; bl=np.zeros((124,124,4),np.float32); bl[...,3]=np.clip(1-np.hypot(xx,yy),0,1)**1.3*.62; A[258:382,898:1022]=bl; C['blob']=cell(898,258,124,124); BX={}
for n,x in(('cup',0),('toy',256),('shot',512),('shades',768)):
    q=rd(best(n)); H,W=q.shape[:2]; ys,xs=np.where(q[...,3]>.01); x0,x1,y0,y1=xs.min()-3,xs.max()+4,ys.min()-3,ys.max()+4; cw,ch=x1-x0,y1-y0; k=min(248/cw,376/ch); sw,sh=int(cw*k),int(ch*k); A[644:644+sh,x+4:x+4+sw]=np.maximum(rs(q[y0:y1,x0:x1],sw,sh),0); C[n]=cell(x+4,644,sw,sh); BX[n]=[round((x0+x1)/2/W*2.4-1.2,5),round((y0+y1)/2/H*1.34-.17,5),round(cw/2/W*2.4,5),round(ch/2/H*1.34,5)]
print(BX); q=rd(best('hood')); H,W=q.shape[:2]; a_,b_=(.36+.17)/1.34*H,(.60+.17)/1.34*H; put('hood',cut(rs(q[round(a_):round(b_)],1600,160)),86)
put('bits',cut(A),92); K=json.load(open('r/cab.json')); K['boxes']=BX; J=dict(cab=K,cells=C,things=json.load(open('a/things.json'))); json.dump(J,open(OUT+'.json','w'),separators=(',',':')); print(os.path.getsize(OUT+'.json')//1024,'KB json')
