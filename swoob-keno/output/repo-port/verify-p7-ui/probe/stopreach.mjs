// node stopreach.mjs W H pace N : during an N-round autoplay, every frame: is the STOP face on FIRE hit-testable and enabled?
import { writeFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
const [w, h, pace, N] = process.argv.slice(2);
const b = await launch();
const { p, f } = await open(b, +w, +h);
await pick(f);
const click = (s) => f.evaluate((q) => document.querySelector(q).click(), s);
for (let i = 0; i < 3; i++) { const c = await f.evaluate(() => document.documentElement.dataset.kenoPace); if (c === pace) break; await click("#v2Turbo"); await sleep(250); }
await f.evaluate(() => {
	const S = (window.__s = { frames: 0, ok: 0, disabled: 0, covered: {}, labels: {}, phases: {} });
	const fire = document.getElementById("v2Fire");
	const loop = () => {
		if (document.documentElement.hasAttribute("data-lkn-auto")) {
			const r = fire.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
			const hit = t && (t === fire || fire.contains(t)), dis = fire.getAttribute("aria-disabled") === "true";
			const lab = fire.innerText.replace(/\s+/g, " ").split(" ")[0];
			S.frames++; S.labels[lab] = (S.labels[lab] || 0) + 1;
			const ph = document.documentElement.dataset.lknPhase || "?"; S.phases[ph] = (S.phases[ph] || 0) + 1;
			if (dis) S.disabled++; if (!hit) { const k = t ? (t.id || t.className) : "null"; S.covered[k] = (S.covered[k] || 0) + 1; }
			if (hit && !dis) S.ok++;
		}
		requestAnimationFrame(loop);
	};
	requestAnimationFrame(loop);
});
await click("#auto"); await sleep(400);
await click('.lkn-chips[data-for="autoRounds"] [data-v="' + N + '"]'); await click('.lkn-chips[data-for="autoLoss"] [data-v="off"]'); await sleep(200);
await click("#lknAutoGo"); await sleep(800);
await f.waitForFunction(() => !document.documentElement.hasAttribute("data-lkn-auto"), { timeout: 300000, polling: 200 });
await sleep(500);
const S = await f.evaluate(() => window.__s);
writeFileSync("../logs/stopreach-" + w + "x" + h + "-" + pace + ".json", JSON.stringify({ w, h, pace, N, ...S, errs: p.__errs }, null, 1));
console.log(w + "x" + h, pace, JSON.stringify(S));
await b.close();
