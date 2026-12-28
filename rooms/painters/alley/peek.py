import sys; src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D='/home/user/lab/al/out/'; st=exr('static'); h,w=st.shape[:2]; print(h,w)
c=st[int(.28*h):int(.64*h),int(w*(.5-.19/2.4)):int(w*(.5+.19/2.4)),:3]
a=np.hstack([np.clip(c[...,i:i+1]/1.6,0,1).repeat(3,2)**.4 for i in (0,1)]); Image.fromarray((a*255).astype('uint8')).save('out/m.png')
