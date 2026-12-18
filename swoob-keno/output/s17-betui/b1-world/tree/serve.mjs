/* Static file server for the greybox. No deps.
 *   node serve.mjs [port]            default 5330, plain http on LOOPBACK only (127.0.0.1 + ::1; S11 round 5)
 *   node serve.mjs [port] --https    LOCAL PHONE TEST ONLY (S11 T5): https with a locally generated certificate, on every interface
 * Serves this folder only. Kill it when you are done — one live server per game.
 *
 * Why https: the game needs crypto.subtle (framework/fair.js), which a browser only gives a SECURE CONTEXT: https, or http://localhost.
 * A phone opening http://<pc-ip>:5330 over Wi-Fi is neither, so the game does not start there.
 *  - Android: no https needed. USB debugging + Chrome port forwarding (chrome://inspect on the PC -> Port forwarding 5330 ->
 *    localhost:5330), or `adb reverse tcp:5330 tcp:5330`; the phone then opens http://localhost:5330/ (localhost = secure context).
 *  - iPhone: `--https`. On first use this makes a small local certificate authority (valid 30 days, name-constrained to localhost, the
 *    private LAN ranges and, as a single /32 each, any non-private IPv4 address this PC has) and a server certificate for localhost, 127.0.0.1 and this PC's current Wi-Fi/LAN IPv4 addresses (openssl
 *    from Git for Windows, or $OPENSSL). The files live in KENO_CERT_DIR (default
 *    ~/.swoob-keno-https), OUTSIDE the game folder: nothing here is ever published. The CA certificate (public part only) is also offered
 *    at /__keno-ca.crt for the iPhone to install; the private keys are never served. In this mode ONLY the files the game loads are
 *    served (an allow-list); the default http mode is unchanged apart from a small deny-list. Remove the profile from the iPhone after the test.
 */
import { createServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { readFile, mkdir, writeFile, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { networkInterfaces, homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join, normalize, extname, sep } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const HTTPS = args.includes('--https');
const PORT = Number(args.find(a => !a.startsWith('--')) || 5330);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.wav': 'audio/wav', '.opus': 'audio/ogg', '.m4a': 'audio/mp4',   // B1: the audio-b1 packs
};
const CERT_DIR = process.env.KENO_CERT_DIR || join(homedir(), '.swoob-keno-https');
const CA_ROUTE = '/__keno-ca.crt';
const ADAPTER = {};   // https mode: IPv4 address -> adapter name (filled by lanIPv4)
const ALLOW = [/^index\.html$/, /^styles(\.b1)?\.css$/, /^js\/[^/]+\.js$/, /^framework\/[^/]+\.(js|css)$/, /^art\/.+\.(png|webp|jpg|ttf|woff2)$/, /^vendor\/.+\.js$/, /^art-b1\/.+\.webp$/, /^fonts\/b1\/.+\.woff2$/, /^ui-(s17|v2)\/[^/]+\.(js|css)$/, /^audio-b1\/(sfx|opus|aac)\/[^/]+\.(wav|opus|m4a)$/];   // --https allow-list (m5). B1: + art-b1, fonts/b1, ui-s17 + ui-v2 (the look-N console; n3 lacked them, so look N 403'd on https) and audio-b1 (the audio maker's B1 packs, its BUILD-LOG hand-off)
// https mode (S11 F5): certificate lifetime and the CA's name constraints (see ensureCert); declared here, before the top-level await
const DAYS = 30, RENEW_S = 2 * 86400;
const PRIVATE = [['127.0.0.0', '255.0.0.0'], ['10.0.0.0', '255.0.0.0'], ['172.16.0.0', '255.240.0.0'], ['192.168.0.0', '255.255.0.0']];
const ip4 = a => a.split('.').reduce((v, x) => ((v << 8) | +x) >>> 0, 0);
const inRange = (ip, [net, mask]) => ((ip4(ip) & ip4(mask)) >>> 0) === ((ip4(net) & ip4(mask)) >>> 0);
let CONSTRAINTS = '';

/* S11 F1: one bad request must never stop the server (it listens on the LAN in --https mode). A malformed %-escape is 400; any other
 * failure in the handler is 500 on that request only; the path must stay INSIDE this folder (checked with a trailing separator, so a
 * sibling folder whose name starts with this one is refused too). */
const ROOT = here.endsWith(sep) ? here : here + sep;
async function handler(req, res) {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); } catch { res.writeHead(400, { 'Content-Type': 'text/plain' }).end('400 bad request'); return; }
  if (rel.includes('\0')) { res.writeHead(400, { 'Content-Type': 'text/plain' }).end('400 bad request'); return; }
  if (HTTPS && rel === CA_ROUTE) {   // the CA's PUBLIC certificate only (for the iPhone profile), read from the cert folder
    try { res.writeHead(200, { 'Content-Type': 'application/x-x509-ca-cert', 'Content-Disposition': 'attachment; filename="swoob-keno-local-ca.crt"', 'Cache-Control': 'no-store' }).end(await readFile(join(CERT_DIR, 'ca.crt'))); }
    catch { res.writeHead(404).end('no ca'); }
    return;
  }
  if (rel === '/') rel = '/index.html';
  // S11 m7 deny-list (both modes): dotfiles and dot-folders, ':' (NTFS alternate streams "::$DATA", drive paths), a trailing dot or
  // space (Windows drops it: "serve.mjs." IS serve.mjs), '~' (8.3 short names), ANY file named serve.mjs (the snapshot copies too) and
  // any browser-profile/ folder (round 4 m5: art/**/browser-profile/ holds Chrome profiles of the art tools).
  const segs = rel.split(/[\\/]+/).filter(Boolean), low = segs.map(x => x.toLowerCase());
  if (segs.some(x => x.startsWith('.') || /[.\s]$/.test(x) || x.includes('~')) || rel.includes(':') || low[low.length - 1] === 'serve.mjs'
    || low.includes('browser-profile')) { res.writeHead(403, { 'Content-Type': 'text/plain' }).end('403'); return; }
  // S11 round 4 m5: --https (the LAN phone mode) serves an ALLOW-LIST of what the game loads at runtime (measured: index.html,
  // styles.css, js/*.js, framework/*.{js,css}, art/**/*.{png,ttf}, vendor/**/*.js); HANDOFF, docs, gates, output, tools, audio drafts and
  // everything else are 403. The default http mode stays open (the gates load snapshots from /output/ through it).
  if (HTTPS && !ALLOW.some(re => re.test(low.join('/')))) { res.writeHead(403, { 'Content-Type': 'text/plain' }).end('403'); return; }
  const path = join(here, normalize(rel).replace(/^([/\\])+/, ''));
  if (!path.startsWith(ROOT)) { res.writeHead(403).end('no'); return; }
  try {
    const body = await readFile(path);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(path)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    }).end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('404 ' + rel);
  }
}
const safe = (req, res) => handler(req, res).catch(() => { try { if (!res.headersSent) res.writeHead(500); res.end(); } catch { /* socket gone */ } });
const keepAlive = server => server.on('clientError', (e, socket) => { try { socket.destroy(); } catch { /* gone */ } });

