const { p, f, el, w, h, sleep, pick } = c;
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
const chip = (g, v) => f.evaluate((g, v) => [...document.querySelectorAll(
  `.lkn-chips[data-for="${g}"] .lkn-chip`)].find((x) => x.dataset.v === v).click(), g, v);
await chip("autoRounds", "25");
await chip("autoLoss", "off");
await sleep(200);
await f.evaluate(() => document.getElementById("lknAutoGo").click());
await sleep(3000);
const fr0 = await f.evaluate(() => {
  const e = document.getElementById("v2Fire"), r = e.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2, e.innerText.split("\n").join(" ")];
});
await p.evaluate((fy) => {
  const y = document.querySelector("iframe").getBoundingClientRect().top + fy;
  if (y > innerHeight - 90 || y < 60) window.scrollBy(0, y - innerHeight / 2);
}, fr0[1]);
await sleep(300);
const box = await el.boundingBox();
const x = box.x + fr0[0], y = box.y + fr0[1];
const top = await p.evaluate((x, y) => {
  const t = document.elementFromPoint(x, y);
  return t ? t.tagName + "." + String(t.id || t.className).slice(0, 30) : null;
}, x, y);
const before = await f.evaluate(() => document.getElementById("v2Auto").innerText);
await p.screenshot({ path: `../shots/stop-${w}x${h}-before-tap.png` });
w < 1024 ? await p.touchscreen.tap(x, y) : await p.mouse.click(x, y);
const t0 = Date.now();
const off = () => !document.documentElement.hasAttribute("data-lkn-auto");
await f.waitForFunction(off, { timeout: 30000, polling: 100 });
const ms = Date.now() - t0;
await sleep(700);
const after = await f.evaluate(() => ({ plate: document.getElementById("v2Auto").innerText,
  status: document.getElementById("status")?.textContent }));
return { fireDuringRun: fr0[2], tapY: Math.round(y), vh: h, topEl: top, plateBefore: before,
  stoppedAfterMs: ms, ...after, pageScroll: await p.evaluate(() => Math.round(scrollY)) };
