from pathlib import Path
p=Path(r"C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\s41\_probe-s44.mjs")
s=p.read_text(encoding="utf-8")
def rep(old,new,label):
    global s
    n=s.count(old)
    if n!=1: raise SystemExit(f"{label}: expected 1 found {n}")
    s=s.replace(old,new)
rep("const OUT = 'output/live-s41/s44-probe/';","const OUT = process.env.VOUT || 'output/live-s41/s44-probe/';","output override")
rep("""await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c.building===0&&c.queued===0;})()', { polling: 250, timeout: 120000 });
""","""await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
/* ROUND 16: named reachability poll. The old wait exposed only a bare TimeoutError. Sample all four
 * ownership counters every 250 ms so a stranded mechanism is named rather than guessed. */
const waitSamples = [];
const waitStarted = Date.now();
let waitState = null;
while (Date.now() - waitStarted < 120000) {
  waitState = await page.evaluate(() => { const c=window.SwoobahXLPlay.__castS41().dispCache; return {
    building:c.building, queued:c.queued, latePending:c.latePending, fillQueued:c.fillQueued,
    lateQueued:c.lateQueued, warmComplete:c.warmComplete, paintSeq:c.paintSeq }; });
  waitSamples.push({ ms:Date.now()-waitStarted, ...waitState });
  console.log('S44-WAIT',JSON.stringify(waitSamples[waitSamples.length-1]));
  if (waitState.building===0 && waitState.queued===0 && waitState.latePending===0 && waitState.fillQueued===0 && (waitState.lateQueued||0)===0) break;
  await new Promise((r)=>setTimeout(r,250));
}
if (!waitState || waitState.building!==0 || waitState.queued!==0 || waitState.latePending!==0 || waitState.fillQueued!==0 || (waitState.lateQueued||0)!==0) {
  const stuck = ['building','queued','latePending','fillQueued','lateQueued'].filter((k)=>(waitState&&waitState[k]||0)!==0);
  throw new Error('S44 purity wait unreachable: '+stuck.join(',')+' never returned to 0; last='+JSON.stringify(waitState));
}
console.log('S44-WAIT-CLEAR mechanism=shipped-cap warm/drain counters all zero',JSON.stringify(waitState));
""","named wait")
rep("const results = { checks: [], errs };","const results = { checks: [], errs, waitSamples, waitState, waitMechanism: 'shipped-cap warm/drain counters all zero' };","wait report")
p.write_text(s,encoding="utf-8",newline="\n")
print('patched s44')
