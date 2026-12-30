
import sys,numpy as np
from PIL import Image,ImageFilter
n,far,den=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]);im=np.array(Image.open(n+'.jpg').convert('RGB'),'f4')/255;h,w=im.shape[:2]
import struct
z=Image.open(n+'-z.png');a=np.array(z);print(a.dtype,a.shape,a.max());d=a[...,0].astype('f4')/(65535 if a.dtype==np.uint16 else 255)*6000;al=a[...,3].astype('f4')/a[...,3].max();d=np.where(al>.5,d,6000);
xx=np.linspace(0,1,w)[None,:,None];air=np.array((.17,.20,.33))*(xx)+np.array((.50,.30,.26))*(1-xx)
k=np.clip(1-np.exp(-np.maximum(0,d-far)*den),0,.80)[...,None]*(al[...,None]>.5);lin=im**2.2
out=lin*(1-k)+(air**2.2)*k
def blur(x,r):return np.stack([np.array(Image.fromarray((np.clip(x[...,i]*2,0,1)*255).astype('u1')).filter(ImageFilter.GaussianBlur(r)),'f4')/510 for i in range(3)],2)
hot=np.maximum(0,lin-.55).astype('f4');s=w/1000;out=out+blur(hot,3*s)*.35+blur(hot,12*s)*.30+blur(hot,40*s)*.14
out=np.clip(out,0,None)**(1/2.2);out=out+np.random.default_rng(1).normal(0,.008,out.shape[:2])[...,None];Image.fromarray((np.clip(out,0,1)*255).astype('u1')).save(n+'-p.jpg',quality=93)
