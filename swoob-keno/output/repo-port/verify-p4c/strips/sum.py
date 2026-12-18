import json,sys
from collections import defaultdict
cfgs=["base-practice","cand-practice","base-usdc","cand-usdc"]
D={c:json.load(open(c+".json")) for c in cfgs}
def agg(rows):
    g=defaultdict(list)
    for r in rows: g[(r["w"],r["h"])].append(r)
    out={}
    for k,v in g.items():
        out[k]=dict(lay=v[0]["layout"],fs="/".join(v[0]["fs"]),inter=min(x["interGap"] for x in v),intra=min(x["intraGap"] for x in v),sL=min(x["leftSpare"] for x in v),sR=min(x["rightSpare"] for x in v),sw=max(x["sw"] for x in v),texts=v[0]["texts"])
    return out
A={c:agg(D[c]) for c in cfgs}
print("w x h | BASE-practice inter/intra/spareR fs | CAND-practice | BASE-usdc | CAND-usdc | usdc identical?")
for k in sorted(A["cand-practice"]):
    row=[]
    for c in cfgs:
        a=A[c][k]; row.append("%s %.1f/%.1f/%.1f %s"%(a["lay"][:3],a["inter"],a["intra"],a["sR"],a["fs"]))
    same = all(A["base-usdc"][k][f]==A["cand-usdc"][k][f] for f in ("inter","intra","sL","sR","sw","fs","lay"))
    print("%dx%d | %s | %s | %s | %s | %s"%(k[0],k[1],row[0],row[1],row[2],row[3],"IDENT" if same else "DIFF"))
