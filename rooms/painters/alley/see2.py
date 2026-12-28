import sys; src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D=sys.argv[1]; a=exr(sys.argv[2]); c=np.clip(a[...,:3]*float(sys.argv[3]),0,None); c=np.clip(c/(1+c*.35),0,1)**(1/2.2); im=Image.fromarray((c*255).astype('uint8')); w,h=im.size
if len(sys.argv)>4: x0,y0,x1,y1=[float(k) for k in sys.argv[4].split(',')]; im=im.crop((int(x0*w),int(y0*h),int(x1*w),int(y1*h))); im=im.resize((1400,int(1400*im.size[1]/im.size[0])),3)
im.save('/home/user/lab/out/m.jpg',quality=92)
