/* Acceptance 4: default URL (no ?env). Arms: cur (worktree), cur2 (noise), headM1 (the three M1 files as at HEAD a03c4249: v6 engine, v6 manifest, zones.json 404). Request trap on any env path. Desktop + phone (camera fixed). */
const L = require('./vlib.cjs');
(async () => { let b; const out = {}; try { await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
  for (const vp of ['desktop', 'phone']) { const shots = {}; out[vp] = {};
    for (const [name, arm, routes] of [['cur', 'v7', null], ['cur2', 'v7', null], ['headM1', 'v6', { 'assets/env-world/zones.json': { status: 404, body: 'nf', type: 'text/plain' } }]]) {
      const { page, errs, reqs } = await L.open(b, vp, '', arm, { routes: routes || {} }); await L.settle(page, vp);
      if (vp === 'phone') await page.evaluate(() => { window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.pinDrift(1234); });
      const f = []; for (const d of [0, 1234, 2000]) { await page.evaluate((d) => window.pinDrift(d), d); await L.sleep(250); f.push(await page.evaluate("document.getElementById('screen').toDataURL('image/png')")); }
      const g = await page.evaluate(() => ({ env: typeof window.SwoobahEnvWorld, envPin: typeof window.__envPin, eKey: (window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' })), window.__envMode ? window.__envMode() : 'n/a'), scripts: [...document.scripts].map(s => s.src.replace(location.origin + '/', '')).filter(Boolean) }));
      shots[name] = f; out[vp][name] = { globals: g, requests: reqs.length, envRequests: reqs.filter(r => /env-world|envworld/i.test(r)), errs: errs.filter(e => !/404/.test(e)) };
      await page.close();
    }
    for (const k of ['cur2', 'headM1']) { out[vp][k].vsCur = []; for (let i = 0; i < 3; i++) out[vp][k].vsCur.push(L.md5(shots.cur[i]) === L.md5(shots[k][i]) ? { identical: true } : await C.cmp(shots.cur[i], shots[k][i])); }
    console.log(vp, JSON.stringify(out[vp]).slice(0, 900));
  }
  L.writeJson('v-default.json', out);
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
