/* r4a cue probe: synthetic rounds (vlib walker; cash and no-cash), per frame the cue deltas next to the state the
 * picture is drawn from. Checks: strike rises on the frame hitAtMs changes; cashout on the frame celebrateAtMs is set;
 * dot/power = eatCalls/pellets accepted; rope on the frame ropeDropAtMs is set; ropeLive on the first frame the rope is
 * drawn live; search/lunge/caught/withdraw on the frame the hunter's stage turns; step = one per walk cycle of h.t.
 * Counters never fall. node cueprobe.mjs <port> -> ../data/cueprobe.json */
import puppeteer from 'puppeteer-core';
import { readFileSync, writeFileSync } from 'node:fs';
const LIB = readFileSync(new URL('./vlib.js', import.meta.url), 'utf8');
const OUT = new URL('../data/cueprobe.json', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage(); await p.evaluateOnNewDocument(LIB); await p.setViewport({ width: 1600, height: 900 });
await p.goto(`http://127.0.0.1:${process.argv[2] || 5481}/boardxl.html`, { waitUntil: 'networkidle0' });
await p.waitForFunction('window.BOARD_XL_READY===true && window.SwoobahXLPlay.__artReady().all === true', { timeout: 90000 });
const res = await p.evaluate(async () => {
  const V = window.__V; V.install(); const P = window.SwoobahXLPlay, K = Object.keys(P.cues());
  const runs = [];
  for (const [seed, cash] of [[8, true], [23, true], [11, true], [2, false], [20, false]]) {
    window.__VCASH = cash; const rows = []; let prev = null, ps = null;
    const os = V.sample;
    V.sample = function (c) {
      os.call(V, c);
      const pl = P.__play(), h = pl.hunter, cu = P.cues(), now = K.map((k) => cu[k]), hud = P.hud();
      const s = { hit: pl.hitAtMs, cel: pl.celebrateAtMs, rd: pl.ropeDropAtMs, rl: !!(hud.ropeLive && pl.ropeCell), st: h ? h.stage : '', hh: h, cyc: h ? Math.floor(h.t / 62 / 8) : -1, eat: pl.eatCalls };
      if (prev) {
        const d = {}; K.forEach((k, i) => { if (now[i] !== prev[i]) d[k] = now[i] - prev[i]; });
        const ev = {};
        if (s.hit !== ps.hit && s.hit > -1e8) ev.strike = 1;
        if (s.cel !== ps.cel && s.cel > -1e8) ev.cashout = 1;
        if (s.rd !== ps.rd && s.rd !== undefined && s.rd !== null && s.rd > -1e8) ev.rope = 1;
        if (s.rl && !ps.rl) ev.ropeLive = 1;
        if ((s.st !== ps.st || s.hh !== ps.hh) && ['search', 'lunge', 'caught', 'withdraw'].includes(s.st)) ev[s.st] = 1;
        if (['approach', 'approach2', 'withdraw'].includes(s.st) && (s.st !== ps.st || s.hh !== ps.hh || s.cyc !== ps.cyc)) ev.step = 1;
        if (Object.keys(d).length || Object.keys(ev).length) rows.push({ f: V.rf, d, ev, st: s.st, eat: s.eat });
        if (K.some((k, i) => now[i] < prev[i])) rows.push({ f: V.rf, FELL: true });
      }
      prev = now; ps = s;
    };
    const r = await V.runSynthetic(seed, 16.667, 16000, 20);
    V.sample = os;
    let mism = 0; const tot = {}; for (const row of rows) { if (row.FELL) { mism++; continue; }
      for (const k of new Set([...Object.keys(row.d), ...Object.keys(row.ev)])) { if (['dot', 'power', 'commit'].includes(k)) { tot[k] = (tot[k] || 0) + (row.d[k] || 0); continue; }
        tot[k] = (tot[k] || 0) + (row.d[k] || 0); if ((row.d[k] || 0) !== (row.ev[k] || 0)) mism++; } }
    runs.push({ seed, cash, frames: r.frames, settled: r.settledAt, totals: tot, mismatches: mism, rows: rows.slice(0, 400) });
  }
  return runs;
});
writeFileSync(OUT, JSON.stringify(res));
for (const r of res) console.log(JSON.stringify({ seed: r.seed, cash: r.cash, frames: r.frames, settled: r.settled, totals: r.totals, mismatches: r.mismatches }));
await b.close();
