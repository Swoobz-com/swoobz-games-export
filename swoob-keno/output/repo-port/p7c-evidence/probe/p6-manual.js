// Item 10: manual Instant rounds (FIRE taps, no autoplay). Per round: tap -> round-start -> settle -> rearm (FIRE takes a tap again).
const { p, f, w, h, sleep, pick, target } = c;
await pick(f);
const PACE = process.env.PACE || "instant";
const taps = PACE === "instant" ? 2 : PACE === "turbo" ? 1 : 0;
for (let i = 0; i < taps; i++) { await f.evaluate(() => document.getElementById("v2Turbo").click()); await sleep(300); }
await f.evaluate(() => { const L = (window.__p6 = []); addEventListener("swoob:ui", (e) => L.push({ t: performance.now(), type: e.detail.type })); });
const out = [];
for (let r = 0; r < 6; r++) {
  const t0 = await f.evaluate(() => { const t = performance.now(); document.getElementById("v2Fire").click(); return t; });
  await f.waitForFunction((t0) => window.__p6.some((q) => q.type === "rearm" && q.t > t0), { timeout: 20000 }, t0);
  const ev = await f.evaluate((t0) => window.__p6.filter((q) => q.t >= t0), t0);
  const at = (k) => { const q = ev.find((x) => x.type === k); return q ? Math.round(q.t - t0) : null; };
  out.push({ start: at("round-start"), settle: at("settle"), rearm: at("rearm"), classes: await f.evaluate(() => document.documentElement.className) });
  await sleep(100);
}
return { pace: PACE, rounds: out };
