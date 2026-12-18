/* B2 run 2: default URL (no ?env). Arms: cur (worktree), cur2 (noise), head (git HEAD 08f733dc env files by interception: envworld.js b9c2ecc4, zones.json (zone 1 only), zone1 manifest blob, boardxl.html; zone2 manifest 404).
 * Records every request; any env-world / envworld request on the default URL is a failure. Desktop + phone (camera fixed). Output ../../g2-default.json */
const L = require('./vlib.cjs'); const fs = require('fs'), path = require('path');
const H = (f) => fs.readFileSync(path.join(__dirname, '..', 'head', f), 'utf8');
const HEAD = { 'js/envworld.js': { body: H('envworld.js'), type: 'text/javascript' }, 'assets/env-world/zones.json': { body: H('zones.json'), type: 'application/json' },
  'assets/env-world/zone1/manifest.json': { body: H('zone1-manifest.json'), type: 'application/json' }, 'boardxl.html': { body: H('boardxl.html'), type: 'text/html' },
  'assets/env-world/zone2/manifest.json': { status: 404, body: '', type: 'application/json' } };
(async () => { let b; const out = { headCommit: '08f733dc', headMd5: { envworld: L.md5(HEAD['js/envworld.js'].body), zones: L.md5(HEAD['assets/env-world/zones.json'].body), boardxl: L.md5(HEAD['boardxl.html'].body) } };
 try { await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
  for (const vp of ['desktop', 'phone']) { const shots = {}; out[vp] = {};
    for (const [name, routes] of [['cur', {}], ['cur2', {}], ['head', HEAD], ['head2', HEAD]]) {
      const { page, errs, reqs } = await L.open(b, vp, '', 'v7', { routes }); await L.settle(page, vp);
      if (vp === 'phone') await page.evaluate(() => { window.SwoobahBoardXL.camera({ zoom: 4.166885497662992, fx: 2140.9202954040074, fy: 397.31898388886714 }); window.pinDrift(1234); });
      const f = []; for (const d of [0, 1234, 2000]) { await page.evaluate((d) => window.pinDrift(d), d); await L.sleep(250); f.push(await page.evaluate("document.getElementById('screen').toDataURL('image/png')")); }
      const g = await page.evaluate(() => ({ env: typeof window.SwoobahEnvWorld, envPin: typeof window.__envPin, eKey: (window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' })), window.__envMode ? window.__envMode() : 'n/a'), scripts: [...document.scripts].map(s => s.src.replace(location.origin + '/', '')).filter(Boolean) }));
      shots[name] = f; out[vp][name] = { globals: g, requests: reqs.length, reqSet: [...new Set(reqs.map(r => r.replace(/\?.*$/, '')))].sort(), envRequests: reqs.filter(r => /env-world|envworld/i.test(r)), errs, md5: f.map(L.md5) };
      await page.close();
    }
    for (const k of ['cur2', 'head', 'head2']) { out[vp][k].vsCur = []; for (let i = 0; i < 3; i++) out[vp][k].vsCur.push(L.md5(shots.cur[i]) === L.md5(shots[k][i]) ? { identical: true } : await C.cmp(shots.cur[i], shots[k][i])); }
    out[vp].head2.vsHead = []; for (let i = 0; i < 3; i++) out[vp].head2.vsHead.push(L.md5(shots.head[i]) === L.md5(shots.head2[i]) ? { identical: true } : await C.cmp(shots.head[i], shots.head2[i]));
    const a = out[vp].cur.reqSet, h = out[vp].head.reqSet; out[vp].reqSetOnlyCur = a.filter(x => !h.includes(x)); out[vp].reqSetOnlyHead = h.filter(x => !a.includes(x));
    console.log(vp, 'envReqs cur', out[vp].cur.envRequests.length, 'head', out[vp].head.envRequests.length, 'cur vs head', JSON.stringify(out[vp].head.vsCur), 'cur2', JSON.stringify(out[vp].cur2.vsCur), 'head2 vs head', JSON.stringify(out[vp].head2.vsHead), 'md5 cur', out[vp].cur.md5.map(x => x.slice(0, 12)).join(','), 'head', out[vp].head.md5.map(x => x.slice(0, 12)).join(','), 'errs', JSON.stringify(out[vp].cur.errs));
  }
  L.writeJson('g2-default.json', out);
 } finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
