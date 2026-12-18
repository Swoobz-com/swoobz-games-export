import fs from "node:fs";
import { createRequire } from "node:module";
const sharp = createRequire("C:/Users/Erstr/swoobz-keno/node_modules/.pnpm/sharp@0.35.5_@types+node@24.12.4/node_modules/sharp/package.json")("sharp");
const P = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/repo-port/verify-p7e";
const raw = async (f) => { const { data, info } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, info }; };
const diff = (a, b) => { const { width, height } = a.info; const cx = width / 2, cy = height / 2, R = Math.min(width, height) * 0.4; let s = 0, n = 0, o = 0; for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) { if (Math.hypot(x - cx, y - cy) > R) continue; const i = (y * width + x) * 3; const d = (Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2])) / 3; s += d; n++; if (d > 40) o++; } return [+(s / n).toFixed(2), +(100 * o / n).toFixed(2)]; };
const REAL = [["390x844", "instant", "after-auto", 0], ["390x844", "instant", "after-stop", 144], ["390x844", "normal", "after-auto", 252], ["390x844", "normal", "after-stop", 288], ["390x844", "turbo", "after-auto", 108], ["390x844", "turbo", "after-stop", 252], ["360x664", "instant", "after-auto", 180], ["360x664", "instant", "after-stop", 108], ["360x664", "normal", "after-auto", 36], ["360x664", "normal", "after-stop", 216], ["360x664", "turbo", "after-auto", 72], ["360x664", "turbo", "after-stop", 324]];
const out = [];
for (const [sz, sp, what, ang] of REAL) {
	const real = await raw(`${P}/t8-p7e-${sp}-${sz}-rest-${what}.png`);
	const r0 = await raw(`${P}/px-${sz}-rot0.png`); const ra = await raw(`${P}/px-${sz}-rot${ang}.png`);
	const line = { sz, sp, what, restAngle: ang, realVsRot0: diff(real, r0), realVsEmulatedSameAngle: diff(real, ra) };
	out.push(line); console.log(JSON.stringify(line));
}
fs.writeFileSync(`${P}/px-real-vs-emulated.json`, JSON.stringify(out, null, 1));
