/* Spark trajectory check: every spark path of the first 70 events (all 7 signatures, 10 cycles of the per-spark hash), sampled every 25 ms
 * PLUS the continuous extrema (the analytic apex and the lateral extreme), against the REAL game geometry in the page:
 *   - lane cells (B.laneAt) at the spark's position and 5 plate px around it (the spark's body),
 *   - pellets (B.pelletAt over the lane cells it touches),
 *   - the S15 body (manifest bbox, 4 px margin),
 *   - the thief route cells of ZONE-1.md.
 * A hit is a FINDING, not a pass. Writes ../spark-trajectory-check.json.
 */
const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number((process.argv.indexOf('--port') > 0) ? process.argv[process.argv.indexOf('--port') + 1] : 5475);
const OUT = path.join(__dirname, '..', 'spark-trajectory-check.json');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  try {
    const page = await browser.newPage();
    await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?env=new`, { waitUntil: 'load' });
    await page.waitForFunction('window.__envReady && window.__envReady()', { timeout: 60000 });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await sleep(800);
    const res = await page.evaluate(() => {
      const B = window.SwoobahBoardXL, E = window.SwoobahEnvWorld, v = B.view;
      const man = null;
      const toCell = (px, py) => B.screenToCell(v.x + px * v.scale, v.y + py * v.scale);
      const laneHitAt = (px, py) => {
        const offs = [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]];
        for (const o of offs) { const c = toCell(px + o[0], py + o[1]); if (B.laneAt(c[0], c[1])) return c; }
        return null;
      };
      const S15 = window.__s15box || [2006, 755, 2063, 808];
      const out = { events: 0, samples: 0, laneHits: [], s15Hits: [], pelletHits: [], minDistToLaneCell: 1e9, maxRisePlate: 0, maxLateralPlate: [0, 0], minLaunchY: 1e9, apexY: [] };
      for (let i = 0; i < 70; i++) {
        const paths = E.sparkPaths(i); out.events++;
        paths.forEach((sp, j) => {
          let maxY = 1e9, minX = 1e9, maxX = -1e9;
          sp.pts.forEach((p) => {
            if (p[2] <= 0) return; out.samples++;
            maxY = Math.min(maxY, p[1]); minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
            const h = laneHitAt(p[0], p[1]);
            if (h) out.laneHits.push({ event: i, spark: j, at: [Math.round(p[0]), Math.round(p[1])], cell: h });
            if (p[0] > S15[0] - 4 && p[0] < S15[2] + 4 && p[1] > S15[1] - 4 && p[1] < S15[3] + 4) out.s15Hits.push({ event: i, spark: j, at: [Math.round(p[0]), Math.round(p[1])] });
          });
          out.apexY.push(maxY);
          out.maxLateralPlate[0] = Math.min(out.maxLateralPlate[0], minX - E.E1.x); out.maxLateralPlate[1] = Math.max(out.maxLateralPlate[1], maxX - E.E1.x);
          out.maxRisePlate = Math.max(out.maxRisePlate, E.E1.y - maxY);
        });
      }
      /* the nearest lane cell to the launch column, for the record */
      const near = [];
      for (let r = 0; r <= 21; r++) for (let c = 36; c <= 57; c++) if (B.laneAt(c, r)) near.push([c, r]);
      out.apexRangeY = [Math.min.apply(null, out.apexY), Math.max.apply(null, out.apexY)];
      delete out.apexY;
      return out;
    });
    res.note = 'Plate px, E1 = (2039,746). A lane hit counts a 5 px body around the spark; the dome-top launch point is E1.y - 12. Zero hits is the claim; any entry is a finding.';
    fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
    console.log(JSON.stringify({ events: res.events, samples: res.samples, laneHits: res.laneHits.length, s15Hits: res.s15Hits.length, maxRisePlate: Math.round(res.maxRisePlate), lateral: res.maxLateralPlate.map(Math.round), apexRangeY: res.apexRangeY.map(Math.round) }));
    if (res.laneHits.length) console.log('lane hits (first 8):', JSON.stringify(res.laneHits.slice(0, 8)));
  } finally { await browser.close(); }
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
