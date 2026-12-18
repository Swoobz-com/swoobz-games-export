// node ident.mjs <dirBefore> <dirAfter>  -> per file: raw pixel identity (decoded), differing pixels, max channel diff, mean-window SSIM on luminance
import { readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const sharp = createRequire("C:/Users/Erstr/swoobz-keno/package.json")("C:/Users/Erstr/swoobz-keno/node_modules/.pnpm/sharp@0.35.5_@types+node@24.12.4/node_modules/sharp");
const [da, db] = process.argv.slice(2);
const out = {};
for (const f of readdirSync(da).filter((x) => x.endsWith(".png"))) {
	const a = await sharp(`${da}/${f}`).raw().toBuffer({ resolveWithObject: true });
	const b = await sharp(`${db}/${f}`).raw().toBuffer({ resolveWithObject: true });
	if (a.info.width !== b.info.width || a.info.height !== b.info.height) { out[f] = { sizeDiffers: [a.info, b.info] }; continue; }
	let diff = 0;
	let max = 0;
	const ch = a.info.channels;
	for (let i = 0; i < a.data.length; i += ch) {
		let d = 0;
		for (let c = 0; c < ch; c++) d = Math.max(d, Math.abs(a.data[i + c] - b.data[i + c]));
		if (d > 0) diff++;
		if (d > max) max = d;
	}
	// mean SSIM over non-overlapping 8x8 luminance windows
	const W = a.info.width;
	const H = a.info.height;
	const lum = (buf, x, y) => { const i = (y * W + x) * ch; return 0.299 * buf[i] + 0.587 * buf[i + 1] + 0.114 * buf[i + 2]; };
	let sum = 0;
	let n = 0;
	const C1 = (0.01 * 255) ** 2;
	const C2 = (0.03 * 255) ** 2;
	for (let y = 0; y + 8 <= H; y += 8)
		for (let x = 0; x + 8 <= W; x += 8) {
			let ma = 0, mb = 0;
			for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { ma += lum(a.data, x + i, y + j); mb += lum(b.data, x + i, y + j); }
			ma /= 64; mb /= 64;
			let va = 0, vb = 0, cov = 0;
			for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const p = lum(a.data, x + i, y + j) - ma; const q = lum(b.data, x + i, y + j) - mb; va += p * p; vb += q * q; cov += p * q; }
			va /= 63; vb /= 63; cov /= 63;
			sum += ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
			n++;
		}
	out[f] = { w: W, h: H, differingPixels: diff, maxChannelDiff: max, ssim: +(sum / n).toFixed(6), identical: diff === 0 };
}
writeFileSync("../identity-result.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
