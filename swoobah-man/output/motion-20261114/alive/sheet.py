import sys, glob, os, json
from PIL import Image, ImageDraw
SCR='C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/frames/'
def sheet(folder, lo, hi, out, cols=4, crop=None, tw=400, every=1):
    fs=sorted(glob.glob(SCR+folder+'/*.jpg'))
    sel=[f for f in fs if lo<=int(os.path.basename(f).split('_')[0])<=hi][::every]
    if not sel: print('none',folder,lo,hi); return
    ims=[]
    for f in sel:
        im=Image.open(f).convert('RGB')
        if crop: im=im.crop(crop)
        r=tw/im.width; im=im.resize((tw,int(im.height*r)))
        d=ImageDraw.Draw(im); d.rectangle([0,0,170,14],fill=(0,0,0)); d.text((3,2),os.path.basename(f)[:-4][:34],fill=(255,255,0))
        ims.append(im)
    rows=(len(ims)+cols-1)//cols; h=ims[0].height
    S=Image.new('RGB',(cols*tw,rows*h),(20,20,20))
    for i,im in enumerate(ims): S.paste(im,((i%cols)*tw,(i//cols)*h))
    S.save(out,quality=80); print(out,len(ims),S.size)
if __name__=='__main__':
    a=sys.argv
    crop=tuple(int(x) for x in a[6].split(',')) if len(a)>6 and a[6]!='-' else None
    sheet(a[1],int(a[2]),int(a[3]),a[4],cols=int(a[5]),crop=crop,tw=int(a[7]) if len(a)>7 else 400, every=int(a[8]) if len(a)>8 else 1)
