import { readFileSync, existsSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
const files = ["framework/arcade.b1.css", "styles.b1.css", "ui-v2/v2.b1.css", "ui-s17/looks.b1.css", "ui-s17/look-n.b1.css", "ui-s17/look-c.css", "ui-s17/look-d.css"];
const Q = String.fromCharCode(39, 34);
const re = new RegExp("url[(][ ]*[" + Q + "]?([^" + Q + ")]+)[" + Q + "]?[ ]*[)]", "g");
let total = 0, missing = [], png = {};
for (const f of files) {
  const s = readFileSync(f, "utf8").split("/*").map((x, i) => i === 0 ? x : x.slice(x.indexOf("*/") + 2)).join(""); let m, n = 0; re.lastIndex = 0;
  while ((m = re.exec(s))) { const u = m[1]; if (/^(data:|#|https?:)/.test(u)) continue; total++; n++;
    if (/[.](png|jpg)$/i.test(u)) png[f] = (png[f] || 0) + 1;
    const p = normalize(join(dirname(f), u.split("?")[0])); if (!existsSync(p)) missing.push(f + " -> " + u); }
  console.log(f.padEnd(28), "file urls", n);
}
console.log("total", total, "MISSING:", missing.length, missing.slice(0, 12)); console.log("png/jpg url() per css:", JSON.stringify(png));
