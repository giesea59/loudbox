# standing wheat and the grass of the ditch, blade by blade: storm-tufts.webp (upper half wheat, lower half grass; a tuft is 1.5 m broad and .95 / .60 m high)
import numpy as np,math; from PIL import Image,ImageDraw,ImageFilter
OUT='/home/claude/loudbox/rooms/storm-tufts.webp'; W,H,S=1024,512,3; r=np.random.default_rng(4); sheets=[]
def blade(d,x,h,lean,w,cb,ct,ear=None):
    n=14; ps=[]; 
    for i in range(n+1): t=i/n; ps.append((x+lean*h*t*t,h*t-.10*h*abs(lean)*t*t))
    for i in range(n):
        t=(i+.5)/n; c=cb*(1-t)+ct*t; ww=w*(1-t*.72); (x0,y0),(x1,y1)=ps[i],ps[i+1]; d.line([(x0*S,(H-y0)*S),(x1*S,(H-y1)*S)],fill=tuple(int(max(0,min(255,q*255))) for q in c)+(255,),width=max(1,int(ww*S)))
    if ear:
        dx,dy=ps[-1][0]-ps[-3][0],ps[-1][1]-ps[-3][1]; l=math.hypot(dx,dy); dx/=l; dy/=l; X,Y=ps[-1]
        for k in range(ear):
            t=k/ear; droop=.9*t; ux,uy=dx*math.cos(droop*.5)+dy*math.sin(droop*.5)*np.sign(lean or 1),dy*math.cos(droop*.5)-abs(dx)*math.sin(droop*.5); X+=ux*2.6; Y+=uy*2.6; e=(1-abs(t-.4)*1.1)*3.4
            c=ct*(1.05+.35*r.random()); d.ellipse([(X-e*.8)*S,(H-Y-e)*S,(X+e*.8)*S,(H-Y+e)*S],fill=tuple(int(min(255,q*255)) for q in c)+(255,))
            if k%2==0: s=1 if k%4 else -1; d.line([(X*S,(H-Y)*S),((X+ux*15+s*uy*4)*S,(H-Y-uy*15-abs(ux)*2)*S)],fill=tuple(int(min(255,q*255)) for q in c*.95)+(255,),width=2)
for kind in(0,1):
    im=Image.new('RGBA',(W*S,H*S),(0,0,0,0)); d=ImageDraw.Draw(im); N=330 if kind==0 else 460
    for k in range(N):
        z=k/N; g=.40+.60*z; x=r.uniform(50,W-50); m=1-.35*abs(x/W-.5)**2*4
        if kind==0:
            h=H*r.uniform(.66,.86)*m*(.93+.07*z); a=np.array([.40,.34,.15])*g*.55; b=np.array([.86,.66,.36])*g*r.uniform(.8,1.1); blade(d,x,h,r.normal(.05,.10),r.uniform(2.0,3.0),a,b,ear=r.integers(13,19))
            if r.random()<.5: blade(d,x,h*r.uniform(.4,.7),r.normal(0,.5),r.uniform(3,5),a,np.array([.66,.52,.24])*g)
        else:
            h=H*r.uniform(.25,.92)**1.2*m; t=r.random(); a=np.array([.24,.25,.10])*g*.7; b=(np.array([.42,.46,.17])*(1-t)+np.array([.80,.64,.36])*t)*g; blade(d,x,h,r.normal(.06,.30),r.uniform(2.2,4.4),a,b,ear=(r.integers(5,9) if r.random()<.10 else None))
    im=im.resize((W,H),Image.LANCZOS); a=np.asarray(im).astype(float); bl=np.asarray(im.filter(ImageFilter.GaussianBlur(10))).astype(float); bg=bl[...,:3]/np.maximum(bl[...,3:]/255,.03); a[...,:3]=np.where(a[...,3:]>110,a[...,:3],np.clip(bg,0,255)); sheets.append(a)
A=np.concatenate(sheets).clip(0,255).astype(np.uint8); Image.fromarray(A).save(OUT,quality=88,method=6,exact=True); A.tofile('r/t-tufts.raw'); open('r/t-tufts.txt','w').write(f'{W} {2*H}'); p=Image.new('RGB',(W,2*H),(60,70,80)); p.paste(Image.fromarray(A),(0,0),Image.fromarray(A)); p.save('r/tufts.jpg'); import os; print(os.path.getsize(OUT)//1024)
