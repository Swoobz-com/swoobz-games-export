import json, os, urllib.request
from pathlib import Path
out=Path(__file__).resolve().parent
request=json.loads((out/'jev-proof-review-request.json').read_text(encoding='utf8'))
request['state']={
 'task':'Bounded 15-minute read-only triage of cave prototype r2 after incomplete 90-minute repair. Do NOT run a full review/encode/render cycle. Technical reviewer must trace conflicting hotspot results to exact saved frames/reference/exclusions/order and identify smallest root-anchor fix; visual reviewer must triage saved decoded crops for fixed rock rim/orb shape/steam and decide what is actually still broken at game size.',
 'evidence':'Same Opus codotty improved eruption, but root anchoring regressed; reports hotspot still+0.9 clamp while saved emitted-PNG JSON says +5.633,36 new px >.5 vs r3; phone red-flash not checked. Steam trend inconclusive. Prior reviewers have source/evidence context and correctly distinguished bad spark/lag trackers from real defects. No comparative benchmark or price evidence. Do not dispatch makers during triage.',
 'policy':'User allows Astra/Jev. Use only supported selector routes in questions. Existing reviewer context reusable. Confidence is not evidence of actual output quality. No historical mandatory pins.'
}
(out/'jev-r2-triage-request.json').write_text(json.dumps(request,indent=2),encoding='utf8')
key=os.environ.get('TYPESAFE_API_KEY')
if not key: raise SystemExit('Missing TypeSafe key')
req=urllib.request.Request('https://api.typesafe.ai/v1/systemone',data=json.dumps(request).encode(),headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
with urllib.request.urlopen(req,timeout=90) as r: response=json.load(r)
(out/'jev-r2-triage-response.json').write_text(json.dumps(response,indent=2),encoding='utf8')
print(json.dumps(response,indent=2))
