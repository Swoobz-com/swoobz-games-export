// Task 2 art question: the FIRE wheel at each rest angle (multiples of 36) with everything else still. Screens + pixel numbers.
import fs from "node:fs";
import { createRequire } from "node:module";
import { launch, open, pick, sleep, OUT } from "./lib.mjs";
const sharp = createRequire("C:/Users/Erstr/swoobz-keno/node_modules/.pnpm/sharp@0.35.5_@types+node@24.12.4/node_modules/sharp/package.json")("sharp");
const init = () => { try { localStorage.clear(); } catch {} };
const ANG = [0, 36, 72, 108, 144, 180, 216, 252, 288, 324, 0];
const res = {};
const b = await launch();
try {
	for (const [W, H] of [[390, 844], [360, 664]]) {
		const { p, f } = await open(b, W, H, { init });
		await pick(f); await sleep(500);
		// stop every running animation that is not the wheel and park the pointer away
		await f.evaluate(() => { const st = document.createElement("style"); st.id = "pxs"; document.head.append(st); window.__st = st; });
		const rect = await f.evaluate(() => { const r = document.getElementById("v2Fire").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
		const fr = await (await p.$("iframe")).boundingBox();
		const clip = { x: fr.x + rect[0] - 20, y: fr.y + rect[1] - 20, width: rect[2] + 40, height: rect[3] + 40 };
		const shots = [];
		for (let i = 0; i < ANG.length; i++) {
			await f.evaluate((a) => { window.__st.textContent = `#v2Fire::after{rotate:${a}deg !important;animation:none !important;transition:none !important}`; }, ANG[i]);
			await sleep(450);
			const file = `${OUT}/px-${W}x${H}-rot${ANG[i]}${i === ANG.length - 1 ? "-again" : ""}.png`;
			await p.screenshot({ path: file, clip });
			const got = await f.evaluate(() => getComputedStyle(document.getElementById("v2Fire"), "::after").rotate);
			shots.push({ a: ANG[i], file, got });
		}
		// numbers
		const raw = async (file) => { const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, info }; };
		const base = await raw(shots[0].file);
		const { width, height } = base.info; const cx = width / 2, cy = height / 2;
		// the wheel ring: radius band around the centre, taken from the fire button size
		const R = Math.min(rect[2], rect[3]) / 2 * base.info.width / (rect[2] + 40);
		const rows = [];
		for (const s of shots) {
			const cur = await raw(s.file);
			let sum = 0, n = 0, over = 0, ringSum = 0, ringN = 0, ringOver = 0, maxd = 0;
			for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
				const i = (y * width + x) * 3;
				const d = (Math.abs(cur.data[i] - base.data[i]) + Math.abs(cur.data[i + 1] - base.data[i + 1]) + Math.abs(cur.data[i + 2] - base.data[i + 2])) / 3;
				sum += d; n++; if (d > 40) over++; if (d > maxd) maxd = d;
				const rr = Math.hypot(x - cx, y - cy);
				if (rr < R * 1.0) { ringSum += d; ringN++; if (d > 40) ringOver++; }
			}
			rows.push({ angle: s.a, file: s.file.split("/").pop(), computedRotate: s.got, meanDiffWhole: +(sum / n).toFixed(2), pctOver40Whole: +(100 * over / n).toFixed(2), meanDiffInWheel: +(ringSum / ringN).toFixed(2), pctOver40InWheel: +(100 * ringOver / ringN).toFixed(2), maxDiff: +maxd.toFixed(0), size: [width, height] });
		}
		res[`${W}x${H}`] = rows;
		console.log(W + "x" + H); for (const r of rows) console.log(" ", JSON.stringify(r));
		// side by side: 0 | 36 | 72 | 180 at real size, and the same four at 3x (nearest)
		const pick4 = [0, 36, 72, 180].map((a) => shots.find((s) => s.a === a).file);
		const tiles = await Promise.all(pick4.map((fp) => sharp(fp).toBuffer()));
		const meta = await sharp(pick4[0]).metadata();
		await sharp({ create: { width: meta.width * 4 + 30, height: meta.height, channels: 3, background: "#ffffff" } }).composite(tiles.map((t, i) => ({ input: t, left: i * (meta.width + 10), top: 0 }))).png().toFile(`${OUT}/px-${W}x${H}-sidebyside-real.png`);
		const big = await Promise.all(pick4.map((fp) => sharp(fp).resize(meta.width * 3, meta.height * 3, { kernel: "nearest" }).toBuffer()));
		await sharp({ create: { width: meta.width * 6 + 30, height: meta.height * 6 + 10, channels: 3, background: "#ffffff" } }).composite(big.map((t, i) => ({ input: t, left: (i % 2) * (meta.width * 3 + 10), top: Math.floor(i / 2) * (meta.height * 3 + 10) }))).png().toFile(`${OUT}/px-${W}x${H}-sidebyside-3x.png`);
		await p.close();
	}
} finally { await b.close(); }
fs.writeFileSync(`${OUT}/px-wheel-rests.json`, JSON.stringify(res, null, 1));
