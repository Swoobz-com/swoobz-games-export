import json,glob,sys,re,os
pat=sys.argv[1]
rows={}
for f in glob.glob(pat):
    g=f.replace(os.sep,'/')
    m=re.search(r'pair-(\d+)/(\w+)\.log',g)
    if not m: continue
    try: rows[(int(m.group(1)),m.group(2))]=json.load(open(f))
    except Exception as e: print("BAD",f,e)
ks=sorted(set(p for p,_ in rows))
print("pair seed     HEAD_A3   r15_A3    delta   HEADproj r15proj HEADa1f r15a1f r15a1l pntH  pntR  hzH hzR chrH chrR slice")
ds=[];hs=[]
for k in ks:
    if (k,'head') not in rows or (k,'r15') not in rows: continue
    h=rows[(k,'head')]; r=rows[(k,'r15')]
    d=r['last10']['inPaintPerPaint']-h['last10']['inPaintPerPaint']; ds.append(d); hs.append(h['last10']['inPaintPerPaint'])
    print("%d %d %9.4f %9.4f %+8.4f %8s %8s %7.1f %6.2f %6.2f %5.1f %5.1f %3d %3d %4d %4d %s"%(k,h['seed'],h['last10']['inPaintPerPaint'],r['last10']['inPaintPerPaint'],d,h['product']['sixFigureProjectionMb'],r['product']['sixFigureProjectionMb'],h['first10']['offPaintPerSec'],r['first10']['offPaintPerSec'],r['last10']['offPaintPerSec'],h['paintsPerSec'],r['paintsPerSec'],h['displayRefresh']['hz'],r['displayRefresh']['hz'],h['chromeExeBeforeLaunch'],r['chromeExeBeforeLaunch'],r['product']['fillSliceMsMax']))
sd=sorted(ds)
print("deltas sorted",[round(x,4) for x in sd])
if sd: print("median(lower-middle for even n) %.4f  max+ %.4f"%(sd[len(sd)//2] if len(sd)%2 else sd[len(sd)//2-1], max(sd)))
if hs: print("HEAD arm within-session spread %.4f (min %.4f max %.4f) half=%.4f"%(max(hs)-min(hs),min(hs),max(hs),(max(hs)-min(hs))/2))
