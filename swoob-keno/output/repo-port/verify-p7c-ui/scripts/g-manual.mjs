// Lead (ii): manual FIRE taps as fast as the button allows, per speed and tap delay after rearm; wheel turn interrupted?
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const SPEED = process.env.SPEED || "instant";
const DELAYS = (process.env.DELAYS || "0,60,150,300").split(",").map(Number);
const N = Number(process.env.N || 8);
const b = await launch();
const out = { SPEED, runs: [] };
try {
	const { p, f } = await open(b, 390, 844);
	await pick(f);
	const taps = SPEED === "instant" ? 2 : SPEED === "turbo" ? 1 : 0;
	for (let i = 0; i < taps; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
	await f.evaluate(() => {
		const S = (window.__G = { ev: [], wheelN: 0, wheelDone: 0, wheelCut: [], faceAtTap: [] });
		const fire = document.getElementById("v2Fire");
		addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (["round-start", "settle", "count-end", "rearm"].includes(d.type)) S.ev.push([performance.now(), d.type]); });
		const Wm = new Map();
		const tick = (now) => {
			const seen = new Set();
			for (const a of document.getAnimations()) { if (!/keno-wheel/.test(a.animationName || "")) continue; seen.add(a); let r = Wm.get(a); if (!r) { r = { start: now, last: 0 }; Wm.set(a, r); S.wheelN++; } r.last = a.currentTime || r.last; }
			for (const [a, r] of Wm) if (!seen.has(a)) { Wm.delete(a); if (r.last >= 600) S.wheelDone++; else S.wheelCut.push([Math.round(r.start), Math.round(r.last)]); }
			requestAnimationFrame(tick);
		};
		requestAnimationFrame(tick);
		window.__tapAfterRearm = (delay, n) => new Promise((res) => {
			let left = n;
			const h = (e) => { if (e.detail?.type !== "rearm") return; setTimeout(() => { const ad = fire.getAttribute("aria-disabled"); S.faceAtTap.push(ad); fire.click(); left--; if (left <= 0) { removeEventListener("swoob:ui", h); setTimeout(res, 2500); } }, delay); };
			addEventListener("swoob:ui", h);
			fire.click();
		});
	});
	for (const d of DELAYS) {
		const before = await f.evaluate(() => ({ n: window.__G.wheelN, cut: window.__G.wheelCut.length, ev: window.__G.ev.length }));
		await f.evaluate((d, n) => window.__tapAfterRearm(d, n), d, N);
		const after = await f.evaluate(() => { const g = window.__G; return { n: g.wheelN, cut: g.wheelCut.slice(), done: g.wheelDone, ev: g.ev.slice(), faces: g.faceAtTap.slice() }; });
		const starts = after.ev.slice(before.ev).filter((e) => e[1] === "round-start").map((e) => e[0]);
		const iv = starts.slice(1).map((t, i) => Math.round(t - starts[i]));
		out.runs.push({ delayAfterRearm: d, taps: N, roundStarts: starts.length, intervals: iv, minInterval: Math.min(...iv), wheelFlips: after.n - before.n, cutMidTurn: after.cut.slice(before.cut), faces: after.faces.slice(-N) });
		console.log(JSON.stringify(out.runs[out.runs.length - 1]));
	}
} finally { await b.close(); }
fs.writeFileSync(process.env.OUTFILE || `${OUT}/g-manual-${SPEED}.json`, JSON.stringify(out, null, 1));
