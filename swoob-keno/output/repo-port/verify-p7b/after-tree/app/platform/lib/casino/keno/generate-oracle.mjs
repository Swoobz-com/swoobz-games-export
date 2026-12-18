/** Regenerate the SWOOB KENO parity oracle from the FROZEN source tree.
 *
 * SOURCE_DIR=<swoob-keno>/output/s17-betui/b1-world/tree node generate-oracle.mjs
 *
 * It runs the frozen js/math.js, framework/fair.js and js/round.js unchanged
 * (Node 24 has globalThis.crypto.subtle) and refuses to run when any of them
 * differs from its pinned md5. The TS port is never imported here, so the
 * oracle is independent of the code it checks.
 *
 * Optional: KENO_ORACLE_SEEDS (default 25000) and OUT_DIR (default ./oracle)
 * for small development runs. The committed oracle uses the defaults.
 *
 * The committed files are this script's output after `biome format --write`
 * (whitespace only). To check a rerun from app/platform:
 *   OUT_DIR=<tmp> SOURCE_DIR=<tree> node lib/casino/keno/generate-oracle.mjs
 *   biome format --write <tmp> && diff -r <tmp> lib/casino/keno/oracle
 * Run time on 2026-11-09: 760 s for the 1,000,000 draws (BelowNormal, loaded box).
 *
 * Output (byte-identical on a rerun, no timestamps):
 *   oracle/tables.json   40 rows: cells, hit-ways, exact RTP rational, SRC constants
 *   oracle/vectors.json  sample rounds, settle cases, rejection limits, error cases
 *   oracle/digest.json   SHA-256 over 4 risks x 10 pick counts x SEEDS draws
 *                        plus the 250-seed (10,000 draw) digest for the fast suite
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC_MD5 = {
	"js/math.js": "cac313964ca6fb7f3f96d89dacccdf9c",
	"framework/fair.js": "0097b9ca346dd7f9802f58fc134ddfe5",
	"js/round.js": "c35952fd2aaed2eb1dabfed0932f9e10",
};

const source = process.env.SOURCE_DIR;
if (!source) throw new Error("SOURCE_DIR is required");
for (const [file, pin] of Object.entries(SRC_MD5)) {
	const got = createHash("md5")
		.update(readFileSync(join(source, file)))
		.digest("hex");
	if (got !== pin)
		throw new Error(`SRC pin differs: ${file} md5 ${got}, expected ${pin}`);
}

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.OUT_DIR ?? join(here, "oracle");
const SEEDS = Number(process.env.KENO_ORACLE_SEEDS ?? 25_000);
if (!Number.isInteger(SEEDS) || SEEDS < 250)
	throw new Error("KENO_ORACLE_SEEDS must be an integer >= 250");
const FAST_SEEDS = 250;

const load = (relative) => import(pathToFileURL(join(source, relative)).href);
const [M, F, R] = await Promise.all([
	load("js/math.js"),
	load("framework/fair.js"),
	load("js/round.js"),
]);

/* Parity conventions, taken from the source's own shapes:
 * - server seed i: sha256("keno-parity:"+i) hex, the 32-byte hex fair.js:66 demands
 * - client seed i: first 16 hex of sha256("keno-parity-client:"+i), the
 *   randomSeedHex(8) shape round.js:28 mints
 * - nonce i: i, as round.js:27,118 counts rounds from 0
 * - picks for n: PICK_ORDER.slice(0, n), 0-based board numbers as round.js
 *   stores them; deliberately unsorted so a lexical sort in picksCommit
 *   (fair.js:61) would be caught ("3" sorts after "29")
 * - wager i: WAGER_LADDER[i % 10] (round.js:15)
 * - tag: round.js TAG (one tag for every risk, round.js:11-13) */
const PICK_ORDER = [37, 3, 21, 14, 0, 29, 8, 39, 17, 25];
const sha = (s) => createHash("sha256").update(s, "utf8").digest("hex");
const inputs = (i) => ({
	serverSeedHex: sha(`keno-parity:${i}`),
	clientSeed: sha(`keno-parity-client:${i}`).slice(0, 16),
	nonce: i,
});

