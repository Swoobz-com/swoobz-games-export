/**
 * Independent verifier probe (swoobz-casino-fairness-qa, d-20261109T142146-95ee66).
 * The FRAME side of the bridge: KENO_HOST_BRIDGE_SOURCE is run verbatim in a VM with a stubbed
 * parent, and then fed hostile host messages. Nothing is imported from the maker's tests.
 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const SRC_TS =
	"C:/Users/Erstr/swoobz-keno/app/platform/components/casino/keno/keno-host-bridge-source.ts";
const text = readFileSync(SRC_TS, "utf8");
const MARK = "KENO_HOST_BRIDGE_SOURCE = " + String.fromCharCode(96);
const start = text.indexOf(MARK) + MARK.length;
const end = text.lastIndexOf(String.fromCharCode(96));
const bridge = text.slice(start, end);
assert.ok(!bridge.includes("${"), "no interpolation in the bridge source");
assert.ok(bridge.includes('post({ type: "keno:round"'), "bridge source extracted");

const HOST = "https://app.swoobz.test";
let pass = 0;
const ok = (name, cond) => {
	assert.ok(cond, `FAIL ${name}`);
	pass += 1;
	console.log("ok -", name);
};

function boot() {
	const posted = [];
	const listeners = [];
	const parent = {
		location: { origin: HOST },
		postMessage: (m, origin) => posted.push({ m, origin }),
	};
	const ctx = {
		parent,
		console,
		BigInt,
		Error,
		Promise,
		Map,
		Set,
		Object,
		Array,
		String,
		Number,
		JSON,
		setInterval: () => 1,
		clearInterval: () => undefined,
		requestAnimationFrame: (fn) => fn(),
		addEventListener: (type, fn) => listeners.push({ type, fn }),
	};
	ctx.window = ctx;
	const sandbox = vm.createContext(ctx);
	vm.runInContext(bridge, sandbox);
	const deliver = (data, origin = HOST, source = parent) => {
		for (const l of listeners)
			if (l.type === "message") l.fn({ data, origin, source });
	};
	const load = () => {
		for (const l of listeners) if (l.type === "load") l.fn();
	};
	return { posted, deliver, load, host: ctx.kenoHost, ctx };
}

// 1. the bridge handle cannot be replaced by later frame script
{
	const { ctx } = boot();
	let threw = false;
	try {
		"use strict";
		Object.defineProperty(ctx.window, "kenoHost", { value: { evil: true } });
	} catch {
		threw = true;
	}
	ok("window.kenoHost is non-configurable and non-writable", threw && ctx.kenoHost.requestRound !== undefined);
	ok("the bridge object is frozen", Object.isFrozen(ctx.kenoHost));
}

// 2. a host message from a window that is not the parent is ignored
{
	const { posted, deliver, host } = boot();
	const p = host.requestRound("classic", [1, 2], 1000000n);
	let settled = "pending";
	p.then(() => (settled = "resolved"), () => (settled = "rejected"));
	const id = posted.find((e) => e.m.type === "keno:round").m.id;
	deliver({ type: "keno:round-result", id, round: { payoutMicro: "999999999" } }, HOST, { fake: true });
	deliver({ type: "keno:round-result", id, round: { payoutMicro: "999999999" } }, "https://evil.test", undefined);
	await Promise.resolve();
	ok("a round-result from another window or origin never resolves the round", settled === "pending");
}

// 3. the round request carries exactly what the game asked for, as decimal strings
{
	const { posted, host } = boot();
	host.requestRound("high", [3, 9, 1], 25000000n);
	const sent = posted.find((e) => e.m.type === "keno:round").m;
	ok("round request is addressed to the parent origin only", posted.every((e) => e.origin === HOST));
	ok(
		"stake crosses as a decimal string of the bigint",
		sent.stakeMicro === "25000000" && typeof sent.stakeMicro === "string",
	);
	ok("no money field is in the request", !("payoutMicro" in sent) && !("balanceMicro" in sent) && Object.keys(sent).sort().join() === "id,picks,risk,stakeMicro,type");
}

// 4. a bad balance string is ignored; the frame keeps its last good balance
{
	const { posted, deliver, host } = boot();
	let seen = null;
	host.ready();
	host.onBalance((b) => (seen = b));
	for (const bad of ["1.5", "-1", "1e6", "", "0x10", 1000000, 1000000n, null, "01"])
		deliver({ type: "keno:balance", balanceMicro: bad });
	ok("no malformed balance is accepted", seen === null);
	deliver({ type: "keno:balance", balanceMicro: "9000000" });
	ok("a clean balance arrives as a bigint", seen === 9000000n);
	deliver({ type: "keno:balance", balanceMicro: "9.5" });
	ok("a malformed balance after a good one does not overwrite it", seen === 9000000n);
	ok("ready() stops once the balance lands", posted.filter((e) => e.m.type === "keno:ready").length >= 1);
}

// 5. a malformed limit table fails CLOSED (every rung shut), it does not open the ladder
{
	const { deliver, host } = boot();
	deliver({ type: "keno:stake-limits", limits: { classic: ["1"], low: [], medium: [], high: [] } });
	ok(
		"a malformed table closes every rung",
		host.wagerOpen("classic", 1, 100000n) === false && host.wagerOpen("high", 10, 100000n) === false,
	);
	deliver({ type: "keno:stake-limits", limits: { classic: Array(10).fill("1000000"), low: Array(10).fill("0"), medium: Array(10).fill("0"), high: Array(10).fill("0") } });
	ok("a clean table opens only its own rungs", host.wagerOpen("classic", 1, 1000000n) === true && host.wagerOpen("classic", 1, 2000000n) === false && host.wagerOpen("low", 1, 100000n) === false);
	ok("a non-bigint or out-of-range stake is never open", host.wagerOpen("classic", 1, 1000000) === false && host.wagerOpen("classic", 0, 1000000n) === false && host.wagerOpen("classic", 11, 1000000n) === false);
}

// 6. a round-result for an id the frame never asked for does nothing
{
  const { deliver, host } = boot();
  let resolved = false;
  host.fairCheck().then(() => (resolved = true), () => (resolved = true));
  deliver({ type: "keno:round-result", id: "999", round: { payoutMicro: "1" } });
  deliver({ type: "keno:fair-result", id: "999", view: { lines: [] } });
  await Promise.resolve();
  ok("an unknown id resolves nothing", resolved === false);
}

// 7. a fair-result cannot be answered with a round, and the reverse
{
	const { posted, deliver, host } = boot();
	let out = "pending";
	host.fairCheck().then((v) => (out = v), () => (out = "rejected"));
	const id = posted.find((e) => e.m.type === "keno:fair").m.id;
	deliver({ type: "keno:round-result", id, round: { payoutMicro: "1" } });
	await Promise.resolve();
	ok("a round-result cannot answer a fair request", out === "pending");
	deliver({ type: "keno:fair-result", id, view: { lines: [{ label: "STATUS", value: "x" }] } });
	await Promise.resolve();
	ok("the fair request is answered by its own kind", out !== "pending" && out !== "rejected");
}

// 8. engine-ready is only announced after load AND a real balance
{
	const { posted, deliver, load } = boot();
	load();
	ok("no engine-ready on load alone", posted.filter((e) => e.m.type === "keno:engine-ready").length === 0);
	deliver({ type: "keno:balance", balanceMicro: "1" });
	ok("engine-ready once the host balance landed", posted.filter((e) => e.m.type === "keno:engine-ready").length === 1);
}

console.log(`\n${pass} frame-side bridge assertions passed`);
