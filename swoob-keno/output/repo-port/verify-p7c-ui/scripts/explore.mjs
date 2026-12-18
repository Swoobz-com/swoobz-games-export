import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
try {
	const { p, f, errs } = await open(b, 360, 664);
	console.log("inner", await f.evaluate(() => [innerWidth, innerHeight]));
	await pick(f);
	await f.evaluate(() => document.getElementById("auto").click());
	await sleep(500);
	const html = await f.evaluate(() => {
		const c = document.getElementById("autoConfig");
		return c.outerHTML;
	});
	console.log(html.slice(0, 6000));
	console.log(await f.evaluate(() => document.getElementById("v2Bet").outerHTML));
	console.log(await f.evaluate(() => document.querySelector("#v2Fire").outerHTML.slice(0,500)));
	console.log(await f.evaluate(() => document.documentElement.className + " | " + JSON.stringify(document.documentElement.dataset)));
	console.log(errs);
} finally { await b.close(); }
