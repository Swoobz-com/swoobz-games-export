const { p, f, w, h, sleep, pick, target } = c;
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
const chip = (g, v) => f.evaluate((g, v) => [...document.querySelectorAll(
  `.lkn-chips[data-for="${g}"] .lkn-chip`)].find((x) => x.dataset.v === v).click(), g, v);
const type = async (t, paste) => {
  await f.focus("#kenoRoundsIn");
  await p.keyboard.down("Control");
  await p.keyboard.press("a");
  await p.keyboard.up("Control");
  await p.keyboard.press("Backspace");
  if (t) paste ? await p.keyboard.sendCharacter(t) : await p.keyboard.type(t);
  await sleep(250);
};
const seen = (src) => f.evaluate((src) => {
  const re = new RegExp(src), hits = [];
  const ok = (e) => {
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return r.width > 2 && r.height > 2 && cs.visibility !== "hidden" && +cs.opacity > 0.05;
  };
  const name = (e) => (e.id || e.className || e.tagName) + "<" + (e.parentElement?.id || "");
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()); ) {
    if (!re.test(n.textContent)) continue;
    const e = n.parentElement;
    hits.push({ el: name(e), text: n.textContent.trim().slice(0, 90), vis: ok(e) });
  }
  for (const e of document.querySelectorAll("body *")) for (const a of e.attributes) {
    if (!re.test(a.value) || a.name === "style") continue;
    const ps = ["::before", "::after"].map((x) => getComputedStyle(e, x).content.slice(0, 40));
    hits.push({ el: name(e), attr: a.name + "=" + a.value.slice(0, 60), vis: ok(e), pseudo: ps });
  }
  return hits;
}, src);
const RX = "1 [Rr]ounds?|turbo ·";
const out = {};
const shot = (n) => p.screenshot({ path: `../shots/one-${target}-${w}x${h}-${n}.png` });
await type("1");
await chip("autoLoss", "off");
await sleep(300);
out.armedOpen = await seen(RX);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(600);
out.armedClosed = await seen(RX);
await f.evaluate(() => document.getElementById("v2Fire").scrollIntoView({ block: "center" }));
await sleep(300);
await shot("armed");
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
await f.evaluate(() => document.getElementById("lknAutoGo").click());
await sleep(1200);
out.running = await seen(RX + "|LEFT");
out.plate = await f.evaluate(() => document.getElementById("v2Auto").innerText +
  " | fire=" + document.getElementById("v2Fire").innerText.split("\n").join(" "));
await shot("running");
const idle = () => document.getElementById("v2Auto").innerText.trim() === "AUTO" &&
  document.documentElement.dataset.roundState !== "drawing";
await f.waitForFunction(idle, { timeout: 40000, polling: 200 });
await sleep(800);
out.after = await seen(RX + "|rounds ·");
await shot("after");
return out;
