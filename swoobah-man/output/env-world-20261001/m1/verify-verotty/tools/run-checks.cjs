/* run the maker's raw 22-check recorder on MY server/port, output into my folder; then judge (maker judge + my own reading in VERDICT) */
const L = require('./vlib.cjs'); const cp = require('child_process'), path = require('path');
(async () => { try { await L.startServer();
  const r = cp.spawnSync(process.execPath, [path.join(L.ENV, 'm1/tools/checks.cjs'), '--port', '5476', '--out', path.join(L.VV, 'checks-raw-v7.json')], { env: process.env, encoding: 'utf8', timeout: 1500000 });
  console.log((r.stdout || '').slice(-1500), (r.stderr || '').slice(-800), 'exit', r.status);
} finally { L.stopServer(); } })();
