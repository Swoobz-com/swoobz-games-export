/* verotty M1c in a real page (port 5481, own server child): (d) planAudit forced to throw for 1 / 2 / 3 zones, rest still renders;
 * (f) starvation warning count over time; (4) the uncapped lists: frame time / load / memory with long reactsWith, flash spots, sigs, cleanPatches, flowExclude. */
const H = require('./vv-page.cjs'); const fs = require('fs'); const crypto = require('crypto');
const SRC = fs.readFileSync(H.WT + '/js/envworld.js', 'utf8'); const MD5 = crypto.createHash('md5').update(SRC).digest('hex');
if (MD5 !== (process.env.M1D_MD5 || '2779e7d626fb8c09b074161b9c5362b2')) throw new Error('md5 ' + MD5);
const out = { md5: MD5, guard: [], starve: null, lists: [] };
const ROI = { zone1: [1790, 56, 650, 894], ztest: [1790 + H.DX, 56 + H.DY, 650, 894], ztest3: [1790 - 700, 56, 650, 894] };
const DX3 = -700, DY3 = 0;
const INDEX3 = JSON.stringify({ version: 1, zones: [{ id: 'zone1', manifest: 'zone1/manifest.json' }, { id: 'ztest', manifest: 'ztest/manifest.json' }, { id: 'ztest3', manifest: 'ztest3/manifest.json' }] });
const m3 = (() => { const m = H.shifted(null, DX3, DY3); m.zone = 'ztest3'; return JSON.stringify(m); })();
const router3 = async (u) => { if (u.indexOf('assets/env-world/ztest3/') !== 0) return null; const rel = u.slice('assets/env-world/ztest3/'.length);
  if (rel === 'manifest.json') return { status: 200, contentType: 'application/json', body: m3 }; if (!fs.existsSync(H.ZDIR + rel)) return { status: 404, body: 'no' }; return { status: 200, contentType: 'image/png', body: fs.readFileSync(H.ZDIR + rel) }; };
