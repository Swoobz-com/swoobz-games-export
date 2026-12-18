/* verotty AC2: errors on ?env=new, and all-in/all-out under fault injection (request interception). */
const puppeteer = require('puppeteer-core'); const fs = require('fs');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const OUTDIR = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CASES = [
  { name: 'control-none', rule: null },
  { name: 'layer-404-S15', rule: { re: /layers\/S15\.png$/, act: '404' } },
  { name: 'layer-garbage-FBcapC', rule: { re: /layers\/FB-capC\.png$/, act: 'garbage' } },
  { name: 'sheet-frame-404-SN1-17', rule: { re: /SN1-frames\/frame_17\.png$/, act: '404' } },
  { name: 'ring-frame-404-SN1-05', rule: { re: /SN1-ring-frames\/ring_05\.png$/, act: '404' } },
  { name: 'mask-404-P10', rule: { re: /masks\/P10\.png$/, act: '404' } },
  { name: 'patch-404-ST3', rule: { re: /clean\/ST3-repair\.png$/, act: '404' } },
  { name: 'manifest-malformed', rule: { re: /zone1\/manifest\.json$/, act: 'badjson' } },
  { name: 'manifest-404', rule: { re: /zone1\/manifest\.json$/, act: '404' } },
  { name: 'manifest-abort', rule: { re: /zone1\/manifest\.json$/, act: 'abort' } },
  { name: 'envworld-js-404', rule: { re: /js\/envworld\.js$/, act: '404' } },
  { name: 'flowexclude-404-S10', rule: { re: /layers\/S10\.png$/, act: '404' } },
  { name: 'flowexclude-garbage-S14', rule: { re: /layers\/S14\.png$/, act: 'garbage' } },
  { name: 'manifest-404-with-envtemp-debug', q: '&envtemp=1', rule: { re: /zone1\/manifest\.json$/, act: '404' } },
  { name: 'manifest-500', rule: { re: /zone1\/manifest\.json$/, act: '500' } },
];
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb', '--no-first-run', '--disable-background-timer-throttling'], defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 } });
  const out = [];
  try {
    for (const C of CASES) {
      const page = await browser.newPage(); const errs = [], pageErrs = [];
      await page.setRequestInterception(true);
      page.on('request', (r) => { const u = r.url();
        if (C.rule && C.rule.re.test(u)) {
          if (C.rule.act === '404') return r.respond({ status: 404, contentType: 'text/plain', body: 'nf' });
          if (C.rule.act === 'garbage') return r.respond({ status: 200, contentType: 'image/png', body: Buffer.from('this is not a png at all') });
          if (C.rule.act === 'badjson') return r.respond({ status: 200, contentType: 'application/json', body: '{"version":1, "layers": [ {"id": ' });
          if (C.rule.act === 'abort') return r.abort('failed');
          if (C.rule.act === '500') return r.respond({ status: 500, contentType: 'text/plain', body: 'err' });
        }
        r.continue(); });
      page.on('pageerror', (e) => pageErrs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
      await page.goto('http://127.0.0.1:5460/boardxl.html?env=new' + (C.q || ''), { waitUntil: 'load' });
      await page.waitForFunction('window.BOARD_XL_READY === true && window.SwoobahBoardXL.pelletsReady() && window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
      await sleep(6000);
      const st = await page.evaluate(() => { const E = window.SwoobahEnvWorld; const c = E ? E.census() : null;
        return { mode: window.__envMode(), ready: window.__envReady(), failed: c && c.failed, temporary: c && c.temporary, layers: c ? c.layers.length : null, surfaces: c ? c.surfaces.length : null, notes: c ? c.notes.slice(0, 4) : null }; });
      await page.screenshot({ path: OUTDIR + '/' + C.name + '.png' });
      out.push(Object.assign({ case: C.name, pageErrors: pageErrs, consoleErrors: errs.filter((e) => !/favicon|status of 404/.test(e) || C.rule) }, st));
      console.log(JSON.stringify(out[out.length - 1]));
      await page.close();
    }
  } finally { await browser.close(); }
  fs.writeFileSync(OUTDIR + '/ac2-faults.json', JSON.stringify(out, null, 1));
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
