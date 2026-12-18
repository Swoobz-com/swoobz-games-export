# lw2encode.py - load weight r2 (2026-11-14): THE SHIP TIER. One full-resolution tier, quality allocated PER ASSET CLASS
# ("spend the budget where the eye lands"), the page default from r2 on (js/boardxl.js SwoobahImgTier, DEFAULT_TIER).
#
# Writes <dir>/_img/ship/<name>.webp next to every PNG the page requests (r1 cap/png-list.json, a real network capture of
# boardxl.html + boardxl.html?env=new) and the allocation table (asset, class, setting, bytes ...) as TSV.
# ADDITIVE AND RE-RUNNABLE: a ship file that already exists with the SAME bytes is left alone ("same"); one with
# DIFFERENT bytes stops the run before anything is written (never overwritten). Encoding is deterministic, so a re-run
# over an unchanged ALLOC reports every file "same".
#
# Encoder: Pillow 12.2.0 / libwebp 1.6.0 (no installs), method 6 everywhere. Settings:
#   qNN  lossy colour at quality NN; alpha (when the PNG has any) LOSSLESS (alpha_quality=100) and exact=True - as r1
#   LL   lossless (exact=True)
#   NLs  near-lossless: visible RGB rounded to a multiple of s (max error s/2 per channel), alpha and fully transparent
#        pixels untouched, then lossless. (Pillow exposes neither libwebp's near_lossless nor sharp_yuv.)
#   L-mode PNGs are grey data masks: lossless whatever the class says, as in r1.
# usage: python lw2encode.py <game root> <png-list.json> <out tsv> [--dry]
import hashlib, io, json, os, sys
from multiprocessing import Pool
import numpy as np
from PIL import Image

TIER = 'ship'

# first match wins; order = the owner's priority order (thief, ghosts + warden, dots, HUD, zone art, plates)
# Why these: r2/cap/grid-classes.txt + r2/cap/nlprobe.txt. Lossy WebP on these sprites has a CHROMA FLOOR (4:2:0): even
# q100 leaves p99 29-39 at file scale, so more lossy quality buys little; near-lossless NLs caps the error at s/2 for
# about the bytes of q50 (NL24, warden/thief) to q90 (NL16). The lossless alpha planes (~3.8 MiB) are a fixed floor, so
# the 64 ghost clip sheets (1.87 MiB of alpha alone) are where the budget has to give.
# The PLATE is the one exception to "plates lowest": _qa-lavabounce LB5 (the thief's lava-facing rim flicker, floor
# 0.60) reads the magma plate under his edge pixels. A/B on the plate alone (r2/gate-logs/abplate-*-lb.log): PNG 0.70,
# q40 0.60, q70 0.60, q80 0.58 (RED), q85 0.62, q90 0.68 - not monotonic, so only q90 restores the PNG margin. Paid for by
# thief clips NL16 -> NL24 (still max error 12 at file scale) and ghost clips q40 -> q30. (first write: plate q40,
# thief-clips NL16, ghost-clips q40 = 8.900 MiB; this ALLOC = 8.873 MiB)
ALLOC = [
    ('thief-walk',    ('assets/player/',),                       'LL'),
    ('thief-clips',   ('assets/player-clips/',),                 'NL24'),
    ('warden-walk',   ('assets/hunter/', 'assets/hunter-loom/'), 'NL8'),
    ('warden-clips',  ('assets/hunter-clips/',),                 'NL24'),
    ('ghost-walk',    ('assets/ghosts-small/',),                 'NL24'),
    ('ghost-clips',   ('assets/ghost-clips/',),                  'q30'),
    ('dots',          ('assets/pellets/',),                      'LL'),
    ('hud-sign',      ('output/rope-preview/',),                 'NL4'),
    ('zone-art',      ('assets/env-world/',),                    'q95'),
    ('rope-prop',     ('assets/rope/',),                         'q20'),
    ('plate',         ('characterpacman/',),                     'q90'),
]
CACHE = os.environ.get('LW2_CACHE', '')    # optional scratch dir: encoded bytes keyed by (png md5, setting), so --dry then a real run encode once


