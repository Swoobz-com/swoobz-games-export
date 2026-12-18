/* smoke: zone1-only baseline + a valid 2-zone page; times a load; proves the sniffer sees calls */
const H = require('./vv-page.cjs');
(async () => {
  const pid = await H.startServer(); console.log('server pid', pid, 'port', H.PORT); let br;
  try {
    br = await H.launch();
    let t0 = Date.now(); const a = await H.open(br, 'desktop', '?env=new', {}); await H.settle(a.page, 'desktop');
    console.log('zone1-only ms', Date.now() - t0, JSON.stringify(await H.zonesOf(a.page)).slice(0, 400));
    for (const T of [1500, 7000]) { await H.pinAt(a.page, T); console.log('pin', T, JSON.stringify(await H.sniff(a.page))); }
    console.log('errs', a.errs); await a.page.close();
    t0 = Date.now(); const man = JSON.stringify(H.shifted());
    const b = await H.open(br, 'desktop', '?env=new', { index: H.INDEX2, man }); await H.settle(b.page, 'desktop');
    console.log('2-zone ms', Date.now() - t0, JSON.stringify(await H.zonesOf(b.page)).slice(0, 700), 'zt reqs', b.ztReqs.length);
    await H.pinAt(b.page, 7000); console.log('sniff', JSON.stringify(await H.sniff(b.page))); console.log('errs', b.errs);
  } finally { if (br) await br.close(); H.stopServer(); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
