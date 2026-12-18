const L = require('./vlib.cjs');
(async () => { let b; try { await L.startServer(); b = await L.launch(); const { page } = await L.open(b, 'desktop', '', 'v7', { noEnvWait: true }); await L.sleep(1500);
  console.log(await page.evaluate("typeof window.SwoobahXLPlay + ' ' + typeof window.SwoobahXLPlay.__readout + ' ' + typeof window.SwoobahXLPlay.__pos"));
  console.log(JSON.stringify(await page.evaluate("JSON.stringify(window.SwoobahXLPlay.__readout())")).slice(0, 400));
  console.log(JSON.stringify(await page.evaluate("JSON.stringify(window.SwoobahXLPlay.__pos())")).slice(0, 200));
} finally { if (b) await b.close(); L.stopServer(); } })().catch((e) => { console.error(e.message.slice(0, 300)); process.exit(1); });
