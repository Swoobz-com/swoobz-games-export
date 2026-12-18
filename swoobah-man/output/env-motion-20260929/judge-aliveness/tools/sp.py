import os,sys,json,numpy as np
sys.path.insert(0,os.path.dirname(__file__))
from lab import *
from PIL import Image
T=os.environ['TEMP']+'/judge-alive-0929'
G=r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/output/env-motion-20260929"
s=json.load(open(G+'/build/setup.json'))['sparks']
red=Lstar(load(T+'/desktop-reduced/f0001.png'))
tiles=[]
for e in s['events']:
    x,y=s['sites'][e['site']]; f0=int(round(e['t0']/1000*60))
    best=None
    for f in range(f0,min(f0+24,720)):
        L=Lstar(load(T+f'/desktop-full/f{f+1:04d}.png'))
        win=(slice(int(y)-8,int(y)+8),slice(int(x)-6,int(x)+6))
        d=(L-red)[win]
        if best is None or d.max()>best[0]: best=(d.max(),f,L[win].max(),red[win].max(),(d>3).sum())
    print(e['kind'],'site',e['site'],(x,y),'peak dL %.1f at f%d  peak L %.1f (still local max %.1f)  px>3L: %d'%best)
    fpk=best[1]
    im=Image.open(T+f'/desktop-full/f{fpk+1:04d}.png').crop((int(x)-30,int(y)-20,int(x)+30,int(y)+20)).resize((180,120),Image.NEAREST)
    tiles.append(im)
out=Image.new('RGB',(4*184,2*124))
for k,im in enumerate(tiles): out.paste(im,((k%4)*184,(k//4)*124))
out.save(T+'/an/sparks.png')
