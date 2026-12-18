import json,re,sys,hashlib
from pathlib import Path
root=Path(r'C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man')
head=root/'output/perf-s45-20260913/round18/build/lf-head-tree/js/xlplay.js'
cur=root/'js/xlplay.js'
out=root/'output/perf-s45-20260913/round18/build/product-switch-enumeration.json'
texts={'LF_HEAD':head.read_text(encoding='utf-8'),'r18':cur.read_text(encoding='utf-8')}
md5=lambda p:hashlib.md5(p.read_bytes()).hexdigest()
def url_keys(s):
    block=s[s.index('(function () {',s.index('var s41DrawnOn')):s.index('function s41()',s.index('var s41DrawnOn'))]
    return sorted(set(re.findall(r'\[\?&\]([A-Za-z0-9_-]+)',block)))
def exports(s):
    # Product-side switch/export surface only, not every internal identifier.
    start=s.index('__castSet: function')
    end=s.index("})(typeof window",start)
    block='\n'+s[start:end]
    return sorted(set(re.findall(r'\n\s*(__[A-Za-z0-9_]+)\s*:',block)))
def globals_(s):
    return sorted(set(re.findall(r'\b(?:root|window)\.(__[A-Za-z0-9_]+)\b',s)))
sets={tree:{'url':url_keys(src),'exports':exports(src),'globals':globals_(src)} for tree,src in texts.items()}
rows=[]; failures=[]
for kind in ('url','exports','globals'):
    union=sorted(set(sets['LF_HEAD'][kind])|set(sets['r18'][kind]))
    for name in union:
        h=name in sets['LF_HEAD'][kind]; c=name in sets['r18'][kind]
        status='UNCHANGED' if h and c else ('ADDED' if c else 'REMOVED')
        if kind=='url' and name=='shotsync': ruling='SHIPPED: pre-existing HEAD dev must-fail; unchanged and outside H1 added-vs-HEAD letter'
        elif name=='__s41DispOff' and status=='ADDED': ruling='GATE RUNTIME HOOK: pre-existing S45 same-load cache/direct selector; not URL-controlled; retained for agreement gate'
        elif status=='UNCHANGED': ruling='SHIPPED/PRE-EXISTING: identical name exists on LF HEAD and r18'
        elif status=='REMOVED' and name in {'__s41DispScratch','__s41DispRimScratch'}: ruling='REMOVED GATE-ONLY EXPORT: reference kernel now harness-injected; required by BRIEF-R18 item 7'
        elif status=='REMOVED': ruling='REMOVED VS HEAD: not a new product switch; reviewed as a deletion row'
        else:
            ruling='RED UNKNOWN PRODUCT-SIDE ADDITION VS LF HEAD'
            failures.append({'kind':kind,'name':name})
        rows.append({'kind':kind,'name':name,'head':h,'r18':c,'status':status,'ruling':ruling})
# Explicit closed-list assertions and the gate-only export assertion.
closed=['demandstick','dispstrip','dispnomask','dispready','dispforcewant']
closed_counts={name:texts['r18'].count(name) for name in closed}
if any(closed_counts.values()): failures.append({'closedSwitchCounts':closed_counts})
scratch_counts={name:texts['r18'].count(name) for name in ('__s41DispScratch','__s41DispRimScratch')}
if any(scratch_counts.values()): failures.append({'gateOnlyExportCounts':scratch_counts})
report={'headMd5':md5(head),'r18Md5':md5(cur),'sets':sets,'rows':rows,'closedSwitchCounts':closed_counts,'gateOnlyExportCounts':scratch_counts,'failures':failures,'verdict':'RED' if failures else 'GREEN'}
out.write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report,indent=2))
sys.exit(1 if failures else 0)
