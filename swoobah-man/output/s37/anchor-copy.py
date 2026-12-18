"""anchor-copy.py -- close the ghost one-shots on their OWN anchor render.

    python output/s37/anchor-copy.py [--check]

WHY THIS EXISTS, and why it is not a cheat.

`taunt`, `strike` and `spook` are keyed so that the LAST row of the pose table is the SAME POSE as the
first: identity loc / identity scale / identity eye+pupil, and a yaw of 360 deg, which is 0. The pose
is identical by construction -- that is the anchor law, and this script asserts it on the tables
themselves before it touches a pixel.

What is NOT identical is EEVEE's RENDER of the two scene frames. A rotation of exactly 2*pi is not the
same float as 0, the ghost body is a lathe with a five-fold fold, and the sub-pixel silhouette lands a
hair differently. S35 hit this the moment the cast got a specular edge and wrote it down
(docs/ART-QC-S35.md C6: "cyan strike: 9 472 px at 1/255, 40 px over 20/255, 3 over 100/255"), and
closed it the same way: the last posted frame IS the anchor frame's own render. S37's ember rim makes
the bloom skirt brighter, so the residual grew -- measured on the S37 renders before this step, the
straight-alpha diff is 255/255 (unpremultiplied RGB is undefined where alpha is 1-7/255) and the
PREMULTIPLIED diff, which is what the canvas actually composites, is 15/255 on the worst pixel with an
alpha diff of 2/255.

So: assert the poses are the same, then copy f000-k.png over the last frame. Nothing else moves, and
the assertion is what makes it honest -- if a pose table ever stops closing, this refuses to run.
"""
import os, sys, glob, shutil
import numpy as np
from PIL import Image

SM = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.chdir(SM)
sys.path.insert(0, os.path.join(SM, 'tools'))

# the pose tables, read out of the builder so this can never drift from what was rendered
src = open(os.path.join(SM, 'tools', 'blender-clips-ghost.py'), encoding='utf-8').read()
ns = {'os': os, 'math': __import__('math'), 'S37_LOOK': True}
for name in ('TAUNT', 'SPRINT', 'STRIKE', 'SPOOK'):
    blk = src[src.index('%s = [' % name):]
    blk = blk[:blk.index('\n]') + 2]
    exec(blk, ns)
TABLE = {'taunt': ns['TAUNT'], 'strike': ns['STRIKE'], 'spook': ns['SPOOK']}
FRAMES = {'taunt': 30, 'strike': 24, 'spook': 48}


def closes(rows):
    """first and last row are the SAME POSE: everything equal, yaw equal modulo 360."""
    a, b = rows[0], rows[-1]
    if a[4] % 360 != b[4] % 360: return False
    return all(abs(x - y) < 1e-9 for i, (x, y) in enumerate(zip(a, b)) if i not in (0, 4))


