import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
try {
	const { p, f } = await open(b, 390, 844);
	await pick(f); await sleep(500);
	await p.screenshot({ path: "../shots/first-390x844-idle.png" });
	console.log(await f.evaluate(() => JSON.stringify({ cls: document.documentElement.className, turbo: document.getElementById("v2Turbo").textContent, auto: document.getElementById("v2Auto").textContent, fire: document.getElementById("v2Fire").textContent, ids: [...document.querySelectorAll("#v2 [id]")].map(e=>e.id).join(",") })));
	console.log(p.__errs);
} finally { await b.close(); }
