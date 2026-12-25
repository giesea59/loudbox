# the one conflict between Wizard's Study and Pirate Storm in index.html (roomCtx): Pirate's play/go/tip lines and the Wizard's beat line (milliseconds) stay both. python3 merge-ctx.py index.html
import sys, re
f = sys.argv[1]; s = open(f, newline='', encoding='utf-8').read()
m = re.search(r'<<<<<<< [^\n]*\n(.*?)=======\r?\n(.*?)>>>>>>> [^\n]*\n', s, re.S); assert m and s.count('<<<<<<<') == 1
a, b = m.group(1).splitlines(True), m.group(2).splitlines(True); assert len(a) == 2 and len(b) == 3 and 'dt * 1000' in a[1] and 'dt * 1000' not in b[2]
assert a[1].replace('dt * 1000', 'dt') == b[2]; open(f, 'w', newline='', encoding='utf-8').write(s[:m.start()] + b[0] + b[1] + a[1] + s[m.end():]); print('both kept')
