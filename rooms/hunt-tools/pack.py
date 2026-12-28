# fur-loop's animals (CC0) -> rooms/hunt-animals.bin : geometry, and each clip as skin matrices, 16 bits a number
import json,struct,io,numpy as np
from PIL import Image
SRC='/home/claude/mintdotgg/fur-loop/animals/';OUT='/home/claude/loudbox/rooms/'
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def quat(q):
    x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def slerp(a,b,t):
    d=np.dot(a,b)
    if d<0:b=-b;d=-d
    if d>.9995:r=a+(b-a)*t;return r/np.linalg.norm(r)
    th=np.arccos(d);return (np.sin((1-t)*th)*a+np.sin(t*th)*b)/np.sin(th)
A=np.array([[1,0,0,0],[0,0,-1,0],[0,1,0,0],[0,0,0,1.]])   # their y is up; ours is z. They look along +z, which becomes -y
blob=b'';head={}
def put(a):
    global blob
    while len(blob)%4:blob+=b'\0'
    o=len(blob);blob+=a.tobytes();return o
for name,clips,fps in [('goose',['Walk','Idle','Eating'],15),('crow',['Walk','Idle','Eating'],15),('roe-deer',['Walk','Idle','Eating','Gallop'],15),('red-deer',['Walk','Idle','Eating','Gallop'],15),('wild-boar',['Walk','Idle','Eating','Gallop'],15),('wolf',['Walk','Idle','Eating','Gallop'],15),('european-bison',['Walk','Idle','Eating','Gallop'],15)]:
    b=open(SRC+f'{name}/{name}.glb','rb').read();l=struct.unpack('<I',b[12:16])[0];J=json.loads(b[20:20+l]);B=b[20+l+8:]
    def acc(i):
        a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];n=NC[a['type']];t=CT[a['componentType']];o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride')
        if st and st!=n*np.dtype(t).itemsize:x=np.stack([np.frombuffer(B,t,n,o+k*st) for k in range(a['count'])])
        else:x=np.frombuffer(B,t,n*a['count'],o).reshape(a['count'],n)
        if a.get('normalized'):x=x/np.iinfo(t).max
        return x
    par={c:i for i,n in enumerate(J['nodes']) for c in n.get('children',[])};sk=J['skins'][0];jo=sk['joints'];IB=acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1)
    P,N,U,JJ,WW,I,mat=[],[],[],[],[],[],[];n0=0
    for me in J['meshes']:
        for p in me['primitives']:
            a=p['attributes'];P.append(acc(a['POSITION']));N.append(acc(a['NORMAL']));U.append(acc(a['TEXCOORD_0']));JJ.append(acc(a['JOINTS_0']));WW.append(acc(a['WEIGHTS_0']).astype(float));ix=acc(p['indices']).ravel().astype(np.uint32)+n0;I.append(ix);mat.append(len(ix));n0+=len(P[-1])
    P,N,U,JJ,WW=[np.concatenate(x) for x in(P,N,U,JJ,WW)];used=sorted(set(JJ[WW>.004].ravel().tolist()));re={u:i for i,u in enumerate(used)}
    WW=np.where(WW>.004,WW,0);WW/=WW.sum(1,keepdims=True);JJ=np.vectorize(lambda x:re.get(x,0))(JJ)
    rest=[(np.array(n.get('translation',[0,0,0]),float),np.array(n.get('rotation',[0,0,0,1]),float),np.array(n.get('scale',[1,1,1]),float)) for n in J['nodes']]
    order=[];
    def walk(i):
        order.append(i)
        for c in J['nodes'][i].get('children',[]):walk(c)
    for r in J['scenes'][0]['nodes']:walk(r)
    cl={}
    for an in J['animations']:
        if an['name'] not in clips:continue
        S=[]
        for c in an['channels']:
            s=an['samplers'][c['sampler']];S.append((c['target']['node'],c['target']['path'],acc(s['input']).ravel(),acc(s['output']).astype(float),s.get('interpolation','LINEAR')))
        T=max(s[2][-1] for s in S);T=min(T,6.0) if an['name']=='Eating' else T;nf=max(2,round(T*(30 if an['name'] in('Gallop','Walk') else 10)));fr=[]
        for f in range(nf):
            t=T*f/nf;loc={}
            for node,path,ti,va,ip in S:
                k=np.searchsorted(ti,t,side='right')-1;k=max(0,min(k,len(ti)-1));q=min(k+1,len(ti)-1);u=0 if q==k or ip=='STEP' else np.clip((t-ti[k])/(ti[q]-ti[k]),0,1)
                loc[(node,path)]=slerp(va[k],va[q],u) if path=='rotation' else va[k]+(va[q]-va[k])*u
            G={}
            for i in order:
                tr,ro,sc=rest[i];tr=loc.get((i,'translation'),tr);ro=loc.get((i,'rotation'),ro);sc=loc.get((i,'scale'),sc);M=np.eye(4);M[:3,:3]=quat(ro/np.linalg.norm(ro))*sc;M[:3,3]=tr;G[i]=(G[par[i]]@M) if i in par else M
            fr.append([ (A@G[jo[u]]@IB[u]@np.linalg.inv(A))[:3,:4] for u in used])
        fr=np.array(fr);big=float(np.abs(fr).max());cl[an['name']]=dict(o=put((fr/big*32767).round().astype(np.int16)),n=nf,t=T,s=big);
        # how far a foot is carried in one round: the ground must run as fast as the feet
        if an['name'] in('Walk','Gallop'):
            v=P@A[:3,:3].T;low=[i for i in np.argsort(v[:,2])[:60]];vh=np.c_[v,np.ones(len(v))];y=np.array([[sum(WW[i][q]*(fr[f][JJ[i][q]]@vh[i])[1] for q in range(4)) for i in low] for f in range(nf)]);z=np.array([[sum(WW[i][q]*(fr[f][JJ[i][q]]@vh[i])[2] for q in range(4)) for i in low] for f in range(nf)])
            d=np.roll(y,-1,0)-y;dn=z<z.min(0)+.25*(z.max(0)-z.min(0));cl[an['name']]['v']=float(np.median(d[dn])/(T/nf))
    P=P@A[:3,:3].T;N=N@A[:3,:3].T
    head[name]=dict(n=len(P),i=sum(mat),cards=mat[1] if len(mat)>1 else 0,bones=len(used),lo=P.min(0).tolist(),hi=P.max(0).tolist(),P=put(P.astype(np.float32)),N=put((N*127).round().astype(np.int8)),U=put(U.astype(np.float32)),J=put(JJ.astype(np.uint8)),W=put((WW*255).round().astype(np.uint8)),I=put(np.concatenate(I).astype(np.uint16)),clips=cl)
    names=[J['nodes'][jo[u]]['name'] for u in used];head[name]['head']=names.index('Head') if 'Head' in names else 0
    print(name,len(P),len(used),{k:(v['n'],round(v['t'],2),round(v.get('v',0),2)) for k,v in cl.items()},P.min(0).round(2),P.max(0).round(2))
