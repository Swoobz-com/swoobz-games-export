import json, math
F='output/spine-s40/twitch/twitch.json'
sk=json.load(open(F))
def R(v): return round(v,4)
def rot(keys): return [{'time':R(t),'value':R(v)} for t,v in keys]
def tra(keys): return [{'time':R(t),'x':R(x),'y':R(y)} for t,x,y in keys]
def sca(keys): return [{'time':R(t),'x':R(x),'y':R(y)} for t,x,y in keys]

A={}
# ---------------- idle : 1.000 s, t=0 = mean pose, TWO jerks (one every 0.5 s) ----------------
J=[0.15,0.65]; SGN=[-1,+1]
def jerk_curve(amp, pre=0.03, back=0.15):
    k=[(0.0,0.0)]
    for t0,s in zip(J,SGN):
        k+=[(t0-pre,0.0),(t0,s*amp),(t0+back,0.0)]
    k+=[(1.0,0.0)]
    return sorted(set(k))
IDLE={'bones':{},'slots':{}}
IDLE['bones']['body']={
 'rotate':rot(jerk_curve(1.5)),
 'translate':tra([(t,v,0.0) for t,v in jerk_curve(2.0)]),
 'scale':sca([(0,1,1)]+[k for t0,s in zip(J,SGN) for k in
              [(t0-0.03,1,1),(t0,1.03,0.97),(t0+0.15,1,1)]]+[(1.0,1,1)]),
}
IDLE['bones']['head']={'rotate':rot(jerk_curve(3.0, pre=0.03, back=0.17))}
# antennae: damped after-tremble following each jerk (inertia lag)
def damped(amp,freq,tau,t0,t1,dt=1/60.0,phase=0.0):
    out=[];t=t0
    while t<=t1+1e-9:
        out.append((t, amp*math.exp(-(t-t0)/tau)*math.sin(2*math.pi*freq*(t-t0)+phase)))
        t+=dt
    return out
def tremble(amp,freq,tau,delay=0.02,end=0.30):
    k=[(0.0,0.0)]
    for t0,s in zip(J,SGN):
        seg=damped(s*amp,freq,tau,t0+delay,min(t0+delay+end,0.999))
        k+= [(t0,0.0)]+seg+[(min(t0+delay+end+0.02,1.0),0.0)]
    k.append((1.0,0.0))
    d={}
    for t,v in k: d[R(t)]=v
    return sorted(d.items())
IDLE['bones']['antenna-L']={'rotate':rot(tremble(7.0,12.0,0.10))}
IDLE['bones']['antenna-R']={'rotate':rot(tremble(6.0,11.0,0.11))}
IDLE['bones']['antenna-L-tip']={'rotate':rot(tremble(-4.0,20.0,0.07,delay=0.035))}
IDLE['bones']['antenna-R-tip']={'rotate':rot(tremble(-3.5,19.0,0.075,delay=0.04))}
A['idle']=IDLE

# ---------------- blink : 120 ms, one shot, track 1 ----------------
A['blink']={'slots':{'eyes':{'attachment':[{'time':0,'name':'eyes-closed'},
                                           {'time':0.12,'name':'eyes-open'}]}}}

