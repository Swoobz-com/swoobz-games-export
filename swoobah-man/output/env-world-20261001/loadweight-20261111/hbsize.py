import os, sys, collections
root = sys.argv[1]
tot = collections.Counter(); n = collections.Counter(); rows = []
for d, _, fs in os.walk(root):
    for f in fs:
        full = os.path.join(d, f)
        p = os.path.relpath(full, root).replace(os.sep, '/')
        rows.append((os.path.getsize(full), p))

def cls(p):
    pl = '/' + p.lower()
    if 'pretty' in pl: return 'x-not-shipped(pretty)'
    if '/hd/' in pl: return 'atlas-hd'
    if '/sd/' in pl: return 'atlas-sd'
    e = pl.rsplit('.', 1)[-1]
    if e == 'skel': return 'skeletons'
    if e in ('js', 'css', 'html'): return 'code'
    if e in ('mp3', 'ogg', 'm4a', 'webm', 'wav', 'aac'): return 'audio'
    if e in ('webp', 'png', 'jpg', 'xml', 'fnt', 'woff', 'woff2', 'ttf', 'svg'): return 'images+fonts'
    return 'other:' + e

for s, p in rows:
    c = cls(p); tot[c] += s; n[c] += 1
for c in sorted(tot, key=tot.get):
    print(f"{tot[c]/1048576:8.2f} MiB {n[c]:4d} files  {c}")
print('largest:')
for s, p in sorted(rows)[-14:]:
    print(f"{s/1048576:7.2f}  {p}")
common = sum(v for k, v in tot.items() if k not in ('atlas-hd', 'atlas-sd', 'x-not-shipped(pretty)'))
print('common', round(common/1048576, 2), 'desktop(hd)', round((common+tot['atlas-hd'])/1048576, 2),
      'phone(sd)', round((common+tot['atlas-sd'])/1048576, 2))
