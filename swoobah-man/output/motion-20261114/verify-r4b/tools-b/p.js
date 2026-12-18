(()=>{const W=window;W.__ac={n:0,osc:0,buf:0};W.__f=0;W.__pl=[];
for(const k of ['AudioContext','OfflineAudioContext']){const O=W[k];if(!O)continue;
W[k]=new Proxy(O,{construct(t,a,n){W.__ac.n++;return Reflect.construct(t,a,n)}})}
const os=OscillatorNode.prototype.start,bs=AudioBufferSourceNode.prototype.start;
OscillatorNode.prototype.start=function(){W.__ac.osc++;return os.apply(this,arguments)};
AudioBufferSourceNode.prototype.start=function(){W.__ac.buf++;return bs.apply(this,arguments)};
W.__wrapSfx=()=>{const S=W.SwoobahXLSfx;if(S.__w)return;S.__w=1;for(const k in S)if(/^play/.test(k)){
const g=S[k];S[k]=function(){W.__pl.push([W.__f,k]);return g.apply(this,arguments)}}};
W.__an=e=>e.getAnimations?e.getAnimations().length>0:0;
W.__sg=()=>document.body.outerHTML+document.title+[...document.querySelectorAll('body *')].map(e=>{
const c=getComputedStyle(e);return W.__an(e)?'A':c.opacity+c.visibility+c.display}).join();
W.__rw=()=>{const P=W.SwoobahXLPlay,p=P.__play(),h=p.hunter,g=W.__sg();return{f:W.__f,st:h?h.stage:'',ph:P.roundState().phase.kind,
cu:Object.values((P.cues?P.cues():{})).join(),th:[p.col,p.row,p.prog.toFixed(3),String(p.dir)].join(),sg:g,sm:g.replace(/\d/g,'#'),
ac:[W.__ac.n,W.__ac.osc,W.__ac.buf].join(),pl:W.__pl.length,an:document.getAnimations().length}};
W.__st=async()=>{const P=W.SwoobahXLPlay,p=P.__play();for(let k=0;p.stalled&&k<25;k++)await new Promise(r=>setTimeout(r,2));
await W.__quiet();if(W.__bon&&!p.hunter)W.__bot.decide();W.__runRaf(16.667);W.__f++;return W.__rw()};})();
