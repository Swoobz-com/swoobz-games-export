const M = require('./vv-m1d-pagefaults-main.cjs'); const { CASES, out, ROI, H, fs, shot, TAG } = M;
const dpx = (a, b) => { const r = {}; Object.keys(ROI).forEach((k) => { r[k] = a.pics.map((p, i) => (b.pics[i] ? H.diff(p[k], b.pics[i][k]).px : -9)); }); return r; };
(async () => {
  await H.startServer(); let br;
  try {
    br = await H.launch(); const base = {}, old = {};
    const sel = process.env.VVSEL ? process.env.VVSEL.split(',').map(Number) : null; const only = process.env.VVONLY || '';
    for (const n of [1, 2, 3]) { if (sel && sel.indexOf(n) < 0) continue;
      base[n] = await shot(br, n, { fault: 'return false;' }); old[n] = await shot(br, n, { fault: 'return false;', indexNull: true });
      console.log('BASE', n, base[n].zones.join(','), 'mode', base[n].mode, 'old-mode', old[n].mode, 'old-vs-base', JSON.stringify(dpx(old[n], base[n])).slice(0, 120));
      for (const c of CASES.filter((q) => q.n === n && (!only || q.name.indexOf(only) >= 0))) {
        let r = await shot(br, n, c); const calc = (r) => { const vsBase = dpx(r, base[n]), vsOld = dpx(r, old[n]); const z = r.zones || [];
          let ok = r.term && r.cbs && r.cbs.length === 1 && ((r.ready && r.cbs[0] === true && !r.failed) || (!r.ready && r.failed && r.cbs[0] === false)) && !r.errs.some((e) => /^pageerror/.test(e)) && !(r.sn && r.sn.nonFinite);
          const notes = [];
          if (c.exp === 'closed' || (c.exp === 'drop' && n === 1)) { if (r.ready || r.mode !== 'old') { ok = false; notes.push('not fail-closed (ready=' + r.ready + ' mode=' + r.mode + ')'); } Object.keys(ROI).slice(0, n).forEach((k) => { if (vsOld[k].some((x) => x !== 0)) { ok = false; notes.push('ROI ' + k + ' differs from the old board ' + vsOld[k]); } }); }
          else if (c.exp === 'drop') { if (!r.ready) { ok = false; notes.push('env failed: ' + r.failed); } z.forEach((q) => { const id = q.split(':')[0], dropped = /DROP/.test(q); if ((id === c.tid) !== dropped) { ok = false; notes.push('wrong zone state ' + q); } });
            Object.keys(ROI).slice(0, n).forEach((k) => { const ref = k === c.tid ? vsOld[k] : vsBase[k]; if (ref.some((x) => x !== 0)) { ok = false; notes.push('ROI ' + k + ' vs ' + (k === c.tid ? 'old board' : 'healthy') + ' = ' + ref); } }); }
          else if (c.exp === 'ready') { if (!r.ready || z.some((q) => /DROP/.test(q))) { ok = false; notes.push('expected all ready ' + z.join(',')); } Object.keys(ROI).slice(0, n).forEach((k) => { if (vsBase[k].some((x) => x !== 0)) { ok = false; notes.push('ROI ' + k + ' vs healthy ' + vsBase[k]); } }); }
          return { ok, notes, vsBase, vsOld }; };
        let j = calc(r); if (!j.ok && j.notes.some((x) => /^ROI/.test(x))) { const r2 = await shot(br, n, c); const j2 = calc(r2); if (j2.ok) { j2.notes.push('(passed on re-shoot: first try ' + j.notes.join('; ') + ')'); } r = r2; j = j2; }
        const row = { n, tid: c.tid, name: c.name, exp: c.exp, ok: j.ok, notes: j.notes, cbs: r.cbs, ready: r.ready, mode: r.mode, guard: r.guard, waiters: r.waiters, zones: r.zones, failed: r.failed, nonFinite: r.sn && r.sn.nonFinite, errs: r.errs.slice(0, 3) };
        out.rows.push(row); console.log((j.ok ? 'PASS ' : 'FAIL ') + 'n' + n + ' ' + c.tid + ' | ' + c.name + ' | cbs=' + JSON.stringify(r.cbs) + ' ready=' + r.ready + ' mode=' + r.mode + ' waiters=' + r.waiters + ' guard=' + r.guard + ' | ' + (r.zones || []).join(',') + ' | ' + j.notes.join('; '));
      }
    }
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../vv-pagefaults.' + TAG + '.json', JSON.stringify(out, null, 1)); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
