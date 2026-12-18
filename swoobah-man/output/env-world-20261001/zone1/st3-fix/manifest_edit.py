"""Data-only manifest edit (text-level, CRLF preserved).
 1. remove cleanPatches S08/S10/S11/S12/S14-under and layers S08/S10/S11/S12/S14
 2. update ONLY the ST3-repair entry (new footprint, fill, ring_rms)
Writes manifest.after.tmp + removed.tmp.json next to this script; apply step copies them."""
import json, re, shutil, sys
Z = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/assets/env-world/zone1/'
src = Z + 'manifest.json'
b = open('manifest.before.json', 'rb').read()   # pristine pre-edit manifest saved on the first run
BS = bytes([92])
QUOTE = bytes([34])


def spans(b, key):
    i = b.find(('"%s": [' % key).encode())
    k = b.find(b'[', i) + 1
    out = []
    depth = 0
    instr = False
    esc = False
    start = None
    while True:
        c = b[k:k + 1]
        if instr:
            if esc:
                esc = False
            elif c == BS:
                esc = True
            elif c == QUOTE:
                instr = False
        else:
            if c == QUOTE:
                instr = True
            elif c == b'{':
                if depth == 0:
                    start = k
                depth += 1
            elif c == b'}':
                depth -= 1
                if depth == 0:
                    out.append((start, k + 1))
            elif c == b']' and depth == 0:
                return out, k
        k += 1


REMOVE = {'S08', 'S10', 'S11', 'S12', 'S14'}
rm_patch = {s + '-under' for s in REMOVE}
cut = []
removed = {'cleanPatches': [], 'layers': []}
for key, ids in (('cleanPatches', rm_patch), ('layers', REMOVE)):
    sp, end = spans(b, key)
    for (s, e) in sp:
        o = json.loads(b[s:e].decode())
        if o['id'] in ids:
            removed[key].append(o)
            cut.append((s, e))
print('cuts', len(cut), [r['id'] for k in removed for r in removed[k]])
cut2 = []
for s, e in cut:
    ls = b.rfind(b'\n', 0, s) + 1            # start of the object's first line (indent)
    m = re.match(rb',\r\n', b[e:])
    assert m, 'entry is last in its array'
    cut2.append((ls, e + m.end()))           # through the comma + CRLF
new = bytearray()
pos = 0
for s, e in sorted(cut2):
    new += b[pos:s]
    pos = e
new += b[pos:]
new = bytes(new)

RMS = sys.argv[1] if len(sys.argv) > 1 else '0.05'
bb = json.load(open('patch_bbox.json'))
sp, _ = spans(new, 'cleanPatches')
done = False
for s, e in sp:
    o = json.loads(new[s:e].decode())
    if o['id'] == 'ST3-repair':
        t = new[s:e].decode()
        t = re.sub(r'("x": )\d+', lambda m: m.group(1) + str(bb['x']), t, 1)
        t = re.sub(r'("y": )\d+', lambda m: m.group(1) + str(bb['y']), t, 1)
        t = re.sub(r'("w": )\d+', lambda m: m.group(1) + str(bb['w']), t, 1)
        t = re.sub(r'("h": )\d+', lambda m: m.group(1) + str(bb['h']), t, 1)
        t = re.sub(r'("fill": )"[^"]*"', lambda m: m.group(1) + '"quilt_poisson"', t, 1)
        t = re.sub(r'("ring_rms": )[0-9.]+', lambda m: m.group(1) + RMS, t, 1)
        new = new[:s] + t.encode() + new[e:]
        done = True
        break
assert done
open('manifest.after.tmp', 'wb').write(new)
json.dump({'removed_on': '2026-10-02',
           'reason': 'orchestrator ruling: bank cobbles S08,S10,S11,S12,S14 are FIXED (never move); their under-fills and stone layers are unnecessary and the under-fills show as straight-edged rectangles at phone scale. Files stay on disk (clean/S*-under.png, layers/S*.png).',
           'cleanPatches': removed['cleanPatches'], 'layers': removed['layers']},
          open('removed.tmp.json', 'w'), indent=1)
print('ok', len(b), '->', len(new))
