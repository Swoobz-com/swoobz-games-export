import json, os, urllib.request
from pathlib import Path
p=Path(__file__).resolve().parent
prior=json.loads((p/'jev-request.json').read_text(encoding='utf8'))
request={'model':'jev-latest','state':{
 'authorization':'User said ja to limited composed FIVE-second validation render and independent checks, NO new effects/adjustments or repair round. Previous three repair attempts exhausted.',
 'task':'Freeze isolated-r3 candidate, compose existing candidate code unchanged into desktop/phone/fixed-crop and reduced five-second videos. Minimal render/encode adapter permitted; no artwork/motion/color/gate tuning. Then independent decoded-video and actual-game-size visual assessment.',
 'evidence':'Prior Opus codotty built compositor and candidate. Latest ROI-only result root anchors zero, hotspot source identity on sampled PNGs, orb metric weak and steam visibility unproven. Existing verotty/aliveness reviewers found real bugs and corrected own false leads; none has accepted composed latest candidate. No comparative model benchmarks or verified costs.',
 'policy':'Astra allowed, Jev task-specific choice. Actual available execution routes in criteria, no invented provider support. Keep producer/reviewers independent. If failure, preserve and report, not auto repair.'},'questions':{}}
for stage in ['build','verify','judge']:
 request['questions'][stage+'_model']={'type':'choice','instructions':f'Select execution route for limited validation {stage}, based on stated evidence; preserve existing specialist context if appropriate.', 'criteria':prior['questions'][stage+'_model']['criteria']}
request['questions']['needs_visual_judgement']={'type':'noul','instructions':'Does assessment of visible upward steam and rigid orb shape require visual judgment beyond numeric invariants?', 'criteria':{'true':'Motion perception must be assessed at actual size.','false':'Numbers alone suffice.'}}
(p/'jev-validation-request.json').write_text(json.dumps(request,indent=2),encoding='utf8')
key=os.environ.get('TYPESAFE_API_KEY')
if not key: raise SystemExit('Missing TypeSafe key')
req=urllib.request.Request('https://api.typesafe.ai/v1/systemone',data=json.dumps(request).encode(),headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
with urllib.request.urlopen(req,timeout=90) as r: result=json.load(r)
(p/'jev-validation-response.json').write_text(json.dumps(result,indent=2),encoding='utf8')
print(json.dumps(result,indent=2))
