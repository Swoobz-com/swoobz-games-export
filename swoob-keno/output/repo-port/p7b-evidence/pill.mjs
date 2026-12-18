import { launch, open, sleep } from "./lib.mjs";
// node pill.mjs <tag> : the speed pill in its three states at 4 sizes (rects + clipped-by-rim check + screenshots)
const tag = process.argv[2] || "now";
const SIZES = [[360, 664], [375, 667], [390, 844], [430, 932], [1440, 900]];
const b = await launch();
for (const [w, h] of SIZES) {
	const { p, f, el } = await open(b, w, h);
	for (let k = 0; k < 3; k++) {
		const r = await f.evaluate(() => {
			const t = document.getElementById("v2Turbo");
			const rc = (e) => { const q = e.getBoundingClientRect(); return [Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10, Math.round(q.width * 10) / 10, Math.round(q.height * 10) / 10]; };
			const cs = getComputedStyle(t);
			const bw = parseFloat(cs.borderLeftWidth) || 0;
			const pr = t.getBoundingClientRect();
			const pips = t.querySelector(".keno-pips").getBoundingClientRect();
			const bb = t.querySelector("b").getBoundingClientRect();
			const sm = t.querySelector("small").getBoundingClientRect();
			// inner = plate minus its painted rim (border width)
			return { label: t.getAttribute("aria-label"), title: t.title, legacyTitle: document.getElementById("turbo")?.title, pill: rc(t), sm: rc(t.querySelector("small")), pips: rc(t.querySelector(".keno-pips")), b: rc(t.querySelector("b")), rim: bw, pipsRightGap: Math.round((pr.right - bw - pips.right) * 10) / 10, bRightGap: Math.round((pr.right - bw - bb.right) * 10) / 10, smLeftGap: Math.round((sm.left - pr.left - bw) * 10) / 10, on: [...t.querySelectorAll(".keno-pip")].map((x) => x.hasAttribute("data-on") ? 1 : 0).join(""), btnH: Math.round(pr.height) };
		});
		console.log(`${w}x${h}`, JSON.stringify(r));
		const clip = await (async () => { const bx = await el.boundingBox(); return { x: bx.x + r.pill[0] - 4, y: bx.y + r.pill[1] - 4, width: r.pill[2] + 8, height: r.pill[3] + 8 }; })();
		await p.screenshot({ path: `shots/${tag}-pill-${w}x${h}-${k}.png`, clip, captureBeyondViewport: true });
		await f.evaluate(() => document.getElementById("v2Turbo").click());
		await sleep(250);
	}
	await p.close();
}
await b.close();
