"""PROOF ROUND 3c · the diff of the EXPORT (the files the game will use) against proof-r3b/export (read-only) -> build/diff-vs-r3b.json.
json: top-level sections compared; animations: removed / added / changed by name; removed and added p_<pose id> are paired by the lane frame that
plays them (build/timeline.json vs proof-r3b/build/timeline.json, same lanes and frames) and diffed channel by channel; images: md5 per file.
The timeline diff lists every lane frame whose pose id changed. usage: python diff_r3b.py"""
import json, hashlib
from pathlib import Path
import anim_r3 as R

HERE = Path(__file__).resolve().parent
PROOF = HERE.parent
R3B = PROOF.parent / 'proof-r3b'
md5 = lambda p: hashlib.md5(Path(p).read_bytes()).hexdigest()


def flat(o, pre=''):
    if isinstance(o, dict):
        for k, v in o.items():
            yield from flat(v, f'{pre}/{k}')
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from flat(v, f'{pre}[{i}]')
    else:
        yield pre, o


def main():
    out = {'q2_key_rf_r3b': -3.0, 'q2_key_rf_r3c': -4 + R.TURN_Q2_NEAR_EASE}
    for rig in ('thief', 'cyan'):
        a = json.loads((R3B / 'export' / rig / f'{rig}-proof.json').read_text()); b = json.loads((PROOF / 'export' / rig / f'{rig}-proof.json').read_text())
        sec = {k: a.get(k) == b.get(k) for k in sorted(set(a) | set(b)) if k != 'animations'}
        fa_ = dict(x for k in sec for x in flat(a.get(k), '/' + k))
        fb_ = dict(x for k in sec for x in flat(b.get(k), '/' + k))
        fdiff = {k: [fa_.get(k), fb_.get(k)] for k in sorted(set(fa_) | set(fb_)) if fa_.get(k) != fb_.get(k)}
        an_a, an_b = a['animations'], b['animations']
        rem = sorted(set(an_a) - set(an_b)); add = sorted(set(an_b) - set(an_a))
        chg = sorted(k for k in set(an_a) & set(an_b) if an_a[k] != an_b[k])
        imgs = {}
        for f in sorted({p.relative_to(R3B / 'export' / rig / 'images').as_posix() for p in (R3B / 'export' / rig / 'images').rglob('*.png')} |
                        {p.relative_to(PROOF / 'export' / rig / 'images').as_posix() for p in (PROOF / 'export' / rig / 'images').rglob('*.png')}):
            ma = md5(R3B / 'export' / rig / 'images' / f) if (R3B / 'export' / rig / 'images' / f).exists() else None
            mb = md5(PROOF / 'export' / rig / 'images' / f) if (PROOF / 'export' / rig / 'images' / f).exists() else None
            if ma != mb:
                imgs[f] = [ma, mb]
        out[rig] = {'json_md5_r3b': md5(R3B / 'export' / rig / f'{rig}-proof.json'), 'json_md5_r3c': md5(PROOF / 'export' / rig / f'{rig}-proof.json'),
                    'non_animation_sections_equal': sec, 'non_animation_field_diffs': fdiff, 'animations_r3b': len(an_a), 'animations_r3c': len(an_b),
                    'removed': rem, 'added': add, 'changed_same_name': chg, 'images_changed': imgs}
        if rig == 'thief':
            ta = json.loads((R3B / 'build' / 'timeline.json').read_text()); tb = json.loads((PROOF / 'build' / 'timeline.json').read_text())
            pairs, frames = {}, []
            for ln in ta:
                for pa, pb in zip(ta[ln]['panels'], tb[ln]['panels']):
                    assert pa.replace('R3b', 'R3c') == pb, (pa, pb)
                    fa, fb = ta[ln]['panels'][pa], tb[ln]['panels'][pb]
                    assert len(fa) == len(fb)
                    for x, y in zip(fa, fb):
                        assert x['k'] == y['k'] and x['state'] == y['state'] and x['view'] == y['view']
                        if x['pid'] != y['pid']:
                            pairs.setdefault((x['pid'], y['pid']), set()).add(x['state'])
                            frames.append([ln, pb, x['k'], x['state'], x['view'], x['pid'], y['pid']])
            pa_ = json.loads((R3B / 'build' / 'poses-thief.json').read_text()); pb_ = json.loads((PROOF / 'build' / 'poses-thief.json').read_text())
            pd = []
            for (o, n), st in sorted(pairs.items()):
                da = dict(flat(an_a['p_' + o])) if 'p_' + o in an_a else {}; db = dict(flat(an_b['p_' + n])) if 'p_' + n in an_b else {}
                ch = {k: [da.get(k), db.get(k)] for k in sorted(set(da) | set(db)) if da.get(k) != db.get(k)}
                pd.append({'states': sorted(st), 'r3b_pid': o, 'r3c_pid': n, 'channel_diffs': ch})
            out[rig]['lane_frames_with_new_pose_id'] = frames
            out[rig]['pose_pairs'] = pd
            unpaired_rem = [r for r in rem if r[2:] not in {o for o, _ in pairs}]
            unpaired_add = [r for r in add if r[2:] not in {n for _, n in pairs}]
            out[rig]['unpaired_removed'] = unpaired_rem; out[rig]['unpaired_added'] = unpaired_add
            out[rig]['pose_store_same_ids'] = sorted(set(pa_) ^ set(pb_)) == sorted({o for o, _ in pairs} | {n for _, n in pairs})
    (PROOF / 'build' / 'diff-vs-r3b.json').write_text(json.dumps(out, indent=1))
    t = out['thief']
    print('thief: removed', len(t['removed']), 'added', len(t['added']), 'changed', len(t['changed_same_name']), 'images', t['images_changed'],
          'pairs', [(p['states'], p['channel_diffs']) for p in t['pose_pairs']])
    print('cyan identical:', out['cyan']['json_md5_r3b'] == out['cyan']['json_md5_r3c'] and not out['cyan']['images_changed'])


if __name__ == '__main__':
    main()
