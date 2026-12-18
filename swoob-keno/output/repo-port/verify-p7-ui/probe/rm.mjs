// reduced motion: OS setting and CALM (data-rm). The wheel must not turn; the fire still counts.
import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
const { p, f } = await open(b, 390, 844);
await pick(f);
const probe = () => f.evaluate(() => { const e = document.getElementById("v2Fire"); const c = getComputedStyle(e, "::after"); return { an: c.animationName, rot: c.rotate, spins: e.dataset.spins, spin: e.dataset.spin, rm: document.documentElement.dataset.rm || null }; });
const fire = async () => { await f.evaluate(() => document.getElementById("v2Fire").click()); await sleep(300); const o = await probe(); await f.waitForFunction(() => document.documentElement.dataset.roundState !== "drawing", { timeout: 60000, polling: 100 }); await sleep(2200); return o; };
await f.evaluate(() => document.getElementById("v2Turbo").click()); await sleep(200);
console.log("normal motion", JSON.stringify(await fire()));
await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]); await sleep(300);
console.log("OS reduce  ", JSON.stringify(await fire()), JSON.stringify(await fire()));
await p.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]); await sleep(300);
console.log("OS cleared ", JSON.stringify(await fire()));
const calm = await f.evaluate(() => { const r = document.getElementById("rustig"); if (!r) return "no #rustig"; r.click(); return "clicked #rustig"; }); await sleep(300);
console.log(calm, "rm attr", await f.evaluate(() => document.documentElement.dataset.rm || null));
console.log("CALM       ", JSON.stringify(await fire()));
await b.close();
