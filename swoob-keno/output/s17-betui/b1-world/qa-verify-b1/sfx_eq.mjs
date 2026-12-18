// SFX byte identity: n3 pack (base64 in js) vs audio-b1/sfx/*.wav, and FILES table sha256/bytes vs the files on disk
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const src = readFileSync("../n3-world/tree/js/keno-audio-data-opus.js", "utf8");
const i = src.indexOf("= {\"meta\""); const obj = JSON.parse(src.slice(i + 2).replace(/;\s*$/, ""));
console.log("pack keys", Object.keys(obj), "sfx keys", Object.keys(obj.sfx || {}).length, "beds", Object.keys(obj.beds || {}));
const sha = b => createHash("sha256").update(b).digest("hex");
let same = 0, diff = [];
for (const [id, v] of Object.entries(obj.sfx || {})) {
  const raw = Buffer.from(typeof v === "string" ? v : v.b64 || v.data || "", "base64");
  let f; try { f = readFileSync("tree/audio-b1/sfx/" + id + ".wav"); } catch { diff.push(id + " (no wav)"); continue; }
  (sha(raw) === sha(f) ? same++ : diff.push(id + " n3=" + raw.length + " b1=" + f.length));
}
console.log("SFX wav byte-identical to n3 pack:", same, "different/missing:", diff);
const js = readFileSync("tree/js/keno-audio.js", "utf8"); const m = js.match(/var FILES = (\{.*\});/); const FILES = JSON.parse(m[1]);
let bad = [];
const chk = (rel, bytes, h) => { const f = readFileSync("tree/audio-b1/" + rel); if (f.length !== bytes || sha(f) !== h) bad.push(rel); };
for (const v of Object.values(FILES.sfx)) chk(v.file, v.bytes, v.sha256);
for (const [id, v] of Object.entries(FILES.beds || {})) for (const [fmt, e] of Object.entries(v)) if (e && e.file) chk(e.file, e.bytes, e.sha256);
console.log("FILES table: sfx", Object.keys(FILES.sfx).length, "beds", Object.keys(FILES.beds || {}).join(","), "| bytes/sha256 mismatches on disk:", bad);
console.log(JSON.stringify(FILES.beds).slice(0, 400));
