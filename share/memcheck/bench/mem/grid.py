import sys;from PIL import Image,ImageChops;import math
a,b,o,*K=sys.argv[1:];I=[(Image.open(f'out/{a}-{k}.png').convert('RGB'),Image.open(f'out/{b}-{k}.png').convert('RGB')) for k in K];c=(900,560);O=Image.new('RGB',(c[0]*2,c[1]*len(K)))
for i,(x,y) in enumerate(I):
  h=ImageChops.difference(x,y).histogram();e=sum((j%256)**2*n for j,n in enumerate(h))/(x.width*x.height*3);print(K[i],'PSNR %.1f'%(10*math.log10(65025/max(e,1e-9))),'max',max(j%256 for j,n in enumerate(h) if n),'share of dots off by more than 12: %.4f%%'%(100*sum(n for j,n in enumerate(h) if j%256>12)/(x.width*x.height*3)))
  X,Y=(x.width-c[0])//2,(x.height-c[1])//2
  for j,m in enumerate((x,y)):O.paste(m.crop((X,Y,X+c[0],Y+c[1])),(j*c[0],i*c[1]))
O.save(o,quality=93)
