import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
const [A, B] = process.argv.slice(2);
const walk = (d, base = d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name), base) : [path.relative(base, path.join(d, e.name)).replaceAll("\\", "/")]);
const h = (f) => createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const a = new Set(walk(A)), b = new Set(walk(B));
let diff = 0;
for (const f of a) { if (!b.has(f)) { console.log("only in A:", f); diff++; } else if (h(path.join(A, f)) !== h(path.join(B, f))) { console.log("DIFFERS:", f); diff++; } }
for (const f of b) if (!a.has(f)) { console.log("only in B:", f); diff++; }
console.log("files A", a.size, "B", b.size, "differences", diff);
