from pathlib import Path
import json, collections
out=Path(__file__).resolve().parent
f=next((out/'matrix').glob('cpuprofile-desktop-*.json'))
while f.name.endswith('-frames.json'):f=next(x for x in (out/'matrix').glob('cpuprofile-desktop-*.json') if not x.name.endswith('-frames.json'))
p=json.loads(f.read_text()); frames=json.loads(f.with_name(f.stem+'-frames.json').read_text()); n=frames['frameCount']
nodes={x['id']:x for x in p['nodes']};parents={c:x['id'] for x in p['nodes'] for c in x.get('children',[])}
def category(i):
 while i in nodes:
  c=nodes[i]['callFrame'];name=c['functionName'];url=c['url']
  if url.endswith('xlplay.js') and 3999 <= c['lineNumber'] <= 4110:return 'cast asynchronous rim baking'
  if name=='touchResident':return 'resident touch'
  if name in ['renderHud','hud']:return 'HUD'
  if name in ['drawRope','drawSign','drawAppendixGlow']:return 'rope/sign'
  if name=='drawPlayer':return 'cast player (thief)'
  if name=='drawHunter':return 'cast hunter (warden)'
  if name=='drawGhostS41':return 'cast cyan/violet s41'
  if name=='drawGhosts':return 'cast legacy ghosts / ghost housekeeping'
  if name.startswith('s41Disp') or name.startswith('s41Resample'):return 'cast display cache builds/maintenance'
  if name in ['drawPathLights','pathLight','pathLightSprite'] or (url.endswith('boardxl.js') and 740<=c['lineNumber']<=945):return 'path lights'
  if name in ['pellet','pelletRise','pelletSprite','pelletShadowSprite','drawBoardMarks']:return 'pellets'
  if name in ['drawLavaBreath','drawLanternBreath']:return 'world lava/lanterns'
  if name=='draw' and url.endswith('boardxl.js'):return 'board plate/layout'
  if name=='draw' and url.endswith('xlplay.js'):return 'cast other'
  if name in ['update','updateGhosts']:return 'update'
  if name in ['(idle)','(program)','(garbage collector)']:return name
  if i not in parents:break
  i=parents[i]
 return 'unattributed/browser'
tot=collections.Counter()
for i,dt in zip(p['samples'],p['timeDeltas']):tot[category(i)]+=dt/1000
result={'frames':n,'method':'CDP sample delta attributed to nearest named project-layer ancestor; ms/frame averages, not additive P95s','ms_per_frame':{k:round(v/n,3) for k,v in tot.most_common()},'sheet_inclusive_ms_per_frame':{k: {'ms':round(v['ms']/n,3),'calls':round(v['calls']/n,3)} for k,v in frames.get('sheets',{}).items()}}
(out/'layer-attribution.json').write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2))