def _overrides():
    # --set=<class>:<setting> (repeatable) - for dry-run A/Bs only; the shipped allocation is ALLOC above
    o = {}
    for a in sys.argv:
        if a.startswith('--set='):
            k, v = a[len('--set='):].split(':'); o[k] = v
    return o


OVERRIDE = _overrides()


def classify(rel):
    for name, prefixes, setting in ALLOC:
        if name in OVERRIDE:
            setting = OVERRIDE[name]
        if rel.startswith(prefixes):
            return name, setting
    raise SystemExit('no ALLOC class for ' + rel)


def tier_path(root, rel):
    d, b = os.path.split(rel)
    return os.path.join(root, d, '_img', TIER, b[:-4] + '.webp')


def nl_quant(A, s):
    B = A.copy()
    vis = A[..., 3] > 0
    q = np.clip(np.round(A[..., :3].astype(np.float64) / s) * s, 0, 255).astype(np.uint8)
    B[..., :3][vis] = q[vis]
    return B


def encode(im0, setting):
    rgba = im0.convert('RGBA'); A = np.asarray(rgba)
    has_alpha = bool((A[..., 3] < 255).any())
    if im0.mode == 'L':
        enc, kw, setting = im0.convert('RGB'), dict(lossless=True, quality=100, method=6), 'LL(mask)'
    elif setting == 'LL':
        enc, kw = (rgba if has_alpha else rgba.convert('RGB')), dict(lossless=True, quality=100, method=6, exact=True)
    elif setting.startswith('NL'):
        if not has_alpha:
            raise SystemExit('NL is for sprites with alpha')
        enc, kw = Image.fromarray(nl_quant(A, int(setting[2:])), 'RGBA'), dict(lossless=True, quality=100, method=6, exact=True)
    else:
        q = int(setting[1:])
        if has_alpha:
            enc, kw = rgba, dict(quality=q, method=6, alpha_quality=100, exact=True)
        else:
            enc, kw = rgba.convert('RGB'), dict(quality=q, method=6)
    buf = io.BytesIO(); enc.save(buf, 'WEBP', **kw)
    return buf.getvalue(), setting, has_alpha, A


def premul(a):
    a = a.astype(np.float64); o = a.copy(); o[..., :3] = a[..., :3] * a[..., 3:4] / 255.0; return o


