const { p, f, w, h, sleep, pick, target } = c;
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
const chip = (g, v) => f.evaluate((g, v) => [...document.querySelectorAll(
  `.lkn-chips[data-for="${g}"] .lkn-chip`)].find((x) => x.dataset.v === v).click(), g, v);
await chip("autoRounds", "100");
await chip("autoLoss", "5");
await sleep(300);
const g = await f.evaluate(() => {
  const R = (s) => { const e = typeof s === "string" ? document.querySelector(s) : s; if (!e) return null; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => +v.toFixed(1)); };
  const cfg = document.getElementById("autoConfig");
  const body = cfg.querySelector(".lkn-autobody");
  return { card: R(cfg), cardScroll: [cfg.scrollHeight, cfg.clientHeight], body: R(body), bodyScroll: [body.scrollHeight, body.clientHeight],
    title: R(".auto-config .lkn-autotitle"), hint: R("#lknAutoHint"), hintText: document.getElementById("lknAutoHint").textContent,
    row: R(".keno-roundsrow"), chipsT: R(".keno-roundsrow .lkn-chips-t"), field: R("#kenoRoundsIn"), fieldBox: R(".keno-rounds"),
    chipsRounds: R('.lkn-chips[data-for="autoRounds"]'), law: R("#runLaw"), autorow: R(".auto-config .lkn-autorow"),
    kids: [...cfg.children].map((k) => k.className + ":" + R(k)), bodyKids: [...body.children].map((k) => (k.className || k.tagName) + ":" + R(k)) };
});
await p.screenshot({ path: `../shots/geom-${target}-${w}x${h}.png` });
return g;
