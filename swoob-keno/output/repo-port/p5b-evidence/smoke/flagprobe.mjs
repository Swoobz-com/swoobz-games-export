// Flag vs row-1 cell geometry at forced frame heights, inside the real route (390 wide).
import { createRequire } from "node:module";

const req = createRequire(
	"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/package.json",
);
const puppeteer = req("puppeteer-core");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({
	executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
	headless: true,
});
try {
	const p = await b.newPage();
	await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
	await p.goto("http://127.0.0.1:5495/casino/keno", { waitUntil: "domcontentloaded" });
	await p.waitForSelector("iframe", { timeout: 120000 });
	const f = await (await p.$("iframe")).contentFrame();
	await f.waitForFunction(() => window.__lkn && document.querySelector("#v2Fire"), { timeout: 120000 });
	await sleep(2500);
	const tag = process.argv[2] ?? "geo";
	for (const h of [708, 844, 708]) {
		await p.evaluate((hh) => {
			document.querySelector("iframe").style.setProperty("height", `${hh}px`, "important");
		}, h);
		await sleep(1200);
		const out = await f.evaluate(() => {
			const R = (e) => {
				const r = e.getBoundingClientRect();
				return [r.left, r.top, r.right, r.bottom].map((v) => Math.round(v));
			};
			const fl = [...document.querySelectorAll(".lkn-flag")];
			const cells = [...document.querySelectorAll("#board .cell")].slice(0, 8);
			let ov = 0;
			for (const a of fl)
				for (const c of cells) {
					const x = R(a);
					const y = R(c);
					const ox = Math.min(x[2], y[2]) - Math.max(x[0], y[0]);
					const oy = Math.min(x[3], y[3]) - Math.max(x[1], y[1]);
					if (ox > 0 && oy > 0) ov += ox * oy;
				}
			const g = window.__lkn.geo ?? {};
			return {
				ih: innerHeight,
				phone: g.phone,
				fw: g.fw,
				fh: g.fh,
				flag4: R(fl[4]),
				flag4cls: fl[4].className,
				flag4html: fl[4].outerHTML.slice(0, 200),
				cell4: R(cells[4]),
				cell4html: cells[4].outerHTML.slice(0, 200),
				ov,
				liStyle: (() => { const cs = getComputedStyle(fl[4]); return [cs.opacity, cs.visibility, cs.transform, cs.display, cs.position].join(" | "); })(),
				bRect: R(fl[4].querySelector("b")),
				bStyle: (() => { const cs = getComputedStyle(fl[4].querySelector("b")); return [cs.opacity, cs.backgroundImage.slice(0, 60), cs.transform].join(" | "); })(),
				listStyle: (() => { const l = document.querySelector(".lkn-flags"); const cs = getComputedStyle(l); return [R(l).join(","), cs.transform, cs.position, cs.top].join(" | "); })(),
				hitAtFlag: (() => { const r = fl[4].getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.8); return e ? `${e.tagName}.${String(e.className).slice(0, 30)}` : null; })(),
			};
		});
		console.log(h, JSON.stringify(out));
		await p.evaluate(() => window.scrollTo(0, document.querySelector("iframe").getBoundingClientRect().top + window.scrollY - 57));
		await sleep(300);
		await p.screenshot({ path: `../${tag}-flagprobe-${h}-${Date.now() % 100000}.png` });
	}
} finally {
	await b.close();
}
