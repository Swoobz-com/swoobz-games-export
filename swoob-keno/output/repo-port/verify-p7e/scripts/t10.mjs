// Task 10: scratch rebuild vs committed; SRI pins vs the shipped files; math.js md5; manifest hashes
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
const WT = "C:/Users/Erstr/swoobz-keno/app/platform";
const S = "C:/Users/Erstr/AppData/Local/Temp/claude/a69e7365727ef6d6/4c455da7-964b-480d-a1df-2b4243622478/scratchpad/verify-7e";
const SRC = "C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoob-keno/output/s17-betui/b1-world/tree";
const OUTD = `${S}/rebuild/keno`, DOC = `${S}/rebuild/keno-document.ts`;
fs.rmSync(`${S}/rebuild`, { recursive: true, force: true }); fs.mkdirSync(`${S}/rebuild`, { recursive: true });
const r = spawnSync(process.execPath, [`${WT}/lib/casino/keno/build-presentation.mjs`], { cwd: WT, encoding: "utf8", env: { ...process.env, SOURCE_DIR: SRC, KENO_BUILD_OUT: OUTD, KENO_DOC_OUT: DOC } });
console.log("rebuild exit", r.status, (r.stdout || "").trim().split("\n").slice(-2).join(" | "), (r.stderr || "").slice(0, 200));
const walk = (d, b = "") => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name), b ? `${b}/${e.name}` : e.name) : [b ? `${b}/${e.name}` : e.name]));
const h = (f, a = "sha256") => crypto.createHash(a).update(fs.readFileSync(f)).digest("hex");
const A = walk(OUTD).sort(), B = walk(`${WT}/public/originals/keno`).sort();
const onlyA = A.filter((x) => !B.includes(x)), onlyB = B.filter((x) => !A.includes(x));
const diff = A.filter((x) => B.includes(x) && h(`${OUTD}/${x}`) !== h(`${WT}/public/originals/keno/${x}`));
console.log("files rebuilt", A.length, "committed", B.length, "only-in-rebuild", onlyA, "only-in-committed", onlyB, "byte-different", diff);
const docSame = fs.readFileSync(DOC).equals(fs.readFileSync(`${WT}/components/casino/keno/keno-document.ts`));
console.log("keno-document.ts identical:", docSame);
// SRI pins: every integrity attribute / importmap entry vs sha384 of the shipped file
const docSrc = fs.readFileSync(`${WT}/components/casino/keno/keno-document.ts`, "utf8");
const body = eval(docSrc.slice(docSrc.indexOf("export const KENO_DOCUMENT =") + "export const KENO_DOCUMENT =".length, docSrc.indexOf(";\n\n/** The Fair Check lead")));
const pins = [];
const im = /<script type="importmap">(\{.*?\})<\/script>/s.exec(body);
for (const [u, v] of Object.entries(JSON.parse(im[1]).integrity)) pins.push([u, v]);
for (const m of body.matchAll(/(?:href|src)="(\/originals\/keno\/[^"]+)"[^>]*integrity="(sha384-[^"]+)"/g)) pins.push([m[1], m[2]]);
let bad = 0;
for (const [u, v] of pins) { const f = `${WT}/public${u}`; if (!fs.existsSync(f)) { console.log("MISSING", u); bad++; continue; } const got = "sha384-" + h(f, "sha384") ? "sha384-" + crypto.createHash("sha384").update(fs.readFileSync(f)).digest("base64") : ""; if (got !== v) { bad++; console.log("SRI MISMATCH", u, v, got); } }
console.log("SRI pins checked", pins.length, "mismatches", bad);
// manifest
const man = JSON.parse(fs.readFileSync(`${WT}/public/originals/keno/source-manifest.json`, "utf8"));
let mbad = 0; for (const [rel, sha] of Object.entries(man.files)) { const f = `${WT}/public/originals/keno/${rel}`; if (!fs.existsSync(f) || h(f) !== sha) { mbad++; console.log("manifest mismatch", rel); } }
console.log("manifest files", Object.keys(man.files).length, "mismatch", mbad, "documentSha256 ok:", crypto.createHash("sha256").update(body).digest("hex") === man.documentSha256);
console.log("math.js md5 (shipped):", crypto.createHash("md5").update(fs.readFileSync(`${WT}/public/originals/keno/js/math.js`)).digest("hex"), "frozen source math.js md5:", crypto.createHash("md5").update(fs.readFileSync(`${SRC}/js/math.js`)).digest("hex"), "manifest frozenMd5 math:", man.frozenMd5["js/math.js"]);
for (const v of ["prev", "base"]) for (const f of ["game.js", "round-host.js", "math.js", "keno-console.js"]) console.log(f, "shipped sha256 equals", v, ":", h(`${WT}/public/originals/keno/js/${f}`) === h(`${S}/${v}/app/platform/public/originals/keno/js/${f}`));
console.log("rebuilt keno-console.js md5/size", h(`${OUTD}/js/keno-console.js`, "md5"), fs.statSync(`${OUTD}/js/keno-console.js`).size);
