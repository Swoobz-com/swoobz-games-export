import json,os,sys
SP='C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/8b38abea-4d54-49bd-8169-316b1976c758/scratchpad/vdata/'
def ld(t): return json.load(open(SP+t+'.summary.json'))
A,B,C=ld(sys.argv[1]),ld(sys.argv[2]),ld(sys.argv[3])
def cmp(x,y):
    tot=same=0; bad={}
    for s in x['hashes']:
        ha,hb=x['hashes'][s],y['hashes'][s]; tot+=len(ha)
        if ha==hb: same+=len(ha)
        else:
            n=min(len(ha),len(hb)); i=next((j for j in range(n) if ha[j]!=hb[j]),n); bad[s]=i; same+=i
    return tot,same,bad
print('after-vs-after control',cmp(A,B)); print('after-vs-before',cmp(A,C))
print('round lengths equal', [r['frames'] for r in A['rounds']]==[r['frames'] for r in C['rounds']])