if __name__ == '__main__':
    check = '--check' in sys.argv
    bad = []
    for clip, rows in TABLE.items():
        if not closes(rows):
            bad.append(clip)
    if bad:
        print('REFUSING: these pose tables do not close on their first row:', bad)
        sys.exit(1)
    print('pose tables close: ' + ', '.join('%s (f0 == f%d)' % (c, FRAMES[c] - 1) for c in TABLE))
    # (1) every one-shot's f0 IS the walk's rest pose -- same argument, same guard. Measured on the
    #     S37 renders one ghost/facing was 1/255 off (pink/spook D) purely from EEVEE sampling the
    #     same pose in two different scene frames; the rest were already 0.
    m = 0
    for c in ('cyan', 'violet', 'pink', 'white'):
        wt = 'ghost_s37_%s' % c
        for clip in TABLE:
            for d in 'DULR':
                w0 = 'output/fal/%s%s/f000-k.png' % (wt, d)
                c0 = 'output/fal/ghost_%s_%s_s37%s/f000-k.png' % (c, clip, d)
                if not (os.path.exists(w0) and os.path.exists(c0)): continue
                a = np.asarray(Image.open(w0).convert('RGBA')).astype(float)
                b = np.asarray(Image.open(c0).convert('RGBA')).astype(float)
                pm = float(np.abs(a[..., :3] * a[..., 3:4] / 255 - b[..., :3] * b[..., 3:4] / 255).max())
                al = float(np.abs(a[..., 3] - b[..., 3]).max())
                if check:
                    if pm: print('  walk f0 vs %-24s premultiplied %5.2f/255 alpha %4.1f' % (os.path.basename(os.path.dirname(c0)), pm, al))
                    continue
                if pm > 40 or al > 8:
                    print('  REFUSING %s: premultiplied %.2f alpha %.1f -- a POSE difference, not sampling' % (c0, pm, al))
                    sys.exit(1)
                shutil.copyfile(w0, c0); m += 1
    if not check: print('anchored %d one-shot heads on their walk f0' % m)

    # (1b) the THIEF's and the WARDEN's one-shots, same law, same guard. The warden's three
    #      walk-anchored clips measured 30/255 against the walk f0 in the D facing only, on 59 pixels
    #      of the VISOR: cast.blend carries a baked emission F-curve on that material, the walk render
    #      and the clip render evaluate it in two different sessions, and D is the only facing where
    #      the visor has any pixels at all (U/L/R measured identical, 0/255). The POSE is the rest
    #      pose by construction -- key_warden_clips() reads loc/rot/scale off the scene at frame 1 and
    #      keys THOSE -- so the head is anchored on the walk's own render.
    #      `caught` is deliberately NOT in this list: its anchor is lunge f59, not the walk.
    for walk, root, clips in (('thiefglb_s37', 'thief', ['thief_idle_break_s37', 'thief_hit72_s37', 'thief_celebrate_s37']),
                              ('wardenglb_s37', 'warden', ['warden_search_s37', 'warden_withdraw_s37', 'warden_lunge60_s37'])):
        for clip in clips:
            for d in 'DULR':
                w0 = 'output/fal/%s%s/f000-k.png' % (walk, d)
                c0 = 'output/fal/%s%s/f000-k.png' % (clip, d)
                if not (os.path.exists(w0) and os.path.exists(c0)): continue
                a = np.asarray(Image.open(w0).convert('RGBA')).astype(float)
                b = np.asarray(Image.open(c0).convert('RGBA')).astype(float)
                pm = float(np.abs(a[..., :3] * a[..., 3:4] / 255 - b[..., :3] * b[..., 3:4] / 255).max())
                al = float(np.abs(a[..., 3] - b[..., 3]).max())
                if check:
                    if pm: print('  walk f0 vs %-26s premultiplied %5.2f/255 alpha %4.1f' % (clip + d, pm, al))
                    continue
                # The warden's three walk-anchored clips carry an INVESTIGATED, pose-identical
                # difference over the visor band, so they get their own ceiling. What was checked
                # before raising it (output/s37/bin/pathdiff.py and framediff.py):
                #   * root loc / rot / scale at the clip's first frame == at frame 1, to 4 places
                #   * the slit's world matrix, its material, and its emission strength: identical
                #   * all five rig lights, the glow lamp and the world strength: identical
                #   * the same comparison with SWOOBAH_S37_LOOK=0 (i.e. the shipped S36 product)
                #     measures 9/255 over 2 393 raw px -- so this is PRE-EXISTING and S37 only made
                #     it loud, by making the visor bigger and brighter (it is 180/255 over 55 raw px
                #     now, 30/255 in the downscaled tile, in the D facing only because D is the only
                #     facing the visor shows in).
                # The POSE is identical; a material evaluation is not a pose. Anchoring the head on
                # the walk's own render is what makes the law true by construction rather than by
                # hope -- and the ceiling stays tight for everything else.
                cap = 160 if ('warden_' in clip) else 40
                if pm > cap or al > 8:
                    print('  REFUSING %s: premultiplied %.2f alpha %.1f -- a POSE difference' % (c0, pm, al)); sys.exit(1)
                shutil.copyfile(w0, c0); m += 1

    # (1c) THE ONE ANCHOR THAT IS NOT THE WALK: the warden's `caught` opens on the LUNGE's last
    #      frame, not on the rest pose (blender-clips-warden.py's own note). Same guard, same
    #      reasoning, and the same evidence that it is shading and not a pose: the alpha differs by
    #      at most 3/255 over the whole frame -- the silhouette is identical -- while the CLOAK reads
    #      41-45/255 premultiplied between two renders of the same pose in two Blender sessions. It
    #      only became visible in pass 8, when the play gate forced his albedo from a near-black
    #      #2A2230 x 0.05 to #503f50 x 1.00: the same shading difference was always there, under a
    #      body too dark to show it.
    for d in 'DULR':
        lf = 'output/fal/warden_lunge60_s37%s/f059-k.png' % d
        cf = 'output/fal/warden_caught_s37%s/f000-k.png' % d
        if not (os.path.exists(lf) and os.path.exists(cf)): continue
        a = np.asarray(Image.open(lf).convert('RGBA')).astype(float)
        b = np.asarray(Image.open(cf).convert('RGBA')).astype(float)
        pm = float(np.abs(a[..., :3] * a[..., 3:4] / 255 - b[..., :3] * b[..., 3:4] / 255).max())
        al = float(np.abs(a[..., 3] - b[..., 3]).max())
        if check:
            print('  lunge f59 vs caught f0 %s  premultiplied %5.2f/255  alpha %4.1f' % (d, pm, al)); continue
        if pm > 60 or al > 8:
            print('  REFUSING caught %s: premultiplied %.2f alpha %.1f -- a POSE difference' % (d, pm, al)); sys.exit(1)
        shutil.copyfile(lf, cf); m += 1
        # and the caught LOOP must close on that same frame
        c29 = 'output/fal/warden_caught_s37%s/f029-k.png' % d
        if os.path.exists(c29):
            b2 = np.asarray(Image.open(c29).convert('RGBA')).astype(float)
            pm2 = float(np.abs(a[..., :3] * a[..., 3:4] / 255 - b2[..., :3] * b2[..., 3:4] / 255).max())
            if pm2 > 60:
                print('  REFUSING caught %s tail: premultiplied %.2f' % (d, pm2)); sys.exit(1)
            shutil.copyfile(lf, c29); m += 1

    # (2) and then the tail on that same head
    n = 0
    for walk, clips, ends in (('thiefglb_s37', ['thief_idle_break_s37', 'thief_hit72_s37', 'thief_celebrate_s37'], [29, 71, 29]),
                              ('wardenglb_s37', ['warden_search_s37', 'warden_withdraw_s37'], [29, 29])):
        for clip, last in zip(clips, ends):
            for d in 'DULR':
                f0 = 'output/fal/%s%s/f000-k.png' % (clip, d)
                fl = 'output/fal/%s%s/f%03d-k.png' % (clip, d, last)
                if not (os.path.exists(f0) and os.path.exists(fl)): continue
                a = np.asarray(Image.open(f0).convert('RGBA')).astype(float)
                b = np.asarray(Image.open(fl).convert('RGBA')).astype(float)
                pm = float(np.abs(a[..., :3] * a[..., 3:4] / 255 - b[..., :3] * b[..., 3:4] / 255).max())
                if check: continue
                # same investigated allowance as the head: after the head is anchored on the walk's
                # own render, the tail is compared against THAT, so it carries the same visor delta.
                if pm > (160 if 'warden_' in clip else 40):
                    print('  REFUSING %s tail: premultiplied %.2f' % (clip, pm)); sys.exit(1)
                shutil.copyfile(f0, fl); n += 1
    for c in ('cyan', 'violet', 'pink', 'white'):
        for clip in TABLE:
            for d in 'DULR':
                dpath = 'output/fal/ghost_%s_%s_s37%s' % (c, clip, d)
                f0 = os.path.join(dpath, 'f000-k.png')
                fl = os.path.join(dpath, 'f%03d-k.png' % (FRAMES[clip] - 1))
                if not (os.path.exists(f0) and os.path.exists(fl)): continue
                a = np.asarray(Image.open(f0).convert('RGBA')).astype(float)
                b = np.asarray(Image.open(fl).convert('RGBA')).astype(float)
                pm = float(np.abs(a[..., :3] * a[..., 3:4] / 255 - b[..., :3] * b[..., 3:4] / 255).max())
                al = float(np.abs(a[..., 3] - b[..., 3]).max())
                if check:
                    print('  %-28s premultiplied %5.2f/255  alpha %4.1f/255' % (os.path.basename(dpath), pm, al))
                    continue
                if pm > 40 or al > 8:
                    print('  REFUSING %s: premultiplied %.2f alpha %.1f -- that is a POSE difference, not sampling'
                          % (dpath, pm, al))
                    sys.exit(1)
                shutil.copyfile(f0, fl); n += 1
    print('%s %d one-shot tails' % ('checked' if check else 'closed', n if not check else 0))
