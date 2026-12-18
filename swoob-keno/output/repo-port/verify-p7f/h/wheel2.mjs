// How long does the finished-but-not-yet-dropped wheel animation (fill: forwards at a whole turn) persist? Per-frame trace after a STOP.
import fs from "node:fs";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const b = await launch(); const out = [];
try {
	const { p, f, errs } = await open(b, 360, 664, () => { try { localStorage.clear(); } catch {} });
	await f.evaluate(() => { window.__R = { auto: false, starts: 0 }; addEventListener("swoob:ui", (e) => { const d = e.detail || {}; if (d.type === "state") window.__R.auto = !!d.auto; else if (d.type === "round-start") window.__R.starts++; }); });
	await pick(f); await sleep(500);
	for (const speed of ["normal", "instant"]) {
		const want = speed === "instant" ? 2 : 0;
		if (speed === "instant") for (let i = 0; i < 2; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(300); }
		for (let rep = 0; rep < 3; rep++) {
			await f.evaluate(() => { const c = document.getElementById("autoConfig"); if (c.hidden) document.getElementById("auto").click(); }); await sleep(350);
			await f.evaluate(() => { const i = document.getElementById("kenoRoundsIn"); i.value = "10"; i.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(200);
			await f.evaluate(() => document.getElementById("lknAutoGo").click()); await sleep(2500);
			await f.evaluate(() => {
				const fire = document.getElementById("v2Fire"); window.__fr = []; let go = true; window.__stopTrace = () => { go = false; };
				const tick = () => { const an = document.getAnimations().filter((a) => a.effect && a.effect.target === fire && a.effect.pseudoElement === "::after"); window.__fr.push([performance.now(), an.filter((a) => a.playState === "running").length, an.length, getComputedStyle(fire, "::after").rotate]); if (go) requestAnimationFrame(tick); }; requestAnimationFrame(tick);
				fire.click();
			});
			await sleep(5000); await f.evaluate(() => window.__stopTrace());
			const fr = await f.evaluate(() => window.__fr);
			const t0 = fr[0][0]; const finished = fr.filter((x) => x[1] === 0 && x[2] > 0);
			const firstZero = fr.findIndex((x, i) => i > 0 && x[1] === 0);
			const lastKept = fr.map((x) => x[2]).lastIndexOf(Math.max(...fr.map((x) => x[2])));
			const r = { speed, rep, frames: fr.length, coastMsToFinish: Math.round(fr[firstZero]?.[0] - t0), framesFinishedButKept: finished.length, msFinishedButKept: finished.length ? Math.round(finished.at(-1)[0] - finished[0][0] + 16.7) : 0, finalKept: fr.at(-1)[2], finalRotate: fr.at(-1)[3] };
			out.push(r); console.log(JSON.stringify(r));
			await f.evaluate(() => { const s = window.__R.auto; });
			await sleep(500);
		}
	}
	fs.writeFileSync(`${OUT}/wheel2.json`, JSON.stringify(out, null, 1));
} finally { await b.close(); }
