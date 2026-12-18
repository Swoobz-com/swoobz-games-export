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
const m = () => f.evaluate(() => {
  const tr = (e) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    return [...r.getClientRects()].filter((x) => x.width > 1);
  };
  const hint = document.getElementById("lknAutoHint");
  const inp = document.getElementById("kenoRoundsIn").getBoundingClientRect();
  const note = document.getElementById("kenoRoundsNote");
  const ov = (a, b) => [Math.min(a.right, b.right) - Math.max(a.left, b.left),
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)].map((v) => +v.toFixed(1));
  const worst = (A, B) => {
    let best = null;
    for (const a of A) for (const b of B) {
      const o = ov(a, b), s = Math.min(o[0], o[1]);
      if (!best || s > best.s) best = { s, o };
    }
    return best && best.o;
  };
  const H = tr(hint), N = tr(note);
  const fs = (e) => getComputedStyle(e).fontSize;
  return { hint: hint.textContent, lines: H.length, hintVsInput: worst(H, [inp]),
    hintVsNote: worst(H, N), noteLines: N.length, font: fs(hint) + "/" + fs(note) };
});
const out = {};
const S = [["A empty", "", ""], ["B 7", "7", ""], ["C 500 off", "500", "off"],
  ["D 501 off", "501", "off"], ["E 501 loss5", "501", "5"], ["F abc loss5", "12abc", "5"]];
for (const [n, t, loss] of S) {
  await type(t);
  if (loss) await chip("autoLoss", loss);
  await sleep(200);
  out[n] = await m();
  await p.screenshot({ path: `../shots/hint-${target}-${w}x${h}-${n[0]}.png` });
}
return out;
