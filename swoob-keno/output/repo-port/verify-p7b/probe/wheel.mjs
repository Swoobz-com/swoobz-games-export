// node wheel.mjs manual|auto normal|turbo|instant N outJson [w h]
import { writeFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
import { REC } from "./rec.mjs";
const [mode, pace, N, out, w = 390, h = 844] = process.argv.slice(2);
const b = await launch();
const { p, f } = await open(b, +w, +h, { url: process.env.KURL || undefined });
await pick(f); await f.evaluate(REC);
const click = (s) => f.evaluate((q) => document.querySelector(q).click(), s);
const idle = () => f.waitForFunction(() => document.documentElement.dataset.roundState !== "drawing" && !document.documentElement.hasAttribute("data-lkn-auto") && document.getElementById("v2Fire").getAttribute("aria-disabled") !== "true", { timeout: 180000, polling: 100 });
for (let i = 0; i < 3; i++) { const c = await f.evaluate(() => document.documentElement.dataset.kenoPace); if (c === pace) break; await click("#v2Turbo"); await sleep(250); }
const R = { mode, pace, N: +N, forced: await f.evaluate(() => document.documentElement.dataset.kenoPace) };
await idle(); await sleep(300);
if (mode === "manual") {
	for (let i = 0; i < +N; i++) { await idle(); await sleep(250); await click("#v2Fire"); await sleep(500); }
	await idle(); await sleep(800);
} else {
	await click("#auto"); await sleep(400);
	await click('.lkn-chips[data-for="autoRounds"] [data-v="' + N + '"]');
	await click('.lkn-chips[data-for="autoLoss"] [data-v="off"]'); await sleep(200);
	await click("#lknAutoGo");
}
if (mode === "auto") {
	await f.waitForFunction(() => !document.documentElement.hasAttribute("data-lkn-auto"), { timeout: 300000, polling: 200 });
	await sleep(1500);
}
R.rounds = await f.evaluate(() => window.__w.rounds);
R.errs = p.__errs;
writeFileSync(out, JSON.stringify(R));
await b.close();
console.log("done", mode, pace, R.rounds.length, "rounds, errs", R.errs.length);
