// node wshots.mjs W H pace : pause the ::after wheel animation at 0..640 ms and screenshot the FIRE button at each step
import { launch, open, pick, sleep } from "./lib.mjs";
const [w, h, pace] = process.argv.slice(2), key = w + "x" + h + "-" + pace;
const b = await launch();
const { p, f, el } = await open(b, +w, +h);
await pick(f);
const click = (s) => f.evaluate((q) => document.querySelector(q).click(), s);
for (let i = 0; i < 3; i++) { const c = await f.evaluate(() => document.documentElement.dataset.kenoPace); if (c === pace) break; await click("#v2Turbo"); await sleep(250); }
await f.evaluate(() => addEventListener("swoob:ui", (e) => { if (e.detail.type !== "round-start") return; requestAnimationFrame(() => { const a = document.getAnimations().find((x) => x.effect && x.effect.pseudoElement === "::after" && x.effect.target && x.effect.target.id === "v2Fire"); window.__a = a ? { name: a.animationName, dur: a.effect.getTiming().duration, ease: a.effect.getTiming().easing } : null; if (a) a.pause(); }); }));
await click("#v2Fire"); await sleep(400);
const info = await f.evaluate(() => window.__a);
console.log("anim", JSON.stringify(info));
const bb = await (await f.$("#v2Fire")).boundingBox();
const vh = await p.evaluate(() => innerHeight);
if (bb.y + bb.height > vh - 70) await p.evaluate((d) => scrollBy(0, d), Math.round(bb.y + bb.height - vh + 100));
await sleep(300);
const bb2 = await (await f.$("#v2Fire")).boundingBox();
const sy = await p.evaluate(() => scrollY);
const clip = { x: Math.max(0, bb2.x - 14), y: Math.max(0, bb2.y + sy - 14), width: bb2.width + 28, height: bb2.height + 28 };
const vals = [];
const SET = (tt) => { const a = document.getAnimations().find((x) => x.effect && x.effect.pseudoElement === "::after" && x.effect.target && x.effect.target.id === "v2Fire"); if (a) { a.pause(); a.currentTime = tt; } };
for (const t of [0, 80, 160, 240, 320, 400, 480, 560, 640]) {
	await f.evaluate(SET, t); await sleep(120);
	vals.push([t, await f.evaluate(() => getComputedStyle(document.getElementById("v2Fire"), "::after").rotate)]);
	await p.screenshot({ path: "../shots/W-" + key + "-t" + t + ".png", clip });
}
console.log(JSON.stringify(vals));
await b.close();
