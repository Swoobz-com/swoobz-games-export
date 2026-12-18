import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
const { f } = await open(b, 390, 748);
await pick(f);
await f.evaluate(() => document.getElementById("auto").click()); await sleep(500);
console.log(process.env.KURL, JSON.stringify(await f.evaluate(() => [...document.querySelectorAll("#autoConfig input, #autoConfig select")].map((e) => [e.id, e.tagName, e.type, getComputedStyle(e).fontSize, Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height)]))));
await b.close();
