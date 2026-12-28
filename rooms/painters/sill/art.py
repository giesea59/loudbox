# the little painted things: dial, labels, covers of books
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import random,math
F=lambda n,s:ImageFont.truetype('/usr/share/fonts/truetype/'+n,s)
random.seed(4)
# the table radio's front, 44 x 22.5 cm, 6 dots a millimetre: walnut, a cloth over the speaker, the place of the dial (its picture is made live)
import numpy as np
W,H=2640,1350; M=6000; rs=np.random.RandomState(3); g=np.cumsum(rs.randn(H,64),0); g=np.asarray(Image.fromarray(((g-g.min())/(g.max()-g.min())*255).astype('uint8')).resize((W,H),3)).astype(float)/255; fine=np.asarray(Image.fromarray((rs.rand(H,40)*255).astype('uint8')).resize((W,H),3)).astype(float)/255
a=np.ones((H,W,3))*(74,42,24)*(.55+.6*g+.28*fine)[...,None]; im=Image.fromarray(a.clip(0,255).astype('uint8')); d=ImageDraw.Draw(im); B=(150,112,60)
R=lambda x0,y0,x1,y1:[x0*M,y0*M,x1*M,y1*M]
d.rounded_rectangle(R(.016,.009,.424,.109),36,fill=B); d.rounded_rectangle(R(.0185,.0115,.4215,.1065),26,fill=(20,15,12))
d.rounded_rectangle(R(.113,.117,.327,.170),30,fill=B); d.rounded_rectangle(R(.115,.119,.325,.168),22,fill=(120,92,58)); q=im.load()
for y in range(int(.119*M),int(.168*M)):
    for x in range(int(.115*M),int(.325*M)):
        k=((x//5+y//5)%2)*26+random.randint(-9,9)+(14 if (x+y)%34<4 else 0); r=q[x,y]
        if r==(120,92,58): q[x,y]=tuple(max(0,min(255,c+k-10)) for c in r)
for cx in (.062*M,.378*M):
    cy=.163*M; d.ellipse([cx-178,cy-178,cx+178,cy+178],outline=B,width=7)
    for i in range(11): a=math.radians(-225+i*27); d.line([cx+math.cos(a)*158,cy+math.sin(a)*158,cx+math.cos(a)*172,cy+math.sin(a)*172],fill=(222,190,120),width=7)
d.text((.220*M,.2145*M),'V  E  S  P  E  R',(214,176,104),F('dejavu/DejaVuSerif-Bold.ttf',36),anchor='mm'); d.text((.062*M,.2075*M),'VOLUME',(206,172,108),F('dejavu/DejaVuSans-Bold.ttf',30),anchor='mm'); d.text((.378*M,.2075*M),'TUNING',(206,172,108),F('dejavu/DejaVuSans-Bold.ttf',30),anchor='mm'); im.save('bl/radio.png')
# its three keys: back, play, on
for n in range(3):
    im=Image.new('RGB',(540,260),(226,210,176)); d=ImageDraw.Draw(im); I=(52,34,22); cx,cy,h=270,130,62; t=lambda x,s=1:d.polygon([(x-s*46,cy-h),(x-s*46,cy+h),(x+s*46,cy)],fill=I)
    if n==0: d.rectangle([cx-84,cy-h,cx-66,cy+h],fill=I); t(cx-16,-1); t(cx+62,-1)
    if n==1: t(cx-66); d.rectangle([cx+30,cy-h,cx+54,cy+h],fill=I); d.rectangle([cx+78,cy-h,cx+102,cy+h],fill=I)
    if n==2: d.rectangle([cx+66,cy-h,cx+84,cy+h],fill=I); t(cx+16); t(cx-62)
    im.save(f'bl/key{n}.png')
# cassettes: three labels
for n,(bg,ink,t) in enumerate([((232,224,204),(30,40,90),'rain, side A'),((222,120,70),(40,24,16),'for the long drive'),((120,160,156),(20,30,34),'late, vol. 3')]):
    im=Image.new('RGB',(1000,640),(34,32,34)); d=ImageDraw.Draw(im); d.rounded_rectangle([50,40,950,470],24,fill=bg); d.rectangle([50,300,950,330],fill=tuple(int(c*.7) for c in bg)); 
    for y in (100,150): d.line([90,y,910,y],fill=tuple(int(c*.8) for c in bg),width=3)
    d.text((110,92),t,ink,F('open-sans/OpenSans-Italic.ttf',62),anchor='ls'); d.rounded_rectangle([250,210,750,390],60,fill=(26,24,26)); d.rounded_rectangle([400,240,600,360],8,fill=(70,56,46))
    for cx in (330,670): d.ellipse([cx-52,248,cx+52,352],fill=(226,222,214)); [d.rectangle([cx+math.cos(a)*30-8,300+math.sin(a)*30-8,cx+math.cos(a)*30+8,300+math.sin(a)*30+8],fill=(26,24,26)) for a in [k*math.pi/3 for k in range(6)]]
    d.polygon([(200,640),(240,520),(760,520),(800,640)],fill=(48,46,48)); im.save(f'bl/tape{n}.png')
# spines of books 1600x200
for n,(bg,gold,t,a) in enumerate([((58,24,26),(214,170,92),'THE WEATHER STATION','M. HALLORAN'),((26,48,54),(222,196,140),'Letters from Vesper','Ines Okafor'),((150,120,74),(50,30,20),'A FIELD GUIDE TO CLOUDS','')]):
    im=Image.new('RGB',(1600,220),bg); d=ImageDraw.Draw(im); px=im.load()
    for _ in range(26000): x=random.randrange(1600); y=random.randrange(220); k=random.randint(-10,12); px[x,y]=tuple(max(0,min(255,c+k)) for c in px[x,y])
    for x in (60,84,1516,1540): d.rectangle([x,0,x+7,220],fill=gold)
    d.text((760,110),t,gold,F('dejavu/DejaVuSerif-Bold.ttf',84),anchor='mm'); d.text((1410,110),a,gold,F('dejavu/DejaVuSerif.ttf',34),anchor='mm') if a and n else None; im.save(f'bl/spine{n}.png')
