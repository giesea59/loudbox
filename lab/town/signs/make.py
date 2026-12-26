# make.py: writes test/worldmenu/ring/signs.json: every surface of the town that can carry a name (what the fields mean: README.txt)
import json, os
S=[]
def box(q,m=6,l=None): xs=[p[0] for p in q]; ys=[p[1] for p in q]; x0=int(min(xs)-m); y0=int(min(ys)-m); return [x0,y0,int(max(xs)+m)-x0+1,int(max(ys)+m)-y0+1]
fr=[[279,1090],[555,1042.5],[556,1121.5],[281,1176.5]]; sd=[[565.5,1037.5],[664.5,980.5],[665,1050.5],[566.5,1119.5]]
S.append(dict(id='theatre',view='near-downtown',land='downtown',what="the theatre's marquee",size=1,test='marquee',faces=[
 dict(kind='box',draw='marquee',quad=fr,box=box(fr),ink=[2208,680],tracks=[.085,.27,.462,.652,.842,1.0],x=[.86,1,1,5.2]),
 dict(kind='box',draw='marquee',side=True,quad=sd,box=box(sd),ink=[960,660],tracks=[.085,.27,.462,.652,.842,1.0],x=[.86,1,1,5.2]),
 dict(kind='print',draw='poster',quad=[[279,1272],[314.5,1247.5],[317,1381],[281,1410]],box=[270,1236,56,184],ink=[420,620],size=[1.,1.5],albedo=[.20,.125,.075],tint=[.34,.20,.115],x=[2.2,.5,0,0]),
 dict(kind='print',draw='poster',quad=[[552.5,1140],[571.3,1132],[572,1192],[552.5,1211]],box=[546,1126,34,92],ink=[420,620],size=[1.,1.5],albedo=[.42,.25,.12],tint=[.20,.11,.055],x=[1.4,.3,0,0],front=[[[540,1120],[580,1120],[580,1127],[556,1136],[546,1141]]])]))
sc=[[1331,571],[1507.5,577],[1502.5,657.5],[1327,650.5]]
S.append(dict(id='drivein',view='7-coast',land='coast',what="the drive-in's screen",size=1,test='drivein',faces=[
 dict(kind='spill',box=[1130,540,500,270],gain=1,shapes=[dict(p=[[1330,676],[1500,682],[1640,740],[1560,800],[1300,800],[1150,720],[1200,690]],soft=14,a=.9),dict(p=[[1310,560],[1326,560],[1322,664],[1300,664]],soft=8,a=.8),dict(p=[[1510,566],[1530,570],[1524,670],[1506,668]],soft=8,a=.8),dict(p=[[1322,652],[1506,660],[1506,676],[1320,674]],soft=5,a=.8)]),
 dict(kind='screen',draw='film',quad=sc,box=box(sc),ink=[1056,480],x=[1.35,0,1.0,0])]))
wl=[[508,384],[735,402.5],[738,683],[514.5,650]]
S.append(dict(id='gable',view='near-oldtown',land='oldtown',what="the painted end wall of the pub's house",size=1,test='wall',faces=[
 dict(kind='paint',draw='wall',quad=wl,box=[480,352,275,355],ink=[1600,1900],size=[6.0,5.4],albedo=[.20,.125,.10],wear=[.36,.62,0,.94],look=dict(top=.40,cx=.42),
  built='gable',rest=.25,x=[1,1.3,1,1],soft=.5,ground=[[[498,452],[567,384],[567,300],[655,300],[655,386],[741,478],[746,718],[592,686],[511,674]]])]))
bd=[[1494.6,1204.5],[1819,1253.7],[1819,1355.5],[1494.6,1301]]
S.append(dict(id='roadboard',view='7-coast',land='coast',what='the billboard over the coast road',size=1,test='board',faces=[
 dict(kind='built',draw='board',built='roadboard',quad=bd,box=[1490,1190,340,230],ink=[2040,672],size=[17,5.6],albedo=[.11,.12,.17],x=[1,1,1,1],rest=.42,
  ground=[[[1500,1330],[1560,1300],[1720,1300],[1830,1330],[1830,1385],[1700,1420],[1600,1420],[1530,1390]]])]))
wq=[[578,1009],[738,1019.5],[741,1092],[581,1081]]
S.append(dict(id='saloon',view='5-dry',land='dry',what="the saloon's side wall",size=1,test='saloon',faces=[
 dict(kind='burn',draw='burnt',quad=wq,box=[545,930,262,200],ink=[1600,740],size=[6.,2.7],albedo=[.16,.115,.09],wear=[.34,0,0,.97],look=dict(most=2),built='saloon',rest=.55,x=[1,1.6,1.3,1],soft=.5,ground=[[[567,951],[784,964.5],[794,1122],[580,1112]]],**{"not":[[[594,968],[614,969],[616,1002],[596,1001]],[[741,974],[757,975],[760,1013],[743,1012]],[[744,1055],[764,1056],[767,1097],[747,1096]],[[655,1130],[664,1106],[672,1096],[684,1093],[694,1086],[702,1086],[708,1094],[716,1098],[722,1112],[722,1130]]]},
  front=[[[660,1130],[664,1106],[672,1096],[684,1093],[694,1086],[702,1086],[708,1094],[716,1098],[722,1112],[722,1130]]])]))
bn=[[950,925.5],[1155,925.5],[1155,985],[950,985]]
S.append(dict(id='bridge',view='2-river',land='river',what='the cloth on the rail of the lantern bridge',size=1,test='banner',faces=[
 dict(kind='built',draw='banner',built='bridge',quad=bn,box=[930,905,245,100],ink=[1664,484],size=[8.3,2.4],x=[1,1,2.1,1],rest=.55),
 dict(kind='mirror',of=0,quad=[[930,1112],[1175,1112],[1175,1012],[930,1012]],box=[930,1012,245,100],x=[.30,0,0,0],rest=.5)]))
json.dump(dict(note='see lab/town/signs/README.txt',signs=S),open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../test/worldmenu/ring/signs.json'),'w'),indent=1); print(len(S))
