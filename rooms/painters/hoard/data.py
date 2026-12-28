# hoard.json: where everything lies. data.py pile.npz
import bpy,json,sys,base64
import numpy as np
exec(open('/home/user/lab/dh/place.py').read())
P=np.load(sys.argv[1])['P']; q=P[:,3:7]; q/=np.linalg.norm(q,axis=1,keepdims=True)
d=P[:,1]*CPH-P[:,2]*SPH; V=.5-(P[:,1]*SPH+P[:,2]*CPH)*FO/d; U=P[:,0]*FO/d; H=np.array([Hz(x,y) for x,y in P[:,:2]]); k=(abs(U)<1.28)&(V<1.12)&(P[:,2]>H-.075)&(P[:,2]<H+.075); P=P[k]; d=d[k]

# nothing lies over the writing: what the look at a coin's middle meets behind it must not be a face with something on it
def rot(q): w,x,y,z=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
FX=[(np.array(p),rot(q),R,h) for p,q,R,h,g in fixed()]
def covers(p,r,nc=None):
    for c,M,R,h in FX:
        n=M[:,2]; w=p-c; s_=w@n; rx,ry=abs(w@M[:,0]),abs(w@M[:,1])
        if nc is not None and (rx<R[0]/2+r*.3 and ry<R[1]/2+r*.3 if isinstance(R,tuple) else math.hypot(rx,ry)<R*.99) and s_>-(r*float(np.linalg.norm(np.cross(nc,n)))+h/2+.004): return True
        t=(c@n)/(p@n); e=p*t-c
        if t<1.0-1e-3*0 and t<.997-.0: continue   # it lies behind
        x,y=e@M[:,0],e@M[:,1]
        if isinstance(R,tuple):
            if abs(x)<R[0]/2+r*.5 and abs(y)<R[1]/2+r*.35: return True
        elif math.hypot(x,y)<(R*.985+r*.12 if R>.1 else R+r*.55): return True
    return False
up=lambda q:np.array([2*(q[0]*q[2]+q[1]*q[3]),2*(q[1]*q[2]-q[0]*q[3]),1-2*(q[0]**2+q[1]**2)])
P=P[[not covers(p[:3].astype(float),p[7],up(p[3:7])) for p in P]]; print(len(P),'after clearing the faces')
# where the ground would show, more coins lie
rg=np.random.default_rng(2); GC=.0125; gi=lambda x,y:(int((x+2)/GC),int((y-.4)/GC)); TOP=np.full((320,128),-9.)
def put(p,n,r):
    m=int(r/GC)+1; a,b=gi(p[0],p[1])
    for i in range(-m,m+1):
        for j in range(-m,m+1):
            if (i*i+j*j)*GC*GC<=r*r and 0<=a+i<320 and 0<=b+j<128: TOP[a+i,b+j]=max(TOP[a+i,b+j],p[2]-(n[0]*i+n[1]*j)*GC/max(.35,abs(n[2]))*np.sign(n[2])+.003)
for p in P: put(p[:3],up(p[3:7]),p[7])
from mathutils import Quaternion,Vector
new=[]
for lay in(.045,.034,.024,.016,.010):
    for _ in range(5200):
        x=rg.uniform(-1.9,1.9); y=.52+1.05*rg.random(); a,b=gi(x,y); r=float(rg.choice([.0225,.026,.0295])); w=TOP[max(0,a-1):a+2,max(0,b-1):b+2]; t=float(w.mean()) if (w>-5).all() else -9
        if t>Hz(x,y)-lay: continue
        d_=y*CPH-Hz(x,y)*SPH
        if abs(x*FO/d_)>1.27: continue
        z=max(float(w.max()),Hz(x,y)-lay-.012)+.003
        if z>Hz(x,y)+.006: continue
        n=Vector((rg.normal(0,.20),-math.sin(SL)+rg.normal(0,.20),math.cos(SL)))
        if rg.random()<.5: n=-n
        q=Quaternion(quat(*n))@Quaternion((math.cos(5*rg.random()),0,0,0)) if 0 else Vector((0,0,1)).rotation_difference(n.normalized())@Quaternion((0,0,1),rg.uniform(0,6.28)); p=np.array([x,y,z,q.x,q.y,q.z,q.w,r])
        if covers(p[:3],r,up(p[3:7])): continue
        new.append(p); put(p[:3],up(p[3:7]),r)
print(len(new),'more'); P=np.vstack([P]+[np.array(new,np.float32)])
d=P[:,1]*CPH-P[:,2]*SPH
P=P[np.argsort(P[:,1]*CPH-P[:,2]*SPH)]; print(len(P),'coins kept')
B=np.concatenate([np.round(P[:,:3]/2.2*32767),np.round(P[:,3:7]*32767),np.round(P[:,7:8]*1e6)],1).astype('<i2')
F=lambda t:[round(float(a),5) for a in t]
J={'coins':base64.b64encode(B.tobytes()).decode(),'names':[{'p':F(p),'q':F((lambda a:(a[1],a[2],a[3],a[0]))(quat_turn(q,t))),'r':R,'row':row,'v':F(pic(*p))[:2]} for p,q,R,h,t,row in names()]}
n=(lambda a:F((a[1],a[2],a[3],a[0])))
J['sword']={'p':F(on(SWORD[0],SWORD[1],.024)),'q':n(quat(*NRM,-.035)),'l':SWORD[2],'w':SWORD[3]}
J['btn']=[{'id':i,'p':F(on(u,v,.02)),'q':n(quat(*NRM)),'r':R} for i,u,v,R in BTN+SML]+[{'id':i,'p':F(crest(u,.036)),'q':n(quat(0,-math.sin(SL)-.35,math.cos(SL))),'r':R} for i,u,R in ENDS]
J['rub']=[F(on(u,v,.012)) for u,v in RUB]; J['let']=[F(crest(u,.032)) for u in LETS]; J['lq']=n(quat(0,-math.sin(SL)-.35,math.cos(SL))); J['nq']=n(quat(*NRM))
json.dump(J,open('/home/claude/loudbox/rooms/hoard.json','w'),separators=(',',':')); print(len(json.dumps(J))//1024,'KB')
