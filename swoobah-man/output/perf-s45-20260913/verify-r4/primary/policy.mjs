import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const src=readFileSync('js/xlplay.js','utf8');
function fn(n){let a=src.indexOf('  function '+n+'('),b=src.indexOf('\n  }',a);assert(a>=0&&b>a);return src.slice(a,b+4)}
const names=['s41DispFind','s41DispBucketKey','s41DispNow','s41DispDrop','s41DispEvictStale','s41DispWants','s41DispHeight','s41DispReqW','s41DispRefW','s41Display','s41DispQueueShots','s41DispQueueShot','s41DispStart'];
let pre=readFileSync(new URL('policy-pre.js',import.meta.url),'utf8');
let passed=0,failed=0;
function test(label,code){try{vm.runInNewContext(pre+names.map(fn).join('\n')+'\n'+code,{assert,console});console.log('PASS',label);passed++}catch(e){console.log('FAIL',label,e.message);failed++}}
test('5a demanded 1000ms boundary','var r=rec("cyan","turn"),d=add(r,36,0,true);assert.equal(sweep(1000),0);assert(!d.evicted);assert.equal(sweep(1001),1)');
test('5b prewarm expires after 250ms','var r=rec("cyan","turn"),d=add(r,36);assert.equal(sweep(250),0);assert.equal(sweep(501),1);assert(d.evicted)');
test('5c building record retains queue ownership','var r=rec("cyan","turn"),d=s41DispQueueShot(r,36,36);sweep(1e6);assert(r.disp.includes(d));assert(s41DispShotQueue.includes(d));assert.equal(s41DispBuilding,1)');
test('5d active family pinned','var l=rec("cyan","move",true),r=rec("cyan","turn");add(l,36,100);add(l,40,50);var a=add(r,36),b=add(r,40);sweep(1e6);assert(!a.evicted);assert(b.evicted)');
test('6 figure size isolation','var a=rec("cyan","turn"),b=rec("violet","turn");var x=add(a,36),y=add(a,40),z=add(b,36);now=100;s41Display(a,.6);assert(x.demanded);assert(!y.demanded);assert(!z.demanded);assert.equal(x.used,100)');
test('6 constructor resets','var a=rec("cyan","turn");s41Display(a,.6);var d=a.disp[0];assert(d.demanded);s41DispDrop(a,d);var e=s41DispStart(a,36,36,true);assert(!e.demanded);assert.notEqual(d,e)');
test('9 duplicate early return guarded by Find','var a=rec("cyan","turn"),d=s41DispQueueShot(a,36,36);assert(d);assert.equal(s41DispQueueShot(a,36,36),undefined);assert(!d.demanded);s41Display(a,.6);assert(d.demanded);assert.equal(a.disp.length,1)');
test('10 scan cancellation preserves shot ownership','var l=rec("cyan","move",true),r=rec("cyan","turn");add(l,40,100);var d=s41DispQueueShot(r,36,36);s41DispQueue.push(r,36,36);sweep(1000);assert.equal(s41DispQueue.length,0);assert.equal(s41DispShotQueue.length,2);assert(s41DispShotQueue.includes(d));assert(d.building);assert.equal(s41DispBuilding,1)');
console.log(JSON.stringify({passed,failed}));if(failed)process.exitCode=1;
