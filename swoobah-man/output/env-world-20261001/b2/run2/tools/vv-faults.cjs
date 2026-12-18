/* verotty M1c (copy of M1b) browser fault matrix (my 143 cases). node vv-faults.cjs [from] [to] ; appends JSON lines to ../vv-faults.<from>.jsonl */
const C = require(process.env.VVCASES || './vv-cases2.cjs'); const H = C.H; const fs = require('fs');
const from = +(process.argv[2] || 0), to = +(process.argv[3] || C.cases.length), out = __dirname + '/../vv-faults.' + (process.env.VVTAG || '') + from + '.jsonl';
const ENG = process.env.VVENGINE ? fs.readFileSync(process.env.VVENGINE, 'utf8') : null; const ENGMD5 = require('crypto').createHash('md5').update(ENG || fs.readFileSync(H.WT + '/js/envworld.js', 'utf8')).digest('hex');
const PINS = [1500, 7000, 12500]; const ROI = { zone1: [1790, 56, 650, 894], ztest: [1790 + H.DX, 56 + H.DY, 650, 894] };
async function measure(br, opts) {
  const t0 = Date.now(); if (ENG) opts = Object.assign({ engine: ENG }, opts); const o = await H.open(br, 'desktop', '?env=new', opts); const loadMs = Date.now() - t0;
  const zs = await H.zonesOf(o.page).catch((e) => ({ err: e.message })); const pics = [];
  if (zs.ready) { await H.settle(o.page, 'desktop'); await H.sniffReset(o.page); for (const T of PINS) { await H.pinAt(o.page, T); pics.push(await H.grab(o.page, ROI)); } }
  const sn = zs.ready ? await H.sniff(o.page) : null; await o.page.close(); return { zs, pics, sn, errs: o.errs, ztReqs: o.ztReqs.length, loadMs };
}
(async () => {
  await H.startServer(); let br;
  try {
    br = await H.launch(); const base = await measure(br, process.env.VVBASE1 ? { index: H.INDEX1 } : {});   /* B2 run 2: VVBASE1 = baseline on zone 1 alone (the WT zones.json now lists zone 2, which b9c2 could not load) */
    const ctl = await (async () => { const o = await H.open(br, 'desktop', '?env=new', {}); await o.page.evaluate(() => { const c = document.createElement('canvas').getContext('2d'); c.translate(NaN, 0); c.globalAlpha = 2; c.drawImage(c.canvas, Infinity, 0); }); const s = await H.sniff(o.page); await o.page.close(); return s; })();
    fs.appendFileSync(out, JSON.stringify({ baseline: true, engineMd5: ENGMD5, sniff: base.sn, errs: base.errs, sniffControl: ctl }) + '\n');
    for (let i = from; i < Math.min(to, C.cases.length); i++) {
      const c = C.cases[i]; let r;
      try { r = await measure(br, Object.assign({ index: H.INDEX2, man: c.build() }, c.opts || {})); } catch (e) { fs.appendFileSync(out, JSON.stringify({ i, n: c.n, e: c.e, crash: e.message.slice(0, 200) }) + '\n'); continue; }
      const zt = (r.zs.zones || []).find((z) => z.id === 'ztest'), z1 = (r.zs.zones || []).find((z) => z.id === 'zone1');
      const d1 = r.pics.map((p, k) => H.diff(p.zone1, base.pics[k].zone1)), dt = r.pics.map((p, k) => H.diff(p.ztest, base.pics[k].ztest));
      const pageErr = r.errs.filter((e) => /^pageerror|^TIMEOUT|^router/.test(e)), consoleErr = r.errs.filter((e) => /^console/.test(e) && !/404/.test(e));
      const dropped = !!(zt && !zt.ready), accepted = !!(zt && zt.ready), z1ok = !!(z1 && z1.ready);
      const clean = !r.sn || (r.sn.nonFinite === 0 && r.sn.alphaBad === 0), z1zero = d1.every((d) => d.px === 0), ztzero = dt.every((d) => d.px === 0), ztVisible = dt.some((d) => d.px > 0);
      const pass = c.e === 'drop' ? (dropped && z1ok && z1zero && ztzero && clean && !pageErr.length && !consoleErr.length) : (accepted && z1ok && z1zero && clean && !pageErr.length && !consoleErr.length && ztVisible);
      fs.appendFileSync(out, JSON.stringify({ i, n: c.n, e: c.e, outcome: dropped ? 'dropped' : accepted ? 'accepted' : 'other', pass, z1ok, z1px: d1.map((d) => d.px), ztpx: dt.map((d) => d.px), ztVisible, sniff: r.sn && { nf: r.sn.nonFinite, ab: r.sn.alphaBad, by: r.sn.byMethod, s: r.sn.samples.slice(0, 2) }, pageErr, consoleErr, ztReqs: r.ztReqs, why: zt && zt.failed, loadMs: r.loadMs, MiB: r.zs.MiB }) + '\n');
    }
  } finally { if (br) await br.close(); H.stopServer(); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
