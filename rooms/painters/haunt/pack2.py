import sys
src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D=os.environ.get('SRC','/home/user/lab/hh/out/'); R='/home/claude/loudbox/rooms/haunt'; J=json.load(open(D+'data.json')); f=lambda x,s:np.clip(x/s,0,1)**.25
def save(n,im,q): im.save(f'{R}-{n}.webp',quality=q,method=6); print(n,im.size,os.path.getsize(f'{R}-{n}.webp'),flush=True)
def stack(C,n,q): print(n,[[round(float(np.percentile(c,p)),4) for p in(50,99,99.9)] for c in C]); save(n,Image.fromarray((np.vstack([f(c,1.) for c in C])*255+.5).astype('uint8'),'L').convert('RGB'),q)
l=exr('lit'); stack([l[...,0],l[...,1],exr('door')[...,2],exr('fig')[...,2]],'lit',86)
from scipy import ndimage as nd
q=lambda a: nd.gaussian_filter(nd.grey_closing(a.astype('float32'),(11,1)),1.2)   # the gaps between the boards aren't on the cards
l=exr('irr'); stack([q(l[...,0]),q(l[...,1]),q(exr('irrdoor')[...,2]),q(exr('irrfig')[...,2])],'irr',88)
c=exr('col')[...,:3]; h,w=c.shape[:2]; save('hue',Image.fromarray((np.clip(c,0,1)**.5*255+.5).astype('uint8')).resize((w*2//3,h*2//3),1),82)
p=exr('plan'); a=np.clip(p[...,3],0,1); print('plan',[float(np.percentile(p[...,i][a>.5],99)) for i in range(3)]); k=1/max(1e-3,float(np.percentile(p[...,:3][a>.5],99.5)))
save('plan',Image.fromarray((np.vstack([np.clip(p[...,i]*k,0,1)**.25 for i in range(3)]+[a])*255+.5).astype('uint8'),'L').convert('RGB'),92); c=exr('planc'); save('planhue',Image.fromarray((np.clip(c[...,:3]/np.maximum(c[...,3:4],.05),0,1)**.5*255+.5).astype('uint8')),88)
json.dump(J,open(R+'.json','w'),separators=(',',':')); import shutil; B='/home/user/lab/tmp/cp3/'
for a,b in(('f/package/files/fondamento-latin-400-normal','fondamento'),('m/package/files/metamorphous-latin-400-normal','metamorphous')): shutil.copy(B+a+'.woff2',R+f'-{b}.woff2'); shutil.copy(B+a[0]+'/package/LICENSE',R+f'-{b}-LICENSE.txt')
