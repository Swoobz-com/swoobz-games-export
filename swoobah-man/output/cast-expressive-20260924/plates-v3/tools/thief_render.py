"""Render the proof-v1 thief rig (read-only) patched IN MEMORY with thief/attachments.json, through plates-v2 rig_render.mjs
(the S46 r4 single-pass rasterizer). 12 px per game px (45 game px = 55 rig units), canvas = proof-v1 render_frames cell.
usage: python thief_render.py <outdir>  -> renders the gate poses listed in POSES (keys used by thief_gates.py)."""
import json, shutil, subprocess, sys
from p3lib import *

DOC = os.path.join(RIGS, 'thief', 'thief-proof.json')
SS = 12
UNIT = SS * 45.0 / 55.0


def images_dir():
    d = os.path.join(TMP, 'thief_img_v3')
    if os.path.exists(d): shutil.rmtree(d)
    shutil.copytree(os.path.join(RIGS, 'thief', 'images'), d)
    for sd in ('side', 'front'):
        for f in os.listdir(os.path.join(V3, 'thief', sd)): shutil.copy(os.path.join(V3, 'thief', sd, f), os.path.join(d, sd, f))
    return d


def patch():
    A = json.load(open(os.path.join(V3, 'thief', 'attachments.json')))
    P = {'attachments': [], 'slots': [], 'bones': []}
    for skin, slots in A['skins'].items():
        for slot, atts in slots.items():
            for name, a in atts.items():
                if slot == 'S_hood' and name == 'hood':       # test copy of the re-pointed hood as a region (weights 0 to the tip)
                    x0, y0, w, h = a['bbox_plate_px']; rx = 174.5
                    cx, cy = ((x0 + w / 2) - rx) / K, (ROOT_Y - (y0 + h / 2)) / K
                    att = {'path': a['path'], 'x': round(cx - 1.0, 4), 'y': round(cy - 27.0, 4), 'scaleX': 1 / K, 'scaleY': 1 / K, 'width': w, 'height': h}
                    P['attachments'].append({'skin': skin, 'slot': slot, 'name': 'hood-notip', 'att': att}); continue
                att = {k: v for k, v in a.items() if k != 'bbox_plate_px'}
                P['attachments'].append({'skin': skin, 'slot': slot, 'name': name, 'att': att})
    b = A['bones']['S_hood-tip']
    P['bones'].append({'name': 'S_hood-tip', 'set': {'x': b['x'], 'y': b['y']}})
    P['slots'].append({'name': 'S_hood-tip', 'bone': 'S_hood-tip', 'before': 'S_visor-clip'})
    return P


