const { p, f, w, h, sleep, pick, target } = c;
await pick(f);
const chip = (g, v) => f.evaluate((g, v) => [...document.querySelectorAll(
  `.lkn-chips[data-for="${g}"] .lkn-chip`)].find((x) => x.dataset.v === v).click(), g, v);
const audit = () => f.evaluate(() => {
  const vis = (e) => {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return r.width > 2 && r.height > 2 && cs.visibility !== "hidden" && +cs.opacity > 0.05 &&
      r.bottom > 0 && r.top < innerHeight && !e.closest("[hidden]");
  };
  const all = [...document.querySelectorAll("#v2 *, #autoConfig *")].filter(vis);
  const leaves = all.filter((e) => (!e.children.length && e.textContent.trim()) || e.tagName === "INPUT");
  const tr = (e) => {
    if (e.tagName === "INPUT") return [e.getBoundingClientRect()];
    const g = document.createRange();
    g.selectNodeContents(e);
    return [...g.getClientRects()].filter((r) => r.width > 1);
  };
  const nm = (e) => (e.id || e.className || e.tagName) + ":" + (e.textContent || "").trim().slice(0, 16);
  const it = leaves.map((e) => ({ e, n: nm(e), R: tr(e) }));
  const pairs = new Set();
  for (let i = 0; i < it.length; i++) for (let j = i + 1; j < it.length; j++) {
    const a = it[i], b = it[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    for (const x of a.R) for (const y of b.R) {
      const ox = Math.min(x.right, y.right) - Math.max(x.left, y.left);
      const oy = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top);
      if (ox > 2 && oy > 2) pairs.add(a.n + " <> " + b.n + " " + ox.toFixed(0) + "x" + oy.toFixed(0));
    }
  }
  const off = leaves.filter((e) => {
    const r = e.getBoundingClientRect();
    return r.right > innerWidth + 1 || r.left < -1;
  }).map(nm);
  const cut = leaves.filter((e) => e.scrollWidth > e.clientWidth + 1 &&
    getComputedStyle(e).overflowX !== "visible").map(nm);
  return { n: it.length, pairs: [...pairs], off, cut,
    hscroll: document.documentElement.scrollWidth - innerWidth };
});
const out = {};
out.idle = await audit();
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
out.card = await audit();
await chip("autoRounds", "100");
await chip("autoLoss", "5");
await sleep(300);
out.ready = await audit();
await f.evaluate(() => document.getElementById("auto").click());
await sleep(500);
out.armed = await audit();
await f.evaluate(() => document.getElementById("v2Turbo").click());
await sleep(400);
out.turbo = await audit();
await f.evaluate(() => document.getElementById("v2Turbo").click());
await sleep(400);
out.instant = await audit();
await p.screenshot({ path: `../shots/audit-${target}-${w}x${h}.png` });
return out;
