import { readFileSync } from "node:fs";
const pairs = [["framework/arcade.css", "framework/arcade.b1.css"], ["styles.css", "styles.b1.css"], ["ui-v2/v2.css", "ui-v2/v2.b1.css"], ["ui-s17/looks.css", "ui-s17/looks.b1.css"], ["ui-s17/look-n.css", "ui-s17/look-n.b1.css"]];
const strip = s => { let o = "", i = 0; while (i < s.length) { if (s[i] === "/" && s[i + 1] === "*") { const j = s.indexOf("*/", i + 2); i = j < 0 ? s.length : j + 2; } else o += s[i++]; } return o; };
const norm = s => s.replace(/[\r\n\t ]+/g, " ").replace(/ ?([{};:,]) ?/g, "$1").trim();
for (const [a, b] of pairs) {
  const A = norm(strip(readFileSync(a, "utf8"))), B = norm(strip(readFileSync(b, "utf8")));
  let d = 0; while (d < Math.min(A.length, B.length) && A[d] === B[d]) d++;
  console.log(a.padEnd(24), "norm source", A.length, "norm b1", B.length, A === B ? "IDENTICAL after comment strip + whitespace norm" : "DIFFER at " + d + " | src: " + A.slice(d - 20, d + 60) + " | b1: " + B.slice(d - 20, d + 60));
}
