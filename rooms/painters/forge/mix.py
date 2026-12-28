import sys; from see import *
f,c,b=[rd(f'r/{n}-p.exr')[...,:3] for n in('fire','cold','bar')]; W_=1500; H_=int(W_*f.shape[0]/f.shape[1])
o=f*1.+c*.8+b*np.array([1,.42,.10])*1.2; rs=lambda a,w,h: np.stack([np.asarray(Image.fromarray(a[...,k]).resize((w,h),1)) for k in range(a.shape[2])],-1); o=rs(np.ascontiguousarray(o),W_,H_)
for n,bo in((sys.argv[1],(.10,1.2,.30,1.17)),(sys.argv[2],(-1.0,-.50,.66,1.08))):
    a=rd(f'r/{n}-p.exr'); px=W_/2.4; x0,y0=round((bo[0]+1.2)*px),round((bo[2]+.17)*px); w,h=round((bo[1]-bo[0])*px),round((bo[3]-bo[2])*px); a=rs(np.ascontiguousarray(a),w,h); h=min(h,H_-y0); w=min(w,W_-x0); a=a[:h,:w]; o[y0:y0+h,x0:x0+w]=a[...,:3]+o[y0:y0+h,x0:x0+w]*(1-a[...,3:4])
Image.fromarray(tone(o,1.0)).crop((194,106,1306,732)).save('r/p.jpg',quality=92)
