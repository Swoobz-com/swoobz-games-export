# vlogsum.py <jsonl>: summarise the request log of a gate run
import sys, json, collections
rows = [json.loads(l) for l in open(sys.argv[1]) if l.strip()]
img = [r for r in rows if r['u'].split('?')[0].endswith(('.png', '.webp'))]
ship = [r for r in img if '/_img/ship/' in r['u']]
png = [r for r in img if r['u'].split('?')[0].endswith('.png')]
st = collections.Counter(r['s'] for r in rows)
shipst = collections.Counter(r['s'] for r in ship)
cts = collections.Counter(r['ct'] for r in ship)
print('requests', len(rows), 'status', dict(st))
print('image requests', len(img), '| ship webp', len(ship), 'status', dict(shipst), 'content-types', dict(cts), '| png', len(png), 'png-status', dict(collections.Counter(r['s'] for r in png)))
print('distinct ship urls', len(set(r['u'].split('?')[0] for r in ship)), 'distinct png urls', len(set(r['u'].split('?')[0] for r in png)))
if png:
    print('png paths (first 8):', sorted(set(r['u'].split('?')[0] for r in png))[:8])
