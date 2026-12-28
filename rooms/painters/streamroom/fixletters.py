import glob
A=(".replace(/^\\W+/, '').charAt(0).normalize",".trim().charAt(0).normalize"); B=("else if (c !== last && c !== '#') ok = false; last = c; }","else if (c !== last && c !== '#') ok = false; if (c !== '#') last = c; }")
for p in glob.glob('/home/claude/loudbox/rooms/*.js')+['/home/user/lab/gr/src.js','/home/user/lab/dj/src.js','/home/user/lab/mw/src.js','/mnt/project-files/loudbox-themes/tools/dojo/src.js','/mnt/project-files/loudbox-themes/tools/meadow/src.js']:
    try: s=open(p,newline='').read()
    except FileNotFoundError: print('no',p); continue
    if A[0] not in s: continue
    assert s.count(A[0])==1 and s.count(B[0])==1,p; open(p,'w',newline='').write(s.replace(*A).replace(*B)); print(p.split('/')[-1],end=' ')
