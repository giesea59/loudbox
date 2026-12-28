# the clip: a hand drawn over the frames, the scenes one after another
import json,subprocess,sys,os; from PIL import Image,ImageDraw
D='/home/user/lab/out/fcl/'; out=sys.argv[1]; p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-crf','19','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart',out],stdin=subprocess.PIPE); S=json.load(open('scenes.json')); n=0
K=4; cur=Image.new('RGBA',(30*K,40*K)); d=ImageDraw.Draw(cur); pts=[(2,2),(2,25),(8,20),(12,30),(16,28),(12,19),(20,19)]; d.polygon([(x*K,y*K) for x,y in pts],fill=(255,255,255,255),outline=(0,0,0,255),width=6); cur=cur.resize((30,40),Image.LANCZOS)
for s in ('one','rack','c','d'):
    pos=json.load(open(D+s+'.json')); N=S[s]['n']; lastc=-99
    for f in range(N):
        a=Image.open(D+f'{s}-{f:04d}.jpg').convert('RGB'); x,y,c=pos[f]; hold=(s=='c' and 10<f<113) or (s=='one' and 124<f<276)
        if c: lastc=f
        if f-lastc<7 and not hold: q=ImageDraw.Draw(a,'RGBA'); r=8+(f-lastc)*4; q.ellipse((x-r,y-r,x+r,y+r),outline=(255,255,255,200-(f-lastc)*28),width=2)
        if not hold: a.paste(cur,(x-2,y-2),cur)
        k=min(1,f/5) if s!='one' else min(1,(f+1)/10); k=min(k,(N-f)/5) if s!='d' else min(k,(N-f)/12)
        if k<1: a=Image.blend(Image.new('RGB',a.size),a,max(0,k))
        a.save(p.stdin,'JPEG',quality=95); n+=1
p.stdin.close(); p.wait(); print(n/30,'s',os.path.getsize(out)/1e6,'MB')
