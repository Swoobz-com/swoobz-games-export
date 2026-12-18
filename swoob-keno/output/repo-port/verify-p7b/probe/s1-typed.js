const { p, f, sleep, pick } = c;
await pick(f);
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
const chip = (g, v) => f.evaluate((g, v) => [...document.querySelectorAll(
  `.lkn-chips[data-for="${g}"] .lkn-chip`)].find((x) => x.dataset.v === v).click(), g, v);
const read = () => f.evaluate(() => {
  const $ = (i) => document.getElementById(i);
  const go = $("lknAutoGo");
  const dis = go.disabled || go.getAttribute("aria-disabled") === "true";
  return [$("kenoRoundsIn").value, $("autoRounds").value, go.textContent.trim(),
    dis ? "DIS" : "EN", $("lknAutoHint").textContent, $("kenoRoundsNote").textContent].join(" | ");
});
const out = {};
const type = async (t, paste) => {
  await f.focus("#kenoRoundsIn");
  await p.keyboard.down("Control");
  await p.keyboard.press("a");
  await p.keyboard.up("Control");
  await p.keyboard.press("Backspace");
  if (t) paste ? await p.keyboard.sendCharacter(t) : await p.keyboard.type(t);
  await sleep(250);
};
out.start = await read();
await type("7");
out["type:7 no loss"] = await read();
await chip("autoLoss", "off");
await sleep(150);
const T = ["0", "1", "7", "500", "501", "1000", "5000", "999999", "1234567", "25", ""];
for (const t of T) {
  await type(t);
  out["type:" + (t || "cleared")] = await read();
}
await type("12abc", true);
out["paste:12abc"] = await read();
await type("12abc");
out["type:12abc"] = await read();
await chip("autoRounds", "50");
await sleep(150);
out.chip50 = await read();
await type("1");
await chip("autoLoss", "5");
await sleep(150);
out["1 + loss 5"] = await read();
await chip("autoRounds", "0");
await sleep(150);
out.chipOff = await read();
return out;
