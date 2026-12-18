import json,sys,glob,os
for f in sorted(glob.glob(sys.argv[1])):
    try: d=json.load(open(f))
    except: continue
    p=d.get('product',{}); l=d['last10']; f1=d['first10']
    print(f"{f} md5={d['treeMd5'][:8]} seed={d['seed']} A3inP={l['inPaintPerPaint']:.4f} A1first/s={f1['offPaintPerSec']:.4f} A1last/s={l['offPaintPerSec']:.4f} A5={l['toDataURLPerSec']:.4f} A6in={l['readbackMpxInPerSec']:.4f} A6off={l['readbackMpxOffPerSec']:.4f} dirB={l['productDirectBodyPerPaint']} dirR={l['productDirectRimPerPaint']} proj={p.get('sixFigureProjectionMb')} paints/s={d['paintsPerSec']:.1f} hz={d['displayRefresh']['hz']} chrome={d['chromeExeBeforeLaunch']} warmOpen={p.get('warmOpen')} paintSeq={p.get('paintSeq')} sliceMax={p.get('fillSliceMsMax')} budget={p.get('fillSliceBudgetMs')} err={d['pageErrors']}")
