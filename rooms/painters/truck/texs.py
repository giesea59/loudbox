import numpy as np,sys; from PIL import Image
O='/home/claude/loudbox/rooms/storm'
for n in('far','near','flash','tiles','leaves','noise'): a=np.asarray(Image.open(f'{O}-{n}.webp').convert('RGBA')); a.tofile(f'r/t-{n}.raw'); open(f'r/t-{n}.txt','w').write(f'{a.shape[1]} {a.shape[0]}')
