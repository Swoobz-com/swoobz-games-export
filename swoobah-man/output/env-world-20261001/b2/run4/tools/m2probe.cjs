/* run4 M2 cause probe (maker). One-variable tests on an INSTRUMENTED COPY of the engine (served by interception; worktree untouched).
 * Instrument: window.__oq = { reset(), get(), builds } around oldQuads (envworld.js:1926-1937), plus a log of each build (time, length, hash).
 * Variants (desktop): A all-at-once; B zone2 manifest +6 s; N zone2 404; NR1 = N + oldQuads reset at live time (before settle); NR2 = N + reset after settle (pinned).
 * usage: node m2probe.cjs [engineFile]   (default: worktree js/envworld.js). Output ../m2probe<tag>.json */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs");
const ENG = process.argv[2] || path.join(L.WT, "js/envworld.js"); const TAG = process.argv[3] || "";
const SRC = fs.readFileSync(ENG, "utf8");
const A1 = "var oldQuads = null, lanternSprites = null, lanternFor = '';";
const A2 = "      oldQuads = [];\n";
if (SRC.indexOf(A1) < 0 || SRC.indexOf(A2) < 0) throw new Error("instrument anchors missing");
const INSTR = SRC.replace(A1, A1 + " root.__oq = { reset: function () { oldQuads = null; }, get: function () { return oldQuads; }, builds: [] };")
  .replace(A2, "      oldQuads = []; setTimeout(function () { var q = oldQuads || []; root.__oq.builds.push({ t: Math.round(performance.now()), n: q.length, s: JSON.stringify(q) }); }, 0);\n");
const OUT = path.join(L.VV, "m2probe" + TAG + ".json"); const PINS = [1500, 4200, 24382];
const Z2_404 = { "assets/env-world/zone2/manifest.json": { status: 404, type: "text/plain", body: "nf" } };
const VARS = { A: {}, B: { d: { "assets/env-world/zone2/manifest.json": 6000 } }, N: { r: Z2_404 }, NR1: { r: Z2_404, reset: "live" }, NR2: { r: Z2_404, reset: "pinned" } };
(async () => {
  let br; const out = { engine: ENG, variants: {}, pairs: {} };
  try {
    await L.startServer(); br = await L.launch(); const cmp = await L.comparator(br); const F = {};
    for (const vn of Object.keys(VARS)) {
      const V = VARS[vn]; const router = async (u) => { for (const k of Object.keys(V.d || {})) if (u.indexOf(k) === 0) await L.sleep(V.d[k]); return null; };
      const { page, errs } = await L.open(br, "desktop", "?env=new", { engine: INSTR }, { router, routes: V.r || {}, noEnvWait: true });
      await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return c.settled===true||!!c.failed;})()", { timeout: 120000, polling: 250 });
      if (V.reset === "live") { await L.sleep(1500); await page.evaluate(() => window.__oq.reset()); await L.sleep(600); }
      await L.settle(page, "desktop");
      if (V.reset === "pinned") { await page.evaluate(() => window.__oq.reset()); await L.sleep(600); }
      F[vn] = []; for (const T of PINS) F[vn].push(await L.pinShot(page, T));
      const info = await page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { zones: c.zones.map((z) => z.id + ":" + z.ready + "@" + z.joinMs), builds: window.__oq.builds, final: JSON.stringify(window.__oq.get() || []) }; });
      out.variants[vn] = { zones: info.zones, builds: info.builds.map((b) => ({ t: b.t, n: b.n, md5: L.md5(b.s) })), finalN: JSON.parse(info.final).length, finalMd5: L.md5(info.final), pageErrs: errs.filter((e) => !/favicon|Failed to load resource|404/.test(e)).slice(0, 4) };
      out.variants[vn]._final = info.final;
      console.log(vn, JSON.stringify(out.variants[vn].zones), "builds", JSON.stringify(out.variants[vn].builds), "final", out.variants[vn].finalN, out.variants[vn].finalMd5);
      await page.close(); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    }
    /* which quads differ between A and B final sets */
    const qa = JSON.parse(out.variants.A._final), qb = JSON.parse(out.variants.B._final), ka = new Set(qa.map(String)), kb = new Set(qb.map(String));
    out.quadsOnlyA = qa.filter((q) => !kb.has(String(q))); out.quadsOnlyB = qb.filter((q) => !ka.has(String(q)));
    for (const k of Object.keys(out.variants)) delete out.variants[k]._final;
    for (const [a, b] of [["A", "B"], ["N", "NR1"], ["N", "NR2"], ["N", "A"]]) for (let i = 0; i < PINS.length; i++) {
      const r = await cmp.cmp(F[a][i], F[b][i]); out.pairs[a + "_vs_" + b + "@" + PINS[i]] = r; console.log(a + "_vs_" + b + "@" + PINS[i], JSON.stringify(r));
    }
    console.log("quadsOnlyA", JSON.stringify(out.quadsOnlyA).slice(0, 300), "quadsOnlyB", JSON.stringify(out.quadsOnlyB).slice(0, 300));
    fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
  } finally { if (br) await br.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
