import { launch, BASE, sleep } from "./lib.mjs";
const b = await launch();
try { const p = await b.newPage(); const bad = []; let ok = 0; p.on("response", (r) => { if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`); else ok++; }); p.on("pageerror", (e) => bad.push(`pageerror ${e.message}`)); await p.goto(`${BASE}/?seed=1`, { waitUntil: "load" }); await p.waitForFunction("window.ENGINE_READY === true"); await sleep(2500); console.log(JSON.stringify({ ok, bad })); } finally { await b.close(); }
