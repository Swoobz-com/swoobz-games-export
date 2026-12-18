import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
const { p, f } = await open(b, 390, 844);
await pick(f);
const click = (s) => f.evaluate((q) => document.querySelector(q).click(), s);
const st = () => f.evaluate(() => [Math.round(performance.now() / 100) / 10, document.documentElement.dataset.roundState, document.documentElement.hasAttribute("data-lkn-auto"), document.getElementById("v2Fire").innerText.replace(/\s+/g, " "), document.getElementById("v2Auto").innerText, document.getElementById("v2Fire").getAttribute("aria-disabled"), document.getElementById("status").textContent].join(" | "));
await click("#auto"); await sleep(300);
await click('.lkn-chips[data-for="autoRounds"] [data-v="10"]'); await click('.lkn-chips[data-for="autoLoss"] [data-v="off"]');
await click("#lknAutoGo"); console.log("go", await st());
await sleep(3000); console.log("before stop", await st());
await click("#v2Fire"); console.log("clicked", await st());
for (let i = 0; i < 24; i++) { await sleep(1000); console.log(await st()); }
await b.close();
