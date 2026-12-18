import json, os, urllib.request
from pathlib import Path
out = Path(__file__).resolve().parent
models = {
    'opus': 'Agent tool opus override, intended claude-opus-5-5. Known suitable default: prior maker and visual/technical reviewers completed this exact offline lava pipeline. Several iteration defects were found and fixed. No comparative cost or latency benchmarks.',
    'sonnet': 'Agent tool sonnet override. Supported selector, no measured results on this layered cave animation task.',
    'fable': 'Agent tool fable override. Supported selector, no measured results on this task.',
    'session_fork': 'Agent fork inherits the current session model (session environment reports gpt-6-astra(high)); no independent Astra model override exists in the Agent schema. Untested on this pipeline. Must verify actual runtime identity before treating as Astra evidence.'
}
request = {'model':'jev-latest','state':{
 'task':'Extend an offline Swoobah Man 24-second preview: existing plants/fungi bend from fixed roots with delayed tops; lift a few floating lava rocks preserving clean background; 3-6 physically rising sparks from a growing/popping bubble; 1-2 localized steam plumes. Preserve approved light C and r4 thief/cyan animation, map, lanes, dots and game code. Desktop+phone+RM comparisons. Existing Python compositor and independently verified H264 pipeline available.',
 'policy':'User explicitly lifted Opus-only restriction: Astra allowed, Jev advises best available model by task. Do not invent prices or benchmarks. Low confidence (<0.5) or unsupported choice retains known suitable Opus default. Reviewer must not edit maker files. No paid generation in initial pass.',
 'stages':{'direction':'Inspect existing frame/pipeline, select specific editable prop groups, author short anchored motion/clean-plate/occlusion specification before full render.','build':'Implement layered deterministic motion from existing pixels, repair exposed background, reuse renderer, render 24 s only after representative frames pass.','verify':'Independently check masks, video safety, source preservation, no duplicate cutouts, no lane/actor occlusion.','judge':'Judge positive visible aliveness and followability at game size.'}
},'questions':{}}
for stage in ['direction','build','verify','judge']:
 request['questions'][stage+'_model'] = {'type':'choice','instructions':f'Select the most suitable model execution route for the {stage} stage using evidence in state, not historical mandatory model pins.', 'criteria':models}
request['questions']['direction_agent']={'type':'choice','instructions':'Select one specialist for initial motion direction and scoped asset/clean-plate plan, not implementation.','criteria':{'motion-director':'Specifies purposeful scene motion and source-based timing.','aliveness-director':'Judges positive visible aliveness; preferred separate final judge.','codotty':'Implements tools and engine code; preferred maker.','game-art-director':'Whole-scene art direction and cohesive appearance.'}}
request['questions']['judgement_needed']={'type':'noul','instructions':'Does this cave animation task require visual taste judgment beyond deterministic numerical gates?','criteria':{'true':'Visibility, material identity and player followability require visual judgment.','false':'Fixed rules and calculations alone establish quality.'}}
(out/'jev-request.json').write_text(json.dumps(request,indent=2),encoding='utf8')
key=os.environ.get('TYPESAFE_API_KEY')
if not key: raise SystemExit('TYPESAFE_API_KEY unavailable; no call made')
req=urllib.request.Request('https://api.typesafe.ai/v1/systemone',data=json.dumps(request).encode(),headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
with urllib.request.urlopen(req,timeout=90) as r: response=json.load(r)
(out/'jev-response.json').write_text(json.dumps(response,indent=2),encoding='utf8')
print(json.dumps(response,indent=2))
