import { launch, open, pick, chip, sleep } from "./lib.mjs";
const b = await launch();
try {
	const { p, f } = await open(b, 390, 844);
	await pick(f);
	for (let i = 0; i < 2; i++) { await f.evaluate(() => document.querySelector(".keno-pace").closest("button").click()); await sleep(250); }
	await f.evaluate(() => document.getElementById("auto").click()); await sleep(400);
	await chip(f, "autoRounds", "10"); await sleep(200);
	await f.evaluate(() => document.getElementById("lknAutoGo").click());
	for (let i = 0; i < 14; i++) { await sleep(1000); console.log(i, JSON.stringify(await f.evaluate(() => ({ rs: document.documentElement.dataset.roundState, lab: document.getElementById("v2Fire").getAttribute("aria-label"), go: document.getElementById("lknAutoGo").textContent })))); }
	console.log("keys", JSON.stringify(await f.evaluate(() => Object.keys(document.documentElement.dataset))));
} finally { await b.close(); }
