import json, os, urllib.request
from pathlib import Path
out=Path(__file__).resolve().parent
prior=json.loads((out/'jev-request.json').read_text(encoding='utf8'))
request={'model':'jev-latest','state':{'task':'Stage B only: masks and clean underplates for 3 source fungus groups, 3 floating rocks, 2 steam sources; anchored deformation and 3-6 spark authored eruptions; extreme-pose evidence and one 5-second prototype. No full 24s render yet. Frozen C lighting, r4 character clips, read-only source/game. Source planner selected ROIs and verified rocks enclosed in lava; underplate quality and timed actor clearance still unproven.','observations':'Motion-director completed source/feasibility pass using runtime-reported claude-opus-5-5[1m]. Prior environment maker opus built this same Python pipeline and independent reviewers caught/fixed codec/visibility issues. No comparative Astra/other-model benchmark exists. User now permits Astra and Jev task-specific model choice.','candidates':prior['questions']['build_model']['criteria']},'questions':{
'model':{'type':'choice','instructions':'Choose execution route for this bounded stage-B implementation; weigh prior observed pipeline experience and uncertainty, not model-name prestige.','criteria':prior['questions']['build_model']['criteria']},
'agent':{'type':'choice','instructions':'Choose the producer for this Python compositor implementation with deterministic sprites and source masks.','criteria':{'codotty':'Implements the existing offline compositor and verification tools; source-pipeline experience.','plateotty':'Prepares art plates and layers, but not normally full composited motion renderer.','rigotty':'Spine rig author; no new Spine rig is necessary.','game-feel-engineer':'Implements scene micro-interactions, no established experience on this renderer.'}},
'judgement_needed':{'type':'noul','instructions':'Does acceptance need visual judgment of repaired backgrounds and perceptible game-size motion in addition to measured invariants?','criteria':{'true':'Numbers cannot alone establish that masks/underplates and motion look natural.','false':'Deterministic numerical gates alone establish visual acceptance.'}}
}}
(out/'jev-stage-b-request.json').write_text(json.dumps(request,indent=2),encoding='utf8')
key=os.environ.get('TYPESAFE_API_KEY')
if not key: raise SystemExit('Missing TypeSafe key, no call sent')
req=urllib.request.Request('https://api.typesafe.ai/v1/systemone',data=json.dumps(request).encode(),headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
with urllib.request.urlopen(req,timeout=90) as r: response=json.load(r)
(out/'jev-stage-b-response.json').write_text(json.dumps(response,indent=2),encoding='utf8')
print(json.dumps(response,indent=2))
