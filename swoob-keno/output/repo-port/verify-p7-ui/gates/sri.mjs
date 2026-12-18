import fs from "node:fs"; import crypto from "node:crypto";
process.chdir("C:/Users/Erstr/swoobz-keno/app/platform");
const doc = fs.readFileSync("components/casino/keno/keno-document.ts", "utf8");
const pins = [...doc.matchAll(/"(\/originals\/keno\/[^"]+)":"(sha384-[^"]+)"/g)];
let bad = 0, n = 0;
const sri = (p) => "sha384-" + crypto.createHash("sha384").update(fs.readFileSync(p)).digest("base64");
for (const m of pins) { n++; if (sri("public" + m[1]) !== m[2]) { bad++; console.log("MISMATCH", m[1]); } }
console.log("importmap pins", pins.length, "mismatch", bad);
console.log("console.js pinned:", pins.some((m) => m[1].endsWith("js/keno-console.js")));
const css = [...doc.matchAll(/<link[^>]*>/g)].map((m) => m[0]);
console.log("link tags:", css.length, css.filter((t) => /keno-console/.test(t)).join(" ").slice(0, 300));
console.log("any integrity on links:", css.filter((t) => /integrity/.test(t)).length);
for (const t of css) { const h = /href="([^"]+)"/.exec(t)?.[1]; const i = /integrity="([^"]+)"/.exec(t)?.[1]; let st = "NO-INTEGRITY"; if (i && h) st = sri("public" + h) === i ? "ok" : "MISMATCH"; console.log(st, h || t.slice(0, 80)); }
