import re
b=open('/home/user/lab/al/build.py').read().replace("'alley: '","'deepsea: '").replace('rooms/alley-','rooms/deepsea-').replace('/al/alley_src.js','/ds/sea_src.js').replace('rooms/alley.js','rooms/deepsea.js').replace("alley's pictures","sea's pictures")
b=b.replace('r("t.h = im.naturalHeight;","t.h = im.naturalHeight / (cut > 1 ? cut : 1);")','r("t.h = im.naturalHeight;","t.h = im.naturalHeight / (cut > 1 ? 4 : 1);")').replace("cut > 1 ? cut : 1);\")","cut > 1 ? 4 : 1);\")").replace("cut > 1 ? P.stack : P.lay","cut > 4 ? P.raw4 : P.lay").replace("n: cut, h: t.h","h: t.h").replace("gl.SRGB8_ALPHA8","gl.SRGB8_ALPHA8")
b=b.replace('src=open(',"assert helpers.count('up(t.t, gl.SRGB8_ALPHA8, lv)')==1; helpers=helpers.replace('up(t.t, gl.SRGB8_ALPHA8, lv)','up(t.t, cut > 4 ? gl.RGBA8 : gl.SRGB8_ALPHA8, lv)')\nsrc=open(",1)
exec(b)
