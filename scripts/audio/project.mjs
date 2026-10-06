// Full-roster cost projection with the MEASURED billing basis (orchestrator ruling a, 2026-10-06). It re-derives the
// per-category allocation table from the ledger (what is spent) and plan.json (what is left to generate), against the
// existing sub-caps and the 4000-cent total. Integer micro-dollars throughout (BigInt); dollars for display only. It spends
// nothing and writes nothing but stdout.
//
//   node scripts/audio/project.mjs [--json]      exit 0 = fits inside every sub-cap and the total, 1 = a shortfall (reported)
import fs from 'node:fs';
import { PLAN } from './lib/common.mjs';
import { readLedgerText } from './lib/ledger.mjs';
import { PRICING, estimateMicro, unitsToMicro } from './lib/pricing.mjs';
import { ALLOCATION_CENTS, CAP_CENTS, MICRO_PER_CENT, parseLedger } from '../../src/audio/tooling/genBudget.ts';
import { SFX_ENDPOINT_FOR_PROJECTION } from './lib/projectionConsts.mjs';

const json = process.argv.includes('--json');
const parsed = parseLedger(readLedgerText());
if (!parsed.ok) {
  console.error(`ledger unreadable: ${parsed.reason}`);
  process.exit(3);
}
const st = parsed.state;
const plan = JSON.parse(fs.readFileSync(PLAN, 'utf8'));
const M = (c) => BigInt(c) * BigInt(MICRO_PER_CENT);
const usd = (micro) => `$${(BigInt(micro) / 1_000_000n).toString()}.${(((BigInt(micro) % 1_000_000n) + 1_000_000n) % 1_000_000n).toString().padStart(6, '0').slice(0, 4)}`;
const cents = (micro) => (Number(micro) / MICRO_PER_CENT).toFixed(1);

// per-candidate real cost by kind, from the measured whole-unit billing
const sfx = (durS) => BigInt(estimateMicro(SFX_ENDPOINT_FOR_PROJECTION, durS * 1000)); // ceil seconds x $0.002
const MUSIC_60 = BigInt(unitsToMicro('1', PRICING['elevenlabs/music/v2.5'].microPerUnit)); // what a 58 s request BILLS (one minute-unit, $0.60); its RESERVE is 2 units (worst case)
const AMBIENCE = BigInt(10_000 * 20); // 19.5 s request -> output 19.52 s -> 20 units x $0.01 (measured rule: ceil(output seconds))
// what is LEFT to generate in round 0: planned candidates minus the round-0 candidates already in the ledger (minimax not counted)
const have0 = new Map();
for (const r of st.records) if (r.kind === 'candidate' && r.round === 0 && !/minimax/.test(r.model ?? '')) have0.set(r.slotId, (have0.get(r.slotId) ?? 0) + 1);
const left = (s) => Math.max(0, s.candidatesRound0 - (have0.get(s.slotId) ?? 0));
const rest = plan.slots.filter((s) => left(s) > 0);
let restSfx = 0n;
let restSfxSlots = 0;
let restSfxCands = 0;
for (const s of rest.filter((x) => x.kind === 'sfx')) {
  restSfx += sfx(s.durS) * BigInt(left(s));
  restSfxSlots++;
  restSfxCands += left(s);
}
const restMusic = rest.filter((s) => s.kind === 'music');
const restAmb = rest.filter((s) => s.kind === 'ambience');
const restMusicCost = MUSIC_60 * BigInt(restMusic.reduce((a, s) => a + left(s), 0));
const restAmbCost = AMBIENCE * BigInt(restAmb.reduce((a, s) => a + left(s), 0));

// SFX reroll ratio measured on the pilot: reroll spend / round-0 spend, fighter + global (rerolls are cheaper per request: 1 s cap)
let r0 = 0n;
let rr = 0n;
for (const [id, rs] of st.reserves) {
  if (rs.category !== 'fighter' && rs.category !== 'global') continue;
  const settled = st.settles.get(id) ?? rs.estimateMicro;
  const rec = st.records.find((x) => x.kind === 'reserve' && x.reserveId === id);
  if ((rec?.round ?? 0) >= 1) rr += settled;
  else r0 += settled;
}
const ratioNum = rr;
const ratioDen = r0 > 0n ? r0 : 1n;
const restSfxReroll = (restSfx * ratioNum) / ratioDen;