const hook = (body) => SRC.replace('function planAudit(okZ) {', 'function planAudit(okZ) { var __ids = okZ.map(function (q) { return q.id; }); ' + body);
async function shot(br, opts, label) {
  const o = await H.open(br, 'desktop', '?env=new', opts); const zs = await H.zonesOf(o.page); let pics = [], sn = null;
  if (zs.ready) { await H.settle(o.page, 'desktop'); await H.sniffReset(o.page); for (const T of [1500, 7000]) { await H.pinAt(o.page, T); pics.push(await H.grab(o.page, ROI)); } sn = await H.sniff(o.page); }
  const st = await o.page.evaluate(() => ({ mode: window.__envMode(), failed: window.SwoobahEnvWorld.census().failed })); await o.page.close();
  return { label, zs, pics, sn, st, errs: o.errs };
}
(async () => {
  await H.startServer(); let br;
  try {
    br = await H.launch();
    const base3 = await shot(br, { index: INDEX3, man: JSON.stringify(H.shifted()), router: router3 }, 'base3');
    const base2 = await shot(br, { index: H.INDEX2, man: JSON.stringify(H.shifted()) }, 'base2');
    out.base = { base3: base3.zs.zones.map((z) => z.id + ':' + z.ready), base2: base2.zs.zones.map((z) => z.id + ':' + z.ready), sniff3: base3.sn && base3.sn.nonFinite };
    console.log('BASE', JSON.stringify(out.base));
    const G = [
      ['1 zone, always throws', { index: H.INDEX1 }, 'throw new Error("vv always");', null],
      ['2 zones, throw if ztest', { index: H.INDEX2, man: JSON.stringify(H.shifted()) }, 'if (__ids.indexOf("ztest") >= 0) throw new Error("vv ztest");', base2],
      ['2 zones, throw if zone1', { index: H.INDEX2, man: JSON.stringify(H.shifted()) }, 'if (__ids.indexOf("zone1") >= 0) throw new Error("vv zone1");', base2],
      ['2 zones, always throws', { index: H.INDEX2, man: JSON.stringify(H.shifted()) }, 'throw new Error("vv always");', null],
      ['2 zones, combination only', { index: H.INDEX2, man: JSON.stringify(H.shifted()) }, 'if (__ids.length >= 2) throw new Error("vv combo");', base2],
      ['3 zones, throw if ztest (middle)', { index: INDEX3, man: JSON.stringify(H.shifted()), router: router3 }, 'if (__ids.indexOf("ztest") >= 0) throw new Error("vv mid");', base3],
      ['3 zones, always throws', { index: INDEX3, man: JSON.stringify(H.shifted()), router: router3 }, 'throw new Error("vv always");', null]];
    for (const [name, opts, body, base] of G) {
      const r = await shot(br, Object.assign({ engine: hook(body) }, opts), name);
      const zones = (r.zs.zones || []).map((z) => z.id + ':' + (z.ready ? 'ready' : 'DROPPED ' + String(z.failed || '').slice(0, 50)));
      const diffs = {}; if (base && r.pics.length) Object.keys(ROI).forEach((k) => { diffs[k] = r.pics.map((p, i) => H.diff(p[k], base.pics[i][k]).px); });
      const row = { name, ready: r.zs.ready, failed: r.st.failed && String(r.st.failed).slice(0, 120), mode: r.st.mode, zones, roiPxVsBaseline: diffs, nonFinite: r.sn && r.sn.nonFinite, pageErr: r.errs.filter((e) => /^pageerror|TIMEOUT/.test(e)) };
      out.guard.push(row); console.log('GUARD', JSON.stringify(row).slice(0, 600));
    }
    { const m = H.shifted((mm) => { const e0 = mm.events[0]; for (let i = 1; i < 12; i++) { const e = JSON.parse(JSON.stringify(e0)); e.id = e0.id + '_vv' + i; e.offsetMs = 977 * i; mm.events.push(e); } });
      const o = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man: JSON.stringify(m), onNewDoc: () => { window.__vvW = 0; const w = console.warn; console.warn = function () { if (/planner: event/.test(String(arguments[0]))) window.__vvW++; return w.apply(console, arguments); }; } });
      const c0 = await o.page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { starved: c.planner && c.planner.starved, notes: c.notes.filter((n) => /loses/.test(n)).length, w: window.__vvW }; });
      await H.sleep(12000);
      const c1 = await o.page.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { starved: ((c.planner && c.planner.starved) || []).length, notes: c.notes.filter((n) => /loses/.test(n)).length, warns: window.__vvW }; });
      out.starve = { atLoad: { starved: (c0.starved || []).length, events: (c0.starved || []).map((s) => s.event + ' ' + s.skipped + '/' + s.of), notes: c0.notes, warns: c0.w }, after12s: c1 };
      console.log('STARVE', JSON.stringify(out.starve).slice(0, 600)); await o.page.close(); }
    const stoneId = H.BASEMAN.layers.find((l) => (l.kind || 'stone') === 'stone' && !l.sheet).id;
    const L = [
      ['control (shifted zone 1)', () => {}],
      ['reactsWith x 300000 (dup stone id)', (m) => { const r = m.events[0].reactsWith || []; const ids = r.length ? r : [stoneId]; const a = []; for (let i = 0; i < 300000; i++) a.push(ids[i % ids.length]); m.events[0].reactsWith = a; }],
      ['flash spots x 20000', (m) => { const s = m.events[0].flash.spots; const s0 = s[0]; while (s.length < 20000) s.push(s0.slice()); }],
      ['sigs x 20000', (m) => { const g = m.events[0].sigs; const g0 = g[0]; while (g.length < 20000) g.push(Object.assign({}, g0)); }],
      ['cleanPatches x 1000 (same file)', (m) => { const p0 = m.cleanPatches[0]; for (let i = 0; i < 1000; i++) { const p = JSON.parse(JSON.stringify(p0)); p.id = p0.id + '_vv' + i; m.cleanPatches.push(p); } }],
      ['flowExclude x 300 (same file)', (m) => { const k = m.masks.find((x) => (x.flowExclude || []).length); const e0 = k.flowExclude[0]; for (let i = 0; i < 300; i++) { const e = JSON.parse(JSON.stringify(e0)); e.id = e0.id + '_vv' + i; k.flowExclude.push(e); } }]];
    for (const [name, fn] of L) {
      const row = { name };
      try {
        const man = JSON.stringify(H.shifted(fn)); row.manifestKB = Math.round(man.length / 1024);
        const t0 = Date.now(); const o = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man }); row.loadMs = Date.now() - t0;
        const zs = await H.zonesOf(o.page); row.zones = zs.zones.map((z) => z.id + ':' + z.ready); row.MiB = zs.MiB;
        await H.settle(o.page, 'desktop'); await H.sniffReset(o.page);
        const per = [];
        for (let T = 1500; T <= 9500; T += 250) {
          await o.page.evaluate('window.__envPin(' + T + ')');
          const d = await o.page.evaluate(() => new Promise((res) => { const a = []; let last = performance.now(), n = 0; function f(t) { a.push(t - last); last = t; if (++n < 6) requestAnimationFrame(f); else res(a.slice(1)); } requestAnimationFrame(f); }));
          per.push([T, Math.round(Math.max.apply(null, d))]);
        }
        row.maxFrameMs = Math.max.apply(null, per.map((x) => x[1])); row.worstPins = per.slice().sort((a, b) => b[1] - a[1]).slice(0, 3);
        const sn = await H.sniff(o.page); row.nonFinite = sn.nonFinite; row.errs = o.errs.filter((e) => !/EnvWorld: zone ztest:|404/.test(e)).slice(0, 2);
        await o.page.close();
      } catch (e) { row.crash = e.message.slice(0, 200); }
      out.lists.push(row); console.log('LIST', JSON.stringify(row).slice(0, 500));
    }
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../vv-m1c-page.json', JSON.stringify(out, null, 1)); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
