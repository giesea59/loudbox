# python hand.py <dir>: the pointer and the little card with the name, drawn on the frames as the page shows them -> <dir>/h/
import json,glob,sys,os,re; from PIL import Image,ImageDraw,ImageFont,ImageFilter; from concurrent.futures import ProcessPoolExecutor
D=sys.argv[1]; L=json.load(open(D+'/log.json')); F=sorted(glob.glob(D+'/[0-9]*.jpg'))[:len(L)]; os.makedirs(D+'/h',exist_ok=True); B,R=[next(p.split(':')[0] for p in os.popen('fc-list').read().split('\n') if re.search(q,p)) for q in (sys.argv[2],sys.argv[3])]
ON=[]; a=0; last=None   # the card fades in and out as in the page
for q in L:
    if q['c']: last=q
    a=min(1,a+.26) if q['c'] else max(0,a-.26); ON.append((a,last))
def one(i):
    im=Image.open(F[i]).convert('RGB'); W,H=im.size; k=W/1280; S=2; q=L[i]; a,c=ON[i]; x,y=q['x']*W,q['y']*H; o=Image.new('RGBA',(W*S,H*S),(0,0,0,0)); d=ImageDraw.Draw(o); u=k*S
    if a>0 and c:
        f1=ImageFont.truetype(B,round(20*u)); f2=ImageFont.truetype(R,round(13.5*u)); t1,t2=c['c'][0],c['c'][1]; w=max(d.textlength(t1,f1),d.textlength(t2,f2))+28*u; h=60*u; x0=min(max(x*S+18*u,8*u),W*S-w-8*u); y0=min(max(y*S+20*u,8*u),H*S-h-100*u); sh=Image.new('RGBA',o.size,(0,0,0,0)); ImageDraw.Draw(sh).rounded_rectangle([x0,y0+12*u,x0+w,y0+h+12*u],14*u,fill=(0,0,0,int(120*a))); o=sh.filter(ImageFilter.GaussianBlur(16*u)); d=ImageDraw.Draw(o); d.rounded_rectangle([x0,y0,x0+w,y0+h],14*u,fill=(27,25,24,int(243*a))); d.text((x0+14*u,y0+8*u),t1,font=f1,fill=(240,234,226,int(255*a))); d.text((x0+14*u,y0+35*u),t2,font=f2,fill=(166,157,148,int(255*a)))
    if q['d']: r=15*u; d.ellipse([x*S-r,y*S-r,x*S+r,y*S+r],outline=(255,255,255,120),width=round(2*u))
    P=[(0,0),(0,17),(4,13.4),(6.6,19.4),(9.4,18.2),(6.9,12.4),(12.2,12)]; P=[(x*S+p*u*1.15,y*S+r*u*1.15) for p,r in P]; d.polygon(P,fill=(255,255,255,255)); d.line(P+[P[0]],fill=(20,20,20,255),width=round(1.4*u),joint='curve')
    im.paste(o.resize((W,H),Image.LANCZOS),(0,0),o.resize((W,H),Image.LANCZOS)); im.save(f'{D}/h/{i:04d}.jpg',quality=95)
if __name__=='__main__':
    with ProcessPoolExecutor(2) as e: list(e.map(one,range(len(F))))
