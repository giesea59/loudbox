import sys,numpy as np; sys.path.insert(0,'/home/user/lab/fg'); from see import rd,tone
from PIL import Image
S=sys.argv[1] if len(sys.argv)>1 else 'p'; a=np.fromfile('r/sky0.f32',np.float32).reshape(670,1200,4)[...,:3].copy()
for m in('ground','signs','rail'):
    b=rd(f'r/{m}-{S}.exr'); 
    if b.shape[1]!=1200: from scipy.ndimage import zoom; k=b.shape[1]//1200; b=b[:670*k,:1200*k].reshape(670,k,1200,k,4).mean((1,3))
    a=a*(1-b[:670,:,3:])+b[:670,:,:3]
Image.fromarray(tone(a)).save('r/comp.jpg',quality=93)
