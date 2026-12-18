const L = require('./vlib.cjs');
(async () => { let b; try { await L.startServer(); b = await L.launch();
  const { page } = await L.open(b, 'phone', '?env=new', 'v7'); await L.settle(page, 'phone');
  const r = await page.evaluate(async () => { const B = window.SwoobahBoardXL; const c0 = JSON.stringify(B.camera()); const v0 = JSON.stringify([B.view.x, B.view.y, B.view.scale]);
    B.camera({ zoom: 1.75, fx: 2100, fy: 520 }); window.pinDrift(1234); await new Promise(r => setTimeout(r, 600)); const c1 = JSON.stringify(B.camera()); const v1 = JSON.stringify([B.view.x, B.view.y, B.view.scale]);
    return { c0, v0, c1, v1, keys: Object.keys(window.SwoobahXLPlay).filter(k => /cam|place|follow|zoom/i.test(k)) }; });
  console.log(JSON.stringify(r)); } finally { if (b) await b.close(); L.stopServer(); } })();
