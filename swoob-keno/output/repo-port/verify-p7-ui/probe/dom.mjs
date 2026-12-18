import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
try {
	const { f } = await open(b, 390, 844);
	await pick(f);
	console.log(await f.evaluate(() => { const c = document.getElementById("autoConfig"); return c.outerHTML.replace(/<svg.*?<\/svg>/gs, "").replace(/\s+/g, " ").slice(0, 2600); }));
	console.log(await f.evaluate(() => document.getElementById("v2Turbo").outerHTML + document.getElementById("v2Auto").outerHTML + document.getElementById("v2Fire").outerHTML.slice(0, 900)));
} finally { await b.close(); }
