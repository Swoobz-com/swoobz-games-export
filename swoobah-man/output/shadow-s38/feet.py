"""S38 shadow diagnosis: foot line of every shipped sheet, in CELLS below the cell centre,
under the engine's own draw geometry."""
import os, sys, json, numpy as np
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
A = os.path.join(R, 'assets')

BOX = 128; COLS = 6
ALPHA = 8      # any ink at all (the QC's silhouette is off-plate colour, so use a low threshold)

def frames(path, n):
    im = np.array(Image.open(path).convert('RGBA'))
    out = []
    for f in range(n):
        r, c = f // COLS, f % COLS
        t = im[r*BOX:(r+1)*BOX, c*BOX:(c+1)*BOX, 3]
        ys, xs = np.nonzero(t > ALPHA)
        out.append((int(ys.min()), int(ys.max())) if len(ys) else (None, None))
    return out

def cells(py, R_, LIFT):
    """source row py (0..BOX) -> cells below the cell centre"""
    return -LIFT + (2.0*py/BOX - 1.0)*R_

P_R, P_L, P_DROP = 1.6479, 0.320, 1.18
H_R, H_L, H_DROP = 1.9806, 0.1595, 0.97
G_R, G_L, G_DROP = 1.8889, 0.5659, 0.90
RY = 0.26

rows = []
def add(tag, path, n, R_, L_, DROP, RYe):
    if not os.path.exists(path):
        rows.append((tag, 'MISSING', path)); return
    fr = frames(path, n)
    tops = [a for a,b in fr if a is not None]; bots = [b for a,b in fr if b is not None]
    f0b = fr[0][1]
    foot0 = cells(f0b+1, R_, L_); footmin = cells(min(bots)+1, R_, L_); footmax = cells(max(bots)+1, R_, L_)
    rows.append(dict(tag=tag, n=n, top_px=min(tops), bot_px_f0=f0b, bot_px_min=min(bots), bot_px_max=max(bots),
                     foot_f0=foot0, foot_min=footmin, foot_max=footmax,
                     sh_c=DROP, sh_top=DROP-RYe, sh_bot=DROP+RYe,
                     crescent_f0=(DROP+RYe)-foot0))

for k in 'DULR':
    add('thief walk %s'%k, os.path.join(A,'player','walk_%s.png'%k), 12, P_R,P_L,P_DROP, RY)
for clip,n in [('idle_break',30),('hit',72),('celebrate',30)]:
    add('thief %s D'%clip, os.path.join(A,'player-clips',clip,'walk_D.png'), n, P_R,P_L,P_DROP, RY)
for k in 'DULR':
    add('warden walk %s'%k, os.path.join(A,'hunter','walk_%s.png'%k), 12, H_R,H_L,H_DROP, RY*1.2)
for k in 'DULR':
    add('warden loom %s'%k, os.path.join(A,'hunter-loom','walk_%s.png'%k), 12, H_R,H_L,H_DROP, RY*1.2)
for clip,n in [('search',30),('lunge',60),('caught',30),('withdraw',30)]:
    for k in 'DULR':
        add('warden %s %s'%(clip,k), os.path.join(A,'hunter-clips',clip,'walk_%s.png'%k), n, H_R,H_L,H_DROP, RY*1.2)
for c in ['cyan','violet','pink','white']:
    for k in 'DULR':
        add('ghost %s walk %s'%(c,k), os.path.join(A,'ghosts-small','%s_%s.png'%(c,k)), 12, G_R,G_L,G_DROP, RY)
for c in ['cyan','violet','pink','white']:
    for clip,n in [('taunt',30),('sprint',12),('strike',12),('spook',24)]:
        for k in 'DULR':
            add('ghost %s %s %s'%(c,clip,k), os.path.join(A,'ghost-clips',c,clip,'small_%s.png'%k), n, G_R,G_L,G_DROP, RY)

print('%-26s %5s %5s %5s %5s | %8s %8s %8s | %6s %6s %6s | %8s' % (
  'sheet','n','top','b_f0','b_max','foot_f0','foot_min','foot_max','sh_top','sh_c','sh_bot','crescent'))
for r in rows:
    if not isinstance(r, dict):
        print('%-26s MISSING %s'%(r[0], r[2])); continue
    print('%-26s %5d %5d %5d %5d | %8.3f %8.3f %8.3f | %6.3f %6.3f %6.3f | %8.3f' % (
      r['tag'], r['n'], r['top_px'], r['bot_px_f0'], r['bot_px_max'], r['foot_f0'], r['foot_min'], r['foot_max'],
      r['sh_top'], r['sh_c'], r['sh_bot'], r['crescent_f0']))
