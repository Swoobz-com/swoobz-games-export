/* verify-r3 - hard mutants of js/xlplay.js for the verifier's own must-fail controls.
 *   node mut.mjs <base xlplay.js> <kind> <out file>
 * Every edit must land exactly once, or the run stops. Scratch copies only. */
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
const SHADOW_A = "    ctx.fillStyle = PLAYER_SHADOW_FILL;\n    ctx.beginPath();\n    ctx.ellipse(x, y,\n                PLAYER_SHADOW_RX_CELLS * s * shrink * 1.2";
const SHADOW_B = "    ctx.fillStyle = PLAYER_SHADOW_FILL;\n    ctx.beginPath();\n    ctx.ellipse(x, y + hdrop * s,\n                PLAYER_SHADOW_RX_CELLS * s * shrink * 1.2";
const SH = s.indexOf(SHADOW_A.split("\n").join(NL)) >= 0 ? SHADOW_A : SHADOW_B;
if (kind === "noshadow") {
  /* the contact shadow of the warden is filled fully transparent: the body is untouched */
  rep(SH, SH.replace("ctx.fillStyle = PLAYER_SHADOW_FILL;", "ctx.fillStyle = \"rgba(0,0,0,0)\";"));
} else if (kind === "nobody") {
  /* the shadow is drawn, then drawHunter leaves before any sheet, clip, loom, bounce or glow */
  rep("    var hv = hunterAlive(play.hunter);\n    var cl = hunterClip(play.hunter);\n",
      "    if (1) { ctx.restore(); return; }\n    var hv = hunterAlive(play.hunter);\n    var cl = hunterClip(play.hunter);\n");
} else if (kind === "nowarden") {
  /* nothing of the warden is drawn at all */
  rep("    var ra = HUNTER_ART_RADIUS_CELLS * s;\n", "    if (1) { ctx.restore(); return; }\n    var ra = HUNTER_ART_RADIUS_CELLS * s;\n");
} else if (kind === "chestleak") {
  /* a FAKE Buster carries a faint dark smudge on its chest (alpha 0.04, 0.5 x 0.3 box radii, the
   * box centre and up). Same square, same speed, same HUD: a pure picture leak of the seal, on the body. */
  rep("      __sealedFake: !!evt.fake,", "      __sealedFake: !!evt.fake, __tint: evt.fake ? 1 : 0,");
  rep("      drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]));",
      "      drawHunter(ctx, hp[0], hp[1], cellPx(hg.a[0], hg.a[1]), play.hunter.__tint || 0);");
  rep("  function drawHunter(ctx, x, y, s) {\n", "  function drawHunter(ctx, x, y, s, tint) {\n");
  rep("    ctx.restore();\n    ctx.restore();\n  }\n\n  /** R5: how far into the loom",
      "    if (tint) { ctx.globalAlpha = 0.04; ctx.fillStyle = \"#000\"; ctx.fillRect(x - 0.25 * ra, y - lift - 0.30 * ra, 0.5 * ra, 0.30 * ra); }\n" +
      "    ctx.restore();\n    ctx.restore();\n  }\n\n  /** R5: how far into the loom");
} else throw new Error("unknown kind " + kind);
writeFileSync(outFile, s);
console.log(kind + " <- " + createHash("md5").update(readFileSync(base)).digest("hex") + " -> " + createHash("md5").update(readFileSync(outFile)).digest("hex"));
