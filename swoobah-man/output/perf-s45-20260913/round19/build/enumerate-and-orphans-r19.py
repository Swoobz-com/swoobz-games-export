"""Round 19 offline checks (no browser): ITEM 4 (b) product-side switch enumeration r19 vs LF HEAD,
printed in full; ITEM 7 every mutation name cited in js/xlplay.js comments resolves to a harness kind.
HEAD text comes from `git show HEAD:swoobah-man/js/xlplay.js` (LF blob; md5 asserted 18650781...)."""
import json, re, sys, hashlib, subprocess
from pathlib import Path
root = Path(r'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man')
out = root / 'output/perf-s45-20260913/round19/build'
head_bytes = subprocess.run(['git', '-c', 'core.autocrlf=false', 'show', 'HEAD:swoobah-man/js/xlplay.js'], cwd=root.parent, capture_output=True).stdout
assert hashlib.md5(head_bytes).hexdigest() == '18650781923c1e7ad875167239c99625', hashlib.md5(head_bytes).hexdigest()
import os
cur_bytes = Path(os.environ['ORPHAN_MUSTFAIL_SRC']).read_bytes() if os.environ.get('ORPHAN_MUSTFAIL_SRC') else (root / 'js/xlplay.js').read_bytes()
texts = {'LF_HEAD': head_bytes.decode('utf-8'), 'r19': cur_bytes.decode('utf-8')}
def url_keys(s):
    block = s[s.index('(function () {', s.index('var s41DrawnOn')):s.index('function s41()', s.index('var s41DrawnOn'))]
    return sorted(set(re.findall(r'\[\?&\]([A-Za-z0-9_-]+)', block)))
def exports(s):
    start = s.index('__castSet: function'); end = s.index('})(typeof window', start)
    return sorted(set(re.findall(r'\n\s*(__[A-Za-z0-9_]+)\s*:', '\n' + s[start:end])))
def all_dunder_props(s):
    return sorted(set(re.findall(r'\n\s*(__[A-Za-z0-9_]+)\s*:', s)))
def all_dunder_exports(s):
    # every `__name:` property in the SwoobahXLPlay export object (the whole returned literal)
    start = s.rindex('root.SwoobahXLPlay'); blk = s[s.rfind('return {', 0, start) if s.rfind('return {', 0, start) > 0 else 0:]
    return sorted(set(re.findall(r'\n\s*(__[A-Za-z0-9_]+)\s*:\s*function', s)))
def sites(s, pat): return [i + 1 for i, l in enumerate(s.split('\n')) if re.search(pat, l)]
def gwrites(s): return sorted(set(re.findall(r'\b(?:root|window)\.([A-Za-z_$][A-Za-z0-9_$]*)\s*=(?!=)', s)))
def greads(s): return sorted(set(re.findall(r'\b(?:root|window)\.([A-Za-z_$][A-Za-z0-9_$]*)\b', s)))
enum = {}
for t, s in texts.items():
    enum[t] = {'urlSwitches': url_keys(s), 'locationSearchSites': sites(s, r'location\.search'), 'locationHashSites': sites(s, r'location\.hash'),
               'localStorage': sites(s, r'localStorage'), 'sessionStorage': sites(s, r'sessionStorage'), 'URLSearchParams': sites(s, r'URLSearchParams'),
               'postMessage': sites(s, r'postMessage'), 'eval': sites(s, r'\beval\s*\('), 'newFunction': sites(s, r'new Function'),
               'globalWrites': gwrites(s), 'globalReads': greads(s), 'dunderExports': all_dunder_exports(s), 'dunderPropsAnyValue': all_dunder_props(s)}
diff = {}
for k in enum['r19']:
    a, b = enum['LF_HEAD'][k], enum['r19'][k]
    if k.endswith('Sites') or k in ('localStorage', 'sessionStorage', 'URLSearchParams', 'postMessage', 'eval', 'newFunction'):
        diff[k] = {'head': len(a), 'r19': len(b)}
    else:
        diff[k] = {'head': len(a), 'r19': len(b), 'added': sorted(set(b) - set(a)), 'removed': sorted(set(a) - set(b))}
