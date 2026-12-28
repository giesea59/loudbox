import sys,os
from PIL import Image
f,d=sys.argv[1:3]; im=Image.open(f).convert('RGBA'); o=d+'/'+os.path.basename(f)+'.%dx%d'%im.size
open(o+'.tmp%d'%os.getpid(),'wb').write(im.tobytes()); os.rename(o+'.tmp%d'%os.getpid(),o); print(o)
