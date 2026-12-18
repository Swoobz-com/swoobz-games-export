/* analyse d1dg_*.json for D1 d (rise and play in the same frame), f (nothing after the round-end cue), g (footfalls) */
import fs from 'node:fs';
const files = process.argv.slice(2);
const K = ['commit', 'dot', 'power', 'rope', 'ropeLive', 'cashout', 'strike', 'step', 'search', 'lunge', 'caught', 'withdraw'];
const FN = { caught: 'playCatch', commit: 'playStart', dot: 'playDot', power: 'playPower', rope: 'playRopeDrop', ropeLive: 'playRopeLive', cashout: 'playCashout', strike: 'playStrike', step: 'playStep', search: 'playSearch', lunge: 'playLunge', withdraw: 'playWithdraw' };
const cover = {}, tot = { rises: 0, matched: 0, riseNoPlay: [], suppressedByCaught: [], playNoRise: [], multi: [], frames: 0 };
for (const f of files) {
  const D = JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url)));
  for (const [name, r] of Object.entries(D.rounds)) {
    const rows = r.rows; let prev = new Array(12).fill(0);
    const byFrame = new Map(); for (const e of r.pl) { const k = e[0]; if (!byFrame.has(k)) byFrame.set(k, []); byFrame.get(k).push(e[1]); }
    let rises = 0, matched = 0; const rn = [], sup = [], pn = [], mu = []; let endF = null, settledF = null, caughtF = null;
    const stageAt = new Map();
    rows.forEach((row, i) => {
      const cu = row[3].split(',').map(Number), fr = row[0] - 1, pls = byFrame.get(fr) || []; stageAt.set(fr, [row[1], row[2]]);
      const dl = cu.map((v, j) => v - prev[j]); prev = cu;
      const rose = K.filter((k, j) => dl[j] > 0);
      if (row[2] === 'settled' && settledF === null) settledF = fr;
      rose.forEach((k) => { cover[k] = (cover[k] || 0) + 1; rises++; if ((k === 'caught' || k === 'cashout') && endF === null) endF = fr; });
      const has = (n) => pls.filter((x) => x === n).length;
      for (const k of rose) {
        if (has(FN[k]) >= 1) matched++;
        else if (rose.includes('caught') && k !== 'caught') sup.push([fr, k]);
        else rn.push([fr, k, 'plays', pls.join('+')]);
        if (has(FN[k]) > 1) mu.push([fr, k, has(FN[k])]);
      }
      for (const n of pls) { const k = Object.keys(FN).find((q) => FN[q] === n); if (!rose.includes(k)) pn.push([fr, n, 'rose', rose.join('+')]); }
    });
    // plays attributed to a frame outside the rows (before row 0, e.g. none expected)
    const outside = r.pl.filter((e) => !stageAt.has(e[0]));
    const after = r.pl.filter((e) => endF !== null && e[0] > endF).map((e) => [e[0], e[1], (stageAt.get(e[0]) || []).join('/')]);
    const afterSet = r.pl.filter((e) => settledF !== null && e[0] > settledF).map((e) => [e[0], e[1]]);
    const stepPlays = r.pl.filter((e) => e[1] === 'playStep').map((e) => (stageAt.get(e[0]) || ['?'])[0] || 'none');
    const stepBy = {}; stepPlays.forEach((s) => { stepBy[s] = (stepBy[s] || 0) + 1; });
    // last step play vs the end of the last approach/withdraw stage
    let lastStage = null, lastStageFrame = null; rows.forEach((row) => { if (['approach', 'approach2', 'withdraw'].includes(row[1])) { lastStage = row[1]; lastStageFrame = row[0] - 1; } });
    const lastStep = r.pl.filter((e) => e[1] === 'playStep').map((e) => e[0]).pop();
    const stageSeq = []; rows.forEach((row) => { const s = row[1] || '-'; if (!stageSeq.length || stageSeq[stageSeq.length - 1][0] !== s) stageSeq.push([s, row[0] - 1]); });
    tot.rises += rises; tot.matched += matched; tot.frames += rows.length; tot.riseNoPlay.push(...rn.map((x) => [name, ...x])); tot.suppressedByCaught.push(...sup.map((x) => [name, ...x]));
    tot.playNoRise.push(...pn.map((x) => [name, ...x])); tot.multi.push(...mu.map((x) => [name, ...x]));
    console.log(`${f} ${name}: frames ${rows.length} rises ${rises} matched ${matched} riseNoPlay ${JSON.stringify(rn)} suppressed-by-caught ${JSON.stringify(sup)} playNoRise ${JSON.stringify(pn)} multiPlay ${JSON.stringify(mu)} outsideRows ${outside.length} ac ${JSON.stringify(r.ac)} errs ${r.errs.length}/${r.pe.length}`);
    console.log(`   stages ${JSON.stringify(stageSeq)} settled@${settledF} endCue@${endF} playsAfterEndCue ${JSON.stringify(after)} playsAfterSettled ${JSON.stringify(afterSet)}`);
    console.log(`   footfalls by stage ${JSON.stringify(stepBy)} lastStep@${lastStep} lastApproach/withdrawStageFrame@${lastStageFrame}(${lastStage}) plays total ${r.pl.length}`);
  }
}
console.log('TOTAL', JSON.stringify({ rises: tot.rises, matched: tot.matched, riseNoPlay: tot.riseNoPlay.length, suppressed: tot.suppressedByCaught.length, playNoRise: tot.playNoRise.length, multi: tot.multi.length, frames: tot.frames }));
console.log('COVER (rises seen per cue)', JSON.stringify(cover), 'missing:', K.filter((k) => !cover[k]));
