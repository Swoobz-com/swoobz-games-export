// Claim 7: numeric loss limit 25, run to its stop. Logs every auto transition. env: LIMIT=25 ROUNDS=500 PICKS=0,..,9 CAPS=540
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const LIMIT = process.env.LIMIT || "25";
const ROUNDS = process.env.ROUNDS || "500";
const CAP = Number(process.env.CAPS || 540) * 1000;
const b = await launch();
const res = { LIMIT, ROUNDS };
try {
	const { p, f, errs } = await open(b, 390, 844);
	await pick(f, (process.env.PICKS || "0,1,2,3,4,5,6,7,8,9").split(",").map(Number));
	if (process.env.RISK) { res.riskClicked = await f.evaluate((r) => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim().toLowerCase() === r.toLowerCase() && x.offsetParent); if (b) b.click(); return !!b; }, process.env.RISK); await sleep(400); }
	for (let i = 0; i < 2; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
	await f.evaluate(() => { window.__L = { ev: [], tr: [], auto: false }; addEventListener("swoob:ui", (e) => { const d = e.detail || {}; const t = Math.round(performance.now()); if (d.type === "state") { if (!!d.auto !== window.__L.auto) window.__L.tr.push([t, "auto", !!d.auto, d.autoPlayed, window.__L.ev.filter((x) => x[1] === "settle").length]); window.__L.auto = !!d.auto; } if (["round-start", "settle", "rearm"].includes(d.type)) window.__L.ev.push([t, d.type, d.payout ?? null, d.wager ?? null]); }); });
	await f.evaluate(() => document.getElementById("auto").click()); await sleep(400);
	await f.focus("#kenoRoundsIn"); await p.keyboard.type(ROUNDS); await p.keyboard.press("Enter"); await sleep(200);
	await chip(f, "autoLoss", LIMIT); await sleep(200);
	res.hint = await f.evaluate(() => document.getElementById("lknAutoHint").textContent);
	const t0 = Date.now();
	await f.evaluate(() => document.getElementById("lknAutoGo").click());
	// stop only when auto has been false for 4 s in a row after at least one round
	let falseSince = 0;
	while (Date.now() - t0 < CAP) {
		await sleep(500);
		const s = await f.evaluate(() => ({ a: window.__L.auto, n: window.__L.ev.filter((x) => x[1] === "settle").length }));
		if (s.n > 0 && !s.a) { falseSince ||= Date.now(); if (Date.now() - falseSince > 4000) break; } else falseSince = 0;
	}
	await sleep(1500);
	const L = await f.evaluate(() => window.__L);
	const settles = L.ev.filter((e) => e[1] === "settle");
	let loss = 0n; const series = [];
	const wager = BigInt(settles[0]?.[3] ?? 0);
	for (const s of settles) { loss += BigInt(s[3]) - BigInt(s[2] ?? 0); series.push(Number(loss) / Number(wager)); }
	res.rounds = settles.length; res.secs = (Date.now() - t0) / 1000; res.transitions = L.tr; res.finalAuto = L.auto;
	res.finalLossBets = series.at(-1); res.maxLossBeforeLastBets = series.length > 1 ? Math.max(...series.slice(0, -1)) : null; res.firstRoundAtOrOverLimit = series.findIndex((v) => v >= Number(LIMIT)) + 1 || null;
	res.fireLabel = await f.evaluate(() => document.getElementById("v2Fire").getAttribute("aria-label"));
	res.status = await f.evaluate(() => document.getElementById("autoState")?.textContent);
	res.errs = errs;
	console.log(JSON.stringify(res));
	fs.writeFileSync(`${OUT}/h-loss-${LIMIT}-run.json`, JSON.stringify({ ...res, series }, null, 1));
} finally { await b.close(); }
