import struct,zlib,numpy as np
def read(p):
    d=open(p,'rb').read(); ver=struct.unpack('<I',d[4:8])[0]; multi=bool(ver&0x1000); i=8; parts=[]
    while True:
        H={}
        while d[i]!=0:
            j=d.index(b'\0',i); n=d[i:j].decode(); k=d.index(b'\0',j+1); s=struct.unpack('<i',d[k+1:k+5])[0]; H[n]=d[k+5:k+5+s]; i=k+5+s
        i+=1; parts.append(H)
        if not multi: break
        if d[i]==0: i+=1; break
    out={}; T=[]
    for H in parts: x0,y0,x1,y1=struct.unpack('<4i',H['dataWindow']); h=y1-y0+1; nb=(h+15)//16; T.append(struct.unpack(f'<{nb}Q',d[i:i+8*nb])); i+=8*nb
    for H,off in zip(parts,T):
        ch=[]; c=H['channels']; q=0
        while c[q]!=0: e=c.index(b'\0',q); t=struct.unpack('<i',c[e+1:e+5])[0]; ch.append((c[q:e].decode(),t)); q=e+17
        x0,y0,x1,y1=struct.unpack('<4i',H['dataWindow']); w,h=x1-x0+1,y1-y0+1
        for n,_ in ch: out[n]=np.empty((h,w),np.float32)
        for o in off:
            if multi: o+=4
            y,s=struct.unpack('<2i',d[o:o+8]); y-=y0; L=min(16,h-y); sz=sum(2 if t==1 else 4 for _,t in ch)*w*L; raw=d[o+8:o+8+s]
            if s<sz: r=np.frombuffer(zlib.decompress(raw),np.uint8).astype(np.int64).copy(); r[1:]-=128; r=(np.cumsum(r)&255).astype(np.uint8); m=(len(r)+1)//2; z=np.empty(len(r),np.uint8); z[0::2]=r[:m]; z[1::2]=r[m:]; raw=z.tobytes()
            p_=0
            for l in range(L):
                for n,t in ch: b=2 if t==1 else 4; out[n][y+l]=np.frombuffer(raw,np.float16 if t==1 else np.float32,w,p_); p_+=b*w
    return out
