const L = require('./vlib.cjs'), fs = require('fs'), path = require('path');
const du = (f) => 'data:image/png;base64,' + fs.readFileSync(path.join(L.VV, 'frames', f)).toString('base64');
const STUB = 'window.SwoobahEnvWorld={load:function(cb){var im=new Image();im.onload=im.onerror=function(){cb(false)};im.src=window.SwoobahBoardXL.PLATE_SRC},onReducedChange:function(){},onNeedsPaint:function(){},ready:function(){return false},census:function(){return {failed:"stub",zones:[],surfaces:[]}},staleFrame:function(){return false}};';
(async () => {
  let b; const out = {};
  try {
    await L.startServer(); b = await L.launch(); const C = await L.comparator(b);
    const { page, errs } = await L.open(b, 'desktop', '?env=new', { engine: STUB }, { noEnvWait: true }); await L.sleep(2500); await L.settle(page, 'desktop');
    await page.evaluate(() => window.pinDrift(1234)); await L.sleep(150); await L.quiet(page); const d = await page.evaluate("document.getElementById('screen').toDataURL('image/png')"); L.save(d, path.join(L.VV, 'frames', 's9-STUBP-pin4200.png')); await page.close();
    out.errs = errs; out.DEF_vs_STUBP = await C.cmp(du('s9-DEF-pin4200.png'), du('s9-STUBP-pin4200.png')); out.NEW_vs_STUBP = await C.cmp(du('s9-NEW-pin4200.png'), du('s9-STUB-pin4200.png'));
    L.writeJson('s9e.json', out); console.log(JSON.stringify(out).slice(0, 1500));
  } finally { if (b) await b.close(); L.stopServer(); }
})().catch((e) => { console.error(e); process.exit(1); });
