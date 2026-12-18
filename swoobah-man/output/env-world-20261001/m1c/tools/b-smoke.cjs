/* M1b smoke: the worktree engine loads zone 1 on ?env=new (desktop); prints the census (zones, reach, margins, planner, window) and any console error. Output b-smoke.json */
const L = require('./vlib.cjs'); const crypto = require('crypto'), fs = require('fs');
(async () => { let b; try { await L.startServer(); b = await L.launch();
  const o = await L.open(b, 'desktop', '?env=new', 'v7', { noEnvWait: true }); await L.sleep(8000); if (await o.page.evaluate('!!(window.__envReady && window.__envReady())')) await L.settle(o.page, 'desktop');
  const c = await o.page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed, mode: window.__envMode(), MiB: c.totalMiB, transientMaxMs: c.clock.transientMaxMs, planner: c.planner, notes: c.notes, zones: c.zones }; });
  const out = { engineMd5: crypto.createHash('md5').update(fs.readFileSync(L.WT + '/js/envworld.js')).digest('hex'), census: c, errors: o.errs };
  L.writeJson('b-smoke.json', out); console.log(JSON.stringify(out).slice(0, 2500));
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
