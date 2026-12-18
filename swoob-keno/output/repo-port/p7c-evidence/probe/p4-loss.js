// Item 9: the loss limit starts as Off. Open the card, read the state, pick rounds only, press Go.
const { p, f, w, h, sleep, pick, target } = c;
await pick(f);
const read = () => f.evaluate(() => {
  const sel = document.getElementById("autoLoss");
  const on = [...document.querySelectorAll('.lkn-chips[data-for="autoLoss"] .lkn-chip')].filter((x) => x.getAttribute("aria-checked") === "true" || x.classList.contains("on") || x.hasAttribute("data-on")).map((x) => x.dataset.v);
  const go = document.getElementById("lknAutoGo");
  return { loss: sel.value, chipsOn: on, chips: [...document.querySelectorAll('.lkn-chips[data-for="autoLoss"] .lkn-chip')].map((x) => x.dataset.v),
    hint: document.getElementById("lknAutoHint")?.textContent, go: go?.textContent, goDisabled: go?.getAttribute("aria-disabled"),
    auto: document.documentElement.hasAttribute("data-lkn-auto"), fire: document.getElementById("v2FireB")?.textContent };
});
const out = {};
await f.evaluate(() => document.getElementById("auto").click());
await sleep(400);
out.opened = await read();
await p.screenshot({ path: `../shots/loss-${target}-${w}x${h}-1-open.png` });
await f.evaluate(() => [...document.querySelectorAll('.lkn-chips[data-for="autoRounds"] .lkn-chip')].find((x) => x.dataset.v === "10").click());
await sleep(300);
out.rounds10 = await read();
await p.screenshot({ path: `../shots/loss-${target}-${w}x${h}-2-rounds.png` });
await f.evaluate(() => document.getElementById("lknAutoGo").click());
await sleep(1500);
out.afterGo = await read();
// STOP ends it
await f.evaluate(() => document.getElementById("v2Fire").click());
await sleep(6000);
out.afterStop = await read();
out.status = await f.evaluate(() => document.getElementById("status")?.textContent);
return out;
