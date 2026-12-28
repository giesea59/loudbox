# draws art.svg: water and moon in engraved lines, a boat that rides on the song
import numpy as np, os
rng=np.random.default_rng(11); D=os.path.dirname(os.path.abspath(__file__))+'/'
f=lambda v:('%.1f'%v).rstrip('0').rstrip('.')
def ribbon(xs,ys,ws):   # a line that swells and thins, as a graver cuts it
    up=[f'{f(x)} {f(y-w/2)}' for x,y,w in zip(xs,ys,ws)]; dn=[f'{f(x)} {f(y+w/2)}' for x,y,w in zip(xs,ys,ws)][::-1]; return 'M'+'L'.join(up+dn)+'Z'
o=[]
# ---- the moon: lines through a ball, thicker where it is darker
R=205; cx,cy=1175,262
def noise(n,s):
    a=rng.normal(size=(n,n)); F=np.fft.fft2(a); k=np.fft.fftfreq(n); g=np.exp(-2*(np.pi*s)**2*(k[None]**2+k[:,None]**2)); r=np.real(np.fft.ifft2(F*g)); return (r-r.mean())/r.std()
N=512; maria=noise(N,34); small=noise(N,7); crat=np.zeros((N,N)); yy,xx=np.mgrid[0:N,0:N]
for i in range(70):
    x0,y0=rng.uniform(40,N-40,2); r=rng.uniform(4,20)*(rng.random()**1.5+.3); d=np.hypot(xx-x0,yy-y0)/r; crat+=np.where(d<1,.35*(xx-x0)/r,0)-np.exp(-((d-1.05)/.16)**2)*.5
dark=np.clip(maria*.9-.15,0,1.4)*.55+small*.07+crat*.42
light=[]; shade=[]
for k in range(1,82):
    y=-R+2*R*k/82; half=np.sqrt(max(0,R*R-y*y)); n=max(8,int(half/3.2)); xs=np.linspace(-half,half,n); bow=(1-(xs/R)**2)*y*.10
    iy=((y+R)/(2*R)*(N-1)).astype(int) if hasattr(y,'astype') else int((y+R)/(2*R)*(N-1)); ix=((xs+R)/(2*R)*(N-1)).astype(int); q=dark[iy,ix]; edge=(np.abs(xs)/half)**6*.5
    w=np.clip(.35+q*2.5+edge*1.4,.22,3.6); light.append(ribbon(xs,y+bow,w)); shade.append(ribbon(xs,y+bow,np.clip(2.9+q*1.1+edge,2.2,4.6)))
o.append(f'<defs><mask id="night" maskUnits="userSpaceOnUse" x="{cx-R-20}" y="{cy-R-20}" width="{2*R+40}" height="{2*R+40}"><circle cx="{cx}" cy="{cy}" r="{R+4}" fill="#fff"/><circle class="turned" cx="{cx}" cy="{cy}" r="{R+4}" fill="#000"/></mask><clipPath id="ball"><circle cx="{cx}" cy="{cy}" r="{R}"/></clipPath><radialGradient id="warm"><stop offset="0" stop-color="#ff9a3c"/><stop offset=".35" stop-color="#e8792a" stop-opacity=".55"/><stop offset="1" stop-color="#e8792a" stop-opacity="0"/></radialGradient><clipPath id="water"><path data-curve="area 0 540 1600 300"/><path d="M0 838H1600V910H0z"/></clipPath></defs>')
o.append(f'<g class="moon"><g clip-path="url(#ball)"><g transform="translate({cx} {cy})"><path class="ink" d="{"".join(light)}"/></g><g mask="url(#night)"><path class="ink" transform="translate({cx} {cy})" d="{"".join(shade)}"/></g></g><circle class="rim" cx="{cx}" cy="{cy}" r="{R}"/></g>')
# ---- thin cloud, only lines
cl=[]
for (x0,y0,L,m) in [(905,196,300,7),(1190,330,420,9),(880,398,260,5)]:
    for k in range(m):
        a=x0+rng.uniform(-30,60)+abs(k-m/2)*16; b=x0+L-rng.uniform(-30,60)-abs(k-m/2)*18; xs=np.linspace(a,b,26); t=np.linspace(0,1,26); cl.append(ribbon(xs,y0+k*5.2+np.sin(xs/47+k*.4)*1.4,np.sin(t*np.pi)**.6*2.1+.12))
o.append(f'<g class="cloud"><path class="paper" d="{"".join(cl)}"/><path class="ink" transform="translate(0 2.6)" d="{"".join(cl)}"/></g>')
# ---- the water: the same strokes, closer and heavier with the depth, all cut off at the song's own line
wa=[]; y=536; k=0
while y<908:
    dep=(y-536)/372; xs=np.linspace(0,1600,150); ph=rng.uniform(0,6.28); amp=1.2+2.6*dep; per=70+130*dep
    ys=y+np.sin(xs/per*2*np.pi+ph)*amp+np.sin(xs/(per*2.7)*2*np.pi+ph*2)*amp*.8; w=np.clip(.7+dep*2.4+np.sin(xs/per*2*np.pi+ph+1.2)*(.55+dep*1.1)+rng.normal(size=150)*.12,.16,5.2)
    gap=np.exp(-((xs-cx)/(70+260*dep))**2)*np.clip(np.sin(xs/23+k*2.1)*.6+.75,0,1); w=np.clip(w*(1-gap*.92),.08,9); wa.append(ribbon(xs,ys,w)); y+=5.3+dep*2.6; k+=1
o.append(f'<g clip-path="url(#water)"><g class="sea"><path class="ink" d="{"".join(wa)}"/></g></g><path class="edge" data-curve="line 0 540 1600 300"/>')
o.append('<path class="edge far" d="M-1600 838H0M1600 838H3200"/>')
# ---- the boat
hull='M-58 -19C-50 0 -34 9 -8 10C24 11 46 5 60 -23C40 -17 18 -14 -4 -14C-26 -14 -44 -15 -58 -19Z'
hat=''.join(ribbon(np.linspace(-52+i*3,54-i*2.5,14),np.linspace(-13+i*3.7,-15+i*3.5,14)+np.sin(np.linspace(0,np.pi,14))*3.2,np.full(14,1.0+i*.28)) for i in range(6))
o.append(f'<g class="ride"><g class="boat"><circle class="glow" cx="28" cy="-42" r="74" fill="url(#warm)"/><path class="paper" d="{hull}"/><path class="ink" d="{hat}"/><path class="line" d="{hull}"/><path class="line" d="M-6 -14L-22 6M-22 6L-70 24M16 -14V-52M16 -52C20 -56 28 -54 28 -49"/><path class="ink" d="M-20 -15C-21 -30 -16 -41 -7 -43C-9 -48 -7 -55 -1 -55C5 -55 7 -48 4 -43C10 -40 11 -28 10 -14Z"/><path class="line" d="M-14 -34C-22 -28 -24 -20 -14 -14"/><rect class="lamp" x="23.500" y="-49" width="9" height="13"/></g></g>')
open(D+'art.svg','w').write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax meet">\n'+'\n'.join(o)+'\n</svg>\n')
print(os.path.getsize(D+'art.svg')//1000,'KB')
