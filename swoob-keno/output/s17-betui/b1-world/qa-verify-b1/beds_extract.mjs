import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const out = process.argv[2]; mkdirSync(out, { recursive: true });
for (const fmt of ["opus", "aac"]) {
  const src = readFileSync("../n3-world/tree/js/keno-audio-data-" + fmt + ".js", "utf8");
  const i = src.indexOf("= {\"meta\""); const obj = JSON.parse(src.slice(i + 2).replace(/;\s*$/, ""));
  for (const [id, v] of Object.entries(obj.beds)) {
    const b64 = typeof v === "string" ? v : (v.b64 || v.data || v.audio || ""); const buf = Buffer.from(b64, "base64");
    writeFileSync(out + "/n3-" + id + "." + (fmt === "opus" ? "opus" : "m4a"), buf); console.log(fmt, id, buf.length, Object.keys(typeof v === "string" ? {} : v).join(","));
  }
}
