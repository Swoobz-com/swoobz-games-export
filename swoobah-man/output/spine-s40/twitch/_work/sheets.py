import json,os,glob,math
import numpy as np
from PIL import Image
B='output/spine-s40/twitch'
RP=json.load(open(f'{B}/images/rig-parts.json'))
SKIN_SLOTS={'front':['antenna-L','antenna-R','leg-L','leg-R','foot-L','foot-R','body','torso','head','arm-L','arm-R','eyes-open','mouth'],
            'side':['antenna-L','antenna-R','leg-L','leg-R','body','head','arm-L','eyes-open'],
            'back':['antenna-L','antenna-R','leg-L','leg-R','foot-L','foot-R','body','head','arm-L','arm-R']}
# setup bounds in RIG units per skin
SB={}
for sk,names in SKIN_SLOTS.items():
    d=RP[sk]['parts']; xs=[];ys=[]
    for n in names:
        if n not in d: continue
        p=d[n]; xs+= [p['x'],p['x']+p['w']]; ys+=[p['y']-p['h'],p['y']]
    SB[sk]=(min(xs),max(xs),min(ys),max(ys))
print('setup bounds rig:',SB)

# root pixel from the setup render (camera = setup bounds, scale 0.5)
ROOT={}
for sk in SB:
    im=Image.open(f'{B}/_seq/setup-{sk}/frame_0000.png').convert('RGBA')
    A=np.array(im.split()[3])>8
    ys,xs=np.nonzero(A); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1
    bx0,bx1,by0,by1=[v*0.5 for v in SB[sk]]      # board px
    rx = x0-bx0; ry = y1+by0                      # root pixel (x right, y down)
    ROOT[sk]=(rx,ry)
    print(sk,'render',im.size,'alpha bbox',(x0,y0,x1,y1),'expect w/h',round(bx1-bx0,1),round(by1-by0,1),'-> root px',(rx,ry))

CELL=(72,64); RC=(36,58)
ANIMS={'idle':(1.0,30),'blink':(0.12,25),'walk':(0.3,30),'turn':(0.12,25),'power':(0.4,30)}
PREFIX={'idle':'idle','blink':'blink','walk':'walk','turn':'turn','power':'power'}
os.makedirs(f'{B}/sheets',exist_ok=True)
meta={}
for anim,(dur,fps) in ANIMS.items():
    for sk in ['front','side','back']:
        dd=f'{B}/_seq/{anim}-{sk}'
        if not os.path.isdir(dd): continue
        files=sorted(glob.glob(f'{dd}/{PREFIX[anim]}_*.png'))
        n=len(files)
        sheet=Image.new('RGBA',(CELL[0]*n,CELL[1]),(0,0,0,0))
        rx,ry=ROOT[sk]
        maxw=0; below=0; hi=0
        for i,f in enumerate(files):
            im=Image.open(f).convert('RGBA')
            ox=int(round(i*CELL[0]+RC[0]-rx)); oy=int(round(RC[1]-ry))
            sheet.alpha_composite(im,(ox,oy))
            A=np.array(im.split()[3])>8
            yy,xx=np.nonzero(A)
            maxw=max(maxw,xx.max()-xx.min()+1)
            below=max(below,(yy.max()+1)-ry)
            hi=max(hi,ry-yy.min())
        sheet.save(f'{B}/sheets/{anim}-{sk}.png')
        meta[f'{anim}-{sk}.png']={'animation':anim,'skin':sk,'frames':n,'loop_seconds':dur,
            'sheet_fps':fps,'cell':list(CELL),'sheet':[CELL[0]*n,CELL[1]],
            'root_in_cell':{'x':RC[0],'y':RC[1]},
            'scale':'board - figure 50 px tall, 1 px = 1 board px, tile = 27.5 px',
            'max_width_px':int(maxw),'max_width_tiles':round(maxw/27.5,3),
            'max_height_above_ground_px':int(hi),
            'max_px_below_ground':int(max(0,below))}
json.dump(meta,open(f'{B}/sheets/sheets.json','w'),indent=1)
for k,v in sorted(meta.items()):
    print(f"{k:18s} n={v['frames']:2d} fps={v['sheet_fps']} w={v['max_width_px']} ({v['max_width_tiles']} tiles) top={v['max_height_above_ground_px']} below={v['max_px_below_ground']}")
