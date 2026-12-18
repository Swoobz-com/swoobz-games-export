import json, os, urllib.request
from pathlib import Path
out=Path(__file__).resolve().parent
prior=json.loads((out/'jev-request.json').read_text(encoding='utf8'))
criteria=prior['questions']['verify_model']['criteria']
state={'task':'Independent bounded review of five-second cave animation prototype BEFORE a correction and full 24s render. Technical: hotspot cap reported +0.236 but 27 event-overlapped hotspot pixels brighten +15 L*; cap lag disagrees with intended delay; rock ghost detector returns null for exposed regions; RM board delta includes pellets; verify actual sprite emission and occlusion. Visual: natural bends, double silhouettes, cleaned backgrounds, plume rising vs crossfade, source burst and spark travel at game size, characters followable. No edits to maker files.','known':'Opus maker returned honest partial result after one internal correction; source hashes unchanged by orchestrator. No relative model performance/cost evidence. User permits Astra + Jev choice; supported routes as in criteria.'}
questions={}
for role in ['technical','visual']:
 questions[role+'_model']={'type':'choice','instructions':f'Choose suitable model route for the {role} independent prototype review from evidence, not role pins.', 'criteria':criteria}
questions['technical_agent']={'type':'choice','instructions':'Choose technical independent reviewer for emitted/decoded pixel measurements, fail controls and preservation.', 'criteria':{'verotty':'Independent adversarial multi-axis verification; prior environment pixel/video gate experience.','gateotty':'Independent Spine rig verifier, no Spine rigs changed here.','autisk':'Pixel detail visual reviewer.'}}
questions['visual_agent']={'type':'choice','instructions':'Choose independent visual reviewer for positive game-size aliveness, movement quality and source/character followability.', 'criteria':{'aliveness-director':'Positive visible aliveness review, prior cave preview experience; no implementation.','motion-director':'Authored source plan; not as independent of intended direction.','game-art-director':'Scene art consistency and look.'}}
questions['judgement_needed']={'type':'noul','instructions':'Is human-like visual judgment needed beyond deterministic numbers for this prototype?', 'criteria':{'true':'Background restoration and motion readability cannot be established by masks alone.','false':'Numerical invariants suffice.'}}
request={'model':'jev-latest','state':state,'questions':questions}
(out/'jev-proof-review-request.json').write_text(json.dumps(request,indent=2),encoding='utf8')
key=os.environ.get('TYPESAFE_API_KEY')
if not key: raise SystemExit('Missing TypeSafe key')
req=urllib.request.Request('https://api.typesafe.ai/v1/systemone',data=json.dumps(request).encode(),headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
with urllib.request.urlopen(req,timeout=90) as r: response=json.load(r)
(out/'jev-proof-review-response.json').write_text(json.dumps(response,indent=2),encoding='utf8')
print(json.dumps(response,indent=2))
