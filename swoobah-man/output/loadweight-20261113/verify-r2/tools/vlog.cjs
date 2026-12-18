// vlog.cjs (verotty): --require preload. Logs every request any http.createServer in the process answers (url, status, content-type) to $VLOG_FILE as JSON lines.
// Lets a gate's own in-process server be audited without editing the gate: which images (ship webp vs png) the page really asked for.
const http = require('http'); const fs = require('fs'); const mod = require('module');
const file = process.env.VLOG_FILE;
if (file) {
  const orig = http.createServer;
  http.createServer = function () {
    const srv = orig.apply(this, arguments);
    srv.on('request', (req, res) => { res.on('finish', () => { try { fs.appendFileSync(file, JSON.stringify({ u: req.url, s: res.statusCode, ct: res.getHeader('content-type') || null, pid: process.pid }) + '\n'); } catch (e) {} }); });
    return srv;
  };
  mod.syncBuiltinESMExports();
}