def box(p, k):
    H, W = p.shape[0] // k * k, p.shape[1] // k * k
    return p[:H, :W].reshape(H // k, k, W // k, k, 4).mean(axis=(1, 3))


def p99(ref, got, k):
    r = box(ref, k) if k > 1 else ref; g = box(got, k) if k > 1 else got
    vis = r[..., 3] > 0
    d = np.abs(g - r)[..., :3].max(axis=2)[vis]
    return (round(float(np.percentile(d, 99)), 2), round(float(d.max()), 2)) if d.size else (0, 0)


def work(item):
    root, rel = item
    cls, setting = classify(rel)
    src = os.path.join(root, rel)
    im0 = Image.open(src); im0.load()
    key = hashlib.md5(open(src, 'rb').read()).hexdigest() + '-' + setting + '.webp'
    if CACHE and os.path.exists(os.path.join(CACHE, key)):
        data = open(os.path.join(CACHE, key), 'rb').read()
        A = np.asarray(im0.convert('RGBA')); has_alpha = bool((A[..., 3] < 255).any())
        if im0.mode == 'L': setting = 'LL(mask)'
    else:
        data, setting, has_alpha, A = encode(im0, setting)
        if CACHE:
            os.makedirs(CACHE, exist_ok=True)
            with open(os.path.join(CACHE, key), 'wb') as f:
                f.write(data)
    back = np.asarray(Image.open(io.BytesIO(data)).convert('RGBA'))
    alpha_exact = bool((back[..., 3] == A[..., 3]).all())
    ref, got = premul(A), premul(back)
    out = tier_path(root, rel)
    state = 'new'
    if os.path.exists(out):
        state = 'same' if open(out, 'rb').read() == data else 'DIFFERENT'
    return {'path': rel, 'class': cls, 'setting': setting, 'w': im0.size[0], 'h': im0.size[1], 'mode': im0.mode,
            'alpha': has_alpha, 'alpha_exact': alpha_exact, 'png': os.path.getsize(os.path.join(root, rel)), 'bytes': len(data),
            'd1': p99(ref, got, 1), 'd2': p99(ref, got, 2), 'd4': p99(ref, got, 4), 'out': out, 'state': state, 'data': data}


if __name__ == '__main__':
    root, lst, tsv = sys.argv[1], sys.argv[2], sys.argv[3]
    dry = '--dry' in sys.argv
    items = [(root, e['path'].lstrip('/')) for e in json.load(open(lst))]
    items.sort(key=lambda i: -os.path.getsize(os.path.join(root, i[1])))
    with Pool(10) as p:
        rows = p.map(work, items, chunksize=1)
    rows.sort(key=lambda r: (r['class'], r['path']))
    # --replace-own: a ship file with different bytes may be replaced ONLY if this tool wrote it in r2 and it is still
    # byte-identical to what the ledger says it wrote (r2 tuning after a gate). Anything else stops the run.
    ledger_p = os.path.join(os.path.dirname(os.path.abspath(tsv)), 'ship-written.json')
    ledger = json.load(open(ledger_p)) if os.path.exists(ledger_p) else {}
    replace_own = '--replace-own' in sys.argv
    bad = []
    for r in rows:
        if r['state'] != 'DIFFERENT':
            continue
        cur = hashlib.md5(open(r['out'], 'rb').read()).hexdigest()
        if replace_own and ledger.get(r['out']) == cur:
            r['state'] = 'replace-own'
        else:
            bad.append(r['out'])
    if bad and not dry:
        raise SystemExit('refusing to overwrite %d existing ship files with different bytes, e.g. %s' % (len(bad), bad[0]))
    noexact = [r['path'] for r in rows if not r['alpha_exact']]
    if noexact:
        raise SystemExit('alpha not exact for ' + ', '.join(noexact[:5]))
    wrote = 0
    if not dry:
        for r in rows:
            if r['state'] in ('new', 'replace-own'):
                os.makedirs(os.path.dirname(r['out']), exist_ok=True)
                with open(r['out'], 'xb' if r['state'] == 'new' else 'wb') as f:
                    f.write(r['data'])
                ledger[r['out']] = hashlib.md5(r['data']).hexdigest()
                wrote += 1
        with open(ledger_p, 'w', newline='\n') as f:
            json.dump(ledger, f, indent=0, sort_keys=True)
    with open(tsv, 'w', newline='\n', encoding='utf-8') as f:
        f.write('# ship tier allocation (lw2encode.py). setting: qNN lossy colour + lossless exact alpha; LL lossless; NLs near-lossless step s.\n')
        f.write('# d1/d2/d4 = p99 | max of the premultiplied RGB delta vs the PNG over visible pixels, at file scale, 1/2 and 1/4 (2x2 / 4x4 box)\n')
        f.write('asset\tclass\tsetting\tw\th\tpng_bytes\tship_bytes\td1_p99\td1_max\td2_p99\td2_max\td4_p99\td4_max\n')
        for r in rows:
            f.write('\t'.join(str(x) for x in (r['path'], r['class'], r['setting'], r['w'], r['h'], r['png'], r['bytes'],
                                               r['d1'][0], r['d1'][1], r['d2'][0], r['d2'][1], r['d4'][0], r['d4'][1])) + '\n')
    by = {}
    for r in rows:
        b = by.setdefault(r['class'], [0, 0, 0, r['setting']]); b[0] += 1; b[1] += r['png']; b[2] += r['bytes']
    for k, (n, pb, sb, s) in by.items():
        print('%-14s %-9s n=%3d png %7.3f MiB -> ship %6.3f MiB' % (k, s, n, pb / 1048576, sb / 1048576))
    print('files', len(rows), 'ship total %.3f MiB' % (sum(r['bytes'] for r in rows) / 1048576),
          '| new', sum(r['state'] == 'new' for r in rows), 'same', sum(r['state'] == 'same' for r in rows),
          'replace-own', sum(r['state'] == 'replace-own' for r in rows), '| wrote', wrote, '(dry)' if dry else '')
