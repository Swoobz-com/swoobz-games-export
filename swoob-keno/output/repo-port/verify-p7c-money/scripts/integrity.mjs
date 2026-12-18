import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
const W = "C:/Users/Erstr/swoobz-keno/app/platform";
const OUT = `${W}/public/originals/keno`;
const DOC = `${W}/components/casino/keno/keno-document.ts`;
const S = path.dirname(new URL(import.meta.url).pathname.slice(1));
const RB = `${S}/rebuild/keno`;
const RBDOC = `${S}/rebuild/keno-document.ts`;
const SRC = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const h = (alg, b, enc = "hex") => createHash(alg).update(b).digest(enc);
const walk = (d, b = "") => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => { const r = b ? `${b}/${e.name}` : e.name; return e.isDirectory() ? walk(`${d}/${e.name}`, r) : [r]; });
const res = {};
// 1 rebuild identical
const a = walk(OUT).sort(), b = walk(RB).sort();
res.committedFiles = a.length; res.rebuiltFiles = b.length;
res.onlyCommitted = a.filter((x) => !b.includes(x)); res.onlyRebuilt = b.filter((x) => !a.includes(x));
res.differing = a.filter((x) => b.includes(x) && !fs.readFileSync(`${OUT}/${x}`).equals(fs.readFileSync(`${RB}/${x}`)));
res.docIdentical = fs.readFileSync(DOC).equals(fs.readFileSync(RBDOC));
// 2 frozen md5
const { FROZEN_MD5 } = await import(`file:///${W}/lib/casino/keno/build-presentation.mjs`);
res.frozen = Object.fromEntries(Object.entries(FROZEN_MD5).map(([f, want]) => [f, { want, got: h("md5", fs.readFileSync(`${SRC}/${f}`)), ok: h("md5", fs.readFileSync(`${SRC}/${f}`)) === want }]));
res.shippedMathMd5 = h("md5", fs.readFileSync(`${OUT}/js/math.js`));
// 3 manifest sha256
const man = JSON.parse(fs.readFileSync(`${OUT}/source-manifest.json`, "utf8"));
res.manifestFrozen = man.frozenMd5;
res.manifestBad = Object.entries(man.files).filter(([f, sha]) => !fs.existsSync(`${OUT}/${f}`) || h("sha256", fs.readFileSync(`${OUT}/${f}`)) !== sha).map(([f]) => f);
res.manifestUnlisted = a.filter((f) => !(f in man.files) && f !== "source-manifest.json");
res.manifestEdits = man.edits?.length ?? Object.keys(man).join(",");
// 4 SRI pins
const doc = fs.readFileSync(DOC, "utf8");
const pins = new Map();
for (const m of doc.matchAll(/"\/originals\/keno\/([^"]+)":"(sha384-[^"]+)"/g)) pins.set(m[1], m[2]);
for (const m of doc.matchAll(/(?:src|href)="\/originals\/keno\/([^"]+)" integrity="(sha384-[^"]+)"/g)) { if (pins.has(m[1]) && pins.get(m[1]) !== m[2]) res.pinConflict = m[1]; pins.set(m[1], m[2]); }
res.pins = pins.size;
res.pinBad = [...pins].filter(([f, p]) => `sha384-${h("sha384", fs.readFileSync(`${OUT}/${f}`), "base64")}` !== p).map(([f]) => f);
// every js/css shipped file pinned?
res.unpinnedCode = a.filter((f) => /\.(js|css)$/.test(f) && !pins.has(f));
console.log(JSON.stringify(res, null, 1));