const spent = st.byCategoryMicro;
const rows = [];
const add = (cat, remainingRound0, allowance, note) => {
  const alloc = M(ALLOCATION_CENTS[cat] + st.deltaCents[cat]); // after any `reallocate` records
  const projected = spent[cat] + remainingRound0 + allowance;
  rows.push({ cat, alloc, spent: spent[cat], remainingRound0, allowance, projected, headroom: alloc - projected, fits: projected <= alloc, note });
};
add('fighter', restSfx, restSfxReroll, `${restSfxSlots} rest SFX slots, ${restSfxCands} round-0 candidates; reroll allowance = pilot reroll/round-0 ratio ${(Number(ratioNum) / Number(ratioDen)).toFixed(2)} (fighter+global)`);
add('global', 0n, 0n, 'all 21 globals are pilot assets (done)');
const musicHeadroomRerolls = (M(ALLOCATION_CENTS.music) - spent.music - restMusicCost) / MUSIC_60;
add('music', restMusicCost, 0n, `${restMusic.reduce((a, s) => a + left(s), 0)} round-0 music candidates left x $0.60 (58 s requests); every remaining dollar is reroll room`);
add('ambience', restAmbCost, 0n, `${restAmb.reduce((a, s) => a + left(s), 0)} round-0 ambience candidates left x $0.20 (19.5 s requests); rerolls only via --from-buffer`);
add('announcer', 0n, 0n, 'all 5 lines are pilot assets (done)');
add('buffer', 0n, 0n, 'probes + the minimax comparison so far; this is the reroll reserve for ambience and SFX overflow');

const totalProjectedNoBuffer = rows.filter((r) => r.cat !== 'buffer').reduce((a, r) => a + r.projected, 0n);
const totalProjected = totalProjectedNoBuffer + spent.buffer;
const cap = M(CAP_CENTS);
const subCapFits = rows.every((r) => r.fits);
const report = {
  rows: rows.map((r) => ({ category: r.cat, allocationMicro: r.alloc.toString(), spentMicro: r.spent.toString(), remainingRound0Micro: r.remainingRound0.toString(), rerollAllowanceMicro: r.allowance.toString(), projectedMicro: r.projected.toString(), headroomMicro: r.headroom.toString(), fits: r.fits, note: r.note })),
  totalSpentMicro: st.totalMicro.toString(),
  totalProjectedMicro: totalProjected.toString(),
  capMicro: cap.toString(),
  musicRerollsThatFit: musicHeadroomRerolls.toString(),
  fitsTotal: totalProjected <= cap,
  fitsSubCaps: subCapFits,
};
if (json) console.log(JSON.stringify(report, null, 1));
else {
  console.log('FULL-ROSTER COST PROJECTION (measured billing basis; integer micro-dollars)\n');
  console.log('category    allocation   spent        remaining r0  reroll allow  projected    headroom     fits');
  for (const r of rows) {
    console.log(`${r.cat.padEnd(10)}  ${usd(r.alloc).padEnd(11)}  ${usd(r.spent).padEnd(11)}  ${usd(r.remainingRound0).padEnd(12)}  ${usd(r.allowance).padEnd(12)}  ${usd(r.projected).padEnd(11)}  ${usd(r.headroom).padEnd(11)}  ${r.fits ? 'yes' : 'NO'}`);
  }
  console.log(`\ntotal spent so far      ${usd(st.totalMicro)} (${cents(st.totalMicro)} c)`);
  console.log(`total projected         ${usd(totalProjected)} (${cents(totalProjected)} c) against the ${CAP_CENTS}-cent cap -> ${totalProjected <= cap ? 'FITS' : 'SHORTFALL ' + usd(totalProjected - cap)}`);
  console.log(`music rerolls that fit after the 18 rest candidates: ${musicHeadroomRerolls} at $0.60 (the spec assumed ~8)`);
  for (const r of rows) console.log(`  - ${r.cat}: ${r.note}`);
  if (!subCapFits) console.log(`\nSHORTFALL in: ${rows.filter((r) => !r.fits).map((r) => `${r.cat} (${usd(-r.headroom)})`).join(', ')}`);
}
process.exit(subCapFits && totalProjected <= cap ? 0 : 1);
