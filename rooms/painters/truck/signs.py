# a stand-in for the signs the page paints itself
from PIL import Image,ImageDraw,ImageFont; import numpy as np
im=Image.new('RGBA',(1024,1024),(120,120,120,255)); d=ImageDraw.Draw(im); F=lambda z: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',z)
d.rectangle((0,0,255,255),fill='#e8b30c'); d.rectangle((256,0,511,255),fill='#eee'); d.text((384,70),'SPEED\nLIMIT',font=F(40),fill='#111',anchor='mm',align='center'); d.text((384,180),'80',font=F(100),fill='#111',anchor='mm'); d.rectangle((512,0,767,255),fill='#e9e9e2'); d.text((640,128),'77',font=F(120),fill='#111',anchor='mm')
d.rectangle((0,256,1023,455),fill='#cfc8b2'); d.text((512,356),'LOUDBOX',font=F(150),fill='#8a2a1e',anchor='mm'); d.rectangle((0,456,511,711),fill='#0f5a34'); d.text((256,540),'LOUDBOX',font=F(80),fill='#fff',anchor='mm'); d.text((256,640),'SONGS 4,812',font=F(44),fill='#fff',anchor='mm'); d.rectangle((0,712,1023,1023),fill='#20324a'); d.text((512,820),'NOW PLAYING',font=F(60),fill='#f0c040',anchor='mm'); d.text((512,920),'Broken Harbor',font=F(110),fill='#fff',anchor='mm')
np.asarray(im).tofile('r/t-signs.raw'); open('r/t-signs.txt','w').write('1024 1024')
