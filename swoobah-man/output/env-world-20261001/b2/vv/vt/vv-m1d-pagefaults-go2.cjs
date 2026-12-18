/* verotty M1d line 1 (pixels): corrected references. A dropped zone's region and the survivors must equal a page where THAT zone's manifest 404s (same index, same stagger); a fail-closed page must equal
 * a page that fails closed early (zones.json 404). A differing row is re-shot once and, on a persistent difference, the bbox of the differing pixels is reported. */
const M = require('./vv-m1d-pagefaults-main.cjs'); const { CASES, ROI, H, fs, shot, TAG } = M; const out = { tag: TAG, rows: [] };
const bbox = (a, b) => { if (!a || !b || a.w !== b.w) return null; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let i = 0; i < a.buf.length; i += 4) { if (a.buf[i] !== b.buf[i] || a.buf[i + 1] !== b.buf[i + 1] || a.buf[i + 2] !== b.buf[i + 2]) { const p = i / 4, x = p % a.w, y = (p - x) / a.w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } } return x1 < 0 ? null : [x0, y0, x1, y1]; };
const dpx = (a, b) => { const r = {}; Object.keys(ROI).forEach((k) => { r[k] = a.pics.map((p, i) => (b.pics[i] ? H.diff(p[k], b.pics[i][k]).px : -9)); }); return r; };
(async () => {
  await H.startServer(); let br;
  try {
    br = await H.launch(); const ref = {};
    const only = process.env.VVONLY || ''; const ns = process.env.VVSEL ? process.env.VVSEL.split(',').map(Number) : [1, 2, 3];
    for (const n of ns) {
      ref[n + ':closed'] = await shot(br, n, { fault: 'return false;', indexNull: true });
      for (const c of CASES.filter((q) => q.n === n && (!only || q.name.indexOf(only) >= 0))) {
        if (c.exp === 'ready') continue;
        let R; const closedLike = c.exp === 'closed' || (c.exp === 'drop' && n === 1);
        if (closedLike) R = ref[n + ':closed']; else { const key = n + ':' + c.tid; if (!ref[key]) ref[key] = await shot(br, n, { fault: 'return false;', refDrop: c.tid }); R = ref[key]; }
        const run = async () => { const r = await shot(br, n, c); const d = dpx(r, R); const bad = Object.keys(ROI).slice(0, n).filter((k) => d[k].some((x) => x !== 0)); return { r, d, bad }; };
        let x = await run(); if (x.bad.length) { const y = await run(); if (!y.bad.length) y.reshot = true; x = y; }
        const bb = {}; x.bad.forEach((k) => { bb[k] = x.r.pics.map((p, i) => bbox(p[k], R.pics[i] && R.pics[i][k])); });
        const row = { n, tid: c.tid, name: c.name, exp: c.exp, refKind: closedLike ? 'zones.json 404 (early fail-closed)' : 'manifest of ' + c.tid + ' 404', pxDiff: x.d, badRois: x.bad, bbox: bb, reshot: !!x.reshot, zones: x.r.zones, cbs: x.r.cbs, mode: x.r.mode };
        out.rows.push(row); console.log((x.bad.length ? 'DIFF ' : 'SAME ') + 'n' + n + ' ' + c.tid + ' | ' + c.name + ' | ' + JSON.stringify(x.d).slice(0, 150) + (x.bad.length ? ' bbox ' + JSON.stringify(bb).slice(0, 160) : '') + (x.reshot ? ' (same on re-shoot)' : ''));
      }
    }
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../vv-pagefaults2.' + TAG + '.json', JSON.stringify(out, null, 1)); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