h=json.dumps(head,separators=(',',':'),default=float).encode();h+=b' '*((4-len(h)%4)%4);open(OUT+'hunt-animals.bin','wb').write(struct.pack('<I',len(h))+h+blob);print(len(blob))
# the coats: one sheet of eight, colour; and their fur's bumps
C=[('goose','goose-grey'),('crow','crow-black'),('roe-deer','roe-deer-red-brown'),('red-deer','red-deer-red-brown'),('wild-boar','wild-boar-black-brown'),('wolf','wolf-grey'),('european-bison','european-bison-dark-brown'),('goose','goose-white'),('wolf','wolf-black')]
import os
for d,f in C:
    p=SRC+d+'/'+f+'.png'
    im=Image.open(p).convert('RGBA');im.save(OUT+f'hunt-{f}.webp',quality=88,method=5);print(f,im.size,np.asarray(im)[...,3].min(),os.path.getsize(OUT+f'hunt-{f}.webp'))
for d in {d for d,_ in C}:
    r,g,b=Image.open(SRC+f'{d}/{d}-normal.png').convert('RGB').resize((512,512),Image.LANCZOS).split();Image.merge('RGB',(r,g.point(lambda v:255-v),b)).save(OUT+f'hunt-{d}-n.webp',quality=84,method=5)
