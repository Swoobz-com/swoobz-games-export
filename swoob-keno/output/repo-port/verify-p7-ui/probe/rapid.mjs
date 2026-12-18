// rapid repeated fire: (1) 12 clicks 35 ms apart at idle, (2) click FIRE in the same task as each rearm; wheel samples via REC
import { writeFileSync } from "node:fs";
import { launch, open, pick, sleep } from "./lib.mjs";
import { REC } from "./rec.mjs";
const pace = process.argv[2] || "turbo";
const b = await launch();
const { p, f } = await open(b, 390, 844);
await pick(f); await f.evaluate(REC);
const click = (s) => f.evaluate((q) => document.querySelector(q).click(), s);
for (let i = 0; i < 3; i++) { const c = await f.evaluate(() => document.documentElement.dataset.kenoPace); if (c === pace) break; await click("#v2Turbo"); await sleep(250); }
const R = { pace };
await f.evaluate(() => new Promise((res) => { let n = 0; const t = setInterval(() => { document.getElementById("v2Fire").click(); if (++n >= 12) { clearInterval(t); res(); } }, 35); }));
await f.waitForFunction(() => document.documentElement.dataset.roundState !== "drawing", { timeout: 60000, polling: 100 });
await sleep(1500);
R.burst = await f.evaluate(() => ({ rounds: window.__w.rounds.length, spins: document.getElementById("v2Fire").dataset.spins }));
await f.evaluate(() => addEventListener("swoob:ui", (e) => { if (e.detail.type === "rearm" && !window.__stopRearm) setTimeout(() => document.getElementById("v2Fire").click(), 0); }));
await click("#v2Fire");
await f.waitForFunction(() => window.__w.rounds.length >= 7, { timeout: 120000, polling: 200 });
await f.evaluate(() => { window.__stopRearm = true; });
await sleep(2500);
R.rounds = await f.evaluate(() => window.__w.rounds.map((r) => ({ pace: r.pace, spins0: r.spins0, auto: r.auto, ev: r.ev.map((x) => x[0] + "@" + Math.round(x[1])).slice(0, 3).join(","), max: Math.max(...r.s.map((q) => q[1])), first: r.s[0], t360: (r.s.find((q) => q[1] >= 359) || [null])[0] })));
R.spinsEnd = await f.evaluate(() => document.getElementById("v2Fire").dataset.spins);
writeFileSync("../logs/rapid-" + pace + ".json", JSON.stringify(R, null, 1));
await b.close();
console.log(JSON.stringify(R.burst), "spinsEnd", R.spinsEnd, "rounds", R.rounds.length);
