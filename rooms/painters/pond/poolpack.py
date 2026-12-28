# Koi Pond: the rendered plates -> rooms/pond-*.webp and rooms/pond.json
import bpy,json,os,sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,uniform_filter,distance_transform_edt,median_filter
D='/home/user/lab/pd/pool/'; R='/home/claude/loudbox/rooms/pond'; XL,XR=-1.55,.85; AS=XR-XL
def exr(n):
    c=D+n+'.npy'
    if os.path.exists(c) and os.path.getmtime(c)>os.path.getmtime(D+n+'.exr'): return np.load(c)
    im=bpy.data.images.load(D+n+'.exr'); w,h=im.size; a=np.empty(w*h*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(h,w,4)[::-1].copy(); bpy.data.images.remove(im); np.save(c,a); return a
SC=dict(bank=2.0,pads=1.4,bits=2.0,bed=.6,refl=2.6)
def enc(a,s): return np.sqrt(np.clip(a/s,0,1))
def rgba(a,s):   # premultiplied light -> plain colour, bled a little past its edge so that nothing dark shows there
    al=np.clip(a[...,3],0,1); c=a[...,:3]/np.maximum(al,1e-4)[...,None]; k=al>.02; f=c*k[...,None]
    for r in (1.5,4.,12.): w=gaussian_filter(k.astype(np.float32),r); b=np.stack([gaussian_filter(f[...,i],r) for i in range(3)],2)/np.maximum(w,1e-4)[...,None]; m=(~k)&(w>.002); c[m]=b[m]; k=k|m; f=c*k[...,None]
    c[~k]=0; return np.dstack([enc(c,s),al])
sv=lambda n,a,q=84,**k:(Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(f'{R}-{n}.webp',quality=q,method=6,**k),print(n,a.shape,os.path.getsize(f'{R}-{n}.webp'),flush=True))
W=sys.argv[1:]; J=json.load(open(R+'.json')) if os.path.exists(R+'.json') else {}; J['scale']=SC
def pack(rects,width,pad=3):   # shelves
    o=sorted(range(len(rects)),key=lambda i:-rects[i][1]); x=y=h=0; pos=[None]*len(rects)
    for i in o:
        w,q=rects[i][0]+pad,rects[i][1]+pad
        if x+w>width: y+=h; x=h=0
        pos[i]=(x,y); x+=w; h=max(h,q)
    return pos,y+h
def bbox(a): al=a[...,3]>.01; ys=np.where(al.any(1))[0]; xs=np.where(al.any(0))[0]; return (xs[0],ys[0],xs[-1]+1,ys[-1]+1) if len(ys) else None
if 'bed' in W:
    s=np.load(D+'bedsky.npy')
if 'bank' in W:
    a=exr('bank'); c=a[...,:3]; lu=(c@np.array([.3,.6,.1],np.float32))[...,None]; g=np.clip((c[...,1:2]/np.maximum(np.maximum(c[...,:1],c[...,2:3]),1e-4)-1.02)*2.2,0,1); a[...,:3]=c*(1-g)+(lu+(c-lu)*.74)*g*(1-.22*np.clip(lu*3,0,1)); sv('bank',rgba(a,SC['bank']),82,alpha_quality=90)   # moss isn't that green
if 'refl' in W: r=exr('refl')[::-1,:,:3]; sv('refl',enc(r,SC['refl']),80)
def names(out,P,ok,SP,w,h):   # where on each big leaf its name fits: a place and a size, so that no letter hangs over the rim or lies under a stone
    F=.5/np.tan(np.radians(23)); a=np.radians(41); C_,S_=np.cos(a),np.sin(a); block=np.zeros((h,w),bool)
    if os.path.exists(D+'bank.exr'):
        b=exr('bank')[...,3]; block|=np.asarray(Image.fromarray(np.clip(b,0,1)).resize((w,h),1))>.3
    for o,i in zip(out,ok):
        if not o[3]: continue
        q,px,py=SP[i]; al=q[...,3]>.9; al&=q[...,:3].max(2)>.004; x,y,r,_,lift=o[:5]; st=min(max(.78/(1.5/np.hypot(1.5,y)),1),1.5); gx,gy=np.meshgrid(np.linspace(-1,1,15),np.linspace(-1,1,11)); best=None
        for s in np.arange(1,.66,-.03):
            for dx in np.arange(-.24,.25,.04):
                for dy in np.arange(-.20,.21,.04):
                    X=x+dx*r+gx*.80*r*s*.90; Y=y+(dy-.05)*r+gy*.575*st*r*s*.80; Z=lift; d=Y*C_+(1.5-Z)*S_; u=(X*F/d-XL)/AS*w; v=(.5-((Z-1.5)*C_+Y*S_)*F/d)*h; ui,vi=u.astype(int),v.astype(int); li,lj=ui-px,vi-py; ins=(li>=0)&(lj>=0)&(li<al.shape[1])&(lj<al.shape[0]); g=np.zeros(ins.shape,bool); g[ins]=al[lj[ins],li[ins]]; g&=~block[np.clip(vi,0,h-1),np.clip(ui,0,w-1)]; m=g.mean(); sc=s-.35*np.hypot(dx,dy)-(1-m)*5
                    if best is None or sc>best[0]: best=(sc,dx,dy,s,m)
        o+= [round(float(best[1]),3),round(float(best[2]),3),round(float(best[3]),3)]; o[3]=int(best[4]>.93 and best[3]>.93 and i!=12); L_=q[...,:3]@np.array([.3,.6,.1],np.float32); o+=[round(float(np.median(L_[al])),3)]; print('name',i,o[3],o[-1],o[0],[round(float(t),2) for t in best])
if 'pads' in W:
    P=json.load(open(D+'pads.json')); H=None; SP=[None]*len(P['pads'])
    for k,B in enumerate(P['batches']):
        if not os.path.exists(D+f'pads{k}.exr'): continue
        a=exr(f'pads{k}'); h,w=a.shape[:2]
        for i in B:
            b=P['pads'][i]['b']; x0=max(0,int((b[0]-XL)/AS*w)-2); x1=min(w,int((b[2]-XL)/AS*w)+3); y0=max(0,int(b[1]*h)-2); y1=min(h,int(b[3]*h)+3)
            if x1-x0<4 or y1-y0<4: continue
            q=a[y0:y1,x0:x1]; bb=bbox(q)
            if not bb: continue
            q=q[bb[1]:bb[3],bb[0]:bb[2]]; SP[i]=(q,x0+bb[0],y0+bb[1])
    ok=[i for i in range(len(SP)) if SP[i]]; pos,hh=pack([(SP[i][0].shape[1],SP[i][0].shape[0]) for i in ok],2560); A=np.zeros((hh,2560,4),np.float32); out=[]
    for i,(x,y) in zip(ok,pos): q,px,py=SP[i]; qh,qw=q.shape[:2]; A[y:y+qh,x:x+qw]=q; p=P['pads'][i]; out.append([round(p['x'],4),round(p['y'],4),round(p['r'],4),p['named'],round(p['lift'],4),x,y,qw,qh,round(XL+px/w*AS,5),round(py/h,5),round(qw/w*AS,5),round(qh/h,5)])
    names(out,P,ok,SP,w,h); J['pads']=out; J['padsheet']=[2560,hh]; sv('pads',rgba(A,SC['pads']),82,alpha_quality=85)
if 'bits' in W:
    I=[]; N=[]; inf=json.load(open(D+'bits.json')); st=json.load(open(D+'steps.json')); full=3840; fh=round(full/AS/2)*2
    def addp(n,a,b): bb=bbox(a); q=a[bb[1]:bb[3],bb[0]:bb[2]]; X=XL+(b[0]*full+bb[0])/full*AS; Y=((1-b[3])*fh+bb[1])/fh; I.append(q); N.append([n,round(X,5),round(Y,5),round(q.shape[1]/full*AS,5),round(q.shape[0]/fh,5)])
    for k,b in st: addp(k,exr('step_'+k),b)
    b=inf['lotus'][0]
    for k in range(16): addp(f'lotus{k}',exr(f'lotus{k:02d}'),b)
    addp('leaf',exr('leaf'),inf['leaf'][0]); J['lotusAt']=inf['lotus'][1:]; J['leafAt']=inf['leaf'][1]
    for n in ('tagS0','tagS1','tagS2','tagM0','tagM1','tagL'):
        q=exr(n); bb=bbox(q); I.append(q[bb[1]:bb[3],bb[0]:bb[2]]); N.append([n,0,0,0,0])
    pos,hh=pack([(q.shape[1],q.shape[0]) for q in I],2048); A=np.zeros((hh,2048,4),np.float32)
    for q,n,(x,y) in zip(I,N,pos): A[y:y+q.shape[0],x:x+q.shape[1]]=q; n+=[x,y,q.shape[1],q.shape[0]]
    J['bits']={n[0]:n[1:] for n in N}; J['bitsheet']=[2048,hh]; sv('bits',rgba(A,SC['bits']),84,alpha_quality=90)
if 'lamp' in W:
    a=exr('lamp')[...,:3].mean(2); b=exr('refllamp')[::-1,:,:3].mean(2); b=np.asarray(Image.fromarray(b).resize((a.shape[1],a.shape[0]),1)); print('lamp',a.max(),np.percentile(a,[50,90,99,99.9])); sv('lamp',np.dstack([enc(a,1.2),enc(b,1.2),a*0]),80)
if 'bed' in W:
    sky=s[...,:3]; sun=exr('bedsun')[...,:3]; h,w=sky.shape[:2]; sv('bed',enc(sky,SC['bed']),80); lum=lambda a:a@np.array([.25,.6,.15],np.float32); ra=lum(sun)/np.maximum(lum(sky),1e-3); print('sun/sky',np.percentile(ra,[5,50,90,99]))
    z=np.load(D+'bedz.npy'); v,u=np.mgrid[0:h,0:w]; u=XL+(u+.5)/w*AS; v=(v+.5)/h; F=.5/np.tan(np.radians(23)); P_=np.radians(41); rz=-np.sin(P_)*F+np.cos(P_)*(.5-v); ln=np.sqrt(u*u+F*F+(.5-v)**2); world=1.5+z*rz/F   # z: along the view axis
    dep=np.clip(-world,0,.6)
    # how near the edge of something that stands in the water is
    b=np.zeros((h,w),bool)
    def on(a): 
        global b; al=np.asarray(Image.fromarray(np.clip(a[...,3],0,1)).resize((w,h),1))>.5; b=b|al
    on(exr('bank'))
    for f in sorted(os.listdir(D)):
        if f.startswith('pads') and f.endswith('.exr'): on(exr(f[:-4]))
    d=distance_transform_edt(~b); ramp=np.clip(1-d/16,0,1); ramp=gaussian_filter(ramp,.8); sv('water',np.dstack([np.clip(np.sqrt(ra/12),0,1),dep/.6,dep*0,1-.7*ramp]),80,alpha_quality=100)   # the edge goes where a webp keeps it exact
import re,math
A_=re.search(r"const ABC = (\{.*?\});",open('/home/claude/loudbox/rooms/rain.js').read(),re.S)
J['hand']=json.loads(open('/home/user/lab/nr/abc.json').read())
d_=json.load(open(D+'data.json')) if os.path.exists(D+'data.json') else {}
for k in d_: J[k]=d_[k]
def rd(x): return round(x,4) if isinstance(x,float) else [rd(q) for q in x] if isinstance(x,list) else {k:rd(v) for k,v in x.items()} if isinstance(x,dict) else x
for k in d_: J[k]=rd(J[k])
json.dump(J,open(R+'.json','w'),separators=(',',':')); print('json',os.path.getsize(R+'.json'))