# ---------------- walk : 0.300 s loop, 4 steps, ZERO root translation ----------------
D=0.30; STEP=4/D          # 13.333 Hz step cadence
N=36                       # authoring resolution (120 Hz) -> smooth curves
ts=[i*D/N for i in range(N+1)]
def s(f,ph=0.0): return [math.sin(2*math.pi*f*t+ph) for t in ts]
legf=STEP/2.0              # each leg steps twice per cycle
W={'bones':{}}
W['bones']['leg-L']={'rotate':rot([(t,14.0*v) for t,v in zip(ts,s(legf))])}
W['bones']['leg-R']={'rotate':rot([(t,-14.0*v) for t,v in zip(ts,s(legf))])}
W['bones']['arm-L']={'rotate':rot([(t,-10.0*v) for t,v in zip(ts,s(legf))])}
W['bones']['arm-R']={'rotate':rot([(t,10.0*v) for t,v in zip(ts,s(legf))])}
W['bones']['body']={
 'translate':tra([(t,0.0,0.8*v) for t,v in zip(ts,s(STEP))]),
 'rotate':rot([(t,2.0*v) for t,v in zip(ts,s(legf,math.pi/2))]),
}
# the head looks left and right, once per cycle
W['bones']['head']={
 'rotate':rot([(t,5.0*v) for t,v in zip(ts,s(1/D))]),
 'translate':tra([(t,1.5*v,0.0) for t,v in zip(ts,s(1/D))]),
}
W['bones']['antenna-L']={'rotate':rot([(t,5.0*v) for t,v in zip(ts,s(1/D,-0.9))])}
W['bones']['antenna-R']={'rotate':rot([(t,4.5*v) for t,v in zip(ts,s(1/D,-1.1))])}
W['bones']['antenna-L-tip']={'rotate':rot([(t,3.0*v) for t,v in zip(ts,s(STEP,-1.4))])}
W['bones']['antenna-R-tip']={'rotate':rot([(t,2.8*v) for t,v in zip(ts,s(STEP,-1.6))])}
A['walk']=W

# ---------------- turn : 0.12 s, one shot ----------------
A['turn']={'bones':{
 'body':{'scale':sca([(0,1,1),(0.06,0.90,1.08),(0.12,1,1)]),
         'rotate':rot([(0,0),(0.06,-2.0),(0.12,0)])},
 'head':{'rotate':rot([(0,0),(0.06,6.0),(0.12,0)])},
 'antenna-L':{'rotate':rot([(0,0),(0.06,-8.0),(0.12,0)])},
 'antenna-R':{'rotate':rot([(0,0),(0.06,-7.0),(0.12,0)])},
}}

# ---------------- power : 0.400 s loop, tremble + eyes wide, NO colour keys ----------------
PD=0.40; M=48
pts=[i*PD/M for i in range(M+1)]
def ps(f,ph=0.0): return [math.sin(2*math.pi*f*t+ph) for t in pts]
def mix(a,fa,b,fb,ph=0.0): return [a*x+b*y for x,y in zip(ps(fa),ps(fb,ph))]
A['power']={'bones':{
 'body':{'translate':tra([(t,v,0.0) for t,v in zip(pts,mix(1.1,12.5,0.5,27.5,1.0))]),
         'rotate':rot([(t,v) for t,v in zip(pts,mix(0.8,12.5,0.4,22.5,0.5))]),
         'scale':sca([(t,1+0.02*v,1-0.02*v) for t,v in zip(pts,ps(5.0))])},
 'head':{'rotate':rot([(t,v) for t,v in zip(pts,mix(2.2,15.0,1.0,30.0,2.0))])},
 'antenna-L':{'rotate':rot([(t,v) for t,v in zip(pts,mix(4.5,15.0,2.0,32.5,0.3))])},
 'antenna-R':{'rotate':rot([(t,v) for t,v in zip(pts,mix(4.0,17.5,2.0,30.0,1.7))])},
 'antenna-L-tip':{'rotate':rot([(t,v) for t,v in zip(pts,mix(3.0,25.0,1.5,40.0,0.9))])},
 'antenna-R-tip':{'rotate':rot([(t,v) for t,v in zip(pts,mix(2.8,22.5,1.5,37.5,2.4))])},
 'eyes':{'scale':sca([(0,1.15,1.15),(PD,1.15,1.15)])},
}}
sk['animations']=A
json.dump(sk,open(F,'w'),indent='\t')
for n,a in A.items():
    d=0
    for grp in a.values():
        for tl in grp.values():
            for k in tl.values() if isinstance(tl,dict) else []: pass
    print(n, 'timelines', sum(len(v) for grp in a.values() for v in grp.values()))
