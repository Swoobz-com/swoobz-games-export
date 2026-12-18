/* t13r2: the E1 event start times (to attribute the S15 dy steps in togglecheck resume windows to the eruption nudge) */
const L = require('./vlib.cjs');
(async () => { const b = await L.launch(); try { const o = await L.openPage(b, 'desktop', '?env=new'); const r = await o.page.evaluate(() => window.SwoobahEnvWorld.eventStarts(4)); console.log(JSON.stringify(r)); L.fs.writeFileSync(__dirname + '/final/evstarts.json', JSON.stringify(r)); } finally { await b.close(); } })();
