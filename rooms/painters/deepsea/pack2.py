# the diving bell: the plates -> rooms/deepsea-*.webp and rooms/deepsea.json. All light as its fourth root, grey, channels under each other
import sys
src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D=os.environ.get('SRC','/home/user/lab/ds2/out/'); R='/home/claude/loudbox/rooms/deepsea'; J=json.load(open(D+'data.json')); B=json.load(open(D+'bell.json'))
def rs(a,w,h): return np.stack([np.asarray(Image.fromarray(a[...,i].astype(np.float32)).resize((w,h),1)) for i in range(a.shape[2])],-1)
def save(n,im,q): im.save(f'{R}-{n}.webp',quality=q,method=6); print(n,im.size,os.path.getsize(f'{R}-{n}.webp'),flush=True)
def stack(n,a,q): a=np.vstack([a[...,i] for i in range(a.shape[2])]); save(n,Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'),'L').convert('RGB'),q)
no=exr('nor'); co=exr('col'); de=exr('depth'); h,w=no.shape[:2]; am=rs(exr('amb'),w,h)
a=np.clip(no[...,3:4],0,1); m=a[...,0]>.4; n=np.where(m[...,None],no[...,:3]/np.maximum(a,.05),.5); y=np.where(m,de[...,0]/np.maximum(de[...,3],.05),80.); d=np.clip(np.log(np.clip(y,3,78)/3)/np.log(26),0,1)
print('amb',np.percentile(am[...,0],[5,50,95,99.5]),'y',np.percentile(y,[1,50,99]))
cutv=int(h*.80)//2*2   # what lies lower is behind the board
def low(a): a=a.copy(); a[cutv:]=a[cutv-1:cutv]; return a
stack('geo',low(np.dstack([n[...,0],n[...,2],d,np.where(m,np.clip(am[...,0]/.7,0,1),1)])),86)
c=np.where(m[...,None],co[...,:3]/np.maximum(co[...,3:4],.05),0); stack('hue',rs(low(np.dstack([np.sqrt(np.clip(c,0,1)),m.astype(float)])),w*2//3//2*2,h*2//3//2*2),80)
# ---- the board. LS: what counts as full light
b=exr('lit'); LS=4.; f4=lambda a:np.clip(a/LS,0,1)**.25
def light(b): al=np.clip(b[...,3:4],0,1); c=np.where(al>.02,b[...,:2]/np.maximum(al,.02),0); return np.dstack([f4(c),al])
print('bell',[float(np.percentile(b[...,i][b[...,3]>.5],p)) for i in(0,1) for p in(50,95,99.8)])
stack('bell',light(b),86)
def hue(c): al=np.clip(c[...,3:4],0,1); return np.where(al>.05,np.sqrt(np.clip(c[...,:3]/np.maximum(al,.05),0,1)),0)
im=lambda a:Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'))
hc=hue(exr('col')) if os.path.exists(D+'bcol.exr')==0 else hue(exr('bcol')); H=im(hc); save('bellhue',H.resize((H.size[0]//2,H.size[1]//2),1),80)
def atlas(n,part,k,cols,q):
    F=[light(exr('%s%02d'%(part,i))) for i in range(k)]; hh,ww=F[0].shape[:2]; rows=-(-k//cols); A=np.zeros((hh*rows,ww*cols,3)); C=np.zeros((hh*rows,ww*cols,3))
    for i,f in enumerate(F): r,c=divmod(i,cols); A[r*hh:(r+1)*hh,c*ww:(c+1)*ww]=f; C[r*hh:(r+1)*hh,c*ww:(c+1)*ww]=hue(exr('%sc%02d'%(part,i)))
    stack(n,A,q); H=im(C); save(n+'hue',H.resize((H.size[0]//2,H.size[1]//2),1),78); return [cols,rows]
B['levg']=atlas('lever','lever',39,8,84); B['whg']=atlas('valve','wheel',12,4,84)+[12,6]; e=np.argmax(b[...,3][:, b.shape[1]//2][b.shape[0]//2:]>.5)+b.shape[0]//2; B['edge']=round(float(e/b.shape[0]),4)
json.dump(dict(sign=[dict(q=s['q'],line=s['line']) for s in J['sign']],sq=.355,ls=LS,**B),open(R+'.json','w'),separators=(',',':')); print('json',os.path.getsize(R+'.json'),B['edge'],B['levg'],B['whg'])
import shutil; shutil.copy('/home/user/lab/tmp/package/files/cinzel-latin-600-normal.woff2',R+'-cinzel.woff2'); shutil.copy('/home/user/lab/tmp/package/LICENSE',R+'-cinzel-LICENSE.txt')
