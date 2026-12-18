import { launch, open, pick, sleep } from "./lib.mjs";
const [w, h] = process.argv.slice(2).map(Number);
const b = await launch();
const { f } = await open(b, w, h);
await pick(f);
await f.evaluate(() => { document.getElementById("auto").click(); }); await sleep(600);
const r = await f.evaluate(() => { const c = document.getElementById("autoConfig"), cr = c.getBoundingClientRect(); const q = (s) => { const e = document.querySelector(s); if (!e) return null; const x = e.getBoundingClientRect(); return [Math.round(x.top - cr.top), Math.round(x.bottom - cr.top)]; }; return { card: [Math.round(cr.height), c.scrollHeight, c.clientHeight, getComputedStyle(c).overflowY], go: q("#lknAutoGo"), stopBal: q("#autoStopBalance"), close: q("#lknAutoClose"), rounds: q("#kenoRoundsIn") }; });
console.log(w + "x" + h, process.env.KURL, JSON.stringify(r));
await b.close();
