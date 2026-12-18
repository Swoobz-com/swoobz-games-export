/**
 * Independent verifier probe (swoobz-casino-fairness-qa, d-20261109T142146-95ee66).
 * round-host.js against a hostile host: it must show the host's money and nothing else, and
 * refuse a playback that is not the round it asked for. math.js here is the frozen file
 * (md5 cac313964ca6fb7f3f96d89dacccdf9c, FROZEN_MD5 in build-presentation.mjs).
 */
import assert from "node:assert/strict";

let pass = 0;
const ok = (name, cond) => {
	assert.ok(cond, `FAIL ${name}`);
	pass += 1;
	console.log("ok -", name);
};

const diagnostics = [];
const revealed = [];
let answer = null;
globalThis.window = {
	kenoHost: {
		ready: async () => 10_000_000n,
		onBalance: () => undefined,
		onLimits: () => undefined,
		wagerOpen: () => true,
		row: () => undefined,
		requestRound: async (risk, picks, stakeMicro) => answer({ risk, picks, stakeMicro }),
		revealed: () => revealed.push(1),
		fairCheck: async () => ({ lines: [] }),
		diagnostic: (m) => diagnostics.push(m),
	},
};
globalThis.requestAnimationFrame = (fn) => fn();

const { createRound, WAGER_LADDER } = await import("./round-host.js");
const M = await import("./math.js");

const honest = (over = {}) => ({
	risk: "classic",
	picks: [4, 17, 30],
	stakeMicro: "1000000",
	drawn: [4, 3, 13, 32, 20, 39, 38, 34, 29, 5],
	hits: 1,
	multiplierBps: String(M.multiplierBps(3, 1, "classic")),
	payoutMicro: String(M.settlePayout(1_000_000n, 3, 1, "classic")),
	openingBalanceMicro: "9000000",
	balanceMicro: String(9_000_000n + M.settlePayout(1_000_000n, 3, 1, "classic")),
	nonce: "7",
	...over,
});

async function game() {
	const r = createRound();
	await r.ready();
	r.setPicks([4, 17, 30]);
	r.setWager(1_000_000n);
	return r;
}

// 1. the honest path: every money figure on screen is the host's own
{
	const r = await game();
	answer = () => honest();
	const out = await r.commit();
	const h = honest();
	ok("payout shown is the host payout", out.payout === BigInt(h.payoutMicro) && typeof out.payout === "bigint");
	ok("draw shown is the host draw", out.drawn.join() === h.drawn.join());
	ok("balance after commit is the host opening balance", r.get().balance === 9_000_000n);
	ok("no diagnostic on an agreeing round", diagnostics.length === 0);
	await r.settle();
	ok("settle credits exactly the host closing balance", r.get().balance === BigInt(h.balanceMicro));
	let threw = false;
	try {
		await r.settle();
	} catch {
		threw = true;
	}
	ok("a second settle throws, so no double credit", threw && r.get().balance === BigInt(h.balanceMicro));
	r.next();
	ok("next() reports the reveal to the host", revealed.length === 1);
}

// 2. a host round that is not the round asked for is refused and the card is restored
for (const [name, over] of [
	["another stake", { stakeMicro: "100000000" }],
	["another risk", { risk: "high" }],
	["another pick set", { picks: [1, 2, 3] }],
	["more picks", { picks: [4, 17, 30, 31] }],
	["9 balls", { drawn: [4, 3, 13, 32, 20, 39, 38, 34, 29] }],
	["a duplicated ball", { drawn: [4, 4, 13, 32, 20, 39, 38, 34, 29, 5] }],
	["a ball off the board", { drawn: [40, 3, 13, 32, 20, 39, 38, 34, 29, 5] }],
	["a float ball", { drawn: [4.5, 3, 13, 32, 20, 39, 38, 34, 29, 5] }],
	["a float payout", { payoutMicro: "980000.5" }],
	["a float stake", { stakeMicro: "1000000.5" }],
	["a payout that is not a number", { payoutMicro: "lots" }],
]) {
	const r = await game();
	const before = r.get().balance;
	answer = () => honest(over);
	let threw = false;
	try {
		await r.commit();
	} catch {
		threw = true;
	}
	ok(`refuses ${name} and restores the balance`, threw && r.get().balance === before && r.get().phase === "pick" && r.get().outcome === null);
}

// 3. a payout the frozen table disagrees with: the host figure is shown, with a diagnostic
{
	diagnostics.length = 0;
	const r = await game();
	answer = () => honest({ payoutMicro: "123456789", multiplierBps: "999999" });
	const out = await r.commit();
	ok("the generous host payout is shown, not the frozen one", out.payout === 123456789n);
	ok("the disagreement is reported to the host", diagnostics.length === 1 && /frozen pay table disagrees/.test(diagnostics[0]));
	await r.settle();
	ok("the credit is still the host closing balance", r.get().balance === BigInt(honest().balanceMicro));
}

// 4. the frame never mints a seed or a payout of its own
{
	const r = await game();
	answer = () => honest();
	const out = await r.commit();
	ok("no server seed is in the frame outcome", out.serverSeedHex === null && out.serverSeedHashHex === null && out.roundKeyHex === null);
	ok("setClientSeed is refused", r.setClientSeed("deadbeef") === false);
	ok("the ladder is the repo ladder", WAGER_LADDER.join() === "100000,250000,500000,1000000,2000000,5000000,10000000,25000000,50000000,100000000");
	ok("every ladder rung is a bigint", WAGER_LADDER.every((v) => typeof v === "bigint"));
	ok("a non-ladder wager is refused", r.setWager(1234567n) === false && r.setWager(1000000) === false);
}

// 5. a refusal while a round is open cannot leave the display debited
{
	const r = await game();
	const before = r.get().balance;
	answer = () => {
		throw new Error("A round is already in progress.");
	};
	let threw = false;
	try {
		await r.commit();
	} catch {
		threw = true;
	}
	ok("a host refusal restores the balance exactly", threw && r.get().balance === before);
}

// 6. canCommit needs the host's permission and enough host balance
{
	const r = createRound();
	await r.ready();
	r.setPicks([4]);
	r.setWager(100_000_000n);
	window.kenoHost.wagerOpen = () => true;
	ok("a stake above the host balance cannot commit", r.canCommit() === false);
	r.setWager(1_000_000n);
	ok("a stake inside the host balance can commit", r.canCommit() === true);
	window.kenoHost.wagerOpen = () => false;
	ok("the host closing the rung blocks the commit", r.canCommit() === false);
	window.kenoHost.wagerOpen = () => true;
}

console.log(`\n${pass} round-host assertions passed`);
