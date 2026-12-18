// KURL=<url> node audio.mjs out : AudioContext / source start / media play counts before and after the first gesture
import { writeFileSync } from "node:fs";
import { launch, sleep, URL0 } from "./lib.mjs";
const out = process.argv[2];
const HOOK = () => {
	const L = (window.__au = { ctx: [], starts: 0, plays: 0 });
	for (const k of ["AudioContext", "webkitAudioContext"]) { const A = window[k]; if (!A) continue; window[k] = class extends A { constructor(...a) { super(...a); L.ctx.push([Math.round(performance.now()), this.state]); } }; }
	const S = AudioScheduledSourceNode.prototype.start; AudioScheduledSourceNode.prototype.start = function (...a) { L.starts++; return S.apply(this, a); };
	const P = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function (...a) { L.plays++; return P.apply(this, a); };
};
const b = await launch();
const p = await b.newPage();
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await p.evaluateOnNewDocument(HOOK);
await p.goto(URL0, { waitUntil: "load", timeout: 180000 });
await p.waitForFunction(() => document.querySelector("iframe")?.contentDocument?.documentElement?.dataset.roundState === "idle", { timeout: 180000 });
const f = await (await p.$("iframe")).contentFrame();
await sleep(4000);
const R = { url: URL0, before: await f.evaluate(() => JSON.parse(JSON.stringify(window.__au))) };
await f.evaluate(() => { for (const i of [3, 7, 12, 20, 33]) document.querySelectorAll("#board .cell")[i].click(); });
await sleep(1500);
R.afterPick = await f.evaluate(() => JSON.parse(JSON.stringify(window.__au)));
writeFileSync(out, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R.before), JSON.stringify(R.afterPick));
await b.close();
