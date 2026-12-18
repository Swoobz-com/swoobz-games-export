/* S46 r5 - the H2b must-fail mutant (scratch copies only).
 *   node mut-r5.mjs <base xlplay.js> vanish <out file>
 * vanish: from the instant the blow lands (play.hitAtMs set, clock >= it) drawPlayer leaves right
 * after the spotlight and contact shadow: no sheet or clip, no lava bounce, no hit flash. Nothing
 * resets hitAtMs inside a round, so the thief stays gone through H2b's sample moment. */
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const [base, kind, outFile] = process.argv.slice(2);
let s = readFileSync(base, "utf8");
const NL = s.indexOf("\r\n") >= 0 ? "\r\n" : "\n";
const rep = (from, to) => {
  from = from.split("\n").join(NL); to = to.split("\n").join(NL);
  const k = s.split(from).length - 1;
  if (k !== 1) throw new Error(kind + ": anchor landed " + k + " times: " + JSON.stringify(from.slice(0, 90)));
  s = s.split(from).join(to);
};
if (kind === "vanish") {
  rep("    var sheet = art.player[playerFacing()], cl = playerClip();\n",
      "    var sheet = art.player[playerFacing()], cl = playerClip();\n    if (play.hitAtMs > -1e8 && play.clockMs >= play.hitAtMs) { ctx.restore(); return; }\n");
} else throw new Error("unknown kind " + kind);
writeFileSync(outFile, s);
console.log(kind + " <- " + createHash("md5").update(readFileSync(base)).digest("hex") + " -> " + createHash("md5").update(readFileSync(outFile)).digest("hex"));
