"""Build rig_render.mjs jobs for the cyan: OLD = the poseboards copy as-is (S46 plates), NEW = the same JSON patched in memory
with plates-v2/cyan/cyan-plates-v2.json. usage: python cyan_job.py <old|new> <set> <outdir>  -> prints the job path."""
import json, os, sys, shutil
from plib import CE, V2, TMP

DOC = os.path.join(CE, 'poseboards', 'cyan', 'cyan-poses.json')
S46IMG = os.path.join(CE, 'poseboards', 'cyan', 'images')
SKINS = {'F': 'front', 'S': 'side', 'B': 'back'}

def images_new():
    d = os.path.join(TMP, 'img_v2'); os.makedirs(d, exist_ok=True)
    for f in os.listdir(S46IMG):
        if f.endswith('.png') and 'before' not in f: shutil.copy(os.path.join(S46IMG, f), d)
    for f in os.listdir(os.path.join(V2, 'cyan', 'images')):
        shutil.copy(os.path.join(V2, 'cyan', 'images', f), d)
    return d

def patch_new():
    spec = json.load(open(os.path.join(V2, 'cyan', 'cyan-plates-v2.json')))
    P = {'attachments': [], 'slots': [], 'bones': spec['rig_changes_required']['bones']}
    for name, a in spec['attachments'].items():
        for skin, over in a['skins'].items():
            att = {k: a[k] for k in ('path', 'x', 'y', 'width', 'height')}; att.update(over)
            P['attachments'].append({'skin': skin, 'slot': a['slot'], 'name': name, 'att': att})
    for s in spec['rig_changes_required']['new_slots_in_draw_order']:
        P['slots'].append({k: s[k] for k in ('name', 'bone', 'attachment', 'before')})
    for name, c in spec['rig_changes_required']['clipping_attachments'].items():
        for skin, over in c['skins'].items():
            v = list(over.get('vertices', c['vertices']))
            P['attachments'].append({'skin': skin, 'slot': name, 'name': name, 'att': {'type': 'clipping', 'end': c['end'], 'vertexCount': c['vertexCount'], 'vertices': v}})
    return P

def poses_all():
    man = json.load(open(os.path.join(CE, 'poseboards', 'cyan', 'poses.json')))
    out = []
    for m in man:
        for v in m['views']:
            p = {'key': f"{m['anim']}__{v}", 'skin': SKINS[v]}
            if m['anim'] == 's46idle.f0': p['animation'] = 'idle'
            elif m['anim'] != 'setup': p['animation'] = f"{m['anim']}.{v}"
            out.append(p)
    return out

def poses_lid():
    out = []
    for v in 'FS':
        for s in [0, 0.1, 0.14, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0]:
            out.append({'key': f'lid{s}__{v}', 'skin': SKINS[v], 'bones': {'lid-L': {'scaleY': s}, 'lid-R': {'scaleY': s}},
                        'slots': {'eyelid-L': 'eyelid-L', 'eyelid-R': 'eyelid-R'}})
    return out

def poses_lift():
    out = []
    for v in 'FB':
        for d in [0, 1, 2, 3, 4, 5, 7]:
            c = 2 * d / 21.0
            out.append({'key': f'lift{d}__{v}', 'skin': SKINS[v], 'bones': {f'hem-{k}': {'dy': k * c} for k in range(1, 7)}})
    return out

if __name__ == '__main__':
    which, sset, outdir = sys.argv[1:4]
    job = {'doc': DOC, 'singleAll': True, 'SS': 12, 'W': 70, 'H': 72, 'rx': 35, 'ry': 64, 'unit': 6, 'out': outdir}
    job['imagesDir'] = images_new() if which == 'new' else S46IMG
    if which == 'new': job['patch'] = patch_new()
    job['poses'] = {'all': poses_all, 'lid': poses_lid, 'lift': poses_lift}[sset]()
    p = os.path.join(TMP, f'job_{which}_{sset}.json'); json.dump(job, open(p, 'w')); print(p)
