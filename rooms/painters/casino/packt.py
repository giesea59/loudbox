import sys
src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D=os.environ.get('SRC','/home/user/lab/ca/out/'); R='/home/claude/loudbox/rooms/casino'; J=json.load(open(D+'data.json')); LS=[1.6,1.0,1.0]
def save(n,im,q): im.save(f'{R}-{n}.webp',quality=q,method=6); print(n,im.size,os.path.getsize(f'{R}-{n}.webp'),flush=True)
def up(a,h,w): return np.asarray(Image.fromarray(a.astype('float32'),'F').resize((w,h),3)) if a.shape!=(h,w) else a
l=exr('sharp')[...,:3].copy(); l[:,:int(.5*l.shape[1])]=[.10,.03,.03]; c=exr('col')[...,:3]; h,w=l.shape[:2]
try:
    s=exr('sharp')[...,:3]; sc=exr('sharpc')[...,:3]; d=exr('dep')[...,0]
    from scipy import ndimage as nd
    m=nd.gaussian_filter(nd.grey_dilation((d>.5).astype('float32'),(3,3)),1.0) if 0 else nd.gaussian_filter((d>.5).astype('float32'),.6); u0=int(.505*w); q=np.clip((np.arange(w)-u0)/30.,0,1)[None]; m=(m*q)[...,None]; l=l*(1-m)+s*m; c=c*(1-m)+sc*m
except FileNotFoundError as e: print('no sharp',e)
print([[round(float(np.percentile(l[...,i],p)),4) for p in(50,90,99,99.9)] for i in range(3)])
f=lambda x,s:np.clip(x/s,0,1)**.25
S=np.vstack([f(l[...,i],LS[i]) for i in range(3)]+[np.ones((h,w))]); save('lit',Image.fromarray((S*255+.5).astype('uint8'),'L').convert('RGB'),86)
im=Image.fromarray((np.clip(c,0,1)**.5*255+.5).astype('uint8')); save('hue',im.resize((w*2//3,h*2//3),1),82)
L=[exr('chips%d'%k)[...,:3] for k in range(11)]; CC=[exr('chipsc%d'%k)[...,:3] for k in range(11)]; print('chip',L[0].shape); L=np.hstack(L); CC=np.hstack(CC)
S=np.vstack([f(L[...,i],LS[i]) for i in range(3)]+[np.ones(L.shape[:2])]); save('chips',Image.fromarray((S*255+.5).astype('uint8'),'L').convert('RGB'),88); save('chiphue',Image.fromarray((np.clip(CC,0,1)**.5*255+.5).astype('uint8')),84)
json.dump(dict(J,pile=[.505,.625,.600,.795]),open(R+'.json','w'),separators=(',',':'))
import shutil; B='/home/user/lab/tmp/cp2/'
for a,b in(('a/package/files/abril-fatface-latin-400-normal','abril'),('l/package/files/league-gothic-latin-400-normal','league')): shutil.copy(B+a+'.woff2',R+f'-{b}.woff2'); shutil.copy(B+a[0]+'/package/LICENSE',R+f'-{b}-LICENSE.txt')