async function round(risk, n, i) {
	const { serverSeedHex, clientSeed, nonce } = inputs(i);
	const picks = PICK_ORDER.slice(0, n);
	const { roundKeyHex, drawn } = await F.deriveDraw({
		serverSeedHex,
		clientSeed,
		nonce,
		tag: R.TAG,
		picks,
		boardSize: M.BOARD_SIZE,
		count: M.DRAW_COUNT,
	});
	const hits = M.countHits(picks, drawn);
	const multBps = M.multiplierBps(n, hits, risk);
	const wager = R.WAGER_LADDER[i % R.WAGER_LADDER.length];
	const payout = M.settlePayout(wager, n, hits, risk);
	return {
		risk,
		n,
		i,
		serverSeedHex,
		clientSeed,
		nonce,
		picks,
		roundKeyHex,
		drawn,
		hits,
		multBps,
		wager,
		payout,
	};
}

/* One line per draw; the TS side (keno-parity.test-support.ts) writes the
 * same line, so math and draw are bound into one digest. */
const line = (r) =>
	`${r.risk}|${r.n}|${r.i}|${r.roundKeyHex}|${r.drawn.join(",")}|${r.hits}|${r.multBps}|${r.wager}|${r.payout}\n`;

/* WebCrypto digests are slow one at a time on a loaded Windows box (measured
 * about 2 ms each, 50 us each in flight together), so a batch of rounds is
 * awaited together. Each round is still fair.js's own deriveDraw, and the
 * lines are hashed in the fixed order below. */
const BATCH = 500;
async function digest(seeds) {
	const h = createHash("sha256");
	let draws = 0;
	for (const risk of M.RISKS)
		for (let n = M.MIN_PICKS; n <= M.MAX_PICKS; n++)
			for (let i0 = 0; i0 < seeds; i0 += BATCH) {
				const batch = [];
				for (let i = i0; i < Math.min(seeds, i0 + BATCH); i++)
					batch.push(round(risk, n, i));
				for (const r of await Promise.all(batch)) {
					h.update(line(r), "utf8");
					draws++;
				}
			}
	return { draws, seedsPerCell: seeds, sha256: h.digest("hex") };
}

const str = (v) => (typeof v === "bigint" ? v.toString() : v);
const json = (v) => `${JSON.stringify(v, (_k, x) => str(x), "\t")}\n`;

/* Tables: the canonical fingerprint string the TS load gate pins. */
const canon = M.RISKS.flatMap((risk) =>
	Array.from(
		{ length: M.MAX_PICKS },
		(_, k) => `${risk}:${k + 1}:${M.PAYTABLES_BPS[risk][k + 1].join(",")}\n`,
	),
).join("");
const rows = [];
for (const risk of M.RISKS)
	for (let n = M.MIN_PICKS; n <= M.MAX_PICKS; n++) {
		const { num, den } = M.rtpRational(n, risk);
		rows.push({
			risk,
			picks: n,
			cellsBps: M.payRow(n, risk),
			hitWays: Array.from({ length: n + 1 }, (_, k) => M.hitWays(n, k)),
			rtpNum: num,
			rtpDen: den,
			rtpBpsFloor: M.rtpBps(n, risk),
		});
	}
const tables = {
	unit: "bps (ONE_X_BPS = 10000), the unit of SRC js/math.js",
	src: SRC_MD5,
	constants: {
		boardSize: M.BOARD_SIZE,
		drawCount: M.DRAW_COUNT,
		minPicks: M.MIN_PICKS,
		maxPicks: M.MAX_PICKS,
		oneXBps: M.ONE_X_BPS,
		micro: M.MICRO,
		rtpMinBps: M.RTP_MIN_BPS,
		rtpMaxBps: M.RTP_MAX_BPS,
		totalDraws: M.TOTAL_DRAWS,
		risks: M.RISKS,
		defaultRisk: M.DEFAULT_RISK,
		tag: R.TAG,
		wagerLadderMicro: R.WAGER_LADDER,
	},
	tablesSha256: sha(canon),
	rows,
};

