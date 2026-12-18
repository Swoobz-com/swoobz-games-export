import json,sys
def load(u,w,v='desk'):
    return json.load(open(f'cov-{u}-{w}-{v}.json'))
u=sys.argv[1] if len(sys.argv)>1 else 'def'; v=sys.argv[2] if len(sys.argv)>2 else 'desk'
a=load(u,'pre1',v); n=load(u,'new',v)
print('=== STRIKE per key, pre1 -> new  (cov = share of thief body pixels also covered by the ghost sprite)')
ka={(x['c'],x['r'],x['gi'],x.get('at')):x for x in a['strike'] if 'err' not in x}
kn={(x['c'],x['r'],x['gi'],x.get('at')):x for x in n['strike'] if 'err' not in x}
worse=[];rows=[]
for k in sorted(ka):
    if k in kn:
        d=kn[k]['cov']-ka[k]['cov']; rows.append((k,ka[k]['cov'],kn[k]['cov'],d,ka[k]['dir'],kn[k]['dir']))
print('n matched',len(rows),'new>=pre1 in',sum(1 for r in rows if r[3]>=-0.02),'; new < pre1-0.05 in',sum(1 for r in rows if r[3]<-0.05))
for r in sorted(rows,key=lambda r:r[3])[:8]: print('  worst delta',r)
print('  new below 0.67:',[ (r[0],r[2],'pre1',r[1]) for r in rows if r[2]<0.67])
print('  pre1 below 0.67:',[ (r[0],r[1]) for r in rows if r[1]<0.67])
for at in [0,24,48,88,136]:
    s=[r for r in rows if r[0][3]==at]
    print('  at',at,'pre1 min %.3f mean %.3f | new min %.3f mean %.3f'%(min(r[1] for r in s),sum(r[1] for r in s)/len(s),min(r[2] for r in s),sum(r[2] for r in s)/len(s)))
print('=== WARDEN per key')
wa={(x['c'],x['r'],x['dot'],x['script'],x['stage'],x['t']):x for x in a['warden'] if 'err' not in x}
wn={(x['c'],x['r'],x['dot'],x['script'],x['stage'],x['t']):x for x in n['warden'] if 'err' not in x}
rows=[(k,wa[k]['cov'],wn[k]['cov'],wn[k]['cov']-wa[k]['cov'],wa[k]['facing'],wn[k]['facing']) for k in sorted(wa) if k in wn]
print('n matched',len(rows),'facing equal',sum(1 for r in rows if r[4]==r[5]))
for st in ['lunge','caught']:
    for t in sorted(set(k[5] for k in wa if k[4]==st)):
        for f in 'UDLR':
            s=[r for r in rows if r[0][4]==st and r[0][5]==t and r[5]==f]
            if s: print('  %-6s t=%3d f=%s n=%2d  pre1 min %.3f | new min %.3f  (mean %.3f -> %.3f)  worstdelta %.3f'%(st,t,f,len(s),min(r[1] for r in s),min(r[2] for r in s),sum(r[1] for r in s)/len(s),sum(r[2] for r in s)/len(s),min(r[3] for r in s)))
low=[r for r in rows if r[2]<0.60]
print('  new < 0.60 (all stages):',len(low),'of',len(rows),' of which pre1 also <0.60:',sum(1 for r in low if r[1]<0.60))
print('  new < 0.60 and caught stage:',[r for r in low if r[0][4]=='caught'])
print('  new<0.60 lunge keys with pre1 >= 0.60:')
for r in low:
    if r[1]>=0.60: print('   ',r)
