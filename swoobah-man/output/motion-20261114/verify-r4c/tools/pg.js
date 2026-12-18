(()=>{const W=window,C=crypto;let q=[],id=0,VT=1000,sd=0,on=0,lan=[],keep=null;
performance.now=()=>VT;Date.now=()=>1.7e12+VT;
W.requestAnimationFrame=c=>(q.push([++id,c]),id);
W.cancelAnimationFrame=i=>{q=q.filter(e=>e[0]!==i)};
W.__runRaf=d=>{VT+=d;const c=q;q=[];for(const e of c)e[1](VT);return c.length};
const G=C.getRandomValues.bind(C);W.__seed=s=>{on=1;sd=s|0};
C.getRandomValues=a=>{if(!on)return G(a);
const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);for(let i=0;i<u.length;i++){
sd=Math.imul(sd,1664525)+1013904223|0;u[i]=sd>>>24}return a};
const D=CanvasRenderingContext2D.prototype,di=D.drawImage;
D.drawImage=function(){if(this.globalCompositeOperation=='lighter')lan.push(this.globalAlpha);
return di.apply(this,arguments)};
const fnv=u=>{let h=2166136261;for(let i=0;i<u.length;i++){h^=u[i];h=Math.imul(h,16777619)}return h>>>0};
const hs=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}
return h>>>0};
const img=()=>{const c=document.getElementById('screen');
return c.getContext('2d').getImageData(0,0,c.width,c.height).data};
let pend=0;const T0=W.setTimeout.bind(W),trk=p=>{pend++;const d=()=>{pend--};p.then(d,d);return p};
const cib=W.createImageBitmap.bind(W);W.createImageBitmap=(...a)=>trk(cib(...a));
const HI=HTMLImageElement.prototype,dc=HI.decode;
HI.decode=function(){return trk(dc.call(this))};
W.cancelIdleCallback=i=>{clearTimeout(i);pend--};
W.requestIdleCallback=cb=>{pend++;
return T0(()=>{pend--;cb({didTimeout:false,timeRemaining:()=>50})},0)};
W.__quiet=async()=>{let i=0;do{await new Promise(r=>T0(r,1));i++}while(pend>0&&i<300);return i};
const s0=Object.getOwnPropertyDescriptor(HI,"src"),EV=["load","error"];
Object.defineProperty(HI,"src",{get:s0.get,configurable:true,set(v){if(v){pend++;
const d=()=>{pend--;EV.forEach(e=>this.removeEventListener(e,d))};
for(const e of EV)this.addEventListener(e,d);
};s0.set.call(this,v);
}});
W.__row=o=>{const P=W.SwoobahXLPlay,B=W.SwoobahBoardXL,p=P.__play(),h=p.hunter,v=B.view,
c=P.cues?P.cues():{},r={st:h?h.stage:'',t:h?h.t:-1,
fk:h?+!!h.fake:-1,imp:P.__imp?P.__imp():0,ld:P.lanternDim?P.lanternDim():-1,v:[v.x,v.y,v.scale],
cue:Object.keys(c).map(k=>c[k]).join(),ln:lan.length,la:hs(lan.join()),
ph:P.roundState().phase.kind,bn:P.banner()||'',ck:p.clockMs,pc:W.__pc,
e:[p.eatCalls,+!!P.ropeDropped(),+!!P.hud().ropeLive,p.hitAtMs,p.celebrateAtMs,+!!p.tik].join()};
if(o.px)r.px=fnv(new Uint32Array(img().buffer));if(o.hs)r.hs=hs(W.__M.state());
if(o.lan)r.lan=lan.join();lan=[];return r};
W.__go=async(ops,o)=>{const P=W.SwoobahXLPlay,B=W.SwoobahBoardXL,S=W.SwoobahXLSfx,rows=[],
DT=o.dt||16.667,z=n=>new Promise(r=>setTimeout(r,n)),bot=W.__bot;
let f=0,oi=0;W.__pl=[];W.__pc=0;const bd=B.draw;
B.draw=function(){W.__pc++;return bd.apply(this,arguments)};
if(S){S.__ctx(new AudioContext());for(const k in S)if(/^play/.test(k)){const g=S[k];
S[k]=function(){W.__pl.push([f,k]);return g.apply(this,arguments)}}}
const rec=x=>{const r=W.__row(x?o:{});r.op=oi;r.f=f;if(x)rows.push(r);return r};
const step=async x=>{const p=P.__play();for(let i=0;p.stalled&&i<25;i++)await z(2);
W.__qm=Math.max(W.__qm|0,await W.__quiet());if(o.bot)bot.decide();if(f===o.mutAt)p.prog+=1e-6;
const k=W.__runRaf(DT);if(o.man){P.update(DT);P.repaint()}const r=rec(x);r.k=k;if(W.__take)r.tk=W.__take();f++;return r};
for(const a of ops){const t=a[0];
if(t=='warm')for(let i=0;i<a[1];i++)await step(0);
if(t=='run')for(let i=0;i<a[1];i++)await step(1);
if(t=='place'){P.__resetWalker();P.__placeAt(a[1],a[2])}
if(t=='bust')P.__forceBuster(a[1],a[2],a[3]);
if(t=='mut')P.__play().hunter.t+=a[1];if(t=='seed')W.__seed(a[1]);
if(t=='play')await P.startRound();if(t=='rec')rec(1);if(t=='rp')P.repaint();
if(t=='go'){document.getElementById('go').click();await z(30)}
if(t=='pin'){P.__setManual(true);W.pinDrift(0);o.man=1}
if(t=='pa')B.__punchAlways(true);
if(t=='cash'){bot.mode=a[1]?'cash':'x';bot.cashAfterDots=a[1]}
if(t=='bet')for(let i=0;i<a[2];i++)document.querySelector(a[1]).click();
if(t=='until')for(let i=0;i<a[2];i++){const r=await step(1);if(r.st==a[1])break}
if(t=='round'){let s=-1;for(let i=0;i<a[1];i++){const r=await step(1);
if(r.ph=='settled'){if(s<0)s=i;if(i-s>=a[2])break}}}
if(t=='grab')keep=img().slice();if(t=='upd0'){P.update(0);P.repaint()}
if(t=='diff'){const d=img();let n=0,m=0;
for(let i=0;i<d.length;i++){const x=Math.abs(d[i]-keep[i]);if(x){n++;if(x>m)m=x}}
rows.push({op:oi,diff:[n,m]})}
oi++}
return{rows,plays:W.__pl,amt:document.getElementById('bet-amt').textContent}};})();
