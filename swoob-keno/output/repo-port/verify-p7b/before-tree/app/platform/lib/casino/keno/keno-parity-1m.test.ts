/** The 1,000,000-draw parity check: 4 risks x 10 pick counts x 25,000 seeds,
 * hashed line by line and compared with oracle/digest.json, which
 * generate-oracle.mjs computed by running the frozen source.
 *
 * Off in the default unit suite (it takes minutes). Run it with:
 *   KENO_PARITY_1M=1 pnpm exec vitest run lib/casino/keno/keno-parity-1m.test.ts
 * from app/platform. The fast suite keeps the 10,000-draw digest. */
import { describe, expect, it } from "vitest";
import { kenoParityDigestYielding } from "./keno-parity.test-support";
import digest from "./oracle/digest.json";

describe.skipIf(process.env.KENO_PARITY_1M !== "1")(
	"keno parity over 1,000,000 draws",
	() => {
		it(
			"the TS digest equals the frozen-source oracle digest",
			async () => {
				expect(digest.full.draws).toBe(1_000_000);
				expect(digest.full.seedsPerCell).toBe(25_000);
				const t0 = performance.now();
				const got = await kenoParityDigestYielding(digest.full.seedsPerCell);
				console.log(
					`keno parity 1M: ${got.sha256} draws=${got.draws} ms=${Math.round(performance.now() - t0)}`,
				);
				expect(got).toEqual(digest.full);
			},
			30 * 60_000,
		);
	},
);
