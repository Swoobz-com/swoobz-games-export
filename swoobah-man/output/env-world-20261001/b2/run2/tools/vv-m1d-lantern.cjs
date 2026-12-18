/* verotty M1d line 4: census().lantern.guard in real pages (desktop + phone, unreduced and reduced), plus must-fail controls (lanternAlpha removed; board formula drifted). */
const L = require('./vv-m1d-pagefaults.cjs'); const { H, fs, ENGINE, setup, MD5 } = L; const out = { md5: MD5, rows: [] };
const GUARD = 'var E=window.SwoobahEnvWorld, c=E&&E.census(); ({guard: c&&c.lantern.guard, drift: c&&c.lantern.drift, mean: c&&c.lantern.mean, ready: c&&c.ready, failed: c&&c.failed, a00: typeof window.SwoobahBoardXL.lanternAlpha==="function" ? window.SwoobahBoardXL.lanternAlpha(0,0) : null, reduced: E&&E.reduced()})';
async function arm(br, vp, name, o) {
  o = o || {}; const p = await H.open(br, vp, '?env=new', { nowait: true, rm: !!o.rm, engine: ENGINE, onNewDoc: setup(o.fault || 'return false;', {}) + ';window.__errCount=0;(function(){var e=console.error;console.error=function(){window.__errCount++;return e.apply(console,arguments);};})();' });
  await p.page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
  await p.page.waitForFunction('(function(){var E=window.SwoobahEnvWorld;if(!E)return false;var c=E.census();return !!(c.ready||c.failed);})()', { timeout: 60000 }).catch(() => {});
  await H.sleep(1200);
  const r1 = await p.page.evaluate(GUARD); const row = { vp, name, atLoad: r1, errsAtLoad: await p.page.evaluate('window.__errCount') };
  if (o.rm) { await p.page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]); await H.sleep(1500); row.afterRmOff = await p.page.evaluate(GUARD); await p.page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]); await H.sleep(800); row.afterRmOnAgain = await p.page.evaluate(GUARD); }
  await H.sleep(2500); row.errsAfter3s = await p.page.evaluate('window.__errCount'); row.pageerrors = p.errs.filter((e) => /^pageerror/.test(e)).length; row.consoleErrs = p.errs.filter((e) => /^console/.test(e)).map((e) => e.slice(0, 90)).slice(0, 3);
  await p.page.close(); out.rows.push(row); console.log(JSON.stringify(row).slice(0, 700));
}
(async () => {
  await H.startServer(); let br; try { br = await H.launch();
    for (const vp of ['desktop', 'phone']) {
      await arm(br, vp, 'unreduced (expect ok)');
      await arm(br, vp, 'reduced at load, then off, then on again (expect pending -> ok)', { rm: true });
      await arm(br, vp, 'CONTROL lanternAlpha removed (expect DRIFT + 1 error)', { fault: 'if (name==="lanternGuard") { delete window.SwoobahBoardXL.lanternAlpha; } return false;' });
      await arm(br, vp, 'CONTROL board formula drifted +0.01 (expect DRIFT + 1 error)', { fault: 'if (name==="lanternGuard" && !window.__drifted) { window.__drifted = 1; var o = window.SwoobahBoardXL.lanternAlpha; window.SwoobahBoardXL.lanternAlpha = function (t, p) { return o(t, p) + 0.01; }; } return false;' });
    }
  } finally { if (br) await br.close(); H.stopServer(); fs.writeFileSync(__dirname + '/../vv-lantern.json', JSON.stringify(out, null, 1)); }
})().catch((e) => { console.error('FATAL', e); H.stopServer(); process.exit(1); });
