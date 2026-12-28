import sys,numpy as np
src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D='/home/user/lab/ar/out2/'; a=exr(sys.argv[1]); c=np.clip(a[...,:3]*float(sys.argv[2]),0,None); c=np.clip(c/(1+c*.35),0,1)**(1/2.2); Image.fromarray((c*255).astype('uint8')).resize((1600,int(1600*a.shape[0]/a.shape[1]))).save('/home/user/lab/out/ar.jpg')