fail = []
if diff['dunderExports']['added'] or diff['dunderPropsAnyValue']['added']: fail.append('ITEM 4(b): dunder exports ADDED vs LF HEAD: ' + ', '.join(diff['dunderExports']['added'] + diff['dunderPropsAnyValue']['added']))
if diff['urlSwitches']['added']: fail.append('URL switches added: ' + ', '.join(diff['urlSwitches']['added']))
if diff['globalWrites']['added']: fail.append('global writes added: ' + ', '.join(diff['globalWrites']['added']))
if texts['r19'].count('__s41DispOff'): fail.append('__s41DispOff still in the product (%d)' % texts['r19'].count('__s41DispOff'))
closed = {n: len(re.findall(n, texts['r19'], re.I)) for n in ['demandstick', 'dispstrip', 'dispnomask', 'dispready', 'dispforcewant', 'touchms']}
closed['demandstick'] = len(re.findall(r'[?&]demandstick|demandstick\s*=', texts['r19']))  # the kind name may appear in a comment, not as a switch
# ---- ITEM 7: mutation names cited in product comments
harness_files = {
    'tools/s45/_probe-dispagree.mjs': (root / 'tools/s45/_probe-dispagree.mjs').read_text(encoding='utf-8'),
    'output/perf-s45-20260913/round19/build/a1c-r19.mjs': (out / 'a1c-r19.mjs').read_text(encoding='utf-8'),
}
kinds_in = {f: set(re.findall(r"kind === '([a-z0-9]+)'", src)) | set(re.findall(r"CONTROL==='([A-Za-z0-9]+)'", src)) for f, src in harness_files.items()}
# a citation resolves when its kind is a kind of a harness file NAMED IN THE SAME COMMENT (/* ... */)
res7 = []
for m in re.finditer(r'harness kind `([A-Za-z0-9_]+)`', texts['r19'], re.I):
    kind = m.group(1)
    cs = texts['r19'].rfind('/*', 0, m.start()); ce = texts['r19'].find('*/', m.end())
    comment = texts['r19'][cs:ce]
    files = [f for f in harness_files if f in comment]
    ok = any(kind in kinds_in[f] for f in files)
    res7.append({'kind': kind, 'line': texts['r19'].count('\n', 0, m.start()) + 1, 'filesInComment': files, 'resolves': ok})
orphan_phrases = [m.start() for m in re.finditer(r'source mutation', texts['r19'])]
orphans = [r for r in res7 if not r['resolves']]
if orphans: fail.append('ITEM 7 orphan mutation names: ' + json.dumps(orphans))
if orphan_phrases: fail.append('ITEM 7: %d "source mutation" phrase(s) with no named kind remain' % len(orphan_phrases))
report = {'headMd5': hashlib.md5(head_bytes).hexdigest(), 'r19Md5': hashlib.md5(cur_bytes).hexdigest(), 'enumeration': enum, 'diff': diff, 'closedCounts': closed,
          'item7': {'cited': res7, 'orphans': orphans, 'unnamedPhrases': len(orphan_phrases), 'kindsPerHarness': {k: sorted(v) for k, v in kinds_in.items()}}, 'failures': fail,
          'verdict': 'RED' if fail else 'GREEN'}
(out / ('product-switch-enumeration-r19' + ('-MUSTFAIL' if os.environ.get('ORPHAN_MUSTFAIL_SRC') else '') + '.json')).write_text(json.dumps(report, indent=1), encoding='utf-8')
print('ENUMERATION r19 vs LF HEAD (full sets in product-switch-enumeration-r19.json)')
for k, v in diff.items(): print(' ', k, json.dumps(v))
print('  dunder exports HEAD:', ' '.join(enum['LF_HEAD']['dunderExports']))
print('  dunder exports r19 :', ' '.join(enum['r19']['dunderExports']))
print('  closed-list counts (switch forms):', json.dumps(closed))
print('ITEM 7 cited mutation names:', json.dumps(res7))
print('VERDICT', report['verdict'], json.dumps(fail))
sys.exit(1 if fail else 0)
