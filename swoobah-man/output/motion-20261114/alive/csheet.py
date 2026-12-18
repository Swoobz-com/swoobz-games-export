import sys, glob, os, json
from PIL import Image, ImageDraw
SCR='C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/frames/'
def run(dev,name,lo,hi,out,cols=5,tw=330,every=1,rw=270,rh=150,footer=True):
    tr={s['step']:s for s in json.load(open(f'trace_{dev}_{name}.json'))['trace'] if 'step' in s}
    fs=sorted(glob.glob(SCR+f'{dev}_{name}/*.jpg'))
    sel=[f for f in fs if lo<=int(os.path.basename(f).split('_')[0])<=hi][::every]
    ims=[]
    for f in sel:
        st=int(os.path.basename(f).split('_')[0]); s=tr.get(st)
        im=Image.open(f).convert('RGB')
        if s: cx,cy=s['px'],s['py']
        else: cx,cy=im.width//2,im.height//2
        x0=max(0,min(im.width-2*rw,cx-rw)); y0=max(0,min(im.height-2*rh,cy-rh))
        c=im.crop((x0,y0,x0+2*rw,y0+2*rh)); r=tw/c.width; c=c.resize((tw,int(c.height*r)))
        d=ImageDraw.Draw(c); d.rectangle([0,0,tw,14],fill=(0,0,0))
        lab=os.path.basename(f)[:-4][:20]
        if s: lab+=f" m{s['meter']} v{s['value']} {s['hunter']}"
        d.text((3,2),lab,fill=(255,255,0)); ims.append(c)
    if not ims: print('none'); return
    rows=(len(ims)+cols-1)//cols; h=ims[0].height
    S=Image.new('RGB',(cols*tw,rows*h),(20,20,20))
    for i,im in enumerate(ims): S.paste(im,((i%cols)*tw,(i//cols)*h))
    S.save(out,quality=80); print(out,len(ims),S.size)
a=sys.argv
run(a[1],a[2],int(a[3]),int(a[4]),a[5],cols=int(a[6]),tw=int(a[7]),every=int(a[8]),rw=int(a[9]) if len(a)>9 else 270,rh=int(a[10]) if len(a)>10 else 150)
