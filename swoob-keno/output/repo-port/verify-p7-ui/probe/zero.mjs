// typed rounds: empty / 0 state, what do the Go label and Go do?
import { launch, open, pick, sleep } from "./lib.mjs";
import { mk } from "./hp.mjs";
const b = await launch();
const { p, f } = await open(b, 390, 844);
const T = mk(p, f, 390);
await pick(f);
const g = (x) => f.evaluate((q) => { const e = document.getElementById(q); return e ? [e.innerText.replace(/\s+/g, " "), e.getAttribute("aria-disabled")] : null; }, x);
const st = async (tag) => console.log(tag, JSON.stringify({ sel: await f.evaluate(() => document.getElementById("autoRounds").value), inp: await f.evaluate(() => document.getElementById("kenoRoundsIn").value), go: await g("lknAutoGo"), hint: await g("lknAutoHint"), auto: await f.evaluate(() => document.documentElement.hasAttribute("data-lkn-auto")) }));
await T.tapSel("#v2Auto"); await sleep(500);
await T.tapSel('.lkn-chips[data-for="autoLoss"] [data-v="off"]'); await sleep(200);
await st("start");
await T.tapSel("#kenoRoundsIn"); await sleep(200); await p.keyboard.type("5"); await sleep(250); await st("typed 5");
await p.keyboard.press("Backspace"); await sleep(300); await st("backspace to empty");
await p.keyboard.type("0"); await sleep(300); await st("typed 0");
await T.tapSel("#lknAutoGo"); await sleep(1500); await st("after tap Go");
console.log("auto plate", await f.evaluate(() => document.getElementById("v2Auto").innerText.replace(/\s+/g, " ")));
if (await f.evaluate(() => document.documentElement.hasAttribute("data-lkn-auto"))) await f.evaluate(() => document.getElementById("v2Fire").click());
await sleep(1500); await b.close();
