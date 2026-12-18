/* Acceptance 5: 1,500-step gameplay trace, my own seed + key schedule. Arms: default URL, ?env=new v7, ?env=new v6 (interception), default again; control: env v7 with ONE key moved (must differ). */
const L = require('./vlib.cjs'); const N = 1500;
const K1 = { 0: 'ArrowRight', 70: 'ArrowDown', 180: 'ArrowLeft', 300: 'ArrowUp', 410: 'ArrowRight', 520: 'ArrowUp', 640: 'ArrowLeft', 777: 'ArrowDown', 900: 'ArrowRight', 1040: 'ArrowUp', 1170: 'ArrowLeft', 1310: 'ArrowDown', 1440: 'ArrowRight' };
const K2 = Object.assign({}, K1); K2[410] = 'ArrowLeft'; K2[300] = 'ArrowDown';
const SEED = () => { let s = 0x1234abcd; const r = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  Math.random = r; crypto.getRandomValues = function (a) { for (let i = 0; i < a.length; i++) a[i] = Math.floor(r() * 256); return a; }; };
async function run(b, query, arm, keys) {
  const { page, errs, reqs } = await L.open(b, 'desktop', query, arm, { onNewDoc: SEED });
  await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 }); await L.sleep(1200);
  await page.evaluate(() => { window.SwoobahXLPlay.__setManual(true); window.pinDrift(1234); }); await L.sleep(300);
  await page.keyboard.press('Space'); await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 20000 });
  const tr = [];
  for (let i = 0; i < N; i++) {
    if (keys[i]) await page.keyboard.press(keys[i]);
    tr.push(await page.evaluate((i, env) => { const P = window.SwoobahXLPlay; P.update(1000 / 60); if (i % 4 === 0) { if (env) window.__envPin(i * 1000 / 60 + 777); window.pinDrift(1234); }
      const p = P.__play(), h = P.__hunter(), rs = P.roundState(); let e = 0; const m = P.eatenMask(); if (m) for (let k = 0; k < m.length; k++) e += m[k] ? 1 : 0;
      return [p.col, p.row, Math.round(p.prog * 1e6), p.dir ? p.dir.join(',') : '-', h ? h.stage + '@' + h.col + ',' + h.row + ':' + Math.round(h.prog * 1e4) : '-', rs.phase.kind, e, P.banner() || ''].join('|'); }, i, /env=new/.test(query)));
    if (i % 25 === 0) await L.sleep(4);
  }
  const mode = await page.evaluate(() => window.__envMode ? window.__envMode() : 'n/a'); await page.close();
  return { tr, mode, errs: errs.filter(e => !/404/.test(e)), envReqs: reqs.filter(r => /env-world|envworld/.test(r)) };
}
(async () => { let b; try { await L.startServer(); b = await L.launch(['--disable-background-timer-throttling']);
  const R = { off: await run(b, '', 'v7', K1), on7: await run(b, '?env=new', 'v7', K1), on6: await run(b, '?env=new', 'v6', K1), off2: await run(b, '', 'v7', K1), ctl: await run(b, '?env=new', 'v7', K2) };
  const cmp = (a, c) => { let n = 0, f = -1; for (let i = 0; i < N; i++) if (a.tr[i] !== c.tr[i]) { n++; if (f < 0) f = i; } return { diffSteps: n, firstDiff: f }; };
  const cells = (x) => new Set(x.tr.map(s => s.split('|').slice(0, 2).join(','))).size;
  const out = { N, modes: Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v.mode])), envReqsDefault: R.off.envReqs.length + R.off2.envReqs.length, envReqsOn7: R.on7.envReqs.length, envReqsOn7Non200: R.on7.envReqs.filter(r => !/ 200$/.test(r)), errs: Object.fromEntries(Object.entries(R).map(([k, v]) => [k, v.errs.slice(0, 2)])),
    offVsOff2: cmp(R.off, R.off2), offVsOn7: cmp(R.off, R.on7), on6VsOn7: cmp(R.on6, R.on7), controlOneKeyMoved: cmp(R.on7, R.ctl), distinctCells: cells(R.off), eatenEnd: R.off.tr[N - 1].split('|')[6], hunterSeen: R.off.tr.some(s => s.split('|')[4] !== '-'), phases: [...new Set(R.off.tr.map(s => s.split('|')[5]))] };
  L.writeJson('v-play.json', out); console.log(JSON.stringify(out));
} finally { if (b) await b.close(); L.stopServer(); } })().catch(e => { console.error(e); process.exit(1); });
