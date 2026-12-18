// Independent integrity check of the shipped keno tree after the phase-6 pay-sheet edit.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const PLAT = "C:/Users/Erstr/swoobz-keno/app/platform";
const KENO = path.join(PLAT, "public/originals/keno");
const man = JSON.parse(fs.readFileSync(path.join(KENO, "source-manifest.json"), "utf8"));
const out = [];

const sha256 = (b) => createHash("sha256").update(b).digest("hex");
const sha384 = (b) => "sha384-" + createHash("sha384").update(b).digest("base64");

out.push("== manifest files{} sha256 vs the bytes on disk ==");
let bad = 0,
  n = 0,
  missing = 0;
for (const [rel, want] of Object.entries(man.files)) {
  const p = path.join(KENO, rel);
  if (!fs.existsSync(p)) {
    missing++;
    out.push(`  MISSING ${rel}`);
    continue;
  }
  n++;
  const got = sha256(fs.readFileSync(p));
  if (got !== want) {
    bad++;
    out.push(`  HASH MISMATCH ${rel}\n    manifest ${want}\n    on disk  ${got}`);
  }
}
out.push(`  checked ${n}, mismatches ${bad}, missing ${missing}`);

out.push("");
out.push("== the SRI sha384 the document pins for pay-disclosure.js vs the bytes ==");
const docTs = fs.readFileSync(path.join(PLAT, "components/casino/keno/keno-document.ts"), "utf8");
const payBytes = fs.readFileSync(path.join(KENO, "js/pay-disclosure.js"));
const wantSri = sha384(payBytes);
const inDoc = /"\/originals\/keno\/js\/pay-disclosure\.js":"(sha384-[^"]+)"/.exec(docTs);
out.push(`  computed from bytes : ${wantSri}`);
out.push(`  pinned in document  : ${inDoc ? inDoc[1] : "NOT FOUND"}`);
out.push(`  ${inDoc && inDoc[1] === wantSri ? "MATCH" : "MISMATCH -- SRI would block the module"}`);

out.push("");
out.push("== documentSha256 in the manifest vs the KENO_DOCUMENT string ==");
// extract the single-quoted template the module exports
const m = /export const KENO_DOCUMENT\s*=\s*\n?\s*'([\s\S]*?)';\n/.exec(docTs);
if (!m) out.push("  could not extract KENO_DOCUMENT");
else {
  // unescape the JS single-quoted literal exactly as the engine would
  // biome-ignore lint: deliberate eval of our own extracted literal
  const html = Function(`"use strict";return '${m[1]}'`)();
  const got = sha256(Buffer.from(html, "utf8"));
  out.push(`  computed ${got}`);
  out.push(`  manifest ${man.documentSha256}`);
  out.push(`  ${got === man.documentSha256 ? "MATCH" : "MISMATCH"}`);
  // how many SRI hashes does the doc carry
  out.push(`  SRI hashes in document: ${(html.match(/sha384-/g) ?? []).length}`);
}

out.push("");
out.push("== every sha384 in the document resolves to a file whose bytes match ==");
let sriBad = 0,
  sriN = 0;
for (const mm of docTs.matchAll(/"(\/originals\/keno\/[^"]+)":"(sha384-[^"]+)"/g)) {
  const rel = mm[1].replace("/originals/keno/", "");
  const p = path.join(KENO, rel);
  if (!fs.existsSync(p)) {
    out.push(`  importmap target missing: ${rel}`);
    sriBad++;
    continue;
  }
  sriN++;
  if (sha384(fs.readFileSync(p)) !== mm[2]) {
    out.push(`  IMPORTMAP SRI MISMATCH ${rel}`);
    sriBad++;
  }
}
for (const mm of docTs.matchAll(/(?:src|href)=\\?"(\/originals\/keno\/[^"\\]+)\\?" integrity=\\?"(sha384-[^"\\]+)/g)) {
  const rel = mm[1].replace("/originals/keno/", "");
  const p = path.join(KENO, rel);
  if (!fs.existsSync(p)) {
    out.push(`  tag target missing: ${rel}`);
    sriBad++;
    continue;
  }
  sriN++;
  if (sha384(fs.readFileSync(p)) !== mm[2]) {
    out.push(`  TAG SRI MISMATCH ${rel}`);
    sriBad++;
  }
}
out.push(`  checked ${sriN} SRI pins, problems ${sriBad}`);

out.push("");
out.push(`RESULT: ${bad + missing + sriBad === 0 && inDoc && inDoc[1] === wantSri ? "integrity clean" : "PROBLEMS ABOVE"}`);
console.log(out.join("\n"));