/* Vectors: full rounds for seeds 0..2 of every (risk, picks), settle cases on
 * odd wagers so the floor actually bites, rejection limits, error cases. */
const samples = [];
for (const risk of M.RISKS)
	for (let n = M.MIN_PICKS; n <= M.MAX_PICKS; n++)
		for (let i = 0; i < 3; i++) samples.push(await round(risk, n, i));
const ODD_WAGERS = [0n, 1n, 3n, 7n, 99n, 12_345n, 1_234_567n, 100_000_000n];
const settle = [];
for (const risk of M.RISKS)
	for (let n = M.MIN_PICKS; n <= M.MAX_PICKS; n++)
		for (let hits = 0; hits <= n; hits++)
			for (const wager of ODD_WAGERS)
				settle.push({
					risk,
					picks: n,
					hits,
					wager,
					payout: M.settlePayout(wager, n, hits, risk),
				});
const rejectionLimits = Array.from({ length: 40 }, (_, k) => ({
	n: k + 1,
	limit: F.rejectionLimit(k + 1),
}));
const picksCommits = [[5], [37, 3, 21], [39, 0, 10, 2], PICK_ORDER].map(
	(p) => ({ picks: p, commit: F.picksCommit(p) }),
);
const base = { ...inputs(0), tag: R.TAG, picks: [1, 2, 3] };
const errorCases = [
	{ name: "upper-case seed", patch: { serverSeedHex: "A".repeat(64) } },
	{ name: "short seed", patch: { serverSeedHex: "a".repeat(62) } },
	{ name: "empty client seed", patch: { clientSeed: "" } },
	{ name: "negative nonce", patch: { nonce: -1 } },
	{ name: "fractional nonce", patch: { nonce: 1.5 } },
	{ name: "empty tag", patch: { tag: "" } },
	{ name: "no picks", patch: { picks: [] } },
	{ name: "negative pick", patch: { picks: [-1] } },
	{ name: "duplicate pick", patch: { picks: [4, 4] } },
];
const errors = [];
for (const c of errorCases) {
	try {
		await F.deriveRoundKeyHex({ ...base, ...c.patch });
		errors.push({ ...c, error: null });
	} catch (e) {
		errors.push({ ...c, error: { name: e.name, message: e.message } });
	}
}
const vectors = {
	src: SRC_MD5,
	pickOrder: PICK_ORDER,
	samples,
	settle,
	rejectionLimits,
	picksCommits,
	errors,
};

const fast = await digest(FAST_SEEDS);
const t0 = performance.now();
const full = await digest(SEEDS);
const runMs = Math.round(performance.now() - t0);
const digestDoc = {
	src: SRC_MD5,
	conventions: {
		serverSeedHex: 'sha256hex("keno-parity:" + i)',
		clientSeed: 'sha256hex("keno-parity-client:" + i).slice(0, 16)',
		nonce: "i",
		picks: "pickOrder.slice(0, n), 0-based board numbers",
		pickOrder: PICK_ORDER,
		wagerMicro: "wagerLadderMicro[i % 10]",
		tag: R.TAG,
		order: "for risk of risks, for n of 1..10, for i of 0..seedsPerCell-1",
		line: "risk|n|i|roundKeyHex|drawn.join(',')|hits|multBps|wager|payout + LF",
	},
	fast,
	full,
};

mkdirSync(out, { recursive: true });
writeFileSync(join(out, "tables.json"), json(tables));
writeFileSync(join(out, "vectors.json"), json(vectors));
writeFileSync(join(out, "digest.json"), json(digestDoc));
console.log(
	JSON.stringify({
		out,
		node: process.version,
		tablesSha256: tables.tablesSha256,
		fast,
		full,
		digestRunMs: runMs,
	}),
);
