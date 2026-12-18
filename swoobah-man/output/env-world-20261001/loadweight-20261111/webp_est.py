# Estimate, without touching the game tree: size of every PNG the board downloads when re-encoded
# as lossless WebP (pixel-identical), lossy WebP q90, and lossy q90 at half resolution (a phone tier).
import json, os, sys, io, collections
from PIL import Image
root, weigh = sys.argv[1], sys.argv[2]
rows = json.load(open(weigh))  # not the full list; re-walk via request groups is not possible, so read urls file
urls = [l.strip() for l in open(sys.argv[3]) if l.strip()]
tot = collections.Counter(); per = collections.defaultdict(collections.Counter); bad = 0; identical = 0; n = 0
for u in urls:
    if not u.lower().endswith('.png'): continue
    p = os.path.join(root, u.lstrip('/'))
    if not os.path.exists(p): bad += 1; continue
    im = Image.open(p); im.load()
    if im.mode not in ('RGB', 'RGBA'): im = im.convert('RGBA')
    g = u.split('/')[2] if u.startswith('/assets/') else u.split('/')[1]
    src = os.path.getsize(p)
    b = io.BytesIO(); im.save(b, 'WEBP', lossless=True, quality=80, method=4); ll = b.tell()
    b.seek(0); back = Image.open(b).convert(im.mode)
    if back.tobytes() == im.tobytes(): identical += 1
    b = io.BytesIO(); im.save(b, 'WEBP', quality=90, method=4); q90 = b.tell()
    half = im.resize((max(1, im.width // 2), max(1, im.height // 2)), Image.LANCZOS)
    b = io.BytesIO(); half.save(b, 'WEBP', quality=90, method=4); h90 = b.tell()
    for k, v in (('png', src), ('lossless', ll), ('q90', q90), ('half_q90', h90)):
        tot[k] += v; per[g][k] += v
    n += 1
mb = lambda x: f"{x/1048576:7.2f}"
print('files', n, 'missing', bad, 'lossless round-trip identical', identical)
print('group'.ljust(18), '   png  lossless   q90  half_q90')
for g, c in sorted(per.items(), key=lambda kv: -kv[1]['png']):
    print(g.ljust(18), mb(c['png']), mb(c['lossless']), mb(c['q90']), mb(c['half_q90']))
print('TOTAL'.ljust(18), mb(tot['png']), mb(tot['lossless']), mb(tot['q90']), mb(tot['half_q90']))
