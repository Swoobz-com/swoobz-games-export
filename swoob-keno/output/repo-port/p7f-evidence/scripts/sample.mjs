// Item 3 smoothness: the wheel's angle every frame through a run's end, a STOP mid-run and a STOP in the speed-up, per speed.
// Reports backward frames, the speed just before and just after the coast starts, and how long the coast takes.
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const SPEEDS = (process.env.SPEEDS || "normal,turbo,instant").split(",");
const init = () => { try { localStorage.clear(); } catch {} };
const b = await launch();
const res = { cases: [] };
const file = `${OUT}/wheel-frames-390x844.json`;
try {
	const { p, f, errs } = await open(b, 390, 844, { init });
	await f.evaluate(() => {
		const S = (window.__R = { ev: [], auto: false });
		addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (d.type === "state") { S.auto = !!d.auto; return; } S.ev.push({ t: performance.now(), type: d.type }); });
		const fire = document.getElementById("v2Fire");
		window.__F = [];
		const tick = (t) => { const r = getComputedStyle(fire, "::after").rotate; window.__F.push([t, r === "none" ? 0 : Number.parseFloat(r), fire.dataset.wheel || ""]); requestAnimationFrame(tick); };
		requestAnimationFrame(tick);
	});
	await pick(f);
	const starts = () => f.evaluate(() => window.__R.ev.filter((x) => x.type === "round-start").length);
	const idle = async () => { const end = Date.now() + 60000; while (Date.now() < end) { const s = await f.evaluate(() => ({ st: document.documentElement.dataset.roundState, auto: window.__R.auto, rot: getComputedStyle(document.getElementById("v2Fire"), "::after").rotate, n: document.getAnimations().filter((a) => a.effect?.pseudoElement === "::after" && a.effect.target.id === "v2Fire").length })); if (s.st === "idle" && !s.auto && s.rot === "none" && s.n === 0) break; await sleep(100); } await sleep(500); };
	const rounds = async (n) => { await f.evaluate(() => { const c = document.getElementById("autoConfig"); if (c.hidden) document.getElementById("auto").click(); }); await sleep(300); await f.evaluate((n) => { const i = document.getElementById("kenoRoundsIn"); i.value = String(n); i.dispatchEvent(new Event("input", { bubbles: true })); }, n); await sleep(200); };
	const go = () => f.evaluate(() => document.getElementById("lknAutoGo").click());
	const stop = () => f.evaluate(() => document.getElementById("v2Fire").click());
	const analyse = (frames, kind, speed) => {
		// unwrap the angle (0..360 from the computed rotate) into a running total
		let total = 0, prev = null; const a = [];
		for (const [t, deg, w] of frames) { if (prev !== null) { const d = ((((deg - prev) % 360) + 540) % 360) - 180; total += d; } prev = deg; a.push([t, total, w, deg]); }
		const steps = a.slice(1).map((x, i) => [x[0], (x[1] - a[i][1]) / (x[0] - a[i][0]), x[1] - a[i][1], x[2]]);
		const backward = steps.filter((s) => s[2] < -1e-6).length;
		const ci = a.findIndex((x) => x[2] === "coast");
		const v = (from, to) => { const s = steps.slice(Math.max(0, from), to).map((x) => x[1]); return s.length ? s.reduce((p, q) => p + q, 0) / s.length : null; };
		const stepBefore = ci > 0 ? steps.slice(Math.max(0, ci - 6), ci - 1).map((x) => +x[1].toFixed(4)) : [];
		const stepAfter = ci > 0 ? steps.slice(ci - 1, ci + 5).map((x) => +x[1].toFixed(4)) : [];
		const restAt = ci > 0 ? a.findIndex((x, i) => i > ci && x[3] === 0 && (a[i + 1]?.[3] ?? 0) === 0 && a.slice(i).every((y) => y[3] === 0)) : -1;
		const maxJump = steps.slice(Math.max(1, ci - 30), ci + 30).reduce((m, s, i, arr) => (i ? Math.max(m, Math.abs(s[1] - arr[i - 1][1])) : m), 0);
		const finalDeg = a.at(-1)?.[3];
		return { speed, kind, frames: a.length, backwardFrames: backward, coastStartIdx: ci, degPerMsBefore: stepBefore, degPerMsAfter: stepAfter, runPace: 360 / 900, coastMs: restAt > 0 ? Math.round(a[restAt][0] - a[ci][0]) : null, maxFrameToFrameSpeedChangeNearCoast: +maxJump.toFixed(4), finalRotate: finalDeg, totalTurns: +(a.at(-1)[1] / 360).toFixed(4) };
	};
	let taps = 0;
	for (const speed of SPEEDS) {
		const want = speed === "instant" ? 2 : speed === "turbo" ? 1 : 0;
		while (taps % 3 !== want) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); taps++; await sleep(300); }
		await idle();
		for (const kind of ["run-end", "stop-mid-run", "stop-in-spinup"]) {
			await rounds(kind === "run-end" ? 3 : 10);
			await f.evaluate(() => { window.__F.length = 0; });
			const s0 = await starts(); await go();
			if (kind === "stop-mid-run") { const end = Date.now() + 60000; while (Date.now() < end && (await starts()) < s0 + 2) await sleep(100); await sleep(300); await stop(); }
			if (kind === "stop-in-spinup") { await sleep(150); await stop(); }
			await idle();
			const frames = await f.evaluate(() => window.__F.slice());
			const r = analyse(frames, kind, speed);
			res.cases.push(r); fs.writeFileSync(file, JSON.stringify(res, null, 1));
			fs.writeFileSync(`${OUT}/wheel-frames-${speed}-${kind}.json`, JSON.stringify(frames));
			console.log(JSON.stringify(r));
		}
	}
	res.errs = errs; fs.writeFileSync(file, JSON.stringify(res, null, 1));
	console.log("errs", errs.length);
} finally { await b.close(); }
