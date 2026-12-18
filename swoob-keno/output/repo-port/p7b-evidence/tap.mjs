import { launch, open, pick, sleep } from "./lib.mjs";
// node tap.mjs <tag> : the first-tap line after tapping the speed pill once, as the header plate shows it (and whether it is cut).
const tag = process.argv[2] || "now";
const SIZES = [[360, 664], [375, 667], [390, 844], [1440, 900]];
const b = await launch();
for (const [w, h] of SIZES) {
	const { p, f, el } = await open(b, w, h);
	await pick(f);
	await f.evaluate(() => document.getElementById("v2Turbo").click());
	await sleep(300);
	const r = await f.evaluate(() => {
		const plate = document.querySelector("#v2 .v2-plate");
		const leaves = [...plate.querySelectorAll("*")].filter((e) => e.children.length === 0 && e.textContent.trim());
		const live = document.getElementById("v2Live");
		return {
			leaves: leaves.map((e) => ({ cls: e.className, text: e.textContent, sw: e.scrollWidth, cw: e.clientWidth, cut: e.scrollWidth > e.clientWidth + 1, ellipsis: getComputedStyle(e).textOverflow, ws: getComputedStyle(e).whiteSpace })),
			live: live?.textContent,
		};
	});
	console.log(`${w}x${h}`, JSON.stringify(r));
	const bx = await el.boundingBox();
	const pr = await f.evaluate(() => { const q = document.querySelector("#v2 .v2-plate").getBoundingClientRect(); return { x: q.x, y: q.y, w: q.width, h: q.height }; });
	await p.screenshot({ path: `shots/${tag}-tapline-${w}x${h}.png`, clip: { x: bx.x + pr.x, y: bx.y + pr.y, width: pr.w, height: pr.h }, captureBeyondViewport: true });
	await p.close();
}
await b.close();
