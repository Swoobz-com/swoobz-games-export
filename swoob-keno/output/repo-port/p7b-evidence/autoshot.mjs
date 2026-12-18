import { launch, open, pick, sleep } from "./lib.mjs";
const b = await launch();
const { p, f } = await open(b, 360, 664);
await pick(f);
const shot = async (name) => {
	const h = await f.$("#v2Auto");
	await h.screenshot({ path: `shots/${name}.png` });
};
await shot("autoplate-idle");
await f.evaluate(() => document.getElementById("auto").click());
await sleep(900);
await shot("autoplate-cardopen");
const c = await f.evaluate(() => { const a = document.getElementById("v2Auto"); return [getComputedStyle(a).color, getComputedStyle(a).webkitTextFillColor, a.getAttribute("aria-expanded")]; });
console.log(JSON.stringify(c));
await b.close();
