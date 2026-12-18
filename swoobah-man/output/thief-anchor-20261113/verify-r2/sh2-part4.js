  fs.writeFileSync(HERE + 'sh2-' + vk + '-' + uk + '-' + which + '.json', JSON.stringify(res));
  const o = res.out;
  const stat = (arr) => {
    const v = arr.filter((x) => x.sh && x.sh.fx !== undefined);
    if (!v.length) return 'none';
    const d = v.map((x) => Math.hypot(x.sh.fx, x.sh.fy)), fy = v.map((x) => x.sh.fy), fx = v.map((x) => x.sh.fx);
    const r3 = (a, f) => Math[f](...a).toFixed(3);
    return 'n=' + v.length + ' maxDist=' + r3(d, 'max') + ' fx[' + r3(fx, 'min') + ',' + r3(fx, 'max') + '] fy[' + r3(fy, 'min') + ',' + r3(fy, 'max') + ']';
  };
  console.log(vk, uk, which, 'canvas', res.canvas, 'vp', res.vp, 'rows', res.minR, res.maxR);
  console.log(' thief   ', stat(o.filter((x) => x.who === 'thief')));
  for (const f of ['U', 'D', 'L', 'R']) console.log('   thief  f=' + f, stat(o.filter((x) => x.who === 'thief' && x.f === f)));
  for (let gi = 0; gi < 4; gi++) {
    console.log(' ghost' + gi, stat(o.filter((x) => x.who === 'ghost' + gi)));
    if (gi === 0) for (const f of ['U', 'D', 'L', 'R']) console.log('   ghost0 f=' + f, stat(o.filter((x) => x.who === 'ghost0' && x.f === f)));
  }
  console.log(' warden  ', stat(o.filter((x) => x.who === 'warden')));
  for (const f of ['U', 'D', 'L', 'R']) console.log('   warden f=' + f, stat(o.filter((x) => x.who === 'warden' && x.f === f)));
  console.log(' sample errors', o.filter((x) => (x.sh && x.sh.err) || x.err).length, 'skipped', o.filter((x) => x.skip).length, 'pageerrors', JSON.stringify(p.__errs));
  await p.close();
} finally { await b.close(); }
