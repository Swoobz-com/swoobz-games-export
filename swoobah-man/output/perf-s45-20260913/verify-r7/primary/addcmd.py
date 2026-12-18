# -*- coding: utf-8 -*-
import json, io, sys
d = json.load(io.open('commands.json', encoding='utf8'))
rows = json.load(io.open(sys.argv[1], encoding='utf8'))
key = sys.argv[2] if len(sys.argv) > 2 else 'commands'
if isinstance(rows, list):
    d.setdefault(key, []).extend(rows)
else:
    d[key] = rows
io.open('commands.json', 'w', encoding='utf8', newline='\n').write(json.dumps(d, indent=1, ensure_ascii=False))
print(key, 'now', len(d[key]) if isinstance(d[key], list) else 'set')
