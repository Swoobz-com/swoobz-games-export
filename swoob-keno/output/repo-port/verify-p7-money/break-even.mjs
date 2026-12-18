/**
 * Is "no celebration when payout <= stake" held? The win gate in the frozen source is
 *   const won = settled.payout >= settled.wager && settled.payout > 0n;   (js/game.js:838)
 * so a payout EQUAL to the stake would celebrate. Who can produce that value? Only a pay cell
 * of exactly 10000 bps (1.00x). Walk all 40 rows from the SHIPPED frozen math.
 */
import * as M from "file:///C:/Users/Erstr/swoobz-keno/app/platform/public/originals/keno/js/math.js";

let rows = 0;
let cells = 0;
let eq = 0;
let below = 0;
let nearest = null;
for (const risk of M.RISKS)
	for (let p = 1; p <= 10; p++) {
		const r = M.payRow(p, risk);
		rows++;
		for (let h = 0; h < r.length; h++) {
			cells++;
			const bps = r[h];
			if (bps === 10_000n) eq++;
			if (bps > 0n && bps < 10_000n) below++;
			if (bps > 0n) {
				const d = bps > 10_000n ? bps - 10_000n : 10_000n - bps;
				if (nearest === null || d < nearest.d) nearest = { d, bps, risk, p, h };
			}
		}
	}
console.log(`rows ${rows}, cells ${cells}`);
console.log(`cells exactly 10000 bps (payout === stake, a celebrated break-even): ${eq}`);
console.log(`cells with a non-zero pay below 1.00x (payout < stake, never celebrated): ${below}`);
console.log(
	`nearest non-zero cell to 1.00x: ${nearest.bps} bps (${nearest.risk}, pick ${nearest.p}, ${nearest.h} hits), ${nearest.d} bps away`,
);
// A stake x bps / 10000 floor can still land on the stake when bps is just over 10000 and the
// stake is small. Check every ladder rung against every cell.
const LADDER = [100000n, 250000n, 500000n, 1000000n, 2000000n, 5000000n, 10000000n, 25000000n, 50000000n, 100000000n];
let floorEq = 0;
const hits = [];
for (const risk of M.RISKS)
	for (let p = 1; p <= 10; p++) {
		const r = M.payRow(p, risk);
		for (let h = 0; h < r.length; h++)
			for (const w of LADDER) {
				const payout = M.settlePayout(w, p, h, risk);
				if (payout === w && payout > 0n) {
					floorEq++;
					if (hits.length < 10) hits.push(`${risk} pick${p} hits${h} stake ${w} -> payout ${payout}`);
				}
			}
	}
console.log(
	`\nflooring check: ${floorEq} (risk, pick, hits, ladder rung) combinations whose FLOORED payout equals the stake`,
);
for (const h of hits) console.log(`  ${h}`);
console.log(
	floorEq === 0
		? "=> payout === stake is UNREACHABLE in keno, so the >= in the win gate never celebrates a non-win. The rule HOLDS."
		: "=> payout === stake IS reachable: the >= in the win gate celebrates a break-even round. FINDING.",
);
