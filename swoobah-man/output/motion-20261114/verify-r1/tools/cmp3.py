import json,os,sys
SP='C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/vdata/'
def ld(t):
    p=SP+t+'.summary.json'; return json.load(open(p)) if os.path.exists(p) else None
def cmp(x,y,nx,ny):
    if not(x and y): print(nx,ny,'missing'); return
    for s in x['hashes']:
        ha,hb=x['hashes'][s],y['hashes'].get(s)
        n=min(len(ha),len(hb)); i=next((j for j in range(n) if ha[j]!=hb[j]),None)
        print(nx,'vs',ny,'seed',s,len(ha),len(hb),'EQUAL' if i is None and len(ha)==len(hb) else 'firstdiff %s'%i)
a,b,c=sys.argv[1:4]
A,B,C=ld(a),ld(b),ld(c)
cmp(A,B,a,b); cmp(A,C,a,c)
