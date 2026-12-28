import sys,numpy as np; sys.path.insert(0,'/home/user/lab/fg'); from see import rd,tone
from PIL import Image
a=rd('r/cab-p.exr'); H,W=a.shape[:2]; K,HZ=.80,.33
sky=np.fromfile('../st/r/skyhi.f32',np.float32).reshape(2904,5200,4)[::4,::4,:3]; g=rd('../st/r/ground-p.exr'); 
yy,xx=np.mgrid[0:H,0:W]; u=xx/W*2.4-1.2; v=yy/H*1.34-.17; U=np.clip(u/K,-1.19,1.19); V_=np.clip((v-HZ)/K+.66,-.169,1.169)
def smp(p): h,w=p.shape[:2]; return p[np.clip(((V_+.17)/1.34*h).astype(int),0,h-1),np.clip(((U+1.2)/2.4*w).astype(int),0,w-1)]
b=smp(sky); q=smp(g); b=b*(1-q[...,3:])+q[...,:3]; c=b*.8*(1-a[...,3:])+a[...,:3]; Image.fromarray(tone(c,float(sys.argv[1]) if len(sys.argv)>1 else 1.3)).save('r/comp.jpg',quality=92); im=Image.open('r/comp.jpg'); im.crop((int(W*(1.2-.889)/2.4),int(H*.17/1.34),int(W*(1.2+.889)/2.4),int(H*1.17/1.34))).save('r/comp169.jpg',quality=92)
