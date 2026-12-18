const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('js/xlplay.js','utf8');
function fn(name){const start=src.indexOf('  function '+name+'(');const end=src.indexOf('\n  function ',start+1);return src.slice(start,end<0?undefined:end)}
const s={now:0,root:{performance:{now:()=>s.now}},play:{clockMs:0},s41DispBuilt:0,s41DispBuilding:0,s41DispBuiltEver:0,s41DispShotQueue:[],s41DispQueue:[],s41DispCancelledShots:0,s41DispCancelledQueued:0,s41DispEvictedRecords:0,s41DispEvictedBuckets:{},s41DispShotBucket:{},s41DispEvictNextMs:0,S41_DISP_EVICT_SWEEP_MS:1000,S41_DISP_RETAIN_MS:3000,s41DispOff:false,sheets:{},CS41:()=>({__sheets:()=>s.sheets})};
vm.createContext(s);for(const n of ['s41DispBucketKey','s41DispNow','s41DispDrop','s41DispEvictStale'])vm.runInContext(fn(n),s);
const loop={loop:true,figure:'cyan',disp:[]},shot={loop:false,figure:'cyan',disp:[]};s.sheets={cyan:{move:{x:loop},hit:{x:shot}}};
function rec(used,img,building){return {cellW:100,used,img,building}}
let a=rec(0,null,true),b=rec(0,{},false);loop.disp=[rec(0,{},false)];shot.disp=[a,b];s.s41DispBuilding=1;s.s41DispBuilt=2;s.s41DispShotQueue=[shot,a];s.s41DispQueue=[shot,100,100];s.now=2999;s.s41DispEvictStale();assert.equal(shot.disp.length,2);s.now=4000;s.s41DispEvictStale();assert.equal(shot.disp.length,0);assert.equal(loop.disp.length,1);assert.equal(s.s41DispBuilding,0);assert.equal(s.s41DispBuilt,1);assert.equal(s.s41DispShotQueue.length,0);assert.equal(s.s41DispQueue.length,0);assert(a.evicted&&b.evicted);console.log('PASS stale sweep cancels queued ownership, removes prewarm triples, retains loops');
for(let i=0;i<1000;i++){s.now+=5000;const d=rec(s.now,{},false);shot.disp.push(d);s.s41DispBuilt++;loop.disp[0].used=s.now;s.now+=3500;s.s41DispEvictStale();assert.equal(shot.disp.length,0);assert.equal(s.s41DispBuilding,0);assert.equal(s.s41DispBuilt,1)}console.log('PASS 1000 revisit/eviction cycles counters return to baseline');
s.now+=5000;loop.disp[0].used=s.now;shot.disp=[rec(0,{},false)];s.s41DispBuilt++;s.s41DispEvictStale();assert.equal(shot.disp.length,1);console.log('PASS recently drawn loop preserves old matching one-shot');
console.log('PROVEN rebuild exposure: after >3s absence next real blit deletes tombstone (xlplay.js:1821), queueShots reconstructs whole nonloop family (:1838-1845); this test does not establish real-route frequency.');
let pending=null,draws=0,paints=0;
s.S41_DISP_RIM_HALF_RES=true;s.LIT_RETRIES=0;s.LIT_RETRY_MS=1;s.s41DispLabel=()=> 'disp test';s.s41DispProved=()=>true;s.needsPaint=()=>paints++;
s.root.document={createElement:()=>({width:0,height:0,getContext:()=>({drawImage:()=>draws++})})};s.exportSprite=(c,label,cb)=>cb({exported:true});
vm.runInContext(fn('s41DispRimLanded'),s);
const detached={cellW:100,cellH:100,evicted:false},rim={decode:()=>({then:f=>{pending=f}})};
s.s41DispRimLanded({frames:2},detached,rim);detached.evicted=true;pending();
assert.equal(draws,2);assert(detached.rim.exported);assert.equal(paints,1);
console.log('CONFIRMED late half-rim build is not cancelled: 2 draws, detached d.rim assignment, 1 repaint after eviction (2044 guard only before decode; 2053/2067 lack guard). Transient work, not proof of a persistent leak.');
vm.runInContext(fn('s41Resample'),s);
let decodeFinish=null,exportFinish=null;s.s41DispBuilding=1;s.s41DispBuilt=0;s.s41DispBuiltEver=0;s.s41DispDrawCopy=()=>({});s.s41DispCopyLanded=()=>{throw Error('detached copy published')};s.exportSprite=(c,l,cb)=>{exportFinish=cb};
let flight={building:true,evicted:false};let rr={img:{decode:()=>({then:cb=>{decodeFinish=cb}})},disp:[flight]};s.s41Resample(rr,flight);s.s41DispDrop(rr,flight);decodeFinish();assert.equal(s.s41DispBuilding,0);assert.equal(s.s41DispBuilt,0);console.log('PASS evicted before source decode: async ownership released exactly once, no build');
s.s41DispBuilding=1;flight={building:true,evicted:false};rr={img:{},disp:[flight]};s.s41Resample(rr,flight);s.s41DispDrop(rr,flight);exportFinish({});assert.equal(s.s41DispBuilding,0);assert.equal(s.s41DispBuilt,0);console.log('PASS evicted after export started: async ownership released exactly once, no publication');
