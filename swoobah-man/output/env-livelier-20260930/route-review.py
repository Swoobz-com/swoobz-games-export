import json,os,urllib.request
from pathlib import Path
p=Path(__file__).resolve().parent
initial=json.loads((p/'jev-request.json').read_text(encoding='utf8'))
req={'model':'jev-latest','state':{'task':'Independent reviews of one frozen10s livelier cave variant vs10s current renderer baseline. Judge visible organic motion at native fullboard/CSS crop, technical same-clock decoded-video checks. No repairs. All119 handoff file hashes independently match. Producer jobs completed.', 'evidence':'Maker reports larger rigid fE swing5.56px/topedge8.39,400ms lag; heavier1–2rocks, taller37–51px same4spark event, steam~1.9x original area. Open glow rim outside repaired hole, spark dimming crossing static-hotspot identity mask, two old plant gaps, absolute hotspot cap baseline breach up to21L* over10s. Prior Opus reviewers have appropriate skills but no comparative model benchmarks. Fresh bounded scopes recommended to avoid old historical instructions.', 'policy':'User Jev chooses available model per task; no role pins, confidence not quality proof. Artifacts frozen, reviewers never edit them. No live-playback claim from still frames.'},'questions':{}}
for role,key in [('visual','visual_model'),('technical','technical_model')]:
 req['questions'][key]={'type':'choice','instructions':f'Select suitable model route for independent {role} review using stated evidence.', 'criteria':initial['questions'][key]['criteria']}
req['questions']['visual_agent']={'type':'choice','instructions':'Choose reviewer for perceptible10s cave aliveness and followability, not implementations.', 'criteria':{'aliveness-director':'Positive motion/readability reviewer, can inspect current vs stronger scene.','game-art-director':'Static art/mood specialist, motion not primary.','animotty':'Character motion-flow specialist, character animation unchanged.'}}
req['questions']['technical_agent']={'type':'choice','instructions':'Choose reviewer for source hashes, decoded hotspot/flash/clearance/anchor invariants and denominator honesty.', 'criteria':{'verotty':'Independent adversarial verification with own probes.','gateotty':'Spine rig-specific verifier; no Spine changes.','swoobz-accessibility-qa':'Flash and accessibility subset only.'}}
req['questions']['judgement_needed']={'type':'noul','instructions':'Does positive quality need judgment beyond deterministic gate results?', 'criteria':{'true':'Organic feel and obvious life at game size cannot be decided from max counts alone.','false':'Checks alone decide quality.'}}
(p/'jev-review-request.json').write_text(json.dumps(req,indent=2),encoding='utf8')
k=os.environ.get('TYPESAFE_API_KEY')
if not k: raise SystemExit('Missing key')
u=urllib.request.Request('https://api.typesafe.ai/v1/systemone',data=json.dumps(req).encode(),headers={'Authorization':'Bearer '+k,'Content-Type':'application/json'})
with urllib.request.urlopen(u,timeout=90) as r: response=json.load(r)
(p/'jev-review-response.json').write_text(json.dumps(response,indent=2),encoding='utf8')
print(json.dumps(response,indent=2))
