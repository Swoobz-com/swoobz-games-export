import json, os
from PIL import Image
BASE='output/spine-s40/twitch'
R=json.load(open(f'{BASE}/images/rig-parts.json'))

BONES=[
 ('root',None,0,0,0),
 ('body','root',0,0,50),
 ('head','body',0,55,30),
 ('antenna-L','head',0,19,18),
 ('antenna-L-tip','antenna-L',0,0,14),
 ('antenna-R','head',0,19,18),
 ('antenna-R-tip','antenna-R',0,0,14),
 ('eyes','head',0,23,8),
 ('arm-L','body',-6,55,20),
 ('arm-R','body',6,54,20),
 ('leg-L','body',-6,30,28),
 ('leg-R','body',6,30,28),
]
WORLD={}
for n,p,x,y,_ in BONES:
    WORLD[n]=(x,y) if p is None else (WORLD[p][0]+x, WORLD[p][1]+y)

SLOTS=[  # (slot, bone)
 ('antenna-L','antenna-L-tip'),('antenna-R','antenna-R-tip'),
 ('leg-L','leg-L'),('leg-R','leg-R'),('foot-L','leg-L'),('foot-R','leg-R'),
 ('body','body'),('torso','body'),('head','head'),
 ('arm-L','arm-L'),('arm-R','arm-R'),('eyes','eyes'),('mouth','head'),
]
SKIN_PARTS={  # slot -> part file name(s)
 'antenna-L':['antenna-L'],'antenna-R':['antenna-R'],
 'leg-L':['leg-L'],'leg-R':['leg-R'],'foot-L':['foot-L'],'foot-R':['foot-R'],
 'body':['body'],'torso':['torso'],'head':['head'],
 'arm-L':['arm-L'],'arm-R':['arm-R'],
 'eyes':['eyes-open','eyes-closed'],'mouth':['mouth'],
}

skel={'skeleton':{'hash':'','spine':'4.2.43','x':0,'y':0,'width':0,'height':0,
                  'images':'./images/','audio':'./audio/','fps':30},
      'bones':[],'slots':[],'skins':[],'animations':{}}
for n,p,x,y,ln in BONES:
    b={'name':n}
    if p: b.update({'parent':p})
    if ln: b['length']=ln
    if x: b['x']=x
    if y: b['y']=y
    skel['bones'].append(b)
for s,b in SLOTS:
    d={'name':s,'bone':b}
    fp=R['front']['parts']
    first=SKIN_PARTS[s][0]
    if first in fp: d['attachment']=first
    skel['slots'].append(d)

skel['skins'].append({'name':'default','attachments':{}})
for view in ['front','side','back']:
    d=R[view]['parts']; att={}
    for s,b in SLOTS:
        bx,by=WORLD[b]; ent={}
        for name in SKIN_PARTS[s]:
            if name not in d: continue
            p=d[name]
            im=Image.open(f'{BASE}/images/{view}/{name}.png')
            ent[name]={'path':f'{view}/{name}',
                       'x':round(p['pivot'][0]-bx,2),'y':round(p['pivot'][1]-by,2),
                       'width':im.width,'height':im.height}
        if ent: att[s]=ent
    skel['skins'].append({'name':view,'attachments':att})
json.dump(skel,open(f'{BASE}/twitch.json','w'),indent='\t')
print('bones',len(skel['bones']),'slots',len(skel['slots']),
      {sk['name']:len(sk['attachments']) for sk in skel['skins']})