if (!HTTPS) {
  // S11 round 5 (m2): LOOPBACK only (127.0.0.1 and ::1). Plain http over the LAN is useless (no secure context) and would expose HANDOFF,
  // gates and math-check; the Android route (USB port forwarding to localhost) and every gate (http://localhost) still work.
  keepAlive(createServer(safe)).listen(PORT, '127.0.0.1', () => console.log('swoob-keno → http://localhost:' + PORT + '/'));
  const v6 = keepAlive(createServer(safe)); v6.on('error', e => { console.warn(`[serve] ::1 not served (${e.code || e.message}) - if another server holds [::1]:${PORT}, 'localhost' may reach THAT one; stop it or use http://127.0.0.1:${PORT}/`); }); v6.listen(PORT, '::1');
} else {
  const ips = lanIPv4();
  const { key, cert, made, newCa } = await ensureCert(ips);
  keepAlive(createHttpsServer({ key, cert }, safe)).listen(PORT, '0.0.0.0', () => {
    console.log(`swoob-keno (https, LOCAL PHONE TEST ONLY) → https://localhost:${PORT}/`);
    for (const ip of ips) console.log(`  phone on the same Wi-Fi: https://${ip}:${PORT}/   (${ADAPTER[ip]})`);
    if (!ips.length) console.log('  no Wi-Fi/LAN IPv4 address found: connect the PC to the network and restart');
    console.log(`  certificate folder (outside the game, never publish): ${CERT_DIR}${made ? '  [created now]' : ''}`);
    if (newCa) console.log('  NEW local CA (first run, expired, or its names changed): install it on the iPhone (again) and remove any old profile');
    console.log(`  the CA is valid ${DAYS} days and can only vouch for: ${CONSTRAINTS.replace(/permitted;/g, '')}`);
    console.log(`  iPhone: install ${join(CERT_DIR, 'ca.crt')} once (or open https://${ips[0] || '<pc-ip>'}:${PORT}${CA_ROUTE}), then trust it`);
    console.log('  Windows may ask to allow node.js on private networks: allow it, or the phone cannot connect.');
  });
}

