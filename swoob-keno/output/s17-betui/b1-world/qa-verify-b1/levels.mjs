import { readFileSync } from "node:fs";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
import { join } from "node:path";
const r = JSON.parse(readFileSync(process.argv[2], "utf8")); const tree = process.argv[3];
const TEXT = /[.](js|mjs|css|html?|json|svg|atlas|txt)$/i;
const first = r.urls.filter(u => u.p === "first" && u.st === 200);
const seen = new Set(); const files = first.filter(u => { const k = u.u; if (seen.has(k)) return false; seen.add(k); return true; });
const tot = { raw: 0, binary: 0, g1: 0, g4: 0, g6: 0, g9: 0, b5: 0, b11: 0 }; let ka = { g1: 0, g6: 0, b11: 0 };
for (const f of files) {
  const p = f.u === "/" ? "/index.html" : f.u.split("?")[0]; let buf; try { buf = readFileSync(join(tree, decodeURIComponent(p))); } catch { continue; }
  if (TEXT.test(p)) { const a = [1, 4, 6, 9].map(l => gzipSync(buf, { level: l }).length); const b = [5, 11].map(q => brotliCompressSync(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: q } }).length);
    tot.raw += buf.length; tot.g1 += a[0]; tot.g4 += a[1]; tot.g6 += a[2]; tot.g9 += a[3]; tot.b5 += b[0]; tot.b11 += b[1]; if (/keno-audio/.test(p)) { ka.g1 += a[0]; ka.g6 += a[2]; ka.b11 += b[1]; } }
  else { tot.binary += buf.length; }
}
console.log("files", files.length, "binary (png/webp/font, served raw)", tot.binary, "text raw", tot.raw);
for (const k of ["g1", "g4", "g6", "g9", "b5", "b11"]) console.log(k, "total first load", tot[k] + tot.binary, " non-audio-js", tot[k] + tot.binary - (ka[k] || (k === "g4" ? 0 : 0)));
console.log("keno-audio.js gz1/gz6/br11:", ka.g1, ka.g6, ka.b11);
