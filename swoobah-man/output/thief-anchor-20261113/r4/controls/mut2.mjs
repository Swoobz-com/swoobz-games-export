/* verify-r3 - second set of hard mutants (scratch copies only).
 *   node mut2.mjs <base xlplay.js> <kind> <out file> */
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
if (kind === "nothief") {
  /* the thief's sprite is never drawn: not the sheet or clip, not the lava bounce, not the hit flash.
   * His shadow, his spotlight, the ghosts and everything else are untouched. */
  rep("    ctx.drawImage(sheet, sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,\n                  x - r, y - lift - r, 2 * r, 2 * r);\n",
      "    if (0) ctx.drawImage(sheet, sx, sy, PLAYER_ART_BOX, PLAYER_ART_BOX,\n                  x - r, y - lift - r, 2 * r, 2 * r);\n");
  rep("    if (!cl) {\n      drawLavaBounce(ctx, art.playerWarm[playerFacing()]", "    if (0) {\n      drawLavaBounce(ctx, art.playerWarm[playerFacing()]");
  rep("    if (al.hitFlash > 0) {\n      var hot = cl ?", "    if (0) {\n      var hot = cl ?");
} else if (kind === "realleak") {
  /* the REAL Buster carries the faint chest smudge (alpha 0.04); the fake is clean. A pure picture
   * leak of the seal on the body, placed so the 1c probe (which summons a fake) never sees it. */
  rep("      __sealedFake: !!evt.fake,", "      __sealedFake: !!evt.fake, __tint: evt.fake ? 0 : 1,");
  rep("      drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]));",
      "      drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]), play.hunter.__tint || 0);");
  rep("  function drawHunter(ctx, x, y, s) {\n", "  function drawHunter(ctx, x, y, s, tint) {\n");
  rep("    ctx.restore();\n    ctx.restore();\n  }\n\n  /** R5: how far into the loom",
      "    if (tint) { ctx.globalAlpha = 0.04; ctx.fillStyle = \"#000\"; ctx.fillRect(x - 0.25 * ra, y - lift - 0.30 * ra, 0.5 * ra, 0.30 * ra); }\n" +
      "    ctx.restore();\n    ctx.restore();\n  }\n\n  /** R5: how far into the loom");
} else throw new Error("unknown kind " + kind);
writeFileSync(outFile, s);
console.log(kind + " <- " + createHash("md5").update(readFileSync(base)).digest("hex") + " -> " + createHash("md5").update(readFileSync(outFile)).digest("hex"));
