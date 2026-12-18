/* verify-r2 races 2 (written by me): a zone that is ON SCREEN gets dropped by a LATER join, and a throw in the global steps after env-ready.
 * Variants (request delays via router; engine patched in a COPY by interception, worktree untouched):
 *  P0 : pool clash zone2 P05->P03 (zone1 owns P03), NO delay (all-at-once reference for the clash)
 *  P1 : same clash, zone1 manifest +6 s (zone2 joins first, goes on screen, then zone1 joins and zone2 is dropped by ownPools)
 *  T1 : zone2 manifest +6 s, planZones throws on its 2nd call only (the join of zone2 after ready): zone2 dropped, zone1 must stay
 *  T2 : zone2 manifest +6 s, planZones throws on every call from the 2nd (join AND the retry): all zones dropped after ready
 *  N0 : reference, zone2 404 (zone 1 only)
 * Output ../latejoin2.json. Per variant: final census (zones, notes, zone2 surfaces), page errors, console errors, frames at pins vs N0 (and vs the default board for T2). */
const fs = require("fs"), path = require("path"); const L = require("./vlib.cjs"), { cmpPage } = require("./cmplib.cjs");
const OUT = path.join(L.VV, process.env.OUTNAME || "latejoin2.json"); const PINS = [4200, 24382];
const SRC = fs.readFileSync(path.join(L.WT, "js/envworld.js"), "utf8");
const THR = SRC.replace("function planZones(okZ) {", "function planZones(okZ) { window.__pc = (window.__pc || 0) + 1; if (window.__thr === 1 && window.__pc === 2) throw new Error('inject-plan-2nd'); if (window.__thr === 2 && window.__pc >= 2) throw new Error('inject-plan-from-2nd');"); if (THR === SRC) throw new Error("patch not applied");
const z2 = JSON.parse(fs.readFileSync(path.join(L.WT, "assets/env-world/zone2/manifest.json"), "utf8"));
const clash = (() => { const s = JSON.stringify(z2).split('"P05"').join('"P03"'); return s; })();
const J = (b) => ({ body: b, type: "application/json" });
const VARS = {
  N0: { routes: { "assets/env-world/zone2/manifest.json": { status: 404, body: "nf", type: "text/plain" } }, delay: {} },
  P0: { routes: { "assets/env-world/zone2/manifest.json": J(clash) }, delay: {} },
  P1: { routes: { "assets/env-world/zone2/manifest.json": J(clash) }, delay: { "assets/env-world/zone1/manifest.json": 6000 } },
  T1: { engine: THR, thr: 1, delay: { "assets/env-world/zone2/manifest.json": 6000 } },
  T2: { engine: THR, thr: 2, delay: { "assets/env-world/zone2/manifest.json": 6000 } } };
const HOOK = (thr) => { window.__thr = thr; window.__pc = 0; window.__msgs = []; };
const STATE = () => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed, settled: c.settled, inflight: c.inflight, notes: c.notes, zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, failed: z.failed && String(z.failed).slice(0, 140), joinMs: z.joinMs, cacheBuilt: z.cacheBuilt })),
  z2surf: c.surfaces.filter((s) => /^zone2:/.test(s.id)).length, z1surf: c.surfaces.filter((s) => /^zone1:/.test(s.id)).length, totalMiB: c.totalMiB, pc: window.__pc, mode: window.__envMode ? window.__envMode() : null }; };
(async () => {
  let b; const out = { variants: {} };
  try {
    await L.startServer(); b = await L.launch(); const cmp = await cmpPage(b); const F = {};
    { const { page } = await L.open(b, "desktop", "", "v7", {}); await L.settle(page, "desktop"); F.D = []; for (const T of PINS) F.D.push(await L.pinShot(page, T)); await page.close(); }
    for (const vn of Object.keys(VARS)) {
      const V = VARS[vn], msgs = []; const router = async (u) => { for (const k of Object.keys(V.delay || {})) if (u.indexOf(k) === 0) await L.sleep(V.delay[k]); return null; };
      const { page, errs } = await L.open(b, "desktop", "?env=new", V.engine ? { engine: V.engine } : "v7", { routes: V.routes, router, noEnvWait: true, onNewDoc: "window.__thr=" + (V.thr || 0) + ";window.__pc=0;", preGoto: async (p) => { p.on("console", (m) => { if (m.type() === "error" || m.type() === "warn" || m.type() === "warning") msgs.push(m.type() + ": " + m.text().slice(0, 170)); }); } });
      await page.waitForFunction("window.SwoobahEnvWorld && (function(){var c=window.SwoobahEnvWorld.census();return c.settled===true||!!c.failed;})()", { timeout: 120000, polling: 250 });
      const st = await page.evaluate(STATE); await L.settle(page, "desktop"); const fr = []; for (const T of PINS) fr.push(await L.pinShot(page, T)); F[vn] = fr;
      const q = {}; for (const ref of ["N0", "P0", "D"]) if (F[ref] && ref !== vn) { q[ref] = []; for (let i = 0; i < PINS.length; i++) { const r = await cmp(F[ref][i], fr[i]); q[ref].push({ pin: PINS[i], diffPx: r.total, max: Math.max(r.box.max, r.reachRing.max, r.outside.max) }); } }
      const st2 = await page.evaluate(STATE);
      out.variants[vn] = { st, st2, msgs, pageErrs: errs.filter((e) => !/favicon|Failed to load resource/.test(e)).slice(0, 6), cmp: q };
      console.log(vn, "ready", st.ready, "settled", st.settled, "zones", st.zones.map((z) => z.id + ":" + z.ready + "@" + z.joinMs + (z.failed ? "(" + z.failed.slice(0, 60) + ")" : "")).join(" "), "z2surf", st.z2surf, "z1surf", st.z1surf, "pc", st.pc, "errs", out.variants[vn].pageErrs.length, "cmp", JSON.stringify(q).slice(0, 260));
      await page.close(); fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
    }
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
