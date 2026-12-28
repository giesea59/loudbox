import sys; src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
st=exr('static') if 0 else None
D='/home/user/lab/al/out/'; st=exr('static'); h,w=st.shape[:2]
x0=int(w*(.5-.19/2.4)); y0=int(.28*h); g=st[y0:,x0:,1]
for n,(x,y) in dict(wall=(180,60),wall2=(180,400),sign=(400,60),sign2=(300,280),sign3=(60,180),side=(520,450)).items(): print(n,g[y,x])