NOTIP = {'S_hood': 'hood-notip', 'S_hood-tip': 'hood-tip'}
LA_S = {'S_hood': 'hood-34', 'S_visor': 'visor-34', 'S_visor-clip': 'visor-clip-34'}
LA_FR = {'F_hood': 'hood-34', 'F_visor': 'visor-34', 'F_visor-clip': 'visor-clip-34'}
LA_FL = {'F_hood': 'hood-34-left', 'F_visor': 'visor-34-left', 'F_visor-clip': 'visor-clip-34-left'}
POSES = [
    {'key': 'S_rest', 'skin': 'side', 'slots': NOTIP},   # NB with the S_hood-tip bone moved, the OLD weighted hood mesh stretches: always pair with hood-notip
    {'key': 'S_notip_rest', 'skin': 'side', 'slots': NOTIP},
    {'key': 'S_tip_m14', 'skin': 'side', 'slots': NOTIP, 'bones': {'S_hood-tip': {'drot': -14}}},
    {'key': 'S_tip_m24', 'skin': 'side', 'slots': NOTIP, 'bones': {'S_hood-tip': {'drot': -24}}},
    {'key': 'S_tip_p2', 'skin': 'side', 'slots': NOTIP, 'bones': {'S_hood-tip': {'drot': 2}}},
    {'key': 'S_tip_p10', 'skin': 'side', 'slots': NOTIP, 'bones': {'S_hood-tip': {'drot': 10}}},
    {'key': 'S_tipalone_rest', 'skin': 'side', 'slots': {'S_hood-tip': 'hood-tip', 'S_hood': None, 'S_body': None, 'S_cloak-R': None, 'S_cloak-L': None, 'S_stub-L': None, 'S_visor': None}},
    {'key': 'S_34', 'skin': 'side', 'slots': LA_S},
    {'key': 'S_34_eyeonly', 'skin': 'side', 'slots': {**LA_S, 'S_hood': None, 'S_body': None, 'S_cloak-R': None, 'S_cloak-L': None, 'S_stub-L': None}},
    {'key': 'S_eyeonly', 'skin': 'side', 'slots': {'S_hood': None, 'S_body': None, 'S_cloak-R': None, 'S_cloak-L': None, 'S_stub-L': None}},
    {'key': 'S_stub_m28', 'skin': 'side', 'slots': NOTIP, 'bones': {'S_stub-L': {'drot': -28}}},
    {'key': 'S_stub_p28', 'skin': 'side', 'slots': NOTIP, 'bones': {'S_stub-L': {'drot': 28}}},
    {'key': 'S_walkpose_m28_tip_m24', 'skin': 'side', 'slots': NOTIP, 'bones': {'S_stub-L': {'drot': -28}, 'S_hood-tip': {'drot': -24}}},
    {'key': 'S_stubalone_m28', 'skin': 'side', 'bones': {'S_stub-L': {'drot': -28}}, 'slots': {'S_hood': None, 'S_body': None, 'S_cloak-R': None, 'S_cloak-L': None, 'S_visor': None}},
    {'key': 'S_stubalone_p28', 'skin': 'side', 'bones': {'S_stub-L': {'drot': 28}}, 'slots': {'S_hood': None, 'S_body': None, 'S_cloak-R': None, 'S_cloak-L': None, 'S_visor': None}},
    {'key': 'S_stubalone_0', 'skin': 'side', 'slots': {'S_hood': None, 'S_body': None, 'S_cloak-R': None, 'S_cloak-L': None, 'S_visor': None}},
    {'key': 'F_rest', 'skin': 'front'},
    {'key': 'F_34R', 'skin': 'front', 'slots': LA_FR},
    {'key': 'F_34L', 'skin': 'front', 'slots': LA_FL},
    {'key': 'F_34R_eyeonly', 'skin': 'front', 'slots': {**LA_FR, 'F_hood': None, 'F_body': None, 'F_cloak-R': None, 'F_cloak-L': None, 'F_stub-R': None, 'F_stub-L': None}},
    {'key': 'F_34L_eyeonly', 'skin': 'front', 'slots': {**LA_FL, 'F_hood': None, 'F_body': None, 'F_cloak-R': None, 'F_cloak-L': None, 'F_stub-R': None, 'F_stub-L': None}},
    {'key': 'F_eyeonly', 'skin': 'front', 'slots': {'F_hood': None, 'F_body': None, 'F_cloak-R': None, 'F_cloak-L': None, 'F_stub-R': None, 'F_stub-L': None}},
]


REF_POSES = [
    {'key': 'S_rest', 'skin': 'side'}, {'key': 'F_rest', 'skin': 'front'},
    {'key': 'S_stub_m28', 'skin': 'side', 'bones': {'S_stub-L': {'drot': -28}}},
    {'key': 'S_stub_p28', 'skin': 'side', 'bones': {'S_stub-L': {'drot': 28}}},
    {'key': 'S_eyeonly', 'skin': 'side', 'slots': {'S_hood': None, 'S_body': None, 'S_cloak-R': None, 'S_cloak-L': None, 'S_stub-L': None}},
]


def run(out, poses=POSES, ref=False):
    """ref=True: the proof-v1 rig exactly as shipped (no v3 images, no bone patch) = the CURRENT reference"""
    job = {'doc': DOC, 'imagesDir': os.path.join(RIGS, 'thief', 'images') if ref else images_dir(), 'out': out, 'SS': SS, 'W': 84, 'H': 86,
           'rx': 42, 'ry': 74, 'unit': UNIT, 'singleAll': True, 'keepAnimations': ['setup'], 'patch': {} if ref else patch(), 'poses': poses}
    jp = os.path.join(TMP, 'job_thief_v3.json'); json.dump(job, open(jp, 'w'))
    r = subprocess.run(['node', os.path.join(V2, 'tools', 'rig_render.mjs'), jp], capture_output=True, text=True)
    print(r.stdout[-300:], r.stderr[-1500:])
    return r.returncode


if __name__ == '__main__':
    ref = len(sys.argv) > 2 and sys.argv[2] == 'ref'
    sys.exit(run(sys.argv[1], REF_POSES if ref else POSES, ref))
