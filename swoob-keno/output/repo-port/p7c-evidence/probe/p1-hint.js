// Every hint the autoplay card can show, against the typed rounds field (box and 4 px focus ring) and its note.
// gap = separation of the two rectangles along the axis that separates them (px, > 0 = apart, <= 0 = touching or overlapping).
const { p, f, w, h, sleep, pick, target } = c;
const card = () => f.evaluate(() => document.getElementById("auto").click());
const chip = (g, v) => f.evaluate((g, v) => [...document.querySelectorAll(
  `.lkn-chips[data-for="${g}"] .lkn-chip`)].find((x) => x.dataset.v === v).click(), g, v);
const type = async (t) => {
  await f.focus("#kenoRoundsIn");
  await p.keyboard.down("Control");
  await p.keyboard.press("a");
  await p.keyboard.up("Control");
  await p.keyboard.press("Backspace");
  if (t) await p.keyboard.type(t);
  await sleep(250);
};
const blur = () => f.evaluate(() => document.activeElement?.blur());
const m = () => f.evaluate(() => {
  const gap = (a, b) => {
    const dx = Math.max(b.left - a.right, a.left - b.right);
    const dy = Math.max(b.top - a.bottom, a.top - b.bottom);
    return +Math.max(dx, dy).toFixed(1);
  };
  const lines = (e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return [...r.getClientRects()].filter((x) => x.width > 1);
  };
  const minGap = (A, B) => Math.min(...A.flatMap((a) => B.map((b) => gap(a, b))));
  const hint = document.getElementById("lknAutoHint");
  const inp = document.getElementById("kenoRoundsIn");
  const ib = inp.getBoundingClientRect();
  const ring = { left: ib.left - 4, right: ib.right + 4, top: ib.top - 4, bottom: ib.bottom + 4 };
  const note = document.getElementById("kenoRoundsNote");
  const H = lines(hint), N = lines(note);
  const hb = hint.getBoundingClientRect();
  const tt = lines(document.querySelector(".auto-config .lkn-autotitle"));
  const cfg = document.getElementById("autoConfig");
  const body = cfg.querySelector(".lkn-autobody");
  return {
    hint: hint.textContent, lines: H.length,
    textVsField: minGap(H, [ib]), textVsRing: minGap(H, [ring]), boxVsField: gap(hb, ib),
    textVsNote: N.length ? minGap(H, N) : null, note: note.textContent,
    textVsTitle: minGap(H, tt), focused: document.activeElement === inp,
    innerScroll: body.scrollHeight - body.clientHeight, cardScroll: cfg.scrollHeight - cfg.clientHeight,
    inView: hb.top >= 0 && hb.right <= innerWidth,
  };
});
const out = {};
const S = async (n) => {
  await sleep(200);
  out[n] = await m();
  await p.screenshot({ path: `../shots/hint-${target}-${w}x${h}-${n.split(" ")[0]}.png` });
};
await card();
await sleep(400);
await S("V01 no-picks");
await card();
await sleep(300);
await pick(f);
await card();
await sleep(400);
await S("V02 no-rounds");
await chip("autoRounds", "25");
await S("V03 25-no-loss");
await chip("autoLoss", "off");
await S("V04 25-off");
await chip("autoRounds", "100");
await S("V05 100-off");
await type("1");
await S("V06 typed1-off");
await type("500");
await S("V07 typed500-off");
await type("501");
await S("V08 typed501-off-note");
await chip("autoLoss", "5");
await S("V09 typed501-loss5-note");
await type("1");
await S("V10 typed1-loss5");
await type("500");
await S("V11 typed500-loss5");
await blur();
await S("V12 typed500-loss5-blurred");
await chip("autoRounds", "100");
await blur();
await S("V13 100-loss5-unfocused");
await f.focus("#kenoRoundsIn");
await S("V14 100-loss5-focused-empty");
await type("12abc");
await S("V15 typed12abc-loss5-note");
await type("5000");
await S("V16 typed5000-loss5-note");
// tap targets, input size and inner scroll in the hardest state (preset 100, loss 5, field unfocused)
await chip("autoRounds", "100");
await blur();
await sleep(250);
out.targets = await f.evaluate(() => {
  const cfg = document.getElementById("autoConfig");
  const ctl = [...cfg.querySelectorAll("button, input")].filter((e) => e.offsetParent);
  const pts = [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5], [0.5, 0.2], [0.5, 0.8]];
  const bad = ctl.map((e) => {
    const r = e.getBoundingClientRect();
    const ok = pts.filter(([a, b]) => { const t = document.elementFromPoint(r.left + r.width * a, r.top + r.height * b); return t === e || e.contains(t); }).length;
    const inView = r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth;
    return { id: e.id || (e.closest(".lkn-chips")?.dataset.for || "") + ":" + e.dataset.v, w: +r.width.toFixed(1), h: +r.height.toFixed(1), ok, inView };
  }).filter((x) => x.ok < 5 || !x.inView || x.h < 43.5 || x.w < 43.5);
  const inp = document.getElementById("kenoRoundsIn");
  const body = cfg.querySelector(".lkn-autobody");
  return { n: ctl.length, bad, inputFont: getComputedStyle(inp).fontSize, inputH: inp.getBoundingClientRect().height,
    body: [body.scrollHeight, body.clientHeight, getComputedStyle(body).overflowY].join("/"), more: cfg.hasAttribute("data-more"),
    law: document.getElementById("runLaw")?.innerText };
});
return out;
