"""gateotty r3c: file-level identity r3b -> r3c export (cyan dir, thief images) + my own JSON structural diff of thief-proof.json."""
import json, hashlib
from pathlib import Path
C = Path(__file__).resolve().parents[2]; A = C/'proof-r3b'/'export'; B = C/'proof-r3c'/'export'
md5 = lambda p: hashlib.md5(p.read_bytes()).hexdigest()
out = {}
for sub in ('cyan', 'thief/images'):
    fa = {f.relative_to(A/sub).as_posix(): md5(f) for f in (A/sub).rglob('*') if f.is_file()}
    fb = {f.relative_to(B/sub).as_posix(): md5(f) for f in (B/sub).rglob('*') if f.is_file()}
    out[sub] = {'n_r3b': len(fa), 'n_r3c': len(fb), 'only_r3b': sorted(set(fa)-set(fb)), 'only_r3c': sorted(set(fb)-set(fa)),
                'differ': {k: [fa[k], fb[k]] for k in fa if k in fb and fa[k] != fb[k]}}
# stub-L plate: alpha identical?
from PIL import Image; import numpy as np
pa = np.asarray(Image.open(A/'thief/images/front/stub-L.png').convert('RGBA')).astype(int); pb = np.asarray(Image.open(B/'thief/images/front/stub-L.png').convert('RGBA')).astype(int)
d = np.abs(pa-pb); out['stubL_plate'] = {'shape': list(pa.shape), 'alpha_max_diff': int(d[...,3].max()), 'rgb_texels_changed': int((d[...,:3].max(-1)>0).sum()),
   'rgb_max_diff': int(d[...,:3].max()), 'changed_alpha_range': [int(pa[...,3][d[...,:3].max(-1)>0].min()), int(pa[...,3][d[...,:3].max(-1)>0].max())] if (d[...,:3].max(-1)>0).any() else None}
p4c = C/'plates-v4c'/'thief'/'images'/'front'/'stub-L.png'; out['stubL_equals_plates_v4c'] = md5(p4c) == md5(B/'thief/images/front/stub-L.png')
ja = json.loads((A/'thief/thief-proof.json').read_text()); jb = json.loads((B/'thief/thief-proof.json').read_text())
out['top_keys_equal'] = {k: ja.get(k) == jb.get(k) for k in set(ja)|set(jb)}
sk = {k: (ja['skeleton'].get(k), jb['skeleton'].get(k)) for k in set(ja['skeleton'])|set(jb['skeleton']) if ja['skeleton'].get(k) != jb['skeleton'].get(k)}
out['skeleton_field_diffs'] = sorted(sk)
aa, ab = ja['animations'], jb['animations']
out['anims'] = [len(aa), len(ab)]
out['removed'] = sorted(set(aa)-set(ab)); out['added'] = sorted(set(ab)-set(aa))
out['changed_same_name'] = sorted(k for k in set(aa)&set(ab) if aa[k] != ab[k])
# pair removed->added by content diff: which channels differ
def flat(o, p=''):
    if isinstance(o, dict):
        for k, v in o.items(): yield from flat(v, p+'/'+k)
    elif isinstance(o, list):
        for i, v in enumerate(o): yield from flat(v, p+f'[{i}]')
    else: yield p, o
pairs = []
for r in out['removed']:
    fr = dict(flat(aa[r])); best = None
    for a in out['added']:
        fa_ = dict(flat(ab[a])); dif = sorted(k for k in set(fr)|set(fa_) if fr.get(k) != fa_.get(k))
        if best is None or len(dif) < len(best[1]): best = (a, dif, {k: [fr.get(k), fa_.get(k)] for k in dif})
    pairs.append({'r3b': r, 'r3c': best[0], 'n_diff_fields': len(best[1]), 'diffs': best[2]})
out['pairs'] = pairs
(C/'proof-r3c-verify'/'data'/'file_json_diff.json').write_text(json.dumps(out, indent=1))
print(json.dumps({k: v for k, v in out.items() if k != 'pairs'}, indent=0)[:3000])
for p in pairs: print(p['r3b'], '->', p['r3c'], p['n_diff_fields'], json.dumps(p['diffs'])[:400])
