"""The fonts the pictures were drawn with, found by fc-match where there is one, else their nearest in Windows"""
import os, subprocess, shutil
from PIL import ImageFont
F = 'C:/Windows/Fonts/'; WIN = {'Inter Display:black': 'seguibl.ttf', 'Inter Display:extrabold': 'seguibl.ttf', 'Inter:bold': 'segoeuib.ttf', 'Inter:light': 'segoeuil.ttf', 'Inter': 'segoeui.ttf', 'Caladea:bold': 'cambriab.ttf', 'Caladea:italic': 'cambriai.ttf', 'Caladea:bold:italic': 'cambriaz.ttf', 'Caladea': 'cambria.ttc', 'Carlito': 'calibri.ttf', 'Carlito:bold': 'calibrib.ttf', 'Bitstream Charter:bold:italic': 'georgiaz.ttf', 'Bitstream Charter:bold': 'georgiab.ttf', 'Bitstream Charter:italic': 'georgiai.ttf'}
def font(name, px):
    if shutil.which('fc-match'): f = subprocess.run(['fc-match', '-f', '%{file}|%{index}', name], capture_output=True, text=True).stdout.split('|'); return ImageFont.truetype(f[0], px, index=int(f[1]) if f[1].isdigit() and int(f[1]) < 50 else 0)
    return ImageFont.truetype(F + WIN.get(name, WIN.get(name.split(':')[0] + (':bold' if 'bold' in name or 'black' in name else ''), 'segoeui.ttf')), px)
