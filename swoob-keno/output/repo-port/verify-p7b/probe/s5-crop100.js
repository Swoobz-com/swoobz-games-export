const { p, f, el, w, h, sleep, pick, target } = c;
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
const chip = (g, v) => f.evaluate((g, v) => [...document.querySelectorAll(
  `.lkn-chips[data-for="${g}"] .lkn-chip`)].find((x) => x.dataset.v === v).click(), g, v);
const crop = async (n) => {
  const fr = await el.boundingBox();
  const r = await f.evaluate(() => {
    const a = document.getElementById("lknAutoHint").getBoundingClientRect();
    const b = document.getElementById("kenoRoundsIn").getBoundingClientRect();
    return { x: Math.min(a.left, b.left) - 8, y: Math.min(a.top, b.top) - 8,
      r: Math.max(a.right, b.right) + 8, b: Math.max(a.bottom, b.bottom) + 8 };
  });
  const clip = { x: fr.x + r.x, y: fr.y + r.y, width: r.r - r.x, height: r.b - r.y };
  const path = `../shots/crop-${target}-${w}x${h}-${n}.png`;
  await p.screenshot({ path, clip, captureBeyondViewport: true });
};
await crop("idle");
await chip("autoRounds", "100");
await chip("autoLoss", "5");
await sleep(300);
await crop("preset100-loss5");
await chip("autoLoss", "off");
await sleep(300);
await crop("preset100-off");
return f.evaluate(() => document.getElementById("lknAutoHint").textContent +
  " / focus=" + document.activeElement.id);