// every non-internal IPv4 with its adapter name (ADAPTER); home Wi-Fi ranges (192.168.x, 10.x) first, virtual adapters (WSL / Hyper-V) last
function lanIPv4() {
  const out = [];
  for (const [name, list] of Object.entries(networkInterfaces())) for (const a of list || []) {
    if ((a.family === 'IPv4' || a.family === 4) && !a.internal && !a.address.startsWith('169.254.')) { out.push(a.address); ADAPTER[a.address] = name; }
  }
  const rank = ip => (/vethernet|wsl|hyper-v|virtualbox|vmware/i.test(ADAPTER[ip]) ? 2 : /^(192\.168|10)\./.test(ip) ? 0 : 1);
  return [...new Set(out)].sort((a, b) => rank(a) - rank(b));
}
function opensslBin() {
  for (const bin of [process.env.OPENSSL, 'openssl', 'C:/Program Files/Git/usr/bin/openssl.exe', 'C:/Program Files/Git/mingw64/bin/openssl.exe'].filter(Boolean)) {
    try { execFileSync(bin, ['version'], { stdio: 'ignore' }); return bin; } catch { /* next */ }
  }
  throw new Error('openssl not found: install Git for Windows or set OPENSSL=<path to openssl.exe>');
}
function exists(p) { return access(p).then(() => true, () => false); }
/* S11 F5: a local CA with NAME CONSTRAINTS (it can only vouch for localhost, loopback and the private LAN ranges, plus any non-private
 * address this PC actually has, as a single /32), valid DAYS days, and a server certificate it signs (same DAYS, subjectAltName,
 * extendedKeyUsage serverAuth). Both are re-made when they expire within RENEW_S, when the constraint list changes (CA) or the IP list
 * changes (server). iOS: install the CA as a profile AND switch it on under Settings > General > About > Certificate Trust Settings;
 * remove it after the test. The keys stay in CERT_DIR, outside the game folder; only ca.crt is ever served. */

async function ensureCert(ips) {
  await mkdir(CERT_DIR, { recursive: true });
  const f = n => join(CERT_DIR, n), ssl = opensslBin(), run = a => execFileSync(ssl, a, { stdio: 'pipe' });
  const fresh = crt => { try { run(['x509', '-in', crt, '-noout', '-checkend', String(RENEW_S)]); return true; } catch { return false; } };
  const extra = ips.filter(ip => !PRIVATE.some(r => inRange(ip, r))).map(ip => `permitted;IP:${ip}/255.255.255.255`);
  CONSTRAINTS = ['permitted;DNS:localhost', ...PRIVATE.map(([a, m]) => `permitted;IP:${a}/${m}`), ...extra].join(',');
  const sans = ['DNS:localhost', 'IP:127.0.0.1', ...ips.map(ip => 'IP:' + ip)].join(',');
  const read = async n => ((await exists(f(n))) ? (await readFile(f(n), 'utf8')).trim() : '');
  let made = false, newCa = false;
  if (!(await exists(f('ca.key'))) || !(await exists(f('ca.crt'))) || !fresh(f('ca.crt')) || (await read('ca.constraints')) !== CONSTRAINTS) {
    run(['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', String(DAYS), '-keyout', f('ca.key'), '-out', f('ca.crt'),
      '-subj', '/CN=SWOOB KENO local test CA', '-addext', 'basicConstraints=critical,CA:TRUE', '-addext', 'keyUsage=critical,keyCertSign,cRLSign',
      '-addext', `nameConstraints=critical,${CONSTRAINTS}`]);
    await writeFile(f('ca.constraints'), CONSTRAINTS + '\n');
    made = newCa = true;
  }
  if (made || (await read('server.sans')) !== sans || !(await exists(f('server.crt'))) || !(await exists(f('server.key'))) || !fresh(f('server.crt'))) {
    await writeFile(f('server.ext'), `basicConstraints=CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=${sans}\n`);
    run(['req', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-keyout', f('server.key'), '-out', f('server.csr'), '-subj', '/CN=swoob-keno local test']);
    run(['x509', '-req', '-sha256', '-days', String(DAYS), '-in', f('server.csr'), '-CA', f('ca.crt'), '-CAkey', f('ca.key'), '-CAcreateserial', '-out', f('server.crt'), '-extfile', f('server.ext')]);
    await writeFile(f('server.sans'), sans + '\n');
    made = true;
  }
  return { key: await readFile(f('server.key')), cert: Buffer.concat([await readFile(f('server.crt')), await readFile(f('ca.crt'))]), made, newCa };
}
