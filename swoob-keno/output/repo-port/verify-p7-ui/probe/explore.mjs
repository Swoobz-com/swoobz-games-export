import { launch, open, pick, sleep } from "./lib.mjs";
const [w, h] = process.argv.slice(2).map(Number);
const b = await launch();
try {
	const { p, f, el } = await open(b, w, h);
	await pick(f); await sleep(400);
	console.log("iframe", JSON.stringify(await el.boundingBox()), "pageScrollH", await p.evaluate(() => document.documentElement.scrollHeight));
	console.log(await f.evaluate(() => JSON.stringify({ iw: innerWidth, ih: innerHeight, sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, rounds: [...document.getElementById("autoRounds").options].map(o => o.value + ":" + o.textContent).join(","), loss: [...document.getElementById("autoLoss").options].map(o => o.value + ":" + o.textContent).join(",") })));
	await f.evaluate(() => document.getElementById("auto").click()); await sleep(700);
	await p.screenshot({ path: "../shots/explore-" + w + "x" + h + "-auto.png" });
	console.log(await f.evaluate(() => { const c = document.getElementById("autoConfig"); const r = c.getBoundingClientRect(); return JSON.stringify({ hidden: c.hidden, rect: [r.x, r.y, r.width, r.height].map(Math.round), pos: getComputedStyle(c).position, txt: c.innerText.replace(/\n+/g, " / ") }); }));
} finally { await b.close(); }
