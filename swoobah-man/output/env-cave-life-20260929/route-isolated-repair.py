import json, os, urllib.request
from pathlib import Path
p=Path(__file__).resolve().parent
req=json.loads((p/'jev-proof-repair-request.json').read_text(encoding='utf8'))
req['state']={
 'task':'Final bounded ROI-only repair, max45min before checkpoint: anchor each stem at its own bottom instead of group bottom; rigid orb transform; visible separate steam wisps; prevent new hotspot colour/light drift after quantization; save missing masks/plates. No full-board re-render or encode until isolated crops pass. Keep visually accepted rocks and eruption.',
 'evidence':'Same codotty opus maker produced two prototype attempts; second90min attempt left formula-root regression and static steam. Technical reviewers now located exact formulas and quantization issues; previous max hotspot was baseline, new defect +1.07 vs +1 cap and colour shift42RGB. Visual accepts rocks/eruption but orb squishes and plume only shimmers. Clear targeted causes now available. Maker knows file layout, but repeated mistakes are negative evidence. No empirical benchmark of other models. User allows Astra with Jev selecting task model.',
 'policy':'Choose available route described in criteria; continuation keeps context. Do not mistake probability for quality guarantee. If low confidence retain suitable prior default. No paid generation/game changes and no acceptance relaxation.'
}
(p/'jev-isolated-repair-request.json').write_text(json.dumps(req,indent=2),encoding='utf8')
key=os.environ.get('TYPESAFE_API_KEY')
if not key: raise SystemExit('Missing TypeSafe key')
u=urllib.request.Request('https://api.typesafe.ai/v1/systemone',data=json.dumps(req).encode(),headers={'Authorization':'Bearer '+key,'Content-Type':'application/json'})
with urllib.request.urlopen(u,timeout=90) as r: result=json.load(r)
(p/'jev-isolated-repair-response.json').write_text(json.dumps(result,indent=2),encoding='utf8')
print(json.dumps(result,indent=2))
