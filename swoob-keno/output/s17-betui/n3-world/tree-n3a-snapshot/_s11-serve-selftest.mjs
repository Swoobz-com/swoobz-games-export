// S11 F1 + F5 · serve.mjs self-test (no browser, no timing). Starts serve.mjs as a child on KENO_PORT (default 5342), in both modes,
// with a throwaway certificate folder OUTSIDE the game (deleted at the end), and sends raw requests:
//  F1 SURVIVES: a malformed %-escape (/%E0%A4%A) -> 400 and the server still answers; NUL (%00) -> 400; traversal -> never 200 and never
//     a file from outside the folder: raw ../, encoded %2e%2e%2f, backslashes, and a SIBLING folder whose name starts with this one
//     (../swoob-keno-x/...) -> never 200 (the target file exists only in the parent folder); /__keno-ca.crt is 404 in http mode and in https mode
//     serves EXACTLY ca.crt (no private key). The server process is still alive at the end.
//  F5 CA: nameConstraints critical (localhost, 127/8, 10/8, 172.16/12, 192.168/16), CA + server certificate valid <= 30 days, the chain
//     verifies (Node TLS) on the LAN IP; openssl verify of a leaf this CA signs for 8.8.8.8 must FAIL (the constraint bites), for
//     192.168.1.5 must pass.
//  MUST-FAIL CONTROL: the s11-t serve.mjs (output/s11-t-snapshot/serve.mjs) must die on the malformed request.
//  m7 (S11 round 3): the deny-list (serve.mjs in any spelling Windows resolves to it, dotfiles, ::$DATA; output/ in --https mode);
//     control: the s11-t2 serve.mjs serves its own source.
// Run from swoob-keno/:  node _s11-serve-selftest.mjs
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import https from 'node:https';
import { readFileSync, rmSync, mkdtempSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url)), PORT = +(process.env.KENO_PORT || 5342);
const TMP = mkdtempSync(join('C:/Users/Erstr/swoobz-archive', 'keno-serve-selftest-'));
const out = []; let fails = 0, faults = 0;
const verdict = (ok, name, info, mustFail = false) => { const good = mustFail ? !ok : ok; if (!good) fails++; if (mustFail && ok) faults++; out.push(`${good ? 'OK  ' : 'BAD '} ${mustFail ? '[must-fail control ' + (ok ? 'PASSED = BAD' : 'FAILED = good') + '] ' : ''}${name} ${ok ? 'PASS' : 'FAIL'} ${info}`); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OPENSSL = ['C:/Program Files/Git/usr/bin/openssl.exe', 'openssl'].find(b => { try { execFileSync(b, ['version'], { stdio: 'ignore' }); return true; } catch { return false; } });
const lan = Object.values(networkInterfaces()).flat().filter(a => a && (a.family === 'IPv4' || a.family === 4) && !a.internal && /^192\.168\./.test(a.address)).map(a => a.address)[0] || '127.0.0.1';

function start(script, args, env = {}) {
  const child = spawn(process.execPath, [script, String(PORT), ...args], { cwd: dirname(script), env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  const st = { child, exited: null, log: '' }; child.stdout.on('data', d => { st.log += d; }); child.stderr.on('data', d => { st.log += d; }); child.on('exit', c => { st.exited = c ?? 'signal'; });
  return st;
}
async function up(st, scheme) { for (let i = 0; i < 80; i++) { await sleep(100); if (st.exited != null) return false; if (/→ http/.test(st.log)) return true; } return false; }
function req(scheme, path, ca, host = '127.0.0.1') {
  return new Promise(res => {
    const lib = scheme === 'https' ? https : http, body = [];
    const r = lib.request({ host, port: PORT, path, method: 'GET', ca, servername: undefined, timeout: 3000 }, x => { const au = x.socket ? x.socket.authorized : null; x.on('data', d => body.push(d)); x.on('end', () => res({ code: x.statusCode, body: Buffer.concat(body), authorized: au })); });
    r.on('error', e => res({ code: 'ERR ' + e.code })); r.on('timeout', () => { r.destroy(); res({ code: 'TIMEOUT' }); }); r.end();
  });
}
// every probe asks for AGENTS.md, which exists in the PARENT folder and not in the game: a 200 would be an escape. (The URL parser and
// path.normalize already clamp a leading ../ at the root; the trailing-separator check is defence in depth behind them.)
const TRAVERSAL = [['raw ../', '/../AGENTS.md'], ['raw ../../', '/../../AGENTS.md'], ['encoded %2e%2e%2f', '/%2e%2e%2fAGENTS.md'], ['encoded %2e%2e%5c', '/%2e%2e%5cAGENTS.md'],
  ['backslashes', '/..\\AGENTS.md'], ['double-encoded', '/%252e%252e%252fAGENTS.md'], ['sibling folder prefix', '/../swoob-keno-x/index.html'], ['absolute drive path', '/C:/Windows/win.ini']];
// S11 m7 deny-list: must be 403 (never 200); output/ only in --https mode
const DENY = [['serve.mjs', '/serve.mjs'], ['SERVE.MJS', '/SERVE.MJS'], ['trailing dot', '/serve.mjs.'], ['trailing space', '/serve.mjs%20'], ['::$DATA', '/serve.mjs::$DATA'],
  ['8.3 short name', '/SERVE~1.MJS'], ['dotfile', '/.gitignore'], ['dot-folder', '/.git/config'], ['encoded dot-folder', '/%2egit/config'], ['nested ::$DATA', '/js/game.js::$DATA']];
// round 4 m5: --https allow-list (403 for everything the game does not load) + the http deny additions
const HTTPS_DENY = [['HANDOFF.md', '/HANDOFF.md'], ['docs', '/docs/HIT-RULES-D14.md'], ['gate', '/_s10-game-harness.mjs'], ['output', '/output/s11-t.diff'], ['tools', '/tools/s10_art_modules.mjs'],
  ['package.json', '/package.json'], ['art review .md', '/art/s10-muzzle/REVIEW-artotty.md'], ['art grammar .md', '/art/THEME-AND-GRAMMAR.md'], ['art python', '/art/s8/tools.py'], ['audio drafts', '/audio-concept-s9/MODULE.md'], ['math-check', '/math-check.mjs']];
const HTTPS_ALLOW = [['/', '/'], ['index', '/index.html'], ['styles', '/styles.css'], ['js', '/js/game.js'], ['audio data', '/js/keno-audio-data-opus.js'], ['perf meter (?perf=1)', '/js/perf.js'], ['framework js', '/framework/fair.js'], ['framework css', '/framework/arcade.css'],
  ['art ttf', '/art/s8/font/LilitaOne-Regular.ttf'], ['art png', '/art/r3/rig/v2/look_f0seat_mouth_x4_prev_vs_new.png'], ['vendor', '/vendor/spine-canvas-4.3.13/spine-canvas.min.js']];
const PROFILE = '/art/r3/backdrop/revision-20260919/desktop-density/browser-profile/Local%20State';
async function allowSuite(ca) {
  const d = []; for (const [n, p] of HTTPS_DENY) d.push([n, (await req('https', p, ca)).code]);
  const a = []; for (const [n, p] of HTTPS_ALLOW) a.push([n, (await req('https', p, ca)).code]);
  const prof = (await req('https', PROFILE, ca)).code;
  verdict(d.every(([, c]) => c === 403) && a.every(([, c]) => c === 200) && prof === 403, 'm5 https: ALLOW-LIST: HANDOFF, docs, gates, output, tools, package.json, art docs, audio drafts and browser profiles are 403; the runtime files are 200',
    `denied: ${d.map(([n, c]) => `${n} ${c}`).join(' · ')} · browser-profile ${prof} · allowed: ${a.map(([n, c]) => `${n} ${c}`).join(' · ')}`);
}
async function httpLoopback() {   // S11 round 5 (m2): the default http mode is not reachable over the LAN, and is on both loopbacks
  const lanR = await req('http', '/index.html', undefined, lan), v4 = await req('http', '/index.html', undefined, '127.0.0.1'), v6 = await req('http', '/index.html', undefined, '::1');
  verdict(lan !== '127.0.0.1' && String(lanR.code).startsWith('ERR') && v4.code === 200 && v6.code === 200, 'm2 http: the default mode listens on loopback only (127.0.0.1 and ::1 serve; the LAN address is refused)',
    `LAN ${lan} -> ${lanR.code} · 127.0.0.1 -> ${v4.code} · [::1] -> ${v6.code}`);
}
async function httpExtra() {
  const prof = (await req('http', PROFILE)).code, snap = (await req('http', '/output/s11-t2-snapshot/serve.mjs')).code, snap2 = (await req('http', '/output/s11-t4-snapshot/serve.mjs')).code, keep = (await req('http', '/HANDOFF.md')).code, anchor = (await req('http', '/output/pre-s10-inbouw/index.html')).code;
  verdict(prof === 403 && snap === 403 && snap2 === 403 && keep === 200 && anchor === 200, 'm5 http: browser-profile/ and every serve.mjs copy are 403; the rest of the default mode is unchanged (HANDOFF 200, the anchor gate\'s /output/ control 200)',
    `browser-profile ${prof} · output/s11-t2-snapshot/serve.mjs ${snap} · output/s11-t4-snapshot/serve.mjs ${snap2} · HANDOFF.md ${keep} · /output/pre-s10-inbouw/index.html ${anchor}`);
}
async function denySuite(label, scheme, ca) {
  const rows = []; for (const [n, p] of DENY) rows.push([n, (await req(scheme, p, ca)).code]);
  const out = (await req(scheme, '/output/s11-t.diff', ca)).code, ok1 = (await req(scheme, '/js/game.js', ca)).code, ok2 = (await req(scheme, '/art/s8/font/LilitaOne-Regular.ttf', ca)).code;   // (the URL parser folds ../ first)
  const wantOut = scheme === 'https' ? 403 : 200;
  verdict(rows.every(([, c]) => c === 403) && out === wantOut && ok1 === 200 && ok2 === 200, `m7 ${label}: the deny-list refuses serve.mjs (any case, trailing dot / space, ::$DATA, 8.3 name), dotfiles and dot-folders (403); output/ is ${wantOut} in this mode; game files still 200`,
    `${rows.map(([n, c]) => `${n} -> ${c}`).join(' · ')} · /output/s11-t.diff -> ${out} · /js/game.js -> ${ok1} · font -> ${ok2}`);
}
async function suite(label, scheme, st, ca) {
  const bad = await req(scheme, '/%E0%A4%A', ca); await sleep(200);
  const after = await req(scheme, '/index.html', ca);
  verdict(bad.code === 400 && after.code === 200 && st.exited == null, `F1 ${label}: a malformed %-escape is 400 and the server keeps serving`, `/%E0%A4%A -> ${bad.code} · then /index.html -> ${after.code} · process ${st.exited == null ? 'alive' : 'EXITED ' + st.exited}`);
  const nul = await req(scheme, '/index.html%00.js', ca);
  const tr = []; for (const [n, p] of TRAVERSAL) tr.push([n, (await req(scheme, p, ca)).code]);
  verdict(nul.code === 400 && tr.every(([, c]) => c === 403 || c === 404 || c === 400) && st.exited == null,
    `F1 ${label}: NUL is 400; every traversal to a file outside the folder is refused (400/403/404, never 200)`, `NUL -> ${nul.code} · ${tr.map(([n, c]) => `${n} -> ${c}`).join(' · ')}`);
  return { bad, after };
}
try {
  // ---- http (default mode) ----
  { const st = start(join(HERE, 'serve.mjs'), []); const ok = await up(st);
    if (!ok) verdict(false, 'http start', st.log.slice(0, 200));
    else { await suite('http', 'http', st, undefined); await denySuite('http', 'http', undefined); await httpExtra(); await httpLoopback(); const ca = await req('http', '/__keno-ca.crt');
      verdict(ca.code === 404 && /swoob-keno → http:\/\/localhost:\d+\/\s*$/.test(st.log), 'F1 http: /__keno-ca.crt is 404 in the default mode; the default start line is unchanged', `ca route -> ${ca.code} · log "${st.log.trim()}"`); }
    st.child.kill(); await sleep(300); }
  // ---- https ----
  { const st = start(join(HERE, 'serve.mjs'), ['--https'], { KENO_CERT_DIR: TMP }); const ok = await up(st);
    if (!ok) verdict(false, 'https start', st.log.slice(0, 300));
    else {
      const ca = readFileSync(join(TMP, 'ca.crt'));
      await suite('https', 'https', st, ca); await denySuite('https', 'https', ca); await allowSuite(ca);
      const r = await req('https', '/__keno-ca.crt', ca), lanOk = await req('https', '/index.html', ca, lan);
      verdict(r.code === 200 && r.body.equals(ca) && !/PRIVATE KEY/.test(r.body.toString()), 'F1 https: /__keno-ca.crt serves exactly ca.crt (no key)', `-> ${r.code}, ${r.body.length} B, equal to ca.crt ${r.body.equals(ca)}`);
      const txt = execFileSync(OPENSSL, ['x509', '-in', join(TMP, 'ca.crt'), '-noout', '-text']).toString(), stxt = execFileSync(OPENSSL, ['x509', '-in', join(TMP, 'server.crt'), '-noout', '-text']).toString();
      const days = t => { const a = /Not Before: (.*)/.exec(t)[1], b = /Not After : (.*)/.exec(t)[1]; return (Date.parse(b) - Date.parse(a)) / 864e5; };
      const nc = /X509v3 Name Constraints: critical\s+Permitted:\s+([\s\S]*?)\n\s*\n|X509v3 Name Constraints: critical\s+Permitted:\s+([\s\S]*?)(?=\n\s{8}X509v3|\n\s{4}Signature)/.exec(txt);
      const ncText = nc ? (nc[1] || nc[2]).replace(/\s+/g, ' ').trim() : 'MISSING';
      verdict(!!nc && /DNS:localhost/.test(ncText) && /192\.168\.0\.0\/255\.255\.0\.0/.test(ncText) && days(txt) <= 30 && days(stxt) <= 30 && lanOk.code === 200 && lanOk.authorized === true,
        'F5 https: the CA is name-constrained (critical) and valid <= 30 days, the server certificate <= 30 days, and the chain verifies on the LAN IP', `constraints: ${ncText} · CA ${days(txt)} d · server ${days(stxt)} d · https://${lan}:${PORT}/ -> ${lanOk.code}, authorized ${lanOk.authorized}`);
      // the constraint bites: a leaf this CA signs for a PUBLIC address must not verify
      const leaf = ip => { const d = mkdtempSync(join(TMP, 'leaf-')); writeFileSync(join(d, 'ext'), `subjectAltName=IP:${ip}\nextendedKeyUsage=serverAuth\n`);
        execFileSync(OPENSSL, ['req', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(d, 'k'), '-out', join(d, 'csr'), '-subj', '/CN=leaf'], { stdio: 'ignore' });
        execFileSync(OPENSSL, ['x509', '-req', '-in', join(d, 'csr'), '-CA', join(TMP, 'ca.crt'), '-CAkey', join(TMP, 'ca.key'), '-CAcreateserial', '-days', '2', '-out', join(d, 'crt'), '-extfile', join(d, 'ext')], { stdio: 'ignore' });
        try { execFileSync(OPENSSL, ['verify', '-CAfile', join(TMP, 'ca.crt'), join(d, 'crt')], { stdio: 'pipe' }); return 'verifies'; } catch (e) { return 'refused: ' + String(e.stderr || e.stdout || e).split('\n').find(l => /error/i.test(l)); } };
      const pub = leaf('8.8.8.8'), priv = leaf('192.168.1.5');
      verdict(priv === 'verifies' && pub !== 'verifies', 'F5 name constraints bite: a leaf for 192.168.1.5 verifies, a leaf for 8.8.8.8 is refused', `192.168.1.5: ${priv} · 8.8.8.8: ${pub}`);
      verdict(!existsSync(join(HERE, 'ca.key')) && !existsSync(join(HERE, 'server.key')), 'F5 no key file inside the game folder', `cert folder ${TMP}`);
    }
    st.child.kill(); await sleep(300); }
  // ---- must-fail control (m7): the s11-t2 serve.mjs serves its own source (no deny-list) ----
  { const old = join(HERE, 'output', 's11-t2-snapshot', 'serve.mjs'); const st = start(old, []); const ok = await up(st);
    if (!ok) { out.push('BAD  INSTRUMENT FAULT control: the s11-t2 serve.mjs did not start'); fails++; faults++; }
    else { const r = await req('http', '/serve.mjs'), r2 = await req('http', '/serve.mjs::$DATA');
      verdict(r.code === 403 && r2.code === 403, '[control] the s11-t2 serve.mjs refuses /serve.mjs and /serve.mjs::$DATA (must FAIL)', `/serve.mjs -> ${r.code} · ::$DATA -> ${r2.code}`, true); }
    try { st.child.kill(); } catch { /* gone */ } await sleep(300); }
  // ---- must-fail control: the s11-t serve.mjs dies on the malformed request ----
  { const old = join(HERE, 'output', 's11-t-snapshot', 'serve.mjs'); const st = start(old, []); const ok = await up(st);
    if (!ok) { out.push('BAD  INSTRUMENT FAULT control: the s11-t serve.mjs did not start'); fails++; faults++; }
    else { const bad = await req('http', '/%E0%A4%A'); await sleep(400); const after = await req('http', '/index.html');
      verdict(st.exited == null && after.code === 200, '[control] the s11-t serve.mjs survives a malformed %-escape (must FAIL)', `/%E0%A4%A -> ${bad.code} · then -> ${after.code} · process ${st.exited == null ? 'alive' : 'EXITED ' + st.exited}`, true); }
    try { st.child.kill(); } catch { /* gone */ } }
} catch (err) { out.push('BAD  INSTRUMENT FAULT crash: ' + String(err && err.stack || err).split('\n').slice(0, 3).join(' | ')); fails++; faults++; }
finally { rmSync(TMP, { recursive: true, force: true }); }
out.forEach(l => console.log(l));
console.log(`port ${PORT} · throwaway cert folder ${TMP} (deleted) · LAN IP ${lan}`);
console.log(fails ? `RESULT FAIL (${fails} bad lines${faults ? `, of which ${faults} INSTRUMENT FAULT(s)` : ''})` : 'RESULT PASS (every line passes, the must-fail control fails)');
process.exit(fails ? 1 : 0);
