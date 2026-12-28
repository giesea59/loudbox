# desk.py: room.py with things left out. desk.py <room|screen|lamp> <spp> <width> <out> <clean|s1|s2|all> [u0 u1 v0 v1]   (only that part of the picture, in heights)
# s1: right speaker, keys, mug, poster. s2: lamp, robot, mouse, string of bulbs. clean: none of them. (Everything that stays is in all of them.)
import sys
A=sys.argv; PART=A[5]; BOX=[float(q) for q in A[6:10]] if len(A)>6 else None; sys.argv=A[:5]
src=open('room.py').read(); s1=PART in('s1','all'); s2=PART in('s2','all'); GLOWONLY=PART=='glow'; LAMPIN=s2
def rep(a,b,n=1):
    global src; assert src.count(a)==n,(a[:60],src.count(a)); src=src.replace(a,b)
def gate(a,b,cond):   # wraps the statements from a up to b in an if
    global src; i=src.index(a); j=src.index(b,i); body=src[i:j]; src=src[:i]+('if True:\n' if cond else 'if False:\n')+''.join('    '+l+'\n' for l in body.rstrip('\n').split('\n'))+src[j:]
rep("sheet(-.72,-.47,-.03,.30,WY-.003,pic('p1',P1()*.8,.35)); ","paper_=plain('pale',(.17,.19,.31),.9,bump=.5,bs=70); sheet(-.72,-.47,-.03,.30,WY-.0008,paper_)\nif S1: sheet(-.72,-.47,-.03,.30,WY-.003,pic('p1',P1()*.8,.35))")
gate("bulb=glow('bulb'","# ---------- the monitor",s2 or GLOWONLY)
if GLOWONLY: rep("wire(pts,.0013,sock)","W0=len(S.collection.objects)"); rep("# ---------- the monitor","for o_ in list(S.collection.objects)[W0:]: o_.visible_camera=False\n# ---------- the monitor")
rep("speaker(.328,.70,math.radians(-9)); ","S1 and speaker(.328,.70,math.radians(-9)); ")
rep("turned([(.0001,0),(.052,0)","if S2: turned([(.0001,0),(.052,0)"); rep("met=plain('lampmetal',(.62,.60,.60),.20,1); if","met=plain('lampmetal',(.62,.60,.60),.20,1)\nif")
rep("lo=turned([(float(np.polyval(GP,q))","lo=(turned if S2 or MODE=='lamp' else (lambda *a:bpy.data.objects.new('none',None)))([(float(np.polyval(GP,q))"); rep("lo.visible_camera=MODE!='lamp'; turned(","lo.visible_camera=MODE!='lamp'; lo.visible_glossy=MODE!='lamp' or S2 or ('GLOSS' in __import__('os').environ); S2 and turned(")
rep("def key(x,y,w,m):","""SWB=plain('switch',(.016,.016,.018),.45); SWS=plain('stem',(.30,.13,.05),.4); PLATE=plain('swplate',(.10,.10,.105),.35,.8)
def key(x,y,w,m):
    q=box(-.0071,.0071,-.0071,.0071,0,.0042,SWB,.0008,2); q.parent=kb; q.location=(x,y+u*.5,.0185+.0021)
    for a_,b_ in((.0021,.0007),(.0007,.0021)): q=box(-a_,a_,-b_,b_,0,.0030,SWS,.0002,1); q.parent=kb; q.location=(x,y+u*.5,.0227+.0015)
    if S1: cap(x,y,w,m)
def cap(x,y,w,m):""")
rep("MX,MY=.300,.520; ms=ball(","MX,MY=.300,.520\nif S2: ms=ball("); rep("; ms.rotation_euler=(0,0,math.radians(-6)); wire(","; ms.rotation_euler=(0,0,math.radians(-6))\nS2 and wire(")
gate("cx,cy=-.268,.560; cer=","for i,(c,a) in enumerate((((.03",s1)
rep("(WX0-.03,WX1+.03,WZ0-.045,WZ0-.005)","(WX0-.0304,WX1+.0304,WZ0-.045,WZ0-.0052)")
rep("box(x0,x1,WY-.022,WY,z0,z1,WH,.002)","box(x0,x1,WY-(.0225 if z0==WZ0-.045 else .022),WY,z0,z1,WH,.002)")
rep("# ---------- light\n","RING()\n# ---------- light\n")
gate("rb=plain('robot'","gp=plain('pad2'",s2)
rep("S.render.image_settings.file_format='OPEN_EXR'","EXTRA()\nS.render.image_settings.file_format='OPEN_EXR'")
def RING():   # where the mug always stands
    import numpy as np,math
    G=globals(); m=G['plain']('stain',(.030,.012,.006),.35); cx,cy=-.268,.560; rr=np.random.default_rng(4); n=96; vs=[]; fs=[]
    for j,(off,R) in enumerate((((0,0),.0345),((.010,-.007),.0352))):
        k=len(vs); w=[max(0,.0006+.0010*math.sin(i*2*math.pi/n*3+j*2)+.0007*math.sin(i*2*math.pi/n*7+j)+.0004*rr.random()) for i in range(n)]
        for i in range(n):
            a=i*2*math.pi/n
            for q in(-1,1): vs.append((cx+off[0]+(R+q*w[i])*math.cos(a),cy+off[1]+(R+q*w[i])*math.sin(a),G['DZ']+.00015+.00005*j))
        fs+=[(k+2*i,k+2*i+1,k+2*((i+1)%n)+1,k+2*((i+1)%n)) for i in range(n) if w[i]>.0002 and w[(i+1)%n]>.0002]
    me=bpy.data.meshes.new('ring'); me.from_pydata(vs,[],fs); me.materials.append(m); S.collection.objects.link(bpy.data.objects.new('ring',me))
def EXTRA():
    if BOX: r=S.render; r.use_border=True; r.use_crop_to_border=True; r.border_min_x=(BOX[0]+1.2)/2.4; r.border_max_x=(BOX[1]+1.2)/2.4; r.border_min_y=1-(BOX[3]+.18)/1.36; r.border_max_y=1-(BOX[2]+.18)/1.36
S1,S2=s1,s2
if len(sys.argv)>4 and sys.argv[4]=='dump': print(src); sys.exit()
if __name__=='__main__': exec(compile(src,'room.py','exec'))
