/**
 * P7 probe 4: the speed (Normal / Turbo / Instant) cannot reach the outcome, the payout, the
 * settle or the Fair Check. Driven against the SHIPPED round-host.js with a stub host, once at
 * each pace, same stub round. Also counts every pace read in the shipped bundle and names the
 * file it lives in, so a presentation read is never mistaken for a money read.
 *
 *   node pace-independence.mjs <repo root>
 */
import fs from "node:fs";
import path from "node:path";

const repo = process.argv[2];
const pub = path.join(repo, "app/platform/public/originals/keno");
const url = (rel) => new URL(`file:///${path.join(pub, rel).replaceAll("\\", "/")}`).href;

// --- 1. static: who can even see the pace? ---
const PACE = /classList\.(?:contains|toggle|add|remove)\("(?:turbo|instant)"|dataset\.kenoPace|kenoPaceNext/g;
const MONEY_PATH = ["js/round-host.js", "js/math.js", "framework/fair.js"];
const PRESENTATION = ["js/game.js", "ui-v2/v2.js", "ui-s17/look-n.js", "js/keno-console.js", "js/chest-ceremony.js", "js/board-fx.js", "framework/timing.js", "js/cannon.js", "js/cannon-rig.js"];
let fail = 0;
const ok = (c, line) => {
	console.log(`${c ? "ok  " : "FAIL"} ${line}`);
	if (!c) fail++;
};
for (const rel of MONEY_PATH) {
	const n = [...fs.readFileSync(path.join(pub, rel), "utf8").matchAll(PACE)].length;
	ok(n === 0, `${rel} (money / verification path): ${n} pace reads`);
}
for (const rel of PRESENTATION) {
	const n = [...fs.readFileSync(path.join(pub, rel), "utf8").matchAll(PACE)].length;
	console.log(`note ${rel} (presentation): ${n} pace reads`);
}
// The host is asked with exactly three things, and the Fair Check with nothing.
const rh = fs.readFileSync(path.join(pub, "js/round-host.js"), "utf8");
ok(
	/requestRound\([a-z]+\.risk,[a-z]+,[a-z]+\.wager\)/.test(rh),
	"round-host asks the host with (risk, picks, wager) and nothing else",
);
ok(/fairCheck\(\)/.test(rh), "round-host asks the Fair Check with no arguments");

// --- 2. executable: the same stub round at all three paces ---
const DRAWN = [3, 7, 11, 14, 19, 22, 27, 31, 36, 39];
const PICKS = [3, 7, 11, 22, 39];
const STAKE = 2_000_000n;

const runs = [];
for (const pace of ["normal", "turbo", "instant"]) {
	// the pace lives on <html>; the money path has no document at all, which is the point
	const asks = [];
	const classes = new Set(pace === "turbo" ? ["turbo"] : pace === "instant" ? ["turbo", "instant"] : []);
	globalThis.window = {
		kenoHost: {
			async ready() {
				return 1_000_000_000n;
			},
			onBalance() {},
			onLimits() {},
			row() {},
			revealed() {},
			diagnostic(m) {
				throw new Error(`host diagnostic: ${m}`);
			},
			wagerOpen() {
				return true;
			},
			async requestRound(risk, picks, wager) {
				asks.push({ risk, picks: picks.slice(), wager: String(wager), paceVisibleToTheHost: [...classes] });
				const M = await import(url("js/math.js"));
				const hits = M.countHits(picks, DRAWN);
				const multBps = M.multiplierBps(picks.length, hits, risk);
				const payout = M.settlePayout(wager, picks.length, hits, risk);
				return {
					risk,
					picks: picks.slice(),
					stakeMicro: String(wager),
					drawn: DRAWN.slice(),
					hits,
					multiplierBps: String(multBps),
					payoutMicro: String(payout),
					openingBalanceMicro: String(1_000_000_000n - wager),
					balanceMicro: String(1_000_000_000n - wager + payout),
					nonce: 7,
				};
			},
			async fairCheck() {
				return { lines: [{ label: "SESSION LOCK", value: "abc123" }] };
			},
		},
	};
	globalThis.document = { documentElement: { classList: { contains: (c) => classes.has(c) } } };
	const { createRound } = await import(`${url("js/round-host.js")}?pace=${pace}`);
	const round = createRound({ risk: "classic", wager: STAKE });
	await round.ready();
	round.setPicks(PICKS);
	round.setWager(STAKE);
	const committed = await round.commit();
	const settled = await round.settle();
	const json = (o) => JSON.stringify(o, (_k, v) => (typeof v === "bigint" ? `${v}n` : v));
	// the ask the host really receives (the class set is this probe's own instrument, not an argument)
	const args = asks.map(({ risk, picks, wager }) => ({ risk, picks, wager }));
	runs.push({
		pace,
		ask: json(args),
		instrument: json(asks.map((a) => a.paceVisibleToTheHost)),
		committed: json(committed),
		settled: json(settled),
		balance: json(round.get().balance),
	});
}
console.log();
for (const r of runs)
	console.log(`${r.pace.padEnd(8)} ask      ${r.ask}   [<html> classes while asking: ${r.instrument}]`);
console.log();
for (const r of runs) console.log(`${r.pace.padEnd(8)} settled  ${r.settled}`);
console.log();
ok(
	new Set(runs.map((r) => r.ask)).size === 1,
	"the request the host is asked is byte-identical at Normal, Turbo and Instant",
);
ok(
	new Set(runs.map((r) => r.committed)).size === 1,
	"the committed outcome (drawn, hits, multBps, payout) is byte-identical at all three paces",
);
ok(
	new Set(runs.map((r) => r.settled)).size === 1,
	"the settled outcome is byte-identical at all three paces",
);
ok(
	new Set(runs.map((r) => r.balance)).size === 1,
	"the balance after settle is byte-identical at all three paces",
);

// --- 3. the coded round floor and the autoplay gap are one definition, pace-independent ---
const css = Object.fromEntries(
	["framework/arcade.b1.css", "ui-s17/keno-console.css", "ui-s17/look-n.b1.css", "styles.b1.css", "ui-v2/v2.b1.css", "ui-s17/looks.b1.css"].map((rel) => [
		rel,
		fs.readFileSync(path.join(pub, rel), "utf8"),
	]),
);
for (const name of ["round-floor-ms", "autoplay-gap-ms", "re-arm-ms", "hit-flash-ms", "hit-stop-ms", "ceremony-hitstop-ms"]) {
	const sites = Object.entries(css)
		.flatMap(([rel, t]) => [...t.matchAll(new RegExp(`--${name}:\\s*([^;}]+)`, "g"))].map((m) => `${rel}=${m[1].trim()}`))
		.join(", ");
	const n = sites === "" ? 0 : sites.split(", ").length;
	ok(n === 1, `--${name}: ${n} definition(s) in the whole shipped CSS -> ${sites || "none"}`);
}
const turboBlock = /html\.turbo\{([^}]*)\}/.exec(css["framework/arcade.b1.css"])?.[1] ?? "";
const instantBlock = /html\.instant\{([^}]*)\}/.exec(css["ui-s17/keno-console.css"])?.[1] ?? "";
ok(!turboBlock.includes("round-floor"), "html.turbo does not override the round floor");
ok(!instantBlock.includes("round-floor"), "html.instant does not override the round floor");
ok(!turboBlock.includes("autoplay-gap"), "html.turbo does not override the autoplay gap");
ok(!instantBlock.includes("autoplay-gap"), "html.instant does not override the autoplay gap");
const instantVars = [...instantBlock.matchAll(/--([a-z-]+):/g)].map((m) => m[1]);
ok(
	instantVars.every((v) => ["first-shot-delay-ms", "shot-step-ms", "shot-floor-ms", "shell-start-ms", "shell-flight-ms"].includes(v)),
	`html.instant touches only the shot timings: ${instantVars.join(", ")}`,
);
const ceremony = ["chest-window-ms", "coin-flight-ms", "count-up-ms", "win-chest-open-ms", "chest-open-settle-ms", "chest-stagger-ms"];
ok(
	ceremony.every((v) => !instantBlock.includes(`--${v}:`)),
	"html.instant overrides no ceremony timing: Instant keeps Turbo's ceremony exactly",
);

console.log(`\n${fail === 0 ? "PASS" : `FAIL (${fail})`}`);
process.exit(fail === 0 ? 0 : 1);
