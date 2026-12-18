// KURL=<url> node penrun.mjs W H N pace out : N manual rounds with random picks; pennant/tag overlap per frame
import { writeFileSync } from "node:fs";
import { launch, open, sleep } from "./lib.mjs";
import { PEN } from "./pennant.mjs";
const [w, h, N, pace, out] = process.argv.slice(2);
const b = await launch();
const { p, f, el } = await open(b, +w, +h);
await f.evaluate(PEN);
const click = (s) => f.evaluate((q) => document.querySelector(q).click(), s);
const idle = () => f.waitForFunction(() => document.documentElement.dataset.roundState !== "drawing", { timeout: 180000, polling: 100 });
for (let i = 0; i < 3; i++) { const c = await f.evaluate(() => document.documentElement.dataset.kenoPace || (document.documentElement.classList.contains("turbo") ? "turbo" : "normal")); if (c === pace) break; await click("#v2Turbo"); await sleep(250); }
const R = { w, h, pace, iframe: await el.boundingBox(), forced: await f.evaluate(() => document.documentElement.dataset.kenoPace) };
for (let i = 0; i < +N; i++) {
	await idle(); await sleep(200);
	await click("#v2Clear"); await sleep(150); await click("#v2Random"); await sleep(250);
	await click("#v2Fire"); await sleep(600);
}
await idle(); await sleep(600);
R.rounds = (await f.evaluate(() => window.__pen.rounds)).map((r) => ({ pace: r.pace, maxY: Math.round(r.maxY * 10) / 10, maxX: Math.round(r.maxX * 10) / 10, frames: r.frames, over: r.over, worst: r.worst }));
R.errs = p.__errs;
writeFileSync(out, JSON.stringify(R));
await b.close();
console.log("done", w, h, pace, R.rounds.length, "maxY", Math.max(...R.rounds.map((r) => r.maxY)), "roundsOver", R.rounds.filter((r) => r.maxY > 0.5).length);
