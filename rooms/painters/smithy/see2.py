import sys; sys.path.insert(0,'/home/user/lab/fg'); from see import *
out,ex=sys.argv[1],float(sys.argv[2]); L=[np.load('r/far.npy')]+[rd(f) for f in sys.argv[3:]]
far=L[0]; near=sum(l[...,:3] for l in L[1:]); al=L[1][...,3:]; im=tone(near+far[:near.shape[0],:,:3]*(1-al),ex); H,W=im.shape[:2]; k=H/1.46; x=int((1.3-.889)*k); y=int(.23*k); Image.fromarray(im).crop((x,y,W-x,int(y+k))).resize((1500,844),3).save(out,quality=92)
