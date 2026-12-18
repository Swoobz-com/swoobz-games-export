// Claim 7: loss limit. env: MODE=full|mal ; LIMITS=1,5,10,25
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const MODE = process.env.MODE || "full";
const LIMITS = (process.env.LIMITS || "1,5,10,25").split(",");
const b = await launch();
const res = { MODE };
try {
	const { p, f, errs } = await open(b, 390, 844);
	await pick(f, process.env.PICKS ? process.env.PICKS.split(",").map(Number) : undefined);
	const card = () => f.evaluate(() => document.getElementById("auto").click());
	const read = () => f.evaluate(() => ({ lossValue: document.getElementById("autoLoss").value, lossOptions: [...document.getElementById("autoLoss").options].map((o) => o.value + (o.selected ? "*" : "")), chipChecked: [...document.querySelectorAll('.lkn-chips[data-for="autoLoss"] .lkn-chip')].map((c) => c.dataset.v + (c.getAttribute("aria-checked") === "true" ? "*" : "")), hint: document.getElementById("lknAutoHint").textContent, go: document.getElementById("lknAutoGo").textContent, goDisabled: document.getElementById("lknAutoGo").getAttribute("aria-disabled"), auto: document.getElementById("v2Fire").getAttribute("aria-label") }));
	await card(); await sleep(400);
	res.opened = await read();
	await chip(f, "autoRounds", "10"); await sleep(200);
	res.rounds10 = await read();
	if (MODE === "mal") {
		// a value injected after load: no valid choice
		await f.evaluate(() => { const s = document.getElementById("autoLoss"); const o = document.createElement("option"); o.value = "bogus"; o.textContent = "BOGUS"; s.append(o); s.value = "bogus"; s.dispatchEvent(new Event("change", { bubbles: true })); });
		await sleep(300);
		res.injectedBogus = await read();
		await f.evaluate(() => document.getElementById("lknAutoGo").click()); await sleep(1500);
		res.afterGoBogus = { ...(await read()), autoActive: await f.evaluate(() => window.__S?.auto ?? null), roundState: await f.evaluate(() => document.documentElement.dataset.roundState), fireLabel: await f.evaluate(() => document.getElementById("v2Fire").getAttribute("aria-label")) };
		await f.evaluate(() => { const s = document.getElementById("autoLoss"); s.value = ""; s.dispatchEvent(new Event("change", { bubbles: true })); }); await sleep(300);
		res.injectedEmpty = await read();
		await f.evaluate(() => document.getElementById("lknAutoGo").click()); await sleep(1500);
		res.afterGoEmpty = { ...(await read()), roundState: await f.evaluate(() => document.documentElement.dataset.roundState), fireLabel: await f.evaluate(() => document.getElementById("v2Fire").getAttribute("aria-label")) };
		res.errs = errs;
	} else {
		await f.evaluate(() => { window.__L = { ev: [], auto: false, last: null }; addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (d.type === "state") { window.__L.auto = !!d.auto; window.__L.last = { played: d.autoPlayed, planned: d.autoPlanned, wager: d.wager }; } if (["round-start", "settle", "rearm"].includes(d.type)) window.__L.ev.push([performance.now(), d.type, d.payout ?? null, d.wager ?? null]); }); });
		// Go with only rounds chosen (loss Off): the run starts
		await f.evaluate(() => document.getElementById("lknAutoGo").click()); await sleep(1500);
		res.goOffStarted = await f.evaluate(() => ({ auto: window.__L.auto, roundStarts: window.__L.ev.filter((e) => e[1] === "round-start").length, label: document.getElementById("v2Fire").getAttribute("aria-label") }));
		// stop it
		await f.evaluate(() => document.getElementById("v2Fire").click());
		await f.waitForFunction(() => !window.__L.auto, { timeout: 60000 }).catch(() => {});
		await sleep(2500);
		// instant for speed
		for (let i = 0; i < 2; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
		res.runs = [];
		for (const L of LIMITS) {
			await f.waitForFunction(() => !window.__L.auto && document.documentElement.dataset.roundState !== "drawing", { timeout: 60000 });
			await card(); await sleep(500);
			await f.focus("#kenoRoundsIn"); await p.keyboard.down("Control"); await p.keyboard.press("a"); await p.keyboard.up("Control"); await p.keyboard.press("Backspace"); await p.keyboard.type("300"); await sleep(150);
			await chip(f, "autoLoss", L); await sleep(200);
			const pre = await read();
			const e0 = await f.evaluate(() => window.__L.ev.length); const tStart = Date.now();
			await f.evaluate(() => document.getElementById("lknAutoGo").click());
			await sleep(1200);
			await f.waitForFunction(() => !window.__L.auto, { timeout: 420000, polling: 1000 }).catch(() => {});
			await sleep(2500);
			const ev = await f.evaluate((e0) => window.__L.ev.slice(e0), e0);
			const settles = ev.filter((e) => e[1] === "settle");
			let loss = 0n, firstReached = null; const lim = BigInt(L);
			const wager = BigInt(settles[0]?.[3] ?? 0);
			const series = [];
			for (const [i, s] of settles.entries()) { loss += BigInt(s[3]) - BigInt(s[2] ?? 0); series.push(Number(loss) / 1e6); if (firstReached === null && loss >= wager * lim) firstReached = i + 1; }
			const lastState = await f.evaluate(() => window.__L.last);
			res.runs.push({ limitBets: L, pre: pre.hint, rounds: settles.length, firstRoundWhereLossReachedLimit: firstReached, stoppedAfter: settles.length, netLossBets: Number(loss) / Number(wager), minPrefixLossBets: Math.min(...series) / 1, maxLossBeforeLastBets: series.length > 1 ? Math.max(...series.slice(0, -1)) : null, lastState, secs: (Date.now() - tStart) / 1000, stillAuto: await f.evaluate(() => window.__L.auto) });
			console.log(JSON.stringify(res.runs[res.runs.length - 1]));
			await sleep(1500);
		}
		res.errs = errs;
	}
} finally { await b.close(); }
fs.writeFileSync(process.env.OUTFILE || `${OUT}/h-loss-${MODE}.json`, JSON.stringify(res, null, 1));
console.log(JSON.stringify(res).slice(0, 3000));
