"""Render the proof-v1 cyan rig (read-only) patched IN MEMORY with the v3 mouth attachments, via plates-v2 rig_render.mjs.
usage: python cyan_render.py <outdir> [extra poses json]  -> renders F/S x {mouth, mouth-o, mouth-smile, mouth-grin} at 12 px per game px."""
import json, shutil, subprocess, sys
from p3lib import *

DOC = os.path.join(RIGS, 'cyan', 'cyan-proof.json')
SKIN = {'F': 'front', 'S': 'side'}


def images_dir():
    d = os.path.join(TMP, 'cyan_img_v3'); os.makedirs(d, exist_ok=True)
    src = os.path.join(RIGS, 'cyan', 'images')
    for f in os.listdir(src): shutil.copy(os.path.join(src, f), d)
    for f in os.listdir(os.path.join(V3, 'cyan', 'images')): shutil.copy(os.path.join(V3, 'cyan', 'images', f), d)
    return d


def patch():
    M = json.load(open(os.path.join(V3, 'cyan', 'mouths.json')))
    P = {'attachments': []}
    for name, per in M['attachments'].items():
        for view, a in per.items():
            att = {k: a[k] for k in ('path', 'x', 'y', 'width', 'height')}
            P['attachments'].append({'skin': view, 'slot': 'mouth', 'name': name, 'att': att})
    return P


def run(out, poses=None, unit=6.0):
    if poses is None:
        others = ['body-skirt', 'body', 'bottom-wave', 'eye-L', 'eye-R', 'pupil-L', 'pupil-R', 'highlight', 'lidclip-L', 'lidclip-R', 'eyelid-L', 'eyelid-R', 'bounds_anchor']
        poses = [{'key': f'{v}_{m}', 'skin': SKIN[v], 'slots': {'mouth': m}} for v in 'FS' for m in ('mouth', 'mouth-o', 'mouth-smile', 'mouth-grin')]
        poses += [{'key': f'M_{v}_{m}', 'skin': SKIN[v], 'slots': {'mouth': m, **{o: None for o in others}}} for v in 'FS' for m in ('mouth', 'mouth-o', 'mouth-smile', 'mouth-grin')]
    job = {'doc': DOC, 'imagesDir': images_dir(), 'out': out, 'SS': 1, 'W': 720, 'H': 720, 'rx': 360, 'ry': 640, 'unit': unit,
           'singleAll': True, 'keepAnimations': ['setup'] + sorted({p['animation'] for p in poses if p.get('animation')}), 'patch': patch(), 'poses': poses}
    jp = os.path.join(TMP, 'job_cyan_v3.json'); json.dump(job, open(jp, 'w'))
    r = subprocess.run(['node', os.path.join(V2, 'tools', 'rig_render.mjs'), jp], capture_output=True, text=True)
    print(r.stdout[-400:], r.stderr[-800:])
    return r.returncode


if __name__ == '__main__':
    extra = json.load(open(sys.argv[2])) if len(sys.argv) > 2 else None
    sys.exit(run(sys.argv[1], extra))
