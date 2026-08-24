import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
new Function(readFileSync('js/xlmath.js','utf8')).call(globalThis);
const X = globalThis.SwoobahXL;
const load = (src) => { const r = { SwoobahXL: X }; new Function('window', src)(r); return r.SwoobahXLRound; };
const SHA = (b) => createHash('sha256').update(Buffer.from(b)).digest();
function rng32(a,b){let s=(BigInt(a)<<32n)|BigInt(b>>>0);const M=6364136223846793005n,I=1442695040888963407n,K=(1n<<64n)-1n;
 return()=>{s=(s*M+I)&K;const x=Number(((s>>18n)^s)>>27n&0xffffffffn)>>>0;const r=Number(s>>59n);return((x>>>r)|(x<<((-r)&31)))>>>0;};}
function seedOf(r){const s=new Uint8Array(32);for(let i=0;i<32;i+=4){const w=r();s[i]=w>>>24&255;s[i+1]=w>>>16&255;s[i+2]=w>>>8&255;s[i+3]=w&255;}return s;}

/* M20 — how much money the house actually loses that the gate never sees */
for (const [name,path] of [['CLEAN','js/xlround.js'],['M20','output/vero-xlround/mut-M20.js']]) {
  const m = load(readFileSync(path,'utf8')); m.__installSyncDigest(SHA);
  const r = rng32(0xA11,0xCE); const N = 20000;
  let sumPayoutRec = 0n, sumWager = 0n, balStart = null, wins = 0;
  const st = m.makeState();
  balStart = st.balanceLamports;
  st.balanceLamports = 10n ** 15n;                 // a bankroll big enough for 20k rounds
  const bal0 = st.balanceLamports;
  for (let i = 0; i < N; i++) {
    m.newRound(st);
    m.commitSyncWithSeed(st, seedOf(r), new Uint8Array(8));
    let g = 0;
    while (st.phase.kind !== 'settled' && g++ < 20000) {
      if (st.phase.kind === 'game' && st.rung >= 100) { m.grabRope(st); break; }
      const v = m.eatDot(st); if (v === 'ignored' || v === 'stall') break;
    }
    sumPayoutRec += st.outcome.payoutLamports; sumWager += st.outcome.wagerLamports;
    if (st.outcome.won) wins++;
  }
  const balDelta = st.balanceLamports - bal0;
  const rtpFromRecord = Number(sumPayoutRec) / Number(sumWager);
  const rtpFromBalance = 1 + Number(balDelta) / Number(sumWager);
  console.log(name.padEnd(6),
    'RTP from the OUTCOME RECORD', rtpFromRecord.toFixed(6),
    '  RTP from the BALANCE', rtpFromBalance.toFixed(6),
    '  gap', (rtpFromBalance - rtpFromRecord).toFixed(6), ' wins', wins, '/', N);
  void balStart;
}

/* M19 — a wager larger than the balance */
for (const [name,path] of [['CLEAN','js/xlround.js'],['M19','output/vero-xlround/mut-M19.js']]) {
  const m = load(readFileSync(path,'utf8')); m.__installSyncDigest(SHA);
  const st = m.makeState();
  st.balanceLamports = 5000000n;          // 5.00
  st.wagerLamports = 100000000n;          // 100.00 — twenty times the balance
  const took = m.commitSyncWithSeed(st, new Uint8Array(32), new Uint8Array(8));
  console.log(name.padEnd(6), 'commit accepted:', took, ' balance after the debit:', st.balanceLamports.toString(),
              ' phase', st.phase.kind);
}
