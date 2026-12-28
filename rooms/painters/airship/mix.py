import sys; from see import *
f=rd('r/s-p.exr')[...,:3]; W=1400; rs=lambda a,w,h: np.stack([np.asarray(Image.fromarray(np.ascontiguousarray(a[...,k])).resize((w,h),1)) for k in range(a.shape[2])],-1); H=int(W*1.34/2.4); o=rs(f,W,H)
def over(a,x0,y0): 
    h,w=a.shape[:2]; h=min(h,H-y0); w=min(w,W-x0); a=a[:h,:w]; o[y0:y0+h,x0:x0+w]=a[...,:3]+o[y0:y0+h,x0:x0+w]*(1-a[...,3:4])
over(rs(rd('r/rail-p.exr'),W,H),0,0); px=W/2.4
for n,b in(('wheel3',(-.96,-.34,.58,1.14)),('lev8',(.28,.84,.58,1.08))): over(rs(rd(f'r/{n}-p.exr'),round((b[1]-b[0])*px),round((b[3]-b[2])*px)),round((b[0]+1.2)*px),round((b[2]+.17)*px))
Image.fromarray(tone(o,.8)).save('r/p.jpg',quality=92)
