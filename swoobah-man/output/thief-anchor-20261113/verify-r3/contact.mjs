/* verify-r3 - what W4 and W5 actually read, decomposed, on the unedited build.
 *   node contact.mjs PORT LABEL [QUERY]
 * The two gate states (W4: dot 137 script A, first L/R approach tick. W5: dot 233 script B, mid-hold)
 * are rendered four ways through the recorder (nothing in the build is edited):
 *   FULL, NOSHADOW (the fill of his ellipse swallowed), NOBODY (his sheet draws swallowed), BARE (both).
 * The gate instrument (__sheet and __contact, lifted verbatim out of _qa-warden-shadow.mjs) is then read
 * at the gate lift (H_LIFT, where the gate looks) and at the body lift (where the build drew his box).
 * The feet-to-shadow gap is also measured on pixels: lowest row the body changed against the rows the shadow changed. */
import { open } from "./lib.mjs";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const port = Number(process.argv[2]), label = process.argv[3], query = process.argv[4] || "";
const GATE = readFileSync(new URL("../../../_qa-warden-shadow.mjs", import.meta.url), "utf8");
const a = GATE.indexOf("    window.__sheet = async function"), b = GATE.indexOf("  /* ── W3");
const block = GATE.slice(a, GATE.lastIndexOf("  });", b));
if (a < 0 || b < 0 || block.indexOf("window.__contact = function") < 0) throw new Error("gate instrument block not found");
const src = await (await fetch("http://127.0.0.1:" + port + "/js/xlplay.js")).text();
const num = (n) => Number(src.match(new RegExp("var[ ]+" + n + "[ ]*=[ ]*(-?[0-9.]+)"))[1]);
const C = { H_LIFT: num("HUNTER_ART_LIFT_CELLS"), H_RAD: num("HUNTER_ART_RADIUS_CELLS") };
const { browser, page, errs } = await open(port, query);
const res = { label, port, query, C, states: {} };
mkdirSync("shots", { recursive: true });
try {
  await page.evaluate("(() => {\n" + block + "\n})()");
  for (const st of ["W4walk", "W5search"]) {
    const r = await page.evaluate(async (st, C) => {
      const P = window.SwoobahXLPlay, v = window.__v;
      P.__ghostsVisible(false);
      P.__resetWalker(); P.__placeAt(28, 23); P.repaint();
      if (st === "W4walk") {
        P.__forceBuster(true, 137, "A");
        const N = Math.round(P.HUNTER_APPROACH_MS / 16);
        let want = -1;
        for (let i = 0; i < N; i++) { P.update(16); const f = P.__hunterFacing(); if (want < 0 && (f === "L" || f === "R") && P.__hunter() && P.__hunter().stage === "approach") want = i; }
        P.__resetWalker(); P.__placeAt(28, 23); P.repaint();
        P.__forceBuster(true, 137, "A");
        const stop = want >= 0 ? want : Math.round(N / 2) - 1;
        for (let i = 0; i <= stop; i++) P.update(16);
      } else {
        P.__forceBuster(true, 233, "B");
        const w0 = P.__hunter();
        const legTicks = Math.ceil(w0.approachMs / 16) + 1, holdTicks = Math.max(1, Math.round(P.HUNTER_SEARCH_MS / 2 / 16));
        for (let i = 0; i < legTicks + holdTicks; i++) { P.update(16); const hh = P.__hunter(); if (hh && hh.stage === "search" && hh.t >= P.HUNTER_SEARCH_MS / 2) break; }
      }
      const h = P.__hunter(), face = P.__hunterFacing(), s = P.__cellPx(h.col, h.row), cl = P.__hunterClip();
      v.log = []; v.rec = true; P.repaint(); v.rec = false;
      const isSh = (e) => e.kind === "ellipse" && e.fs.indexOf("rgba(0, 0, 0") === 0 && Math.abs(e.x - h.x) < 0.6 * s && Math.abs(e.y - h.y) < 2.2 * s;
      const ell = v.log.filter(isSh).pop();
      const isBody = (r) => r.kind === "img" && r.sw === 128 && Math.abs(r.dx + r.dw / 2 - h.x) < 1.5 * s && Math.abs(r.dy - h.y) < 6 * s;
      const body = v.log.filter((r) => isBody(r) && r.sh === 128)[0];
      const bodyLift = -((body.dy + body.dh / 2) - h.y) / s;
      const sheetUrl = cl ? "assets/hunter-clips/" + cl.clip + "/walk_" + face + ".png" : "assets/hunter/walk_" + face + ".png";
      const sh = await window.__sheet(sheetUrl, cl ? 30 : 12, 128, 6);
      const x0 = Math.round(h.x - 4 * s), y0 = Math.round(h.y - 5 * s), w = Math.round(8 * s), hh = Math.round(8 * s);
      const out = { st, face, cell: [h.col, h.row], s, x: h.x, y: h.y, clip: cl ? cl.clip : null, frame: cl ? cl.frame : null,
                    ell: { y: ell.y, rx: ell.rx, ry: ell.ry }, bodyLift, sheet: sh, crop: [x0, y0, w, hh], v: {} };
      const modes = { FULL: null, NOSHADOW: (k, r) => k === "ellipse" && isSh(r), NOBODY: (k, r) => k === "img" && isBody(r),
                      BARE: (k, r) => (k === "ellipse" && isSh(r)) || (k === "img" && isBody(r)), FULL2: null };
      for (const m of Object.keys(modes)) {
        v.skip = modes[m]; P.repaint(); v.skip = null;
        out.v[m] = { gate: window.__contact(sh, h.x, h.y, s, C.H_LIFT, C.H_RAD),
                     body: window.__contact(sh, h.x, h.y, s, bodyLift, C.H_RAD),
                     px: v.grab(x0, y0, w, hh), png: v.shot(x0, y0, w, hh, 3) };
      }
      P.repaint();
      return out;
    }, st, C);
    /* pixel masks */
    const [x0, y0, w, hh] = r.crop;
    const D = (A, B, i) => Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]);
    const rows = (A, B, thr) => { const o = []; for (let j = 0; j < hh; j++) { let n = 0; for (let i = 0; i < w; i++) { const q = (j * w + i) * 4; if (Math.abs(x0 + i - r.x) < 1.3 * r.s && D(r.v.FULL.px, r.v.FULL2.px, q) === 0 && D(A, B, q) > thr) n++; } o.push(n); } return o; };
    const bodyRows = rows(r.v.FULL.px, r.v.NOBODY.px, 36), shRows = rows(r.v.NOBODY.px, r.v.BARE.px, 9), shVis = rows(r.v.FULL.px, r.v.NOSHADOW.px, 9);
    const last = (o, min) => { for (let j = o.length - 1; j >= 0; j--) if (o[j] >= min) return j; return -1; };
    const first = (o, min) => { for (let j = 0; j < o.length; j++) if (o[j] >= min) return j; return -1; };
    const bodyBottom = y0 + last(bodyRows, 2) + 1, shTop = y0 + first(shRows, 2), shBot = y0 + last(shRows, 2) + 1;
    const sum = (o) => o.reduce((p, q) => p + q, 0);
    r.pix = { bodyBottom, shTop, shBot, shCentre: (shTop + shBot) / 2,
              gapTopCells: (bodyBottom - shTop) / r.s, gapCentreCells: (bodyBottom - (shTop + shBot) / 2) / r.s,
              shadowPx: sum(shRows), shadowVisiblePx: sum(shVis) };
    for (const m of Object.keys(r.v)) {
      writeFileSync("shots/" + label + "-" + st + "-" + m + ".png", Buffer.from(r.v[m].png.split(",")[1], "base64"));
      delete r.v[m].png; delete r.v[m].px;
    }
    res.states[st] = r;
  }
  res.errs = errs;
} catch (e) { res.threw = String(e && e.stack || e); }
finally { await browser.close(); }
mkdirSync("contact", { recursive: true });
writeFileSync("contact/" + label + ".json", JSON.stringify(res, null, 1));
const pc = (c) => (c && c.band !== null ? (100 * c.darker).toFixed(1).padStart(6) + "% (band " + c.band.toFixed(1) + " beside " + c.side.toFixed(1) + " y " + c.baseY + ")" : "n/a");
console.log("== " + label + " port " + port + " " + query + (res.threw ? " THREW " + res.threw : ""));
for (const st of Object.keys(res.states)) {
  const r = res.states[st];
  console.log("-- " + st + " facing " + r.face + " cell [" + r.cell + "] s " + r.s.toFixed(2) + " clip " + r.clip + " f" + r.frame +
              " ; ellipse centre " + ((r.ell.y - r.y) / r.s).toFixed(3) + " cells below the logical point, body box centre " + r.bodyLift.toFixed(3) + " above");
  for (const m of Object.keys(r.v)) if (m !== "FULL2") console.log("   " + m.padEnd(9) + " gate probe " + pc(r.v[m].gate) + "   body probe " + pc(r.v[m].body));
  console.log("   pixels: body lowest row y " + r.pix.bodyBottom + ", shadow rows " + r.pix.shTop + ".." + r.pix.shBot + " ; feet minus shadow top " +
              r.pix.gapTopCells.toFixed(3) + " cells, feet minus shadow centre " + r.pix.gapCentreCells.toFixed(3) + " cells ; shadow " + r.pix.shadowPx +
              " px, of which visible beside the body " + r.pix.shadowVisiblePx + " px (pixels that change between two identical repaints are excluded)");
}
