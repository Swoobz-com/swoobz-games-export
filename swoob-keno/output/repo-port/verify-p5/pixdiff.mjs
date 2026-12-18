// node pixdiff.mjs <pngA> <pngB> ... pairs via tags: node pixdiff.mjs <dir> <tagA> <tagB> <suffix-regex>
import { readdirSync } from "node:fs";
import { createRequire } from "node:module";
const sharp = createRequire("C:/Users/Erstr/swoobz-keno/package.json")("C:/Users/Erstr/swoobz-keno/node_modules/.pnpm/sharp@0.35.5_@types+node@24.12.4/node_modules/sharp");
const [dir, tagA, tagB, re = "."] = process.argv.slice(2);
const rx = new RegExp(re);
for (const f of readdirSync(dir).filter((x) => x.startsWith(tagA + "-") && x.endsWith(".png") && rx.test(x))) {
  const g = tagB + f.slice(tagA.length);
  let a, b;
  try { a = await sharp(`${dir}/${f}`).raw().toBuffer({ resolveWithObject: true }); b = await sharp(`${dir}/${g}`).raw().toBuffer({ resolveWithObject: true }); } catch (e) { console.log(f, "MISSING pair", g); continue; }
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) { console.log(f, "SIZE DIFFERS", a.info.width, a.info.height, b.info.width, b.info.height); continue; }
  const ch = a.info.channels; let diff = 0, max = 0, minY = 1e9, maxY = -1;
  for (let i = 0; i < a.data.length; i += ch) { let d = 0; for (let c = 0; c < ch; c++) d = Math.max(d, Math.abs(a.data[i + c] - b.data[i + c])); if (d > 0) { diff++; const y = Math.floor(i / ch / a.info.width); if (y < minY) minY = y; if (y > maxY) maxY = y; } if (d > max) max = d; }
  const pct = (100 * diff / (a.data.length / ch)).toFixed(3);
  console.log(`${f} vs ${g}: differingPixels=${diff} (${pct}%) maxChannelDiff=${max}${diff ? ` rowsY=${minY}..${maxY} (device px)` : ""} ${diff === 0 ? "IDENTICAL" : ""}`);
}
