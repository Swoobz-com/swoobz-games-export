/* M1c extras on the FINAL engine (md5 asserted): (1) planAudit throw injected 4 ways + a v7b must-fail control, (2) planner starvation warning, (3) zoneReach bubble arithmetic (node vm),
 * (4) must-fail controls: v7b (60f48e42) ACCEPTS the huge phase / 65 bubbles / 121 layers. One server (port 5479), one Chrome, both closed in finally. Output ../m1c-extra.json */
const H = require('./vv-page.cjs'); const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const SRC = fs.readFileSync(H.WT + '/js/envworld.js', 'utf8'); const MD5 = crypto.createHash('md5').update(SRC).digest('hex');
if (MD5 !== process.env.M1C_MD5) throw new Error('engine md5 ' + MD5 + ' != ' + process.env.M1C_MD5);
const V7B = fs.readFileSync(H.ENV + '/m1c/source-snapshot/envworld.v7b-60f48e42.js', 'utf8');
if (crypto.createHash('md5').update(V7B).digest('hex') !== '60f48e42962c75035d6a264f8d01a981') throw new Error('v7b snapshot md5');
const out = { engineMd5: MD5, checks: {} };
const PINS = [1500, 7000, 12500]; const ROI = { zone1: [1790, 56, 650, 894], ztest: [1790 + H.DX, 56 + H.DY, 650, 894] };
const INDEX_ZT = JSON.stringify({ version: 1, zones: [{ id: 'ztest', manifest: 'ztest/manifest.json' }] });
const WARN = () => { window.__warns = []; const w = console.warn; console.warn = function () { window.__warns.push([].join.call(arguments, ' ')); return w.apply(console, arguments); }; };
const state = (p) => p.evaluate(() => { const c = window.SwoobahEnvWorld.census(); return { ready: c.ready, failed: c.failed, mode: window.__envMode && window.__envMode(), zones: c.zones.map((z) => ({ id: z.id, ready: z.ready, failed: z.failed })), planner: c.planner && { rej: c.planner.rejectedInScan, starved: c.planner.starved || null }, notes: c.notes.filter((n) => /dropped|planner: event/.test(n)), warns: window.__warns || [] }; });
async function shots(br, opts) {
  const o = await H.open(br, 'desktop', '?env=new', Object.assign({ onNewDoc: WARN }, opts)); const st = await state(o.page); const pics = [];
  if (st.ready) { await H.settle(o.page, 'desktop'); await H.sniffReset(o.page); for (const T of PINS) { await H.pinAt(o.page, T); pics.push(await H.grab(o.page, ROI)); } }
  const sn = st.ready ? await H.sniff(o.page) : null; await o.page.close();
  return { st, pics, sn, errs: o.errs.filter((e) => /^pageerror|^TIMEOUT|^router/.test(e)) };
}
const dz = (a, b, z) => a.pics.map((p, k) => H.diff(p[z], b.pics[k][z]).px);
const mkEng = (src, anchor, cond) => { const e = src.replace(anchor, anchor + ' ' + cond); if (e === src) throw new Error('anchor ' + anchor); return e; };
const AUD = 'function planAudit(okZ) {';
(async () => {
  await H.startServer(); let br;
  try {
    br = await H.launch();
    const man = JSON.stringify(H.shifted());
    const z1only = await shots(br, {}); const ztOnly = await shots(br, { index: INDEX_ZT, man });
    /* reference for 'zone 1 dropped, ztest kept': the same two-zone index (ztest stays zone index 1: its event stream starts 1.7 s late) with a zone-1 manifest the validator rejects (version 9) */
    const z1bad = await shots(br, { index: H.INDEX2, man, z1man: JSON.stringify(Object.assign({}, H.BASEMAN, { version: 9 })) });
    out.baseline_z1bad = z1bad.st.zones; const valid2 = await shots(br, { index: H.INDEX2, man });
    out.baseline = { z1only: z1only.st.zones, ztOnly: ztOnly.st.zones, valid2: { zones: valid2.st.zones, warns: valid2.st.warns, starved: valid2.st.planner && valid2.st.planner.starved, z1px: dz(valid2, z1only, 'zone1') } };
    out.checks.noWarnZone1Only = { warns: z1only.st.warns.length, PASS: z1only.st.warns.length === 0 && z1only.st.planner.starved.length === 0 };
    out.checks.noWarnValidSecondZone = { warns: valid2.st.warns.length, starved: valid2.st.planner.starved.length, PASS: valid2.st.warns.length === 0 && valid2.st.planner.starved.length === 0 && valid2.st.zones.every((z) => z.ready) };
    /* (1) planAudit throw: engine = final source with a conditional throw at the top of planAudit */
    const variants = [
      ['audit throws when ztest is in the list', 'if (okZ.some(function (q) { return q.id === "ztest"; })) throw new Error("M1c-injected planAudit fault");', { ready: ['zone1'], dropped: ['ztest'] }],
      ['audit throws only for a combination (2+ zones)', 'if (okZ.length > 1) throw new Error("M1c-injected combination fault");', { ready: ['zone1'], dropped: ['ztest'] }],
      ['audit throws when zone1 is in the list', 'if (okZ.some(function (q) { return q.id === "zone1"; })) throw new Error("M1c-injected planAudit fault");', { ready: ['ztest'], dropped: ['zone1'] }],
    ];
    for (const [name, cond, exp] of variants) {
      const r = await shots(br, { index: H.INDEX2, man, engine: mkEng(SRC, AUD, cond) });
      const ready = r.st.zones.filter((z) => z.ready).map((z) => z.id), dropped = r.st.zones.filter((z) => !z.ready).map((z) => z.id);
      const zone = exp.ready[0]; const ref = zone === 'zone1' ? z1only : z1bad; const px = r.st.ready ? dz(r, ref, zone) : null;
      const sniffOk = r.sn && r.sn.nonFinite === 0 && r.sn.alphaBad === 0;
      out.checks['audit:' + name] = { ready, dropped, mode: r.st.mode, pxVsSingleZonePage: px, pageErrors: r.errs, sniff: r.sn && { nf: r.sn.nonFinite, ab: r.sn.alphaBad },
        PASS: r.st.ready === true && JSON.stringify(ready) === JSON.stringify(exp.ready) && JSON.stringify(dropped) === JSON.stringify(exp.dropped) && px && px.every((v) => v === 0) && !r.errs.length && sniffOk && r.st.mode === 'new' };
    }
    { /* every zone's audit throws: nothing can be audited, nothing stays: both dropped, old board, no pageerror */
      const r = await shots(br, { index: H.INDEX2, man, engine: mkEng(SRC, AUD, 'throw new Error("M1c-injected audit always fails");') });
      out.checks['audit:always throws'] = { ready: r.st.ready, failed: r.st.failed && String(r.st.failed).slice(0, 120), mode: r.st.mode, zones: r.st.zones, pageErrors: r.errs, PASS: r.st.ready === false && r.st.zones.every((z) => !z.ready) && r.st.mode === 'old' && !r.errs.length };
    }
    { /* MUST-FAIL control: the v7b engine with the targeted fault ends in limbo (ready:false, failed:null, a pageerror) */
      const r = await shots(br, { index: H.INDEX2, man, engine: mkEng(V7B, AUD, variants[0][1]), nowait: false });
      out.checks['control:v7b audit throw'] = { ready: r.st.ready, failed: r.st.failed, mode: r.st.mode, zones: r.st.zones, pageErrors: r.errs.slice(0, 2), PASS_AS_CONTROL: !(r.st.ready === true) || r.errs.length > 0 };
    }
    /* (2) planner starvation: 12 identical events in ztest (the cap) cannot all clear the 1 s spacing gate */
    const starveMan = JSON.stringify(H.shifted((m) => { while (m.events.length < 12) { const e = JSON.parse(JSON.stringify(m.events[0])); e.id = 'xe' + m.events.length; m.events.push(e); } }));
    const s = await shots(br, { index: H.INDEX2, man: starveMan });
    const names = s.st.warns.map((w) => (w.match(/event (\S+) loses/) || [])[1]); const uniq = new Set(names);
    out.checks['planner starvation warning'] = { warns: s.st.warns.length, named: names, uniqueNames: uniq.size, starved: s.st.planner.starved, rejectedInScan: s.st.planner.rej, zone1px: dz(s, z1only, 'zone1'), zones: s.st.zones,
      PASS: s.st.warns.length >= 1 && uniq.size === s.st.warns.length && names.every((n) => /^ztest\//.test(n)) && s.st.planner.starved.length === s.st.warns.length && dz(s, z1only, 'zone1').every((v) => v === 0) && s.st.zones.every((z) => z.ready) && !s.errs.length };
    const sv = await shots(br, { index: H.INDEX2, man: starveMan, engine: V7B });
    out.checks['control:v7b same page prints no warning'] = { warns: sv.st.warns.length, rejectedInScan: sv.st.planner && sv.st.planner.rej, PASS_AS_CONTROL: sv.st.warns.length === 0 && sv.st.planner.rej > 0 };
    /* (4) must-fail controls: v7b accepts what v7c drops */
    const ctl = [['huge phase 1.8e308', (m) => { m.pools[0].rows.ph = 1.7976931348623157e308; }, true], ['65 bubbles', (m) => { const b = m.pools[0].bubbles; while (b.length < 65) b.push({ x: b[0].x, y: b[0].y, off: b.length * 37 }); }, false], ['121 layers', (m) => { const s0 = m.layers.find((l) => (l.kind || 'stone') === 'stone' && !l.sheet && !l.ring); while (m.layers.length < 121) { const c = JSON.parse(JSON.stringify(s0)); c.id = 'xl' + m.layers.length; delete c.group; m.layers.push(c); } }, false]];
    for (const [name, fn, rawText] of ctl) {
      let text = JSON.stringify(H.shifted(fn)); if (rawText) text = text.replace('1.7976931348623157e+308', '1.7976931348623157e308');
      const a = await shots(br, { index: H.INDEX2, man: text, engine: V7B }), b = await shots(br, { index: H.INDEX2, man: text });
      const zt = (st) => st.zones.find((z) => z.id === 'ztest');
      out.checks['control:' + name] = { v7bZtestReady: zt(a.st).ready, v7cZtestReady: zt(b.st).ready, v7bNonFinite: a.sn && a.sn.nonFinite, v7cNonFinite: b.sn && b.sn.nonFinite, v7cWhy: zt(b.st).failed && String(zt(b.st).failed).slice(0, 110), v7cZone1px: b.st.ready ? dz(b, z1only, 'zone1') : null, PASS_AS_CONTROL: zt(a.st).ready === true && zt(b.st).ready === false };
    }
    /* (3) zoneReach with bubbles (node vm of the final source) */
    const tail = 'root.SwoobahEnvWorld = api;'; if (SRC.split(tail).length !== 2) throw new Error('tail');
    const patched = SRC.replace(tail, tail + ' root.__r = { zoneReach: zoneReach, BUBBLE_REACH_PAD_PX: BUBBLE_REACH_PAD_PX, HALO_PAD: HALO_PAD };');
    const B = { view: { x: 0, y: 0, scale: 1, baseW: 1600, baseH: 900 }, PLATE_W: 2752, PLATE_H: 1536, LANTERN_BREATH_MIN: 0.04, LANTERN_BREATH_MAX: 0.16, MOVE: { cols: 57, rows: 29 }, lanternAlpha: () => 0.1, laneAt: () => false, moveToCanvas: (i, j) => [i, j] };
    const win = { SwoobahBoardXL: B, performance: { now: () => 0 }, console }; win.window = win; vm.runInContext(patched, vm.createContext(win), { filename: 'envworld.v7c.patched.js' });
    const R = win.__r, mkZ = (bubbles, maxR) => ({ box: [0, 0, 400, 400], pools: { P: { mk: { ox: 100, oy: 100, w: 100, h: 100 }, cfg: { bubbles, bubbleMaxR: maxR } } }, events: [], layers: [], layerById: {}, vents: [], patches: [] });
    const none = R.zoneReach(mkZ([], 10)), edge = R.zoneReach(mkZ([{ x: 400, y: 200, off: 0 }], 10)), corner = R.zoneReach(mkZ([{ x: 0, y: 400, off: 0 }], 40));
    out.checks['zoneReach counts pool bubbles'] = { noBubble: none, bubbleOnRightEdgeR10: edge, expectEdge: R.BUBBLE_REACH_PAD_PX + 19, bubbleOnCornerR40: corner, expectCorner: R.BUBBLE_REACH_PAD_PX + 76, haloPad: R.HALO_PAD,
      PASS: none === 0 && Math.abs(edge - (R.BUBBLE_REACH_PAD_PX + 19)) < 1e-9 && Math.abs(corner - (R.BUBBLE_REACH_PAD_PX + 76)) < 1e-9 };
    const z1c = await (async () => { const o = await H.open(br, 'desktop', '?env=new', {}); const c = await o.page.evaluate(() => window.SwoobahEnvWorld.census().zones[0]); await o.page.close(); return { reachPx: c.reachPx, buildMarginPx: c.buildMarginPx, keepMarginPx: c.keepMarginPx }; })();
    out.checks['zone 1 margins unchanged (v7b: 87 / 160 / 640)'] = Object.assign({}, z1c, { PASS: z1c.reachPx === 87 && z1c.buildMarginPx === 160 && z1c.keepMarginPx === 640 });
    const all = Object.keys(out.checks).map((k) => [k, out.checks[k]]); out.summary = { total: all.length, pass: all.filter(([, v]) => v.PASS === true).length, controlsFired: all.filter(([, v]) => v.PASS_AS_CONTROL === true).length, controls: all.filter(([, v]) => 'PASS_AS_CONTROL' in v).length, failed: all.filter(([, v]) => v.PASS === false || v.PASS_AS_CONTROL === false).map(([k]) => k) };
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../m1c-extra.json', JSON.stringify(out, null, 1)); }
  console.log(JSON.stringify(out.summary)); Object.keys(out.checks).forEach((k) => console.log(k, out.checks[k].PASS === undefined ? ('control ' + out.checks[k].PASS_AS_CONTROL) : out.checks[k].PASS));
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
