import json
from st3_lib import *
Z=W
def comp(manifest,st3_file=None):
    base=Image.fromarray(PLATE).convert('RGBA')
    for c in manifest['cleanPatches']:
        f=Z+c['file']
        if c['id']=='ST3-repair' and st3_file: f=st3_file
        base.alpha_composite(Image.open(f).convert('RGBA'),(c['x'],c['y']))
    for l in manifest['layers']:
        if l.get('group') in ('S08','S10','S11','S12','S14','S15'):   # rest-pose stones (mid pass)
            base.alpha_composite(Image.open(Z+l['file']).convert('RGBA'),(l['x'],l['y']))
    return np.asarray(base.convert('RGB'))
mb=json.load(open('manifest.before.json')); ma=json.load(open(Z+'manifest.json'))
before=comp(mb,Z+'clean/ST3-repair.prev.png'); after=comp(ma)
np.save('comp_before.npy',before); np.save('comp_after.npy',after)
def scaled(img,box,s,resample):
    x0,y0,x1,y1=box; c=Image.fromarray(img[y0:y1,x0:x1]); return c.resize((max(1,round((x1-x0)*s)),max(1,round((y1-y0)*s))),resample)
def pair(box,s,name,rs):
    a=scaled(before,box,s,rs); b=scaled(after,box,s,rs); g=6
    Wd=Image.new('RGB',(a.width*2+g,a.height),(255,255,255)); Wd.paste(a,(0,0)); Wd.paste(b,(a.width+g,0)); Wd.save(name); return Wd.size
st3=(2000,470,2220,660)
print(pair((1900,380,2330,760),0.49,'ST3_x0.49_before-after.png',Image.LANCZOS))
print(pair(st3,1.77,'ST3_x1.77_before-after.png',Image.BICUBIC))
print(pair(st3,3.0,'ST3_x3_before-after.png',Image.BICUBIC))
# bank: S10/S14 west bank + the other three
bank=(1895,600,2185,740)
print(pair(bank,1.77,'BANK_x1.77_before-after.png',Image.BICUBIC))
print(pair((1895,600,2020,740),3.0,'BANK_S10-S14_x3_before-after.png',Image.BICUBIC))
# bank identity
rem=json.load(open('manifest.removed-fixed-stones.json'))
mask=np.zeros(PLATE.shape[:2],bool)
for e in rem['cleanPatches']+rem['layers']:
    mask[e['y']:e['y']+e['h'],e['x']:e['x']+e['w']]=True
st=Image.open(Z+'clean/ST3-repair.png'); a=np.asarray(st.convert('RGBA'))[...,3]
st3m=np.zeros_like(mask); bb=[c for c in ma['cleanPatches'] if c['id']=='ST3-repair'][0]; st3m[bb['y']:bb['y']+bb['h'],bb['x']:bb['x']+bb['w']]=True
diff=(after!=PLATE).any(-1)
res={'bank_union_px':int(mask.sum()),'bank_union_bbox':[int(np.nonzero(mask.any(0))[0][0]),int(np.nonzero(mask.any(1))[0][0]),int(np.nonzero(mask.any(0))[0][-1])+1,int(np.nonzero(mask.any(1))[0][-1])+1],
     'after_diff_vs_plate_in_bank_union_excluding_ST3_footprint':int((diff&mask&~st3m).sum()),
     'after_diff_vs_plate_in_bank_union_inside_ST3_footprint (ST3 patch overlap, intended)':int((diff&mask&st3m).sum()),
     'before_diff_vs_plate_in_bank_union':int(((before!=PLATE).any(-1)&mask).sum())}
# per-entry
per={}
for e in rem['cleanPatches']+rem['layers']:
    m=np.zeros_like(mask); m[e['y']:e['y']+e['h'],e['x']:e['x']+e['w']]=True
    per[e['id']]={'before_changed_px':int(((before!=PLATE).any(-1)&m).sum()),'after_changed_px':int((diff&m&~st3m).sum())}
res['per_entry']=per
json.dump(res,open('bank_identity.json','w'),indent=1); print(json.dumps(res,indent=1))
