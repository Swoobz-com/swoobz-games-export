# r3c: compare control crops. python padcmp.py <dirNew> <dirPre>
# idle new vs idle pre (same control, same clip if boxes agree), f1 vs pre (press response), after10 vs idle (same page)
import sys, json, os
from PIL import Image, ImageChops
dn, dp = sys.argv[1], sys.argv[2]
rn = json.load(open(os.path.join(dn, 'res.json'))); rp = json.load(open(os.path.join(dp, 'res.json')))
def cnt(a, b, thr=8):
    a = Image.open(a).convert('RGB'); b = Image.open(b).convert('RGB')
    if a.size != b.size: return 'size %s vs %s' % (a.size, b.size)
    d = ImageChops.difference(a, b); px = d.load(); n = 0
    for y in range(d.size[1]):
        for x in range(d.size[0]):
            r, g, bb = px[x, y]
            if r + g + bb > thr: n += 1
    return '%d/%d' % (n, d.size[0] * d.size[1])
for s, r in rn['controls'].items():
    n = s.replace('#', '_').replace(' ', '_').replace('.', '_').replace('[', '_').replace(']', '_').replace('=', '_')
    import re; n = re.sub('[^a-zA-Z0-9]+', '_', s)
    p = os.path.join(dp, n + '_idle.png')
    pre = cnt(os.path.join(dn, n + '_idle.png'), p) if os.path.exists(p) else 'no pre crop'
    boxp = rp['controls'].get(s, {}).get('box0')
    print('%-26s idle-vs-pre3b %-14s box new %s pre %s | f1-vs-before %-14s | after10-vs-idle %-14s | moved %s cls0 %r scale0 %.3f f1 %.3f sc10 %.3f' % (
        s, pre, r['box0'][:4], boxp[:4] if boxp else None,
        cnt(os.path.join(dn, n + '_f1.png'), os.path.join(dn, n + '_pre.png')),
        cnt(os.path.join(dn, n + '_after10.png'), os.path.join(dn, n + '_idle.png')),
        r['moved'], r['box0'][4], r['scale0'], r['scaleF1'], r['scale10']))
print('errs new', rn['errs'], 'pre', rp['errs'])
