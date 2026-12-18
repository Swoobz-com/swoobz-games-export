"""gateotty r3c: render diff r3b -> r3c on EVERY thief pose (my renderer, same canvas). Common pose ids: PNGs compared; the 8 renamed turn poses
compared along data/file_json_diff.json pairs. Allowed: (a) the 8 turn pairs, (b) any pose where the diff is RGB-only (alpha identical) AND every
changed px lies on F_stub-L (my raster: F_stub-L covers the px at alpha >= 64, or is the top slot at alpha >= 26, grown by 2 hi-res px for bilinear
reach). Plus determinism: every 10th r3c pose re-rendered from a second byte copy. usage: render_diff.py <scratch> <out>"""
import json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, str(Path(__file__).parent)); from vlib import RD
S = Path(sys.argv[1]); C = Path(__file__).resolve().parents[2]
Dc, Db, Dd = RD(S / 'r' / 'thief-ex'), RD(S / 'r' / 'thief-b'), RD(S / 'r' / 'thief-det')
pairs = {p['r3b'][2:]: p['r3c'][2:] for p in json.loads((C / 'proof-r3c-verify' / 'data' / 'file_json_diff.json').read_text())['pairs']}
out = {'identical': 0, 'rgb_only_on_F_stub-L': [], 'turn_pairs': {}, 'violations': [], 'determinism': {}}
for pb in Db.rec:
    pc = pairs.get(pb, pb); A = Db.rgba(pb).astype(int); B = Dc.rgba(pc).astype(int)
    d = np.abs(A - B); ch = d.max(-1) > 0
    if pb in pairs:
        out['turn_pairs'][pb + '->' + pc] = {'px_changed': int(ch.sum()), 'alpha_max_diff': int(d[..., 3].max()),
                                             'slots_top_at_changed': sorted({Dc.slots[t] for t in np.unique(Dc.bits(pc)[2][ch]) if t >= 0})}
        continue
    if not ch.any(): out['identical'] += 1; continue
    b128, b64, top, fl = Dc.bits(pc)
    stub = Dc.m(b64, ['F_stub-L']) | (top == Dc.sidx['F_stub-L']); stub = ndi.binary_dilation(stub, iterations=2)
    rec = {'pid': pc, 'skin': Dc.rec[pc]['skin'], 'px_changed': int(ch.sum()), 'alpha_max_diff': int(d[..., 3].max()), 'rgb_max_diff': int(d[..., :3].max()),
           'px_outside_F_stub-L': int((ch & ~stub).sum())}
    (out['rgb_only_on_F_stub-L'] if rec['alpha_max_diff'] == 0 and rec['px_outside_F_stub-L'] == 0 else out['violations']).append(rec)
for p in Dd.rec:
    out['determinism'][p] = int(np.abs(Dd.rgba(p).astype(int) - Dc.rgba(p).astype(int)).max())
out['summary'] = {'poses_r3b': len(Db.rec), 'identical': out['identical'], 'rgb_only_on_F_stub-L': len(out['rgb_only_on_F_stub-L']),
                  'rgb_only_skins': sorted({r['skin'] for r in out['rgb_only_on_F_stub-L']}), 'turn_pairs': len(out['turn_pairs']),
                  'violations': len(out['violations']), 'determinism_max_diff': max(out['determinism'].values()), 'determinism_n': len(out['determinism'])}
Path(sys.argv[2]).write_text(json.dumps(out, indent=1)); print(json.dumps(out['summary'])); print(json.dumps(out['turn_pairs'], indent=0)); print(out['violations'][:5])
