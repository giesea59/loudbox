# Deep Sea: the plates -> rooms/deepsea-geo.webp (which way, how far, how open), rooms/deepsea-hue.webp (colour, sky light), rooms/deepsea.json
import sys
src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D=os.environ.get('SRC','/home/user/lab/ds/out/'); R='/home/claude/loudbox/rooms/deepsea'; J=json.load(open(D+'data.json'))
def rs(a,w,h): return np.stack([np.asarray(Image.fromarray(a[...,i].astype(np.float32)).resize((w,h),1)) for i in range(a.shape[2])],-1)
def stack(n,a,q): a=np.vstack([a[...,i] for i in range(a.shape[2])]); Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'),'L').convert('RGB').save(f'{R}-{n}.webp',quality=q,method=6); print(n,a.shape,os.path.getsize(f'{R}-{n}.webp'),flush=True)
no=exr('nor'); co=exr('col'); de=exr('depth'); h,w=no.shape[:2]; sk=rs(exr('sky'),w,h); am=rs(exr('amb'),w,h)
a=np.clip(no[...,3:4],0,1); m=a[...,0]>.4; n=np.where(m[...,None],no[...,:3]/np.maximum(a,.05),.5); y=np.where(m,de[...,0]/np.maximum(de[...,3],.05),80.); d=np.clip(np.log(np.clip(y,3,78)/3)/np.log(26),0,1)
print('sky',np.percentile(sk[...,0],[5,50,95,99.5]),'amb',np.percentile(am[...,0],[5,50,95,99.5]),'y',np.percentile(y,[1,50,99]))
stack('geo',np.dstack([n[...,0],n[...,2],d,np.where(m,np.clip(am[...,0]/.7,0,1),1)]),88)
c=np.where(m[...,None],co[...,:3]/np.maximum(co[...,3:4],.05),0); stack('hue',np.dstack([np.sqrt(np.clip(c,0,1)),np.sqrt(np.clip(np.where(m,sk[...,0]/.75,0),0,1))]),84)
json.dump(dict(sign=J['sign'],panel=J['panel']),open(R+'.json','w'),separators=(',',':')); print('json',os.path.getsize(R+'.json'))
