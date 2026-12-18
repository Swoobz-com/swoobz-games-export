// Task 9: seeded autoplay, outcomes and round-to-round timings. env: SPEED ROUNDS URL0 LABEL
import fs from "node:fs";
import { launch, open, pick, chip, sleep, OUT } from "./lib.mjs";
const SPEED = process.env.SPEED || "instant", ROUNDS = Number(process.env.ROUNDS || 50), LABEL = process.env.LABEL || SPEED;
const init = () => {
	try { localStorage.clear(); } catch {}
	const orig = Crypto.prototype.getRandomValues;
	let first = true;
	Crypto.prototype.getRandomValues = function (a) { if (a && a.length === 16 && first) { first = false; for (let i = 0; i < 16; i++) a[i] = (i * 37 + 11) & 255; return a; } return orig.call(this, a); };
};
const b = await launch();
try {
	const { p, f, errs } = await open(b, 390, 844, { init });
	await pick(f);
	const taps = SPEED === "instant" ? 2 : SPEED === "turbo" ? 1 : 0;
	for (let i = 0; i < taps; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
	await f.evaluate(() => {
		const S = (window.__R = { ev: [], auto: false });
		addEventListener("swoob:ui", (e) => { const d = e.detail || {}; const t = performance.now(); if (d.type === "state") { S.auto = !!d.auto; return; } const rec = { t, type: d.type }; for (const k of ["payout", "hits", "wager", "drawn", "numbers", "ball", "n", "idx", "mult", "multBps"]) if (d[k] !== undefined) rec[k] = typeof d[k] === "bigint" ? String(d[k]) : d[k]; S.ev.push(rec); });
	});
	await f.evaluate(() => document.getElementById("auto").click()); await sleep(400);
	await chip(f, "autoRounds", String(ROUNDS)); await sleep(250);
	await chip(f, "autoLoss", "off"); await sleep(250);
	const t0 = Date.now();
	await f.evaluate(() => document.getElementById("lknAutoGo").click());
	const limit = Date.now() + ROUNDS * 9000 + 60000;
	while (Date.now() < limit) {
		await sleep(1000);
		const s = await f.evaluate(() => ({ n: window.__R.ev.filter((x) => x.type === "rearm").length, auto: window.__R.auto, started: window.__R.ev.some((x) => x.type === "round-start") }));
		if (s.started && !s.auto && s.n >= ROUNDS) break;
	}
	await sleep(1500);
	const R = await f.evaluate(() => window.__R.ev);
	const rs = R.filter((x) => x.type === "round-start"), st = R.filter((x) => x.type === "settle"), ra = R.filter((x) => x.type === "rearm");
	const gaps = (a) => a.slice(1).map((x, i) => Math.round(x.t - a[i].t));
	const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
	const outcome = st.map((x) => `${x.hits}/${x.payout}/${x.wager}`);
	const res = { LABEL, SPEED, ROUNDS, rounds: rs.length, settles: st.length, rearms: ra.length, outcome, evTypes: [...new Set(R.map((x) => x.type))], startGaps: gaps(rs), rearmGaps: gaps(ra), startToSettle: st.map((x, i) => Math.round(x.t - (rs[i]?.t ?? x.t))), secs: (Date.now() - t0) / 1000, errs };
	res.stat = { startGapMedian: q(res.startGaps, 0.5), p10: q(res.startGaps, 0.1), p90: q(res.startGaps, 0.9), rearmGapMedian: q(res.rearmGaps, 0.5), s2sMedian: q(res.startToSettle, 0.5) };
	fs.writeFileSync(`${OUT}/t9-run-${LABEL}.json`, JSON.stringify({ ...res, rawEvents: R.slice(0, 400) }));
	console.log(LABEL, "rounds", rs.length, "settles", st.length, "secs", res.secs, "errs", errs.length, JSON.stringify(res.stat), "outcome hash", outcome.join(",").length, outcome.slice(0, 6).join(" "));
} finally { await b.close(); }
