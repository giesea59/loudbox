# stand-ins until the real plates are there
import sys; sys.argv=['x']; exec(open('/home/user/lab/pd/poolpack.py').read().split("if 'bed' in W")[0])
P=json.load(open(D+'pads.json')); o=[]
for i,p in enumerate(P['pads']): b=p['b']; o.append([p['x'],p['y'],p['r'],p['named'],p['lift'],(i%16)*160,(i//16)*100,158,98,b[0],b[1],b[2]-b[0],b[3]-b[1]])
json.dump(dict(pads=P['pads'],batches=[]),open('/tmp/pp.json','w')); J['pads']=o; J['padsheet']=[2560,800]; a=np.zeros((800,2560,4)); yy,xx=np.mgrid[0:800,0:2560]; q=(((xx%160)-79)/79)**2+(((yy%100)-49)/49)**2<1; a[q]=(.35,.5,.25,1); sv('pads',a)
L=np.asarray(Image.open(D+'look.png').convert('RGB').resize((1920,800))).astype(float)/255; b=np.dstack([L*.8,np.zeros((800,1920))]); b[:130,:,3]=1; yy,xx=np.mgrid[0:800,0:1920]; b[(yy>560)&(xx>870)&(yy>700-(xx-870)*.17),3]=1; sv('bank',b); sv('lamp',np.zeros((400,960,3)))
sky=np.load(D+'bedsky.npy')[...,:3]; json.dump(J,open(R+'.json','w'))
