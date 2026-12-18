import json, os, urllib.request
from pathlib import Path
out=Path(__file__).resolve().parent
request=json.loads((out/'jev-stage-b-request.json').read_text(encoding='utf8'))
request['state']={
 'task':'One bounded repair of five-second cave prototype by continuing its producer, or assigning another producer if evidence warrants. Repair self-excluding hotspot check and +25 L* glow violation, source rock rim left behind, orb shape distortion, visually weak bend differentiation, bubble dome/spark phone legibility and steam outline travel. Preserve approved C and r4 cast, no full render yet.',
 'evidence':'Codotty on runtime-reported Opus produced source masks, clean plates and scoped motion prototype; one internal correction fixed stem loss. Technical review proves roots anchored and tip lags exist, sparks really travel23–28px (bad maker trackers). Major actual defect: new layers raise old hotspots and mask excludes own output. Visual judge found stationary rock ring, deforming fE orb, steam internally shimmers but outline stays still. Orchestrator viewed rim/orb evidence and reconciled findings. No comparative other-model task benchmark or cost/latency evidence.',
 'constraints':'User permits Astra/Jev task-specific choice, no historical role pins. Only supported selectors from criteria. Continuation preserves producer context; changing specialist/model is allowed explicitly if selected. Maker must remain separate from reviewers. No credits/game edits; bounded repair, no hidden criteria weakening.'
}
request['questions']['agent']['instructions']='Select producer for this scoped repair; prior producer context matters but defects are also evidence.'
request['questions']['model']['instructions']='Select model route for this scoped repair based on observed evidence, not confidence as a quality benchmark.'
(out/'jev-proof-repair-request.json').write_text(json.dumps(request,indent=2),encoding='utf8')
key=os.environ.get('TYPESAFE_API_KEY')
if not key: raise SystemExit('Missing TypeSafe key')
req=urllib.request.Request('https://api.typesafe.ai/v1/systemone',data=json.dumps(request).encode(),headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
with urllib.request.urlopen(req,timeout=90) as r: response=json.load(r)
(out/'jev-proof-repair-response.json').write_text(json.dumps(response,indent=2),encoding='utf8')
print(json.dumps(response,indent=2))
