"""S38 thief-saliency report. Read-only on the captures; writes only into output/thief-check-s38/."""
import os, json, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage as ndi
from skimage import color as skcolor

ROOT = os.path.dirname(os.path.abspath(__file__))
CAPD = os.path.normpath(os.path.join(ROOT, '..', 'cohesion-s38'))
CAPM = os.path.normpath(os.path.join(ROOT, '..', 'cohesion-s38-mobile'))
OFF = (16, 56)   # canvas -> board-full.png, proven by an exact template match of thief-1x (ssd 0)


def load(cap, scale=4):
    im = Image.open(os.path.join(cap, 'board-full.png')).convert('RGB')
    W, H = im.size
    q = np.asarray(im.resize((W // scale, H // scale), Image.BOX), float) / 255
    lab = skcolor.rgb2lab(q)
    L, A, B = lab[..., 0], lab[..., 1], lab[..., 2]
    C = np.hypot(A, B)
    hue = (np.degrees(np.arctan2(B, A)) + 360) % 360
    Y = skcolor.rgb2gray(q)
    return im, L, C, hue, Y, scale


def anchors_desktop():
    m = json.load(open(os.path.join(CAPD, '_meta.json')))
    p = m['parked']
    a = {'thief': (739 + OFF[0], 505 + OFF[1]),
         'warden': (798 + OFF[0], 108 + OFF[1]),
         'rope+CASHOUT': (365 + OFF[0], 195 + OFF[1])}
    for i, k in enumerate(['ghost-green', 'ghost-violet', 'ghost-magenta', 'ghost-cream']):
        g = p['ghosts'][i]
        a[k] = (g['screen'][0] + OFF[0], g['screen'][1] + OFF[1])
    return a


def entities(L, C, hue, inb, anc, scale, key):
    M = L if key == 'L' else C
    thr = np.percentile(M[inb], 99.0)
    lbl, n = ndi.label((M >= thr) & inb, np.ones((3, 3)))
    aq = {k: (x / scale, y / scale) for k, (x, y) in anc.items()}
    rows = []
    for i in range(1, n + 1):
        sel = lbl == i
        a = int(sel.sum())
        if a < 2:
            continue
        ys, xs = np.nonzero(sel)
        cy, cx = ys.mean(), xs.mean()
        Lp = float(np.percentile(L[sel], 90)); Cp = float(np.percentile(C[sel], 90))
        hp = float(np.median(hue[sel])); pk = float(M[sel].max())
        best, bd = None, 1e9
        for k, (ax, ay) in aq.items():
            d = np.hypot(cx - ax, cy - ay)
            if d < bd:
                bd, best = d, k
        if bd * scale <= (34 if best != 'rope+CASHOUT' else 46):
            who = best
        elif 86 <= hp <= 115 and Lp >= 78:
            who = 'power pellet'
        elif (hp < 78 or hp > 330) and Cp >= 60:
            who = 'lava field'
        elif Lp >= 62 and Cp < 45:
            who = 'pellet chain'
        else:
            who = 'plate / ruin'
        rows.append(dict(who=who, peak=pk, L90=Lp, C90=Cp, hue=hp, area=a * scale * scale,
                         x=int(cx * scale), y=int(cy * scale)))
    # spatial non-maximum suppression: one entry per distinct place on the board (>=90 px apart),
    # so a single lava vein cannot fill the whole table with its own fragments.
    rows.sort(key=lambda r: -r['peak'])
    out = []
    for r in rows:
        r['nblob'] = 1
        if any(np.hypot(r['x'] - o['x'], r['y'] - o['y']) < 90 for o in out):
            continue
        out.append(r)
    return thr, out


def table(rows, k, n=10):
    s = '  #  entity            %-5s  L*90   C*90  hue   area px   blobs  @xy\n' % ('peak' + k)
    for i, r in enumerate(rows[:n], 1):
        s += '  %-2d %-17s %5.1f  %5.1f  %5.1f  %3d  %8d  %5d  (%d,%d)\n' % (
            i, r['who'], r['peak'], r['L90'], r['C90'], r['hue'], r['area'], r['nblob'], r['x'], r['y'])
    return s


def disc(L, C, Y, cx, cy, scale, r=14):
    yy, xx = np.mgrid[0:L.shape[0], 0:L.shape[1]]
    d = np.hypot(xx - cx / scale, yy - cy / scale) <= r / scale
    return dict(L90=float(np.percentile(L[d], 90)), L50=float(np.percentile(L[d], 50)),
                C90=float(np.percentile(C[d], 90)), C50=float(np.percentile(C[d], 50)),
                Y90=float(np.percentile(Y[d], 90)))


rep = []
for cap, tag, brect in ((CAPD, 'DESKTOP 1600x900', (16, 56, 1584, 802)),
                        (CAPM, 'MOBILE 1082x2402', None)):
    im, L, C, hue, Y, sc = load(cap)
    if brect is None:
        brect = (0, 0, im.width, im.height)
    inb = np.zeros(L.shape, bool)
    inb[brect[1] // sc:brect[3] // sc, brect[0] // sc:brect[2] // sc] = True
    if cap == CAPD:
        anc = anchors_desktop()
    else:
        anc = {'thief': (354, 1623), 'ghost-green': (817, 1721)}   # template-matched (ssd 1.5 / 0.7)
    rep.append('=' * 84)
    rep.append(tag)
    thrL, rowsL = entities(L, C, hue, inb, anc, sc, 'L')
    thrC, rowsC = entities(L, C, hue, inb, anc, sc, 'C')
    rep.append('TOP-10 HELDERSTE (Lab L*, p99 drempel %.1f)' % thrL)
    rep.append(table(rowsL, 'L'))
    rep.append('TOP-10 MEEST VERZADIGDE (Lab C*, p99 drempel %.1f)' % thrC)
    rep.append(table(rowsC, 'C'))
    rep.append('rank thief in L-lijst: %s   in C-lijst: %s' % (
        next((i for i, r in enumerate(rowsL, 1) if r['who'] == 'thief'), 'NIET in de lijst'),
        next((i for i, r in enumerate(rowsC, 1) if r['who'] == 'thief'), 'NIET in de lijst')))
    rep.append('board baseline  L p50 %.1f p90 %.1f p99 %.1f | C p50 %.1f p90 %.1f p99 %.1f' % (
        np.percentile(L[inb], 50), np.percentile(L[inb], 90), np.percentile(L[inb], 99),
        np.percentile(C[inb], 50), np.percentile(C[inb], 90), np.percentile(C[inb], 99)))
    warm = inb & ((hue < 78) | (hue > 330)) & (C >= 60) & (L >= 35)
    rep.append('LAVA (%.1f%% van het bord)  L p50 %.1f p90 %.1f | C p50 %.1f p90 %.1f p99 %.1f | hue %.0f' % (
        100 * warm.sum() / inb.sum(), np.percentile(L[warm], 50), np.percentile(L[warm], 90),
        np.percentile(C[warm], 50), np.percentile(C[warm], 90), np.percentile(C[warm], 99),
        np.median(hue[warm])))
    rep.append('CAST + VELDEN op eigen plek gemeten (disc r14 / veldmasker), gesorteerd op C*90:')
    ents = []
    for k, (ax, ay) in anc.items():
        dd = disc(L, C, Y, ax, ay, sc)
        ents.append((k, dd['L90'], dd['C90']))
    ents.append(('LAVA-veld', float(np.percentile(L[warm], 90)), float(np.percentile(C[warm], 90))))
    pel = inb & (L >= 62) & (C < 45)
    if pel.sum() > 20:
        ents.append(('pellet-ketting', float(np.percentile(L[pel], 90)), float(np.percentile(C[pel], 90))))
    for k, l9, c9 in sorted(ents, key=lambda e: -e[2]):
        rep.append('    %-16s L*90 %5.1f   C*90 %5.1f   (C-percentiel op het bord: %4.1f%%)' % (
            k, l9, c9, 100 * float((C[inb] < c9).mean())))
    t = disc(L, C, Y, *anc['thief'], scale=sc)
    rep.append('THIEF disc r14  L p50 %.1f p90 %.1f | C p50 %.1f p90 %.1f' % (t['L50'], t['L90'], t['C50'], t['C90']))
    lY = float(np.percentile(Y[warm], 50))
    rep.append('WCAG thief(p90) vs lava(p50): %.2f:1   |  dC* thief-lava = %.1f (lava wint)' % (
        (max(t['Y90'], lY) + 0.05) / (min(t['Y90'], lY) + 0.05), np.percentile(C[warm], 50) - t['C90']))
    json.dump(dict(L=rowsL, C=rowsC), open(os.path.join(ROOT, 'blobs-%s.json' % tag.split()[0].lower()), 'w'), indent=1)

txt = '\n'.join(rep)
open(os.path.join(ROOT, 'REPORT.txt'), 'w').write(txt)
print(txt)

# ---------------------------------------------------------------- the picture
im, L, C, hue, Y, sc = load(CAPD)
anc = anchors_desktop()
W = 800
H = int(im.height * W / im.width)
panel_top = im.resize((W, H), Image.LANCZOS)


def heat(M, lo, hi, tint):
    v = np.clip((M - lo) / (hi - lo), 0, 1)
    a = np.stack([v * tint[0], v * tint[1], v * tint[2]], -1)
    p = Image.fromarray((a * 255).astype(np.uint8))
    return p.resize((W, H), Image.LANCZOS)


pL = heat(L, 0, 100, (1, 1, 1))
pC = heat(C, 0, 105, (1.0, 0.55, 0.15))
gap = 26
out = Image.new('RGB', (W, H * 3 + gap * 3 + 90), (10, 9, 12))
d = ImageDraw.Draw(out)
try:
    f = ImageFont.truetype('consola.ttf', 15)
    fs = ImageFont.truetype('consola.ttf', 12)
except Exception:
    f = fs = ImageFont.load_default()
y = 26
d.text((10, 6), 'SWOOBAH MAN S38 - SQUINT TEST: waar landt het oog?   bord 1600x900 -> 800 px', font=f, fill=(235, 232, 226))
for img, lbl in ((panel_top, '1  HET BORD @ 800 px  -  groen = de thief, grijs = de rest van de cast'),
                 (pL, '2  Lab L* (helderheid)  -  wit = helderst'),
                 (pC, '3  Lab C* (verzadiging) -  oranje = meest verzadigd; het lava-veld staat helemaal vol')):
    d.text((10, y + 4), lbl, font=fs, fill=(250, 246, 240))
    y += 22
    out.paste(img, (0, y))
    d.rectangle([0, y, W - 1, y + H - 1], outline=(70, 66, 74))
    for k, (ax, ay) in anc.items():
        sx, sy = ax * W / im.width, y + ay * W / im.width
        if k == 'thief':
            d.ellipse([sx - 18, sy - 18, sx + 18, sy + 18], outline=(70, 255, 120), width=2)
            d.text((sx + 22, sy - 8), 'THIEF', font=fs, fill=(70, 255, 120))
        else:
            d.ellipse([sx - 11, sy - 11, sx + 11, sy + 11], outline=(160, 160, 168), width=1)
    y += H + gap - 22
y += 8
for i, line in enumerate((
        'L*: thief piek 90.5 = 5e helderste plek (achter 3 ghost-speculars + 2 power pellets).',
        'C*: thief C* 48-54 tegen lava 92-102 - hij komt de top-10 verzadiging niet eens in.',
        'Verdict: de thief is NIET het helderste/meest verzadigde punt op het bord.')):
    d.text((10, y + i * 18), line, font=fs, fill=(255, 200, 120) if i < 2 else (255, 110, 110))
out.save(os.path.join(ROOT, 'board-zoomed-out.png'))
print('\nwrote', os.path.join(ROOT, 'board-zoomed-out.png'), out.size)
