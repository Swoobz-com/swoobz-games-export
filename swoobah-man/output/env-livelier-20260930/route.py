import os,json,urllib.request
from pathlib import Path
p=Path(__file__).resolve().parent
models={
 'opus':'Supported Agent selector. Prior codotty/motion-director/verotty/aliveness workers report Opus5.5 runtime. Existing Python compositor built with it; repeated defects and some weak motion needed explicit user correction. Known suitable default, not flawless. No measured comparative cost/latency.',
 'sonnet':'Supported Agent selector. No task-specific measured evidence on this compositor.',
 'fable':'Supported Agent selector. No task-specific measured evidence on this compositor.',
 'session_fork':'Supported fork route inherits current session model, reported as Astra by session context but not independently attested; not an explicit selectable Astra model override. Untested on this compositor.'}
req={'model':'jev-latest','state':{
 'user_goal':'One targeted slightly-more-alive10s variant alongside current frozen direction: larger rooted lower-left plant bending with rigid lagged caps and varied stems;1–2heavy loose rocks tilt/recover with edge flow/bubble; same eruption count/brightness but higher/more separated arcs with visible deceleration; steam at least original painted visibility, broad curl/thinning top. Identical clocks/camera/cast both sides, desktop/phone/RM; no game/S45 source writes. Jev chooses model.',
 'available_inputs':'isolated-r3 renderer, frozen5s validation media/135dependency manifest, independently accepted rock/eruption roots/orb improvements, unresolved faint steam and baseline hotspot-cap issue, limited phone technical coverage. User now explicitly permits one new directed variant. Current approved5s media must remain unchanged; generate10s baseline from frozen existing parameters without holding/duplicating frames.',
 'quality':'User judges perceived life while tracking player at full board size. Do not replace artistry with defect-only thresholds; avoid multi-round wide pipeline. One producer pass, then independent visual+technical review. Bounded correction only if warranted, no automatic long loop.',
 'routing_policy':'Only supported routes; no blanket role pins. Confidence is not benchmark. No cost/latency claims. Preserve useful prior artifacts; no paid generation initially.'},'questions':{}}
for stage in ['producer','visual','technical']:
 req['questions'][stage+'_model']={'type':'choice','instructions':f'Select best available model execution route for {stage} task, considering prior positive and negative evidence.', 'criteria':models}
req['questions']['producer_agent']={'type':'choice','instructions':'Choose producer to implement a narrow motion delta in an existing Python layered preview renderer and compose10s comparison; not rebuild art or engine.', 'criteria':{'codotty':'Existing preview code implementation and media pipeline role; direct source adaptation.','game-feel-engineer':'Motion/feedback implementation, no prior code context.','motion-director':'Specifies motion, usually not compositing/encoding implementation.','rigotty':'Spine rig author, no Spine changes requested.'}}
req['questions']['producer_context']={'type':'choice','instructions':'Choose execution context for this bounded new variant.', 'criteria':{'new_focused':'New maker with exact frozen source paths, brief and evidence, avoids carrying many prior failed tuning rounds.','continue_prior':'Resume prior maker context with full source history, also many historical rules/iterations.'}}
req['questions']['judgement_needed']={'type':'noul','instructions':'Does success require visual judgment of organic motion and obvious aliveness while tracking the player?', 'criteria':{'true':'Positive visible motion quality is essential beyond passing safety limits.','false':'Fixed automated gates alone settle the result.'}}
(p/'jev-request.json').write_text(json.dumps(req,indent=2),encoding='utf8')
k=os.environ.get('TYPESAFE_API_KEY')
if not k: raise SystemExit('TypeSafe key unavailable')
u=urllib.request.Request('https://api.typesafe.ai/v1/systemone',data=json.dumps(req).encode(),headers={'Authorization':'Bearer '+k,'Content-Type':'application/json'})
with urllib.request.urlopen(u,timeout=90) as r: response=json.load(r)
(p/'jev-response.json').write_text(json.dumps(response,indent=2),encoding='utf8')
print(json.dumps(response,indent=2))
