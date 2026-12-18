/* verotty: start serve.mjs on 5482 (port pre-checked), run the maker's checks.cjs against it, kill ONLY my own server child. */
const cp = require('child_process'), net = require('net'), path = require('path');
const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man', PORT = 5482;
(async () => {
  await new Promise((res, rej) => { const s = net.createServer(); s.once('error', () => rej(new Error('port busy'))); s.listen(PORT, '127.0.0.1', () => s.close(res)); });
  const srv = cp.spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: WT, stdio: 'ignore' });
  let code = 1;
  try {
    for (let i = 0; i < 50; i++) { try { const r = await fetch('http://127.0.0.1:' + PORT + '/boardxl.html'); if (r.ok) break; } catch (e) {} await new Promise((r) => setTimeout(r, 200)); }
    const out = path.join(__dirname, '..', '..', 'checks-raw.json');
    const r = cp.spawnSync(process.execPath, [path.join(__dirname, 'checks.cjs'), '--port', String(PORT), '--out', out], { stdio: 'inherit', cwd: __dirname });
    code = r.status;
  } finally { try { srv.kill(); } catch (e) {} }
  console.log('checks exit', code); process.exit(code);
})().catch((e) => { console.error('FATAL', e.message); process.exit(1); });
