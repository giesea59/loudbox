import sys
src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D=os.environ.get('SRC','/home/user/lab/sd/out/'); R='/home/claude/loudbox/rooms/stardeck'; J=json.load(open(D+'data.json')); LS=dict(h=1.,w=1.6,p=1.6)
def save(n,im,q): im.save(f'{R}-{n}.webp',quality=q,method=6); print(n,im.size,os.path.getsize(f'{R}-{n}.webp'),flush=True)
l=exr('lit'); w=exr('win'); a=1-np.clip(w[...,3],0,1); print([[round(float(np.percentile(l[...,i],p)),4) for p in(50,90,99,99.9)] for i in range(3)])
f=lambda x,s:np.clip(x/s,0,1)**.25
S=np.vstack([f(l[...,0],LS['h']),f(l[...,1],LS['w']),f(l[...,2],LS['p']),a]); save('lit',Image.fromarray((S*255+.5).astype('uint8'),'L').convert('RGB'),86)
c=exr('col'); c=np.clip(c[...,:3]/np.maximum(c[...,3:4],.05),0,1)**.5; im=Image.fromarray((c*255+.5).astype('uint8')); save('hue',im.resize((im.size[0]*2//3,im.size[1]*2//3),1),80)
json.dump(dict(ls=LS,**J),open(R+'.json','w'),separators=(',',':')); print(open(R+'.json').read())
import shutil; shutil.copy('/home/user/lab/tmp/cp/package/files/chakra-petch-latin-600-normal.woff2',R+'-chakra.woff2'); shutil.copy('/home/user/lab/tmp/cp/package/LICENSE',R+'-chakra-LICENSE.txt')
