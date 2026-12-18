/* Round 20 helpers (copied from round19/build/lib.mjs; paths, stop mark and the LOADED-law meter are
 * round 20's): LF HEAD archive tree (in-repo, node_modules junction, removed junction-safe in a finally
 * by the caller), build-log append with UTC, md5, own-server spawn/kill, the quiet-box gate, and the
 * LOADED meter (system / own / foreign CPU over a window). */
import { spawnSync, spawn, execSync, execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { cpus } from 'node:os';

export const ROOT = resolve('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man');
export const R20 = join(ROOT, 'output/perf-s45-20260913/round20');
export const BUILD = join(R20, 'build');
export const LOG = join(R20, 'BUILD-LOG-R20.txt');
export const HEAD_LF_MD5 = '18650781923c1e7ad875167239c99625';
/* session start 2026-09-24T00:01:14Z (the first `date -u` of the session; BUILD-LOG line 1 stamped 00:01:22Z):
 * the 2 h 30 measurement stop mark and the 3 h box end are counted from the EARLIER stamp */
export const SESSION_START = Date.parse('2026-09-24T00:01:14Z');
export const STOP_MARK = SESSION_START + 150 * 60 * 1000;   /* 2026-09-24T02:31:14Z */
export const BOX_END = SESSION_START + 180 * 60 * 1000;     /* 2026-09-24T03:01:14Z */
export const md5 = (b) => createHash('md5').update(b).digest('hex');
export const md5File = (p) => md5(readFileSync(p));
export const utc = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
export function log(line) {
  const late = Date.now() > STOP_MARK ? ' [AFTER STOP MARK -> INVALID]' : '';
  appendFileSync(LOG, `[${utc()}] ${line}${late}\n`);
  console.log(`[${utc()}] ${line}${late}`);
}
/* PART B GATE (USER-RULINGS-R20 "Order and load" 2): no launch before the orchestrator's file exists */
export function assertQuietBox() {
  const f = join(R20, 'QUIET-BOX-CONFIRMED.txt');
  if (!existsSync(f)) throw new Error('round20/QUIET-BOX-CONFIRMED.txt does not exist: PART B may not measure (USER-RULINGS-R20)');
  return md5File(f);
}
export const chromeCount = () => {
  try { return Number(execSync('powershell -NoProfile -Command "(Get-Process chrome -ErrorAction SilentlyContinue|Measure-Object).Count"', { encoding: 'utf8' }).trim()); }
  catch { return -1; }
};
export function makeHeadTree(dir) {
  if (existsSync(dir)) throw new Error('HEAD tree dir already exists: ' + dir);
  mkdirSync(dir, { recursive: true });
  const tar = dir + '.tar';
  const g = spawnSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.eol=lf', 'archive', '--format=tar', '-o', tar, 'HEAD:swoobah-man'], { cwd: resolve(ROOT, '..'), encoding: 'utf8' });
  if (g.status !== 0) throw new Error('git archive failed: ' + g.stderr);
  const t = spawnSync('C:/Windows/System32/tar.exe', ['-xf', tar, '-C', dir], { encoding: 'utf8' });
  rmSync(tar, { force: true });
  if (t.status !== 0) throw new Error('tar failed: ' + t.stderr);
  const j = spawnSync('cmd.exe', ['/c', 'mklink', '/J', join(dir, 'node_modules').replace(/\//g, '\\'), resolve(ROOT, '..', 'node_modules').replace(/\//g, '\\')], { encoding: 'utf8' });
  if (j.status !== 0) throw new Error('junction failed: ' + j.stdout + j.stderr);
  const m = md5File(join(dir, 'js', 'xlplay.js'));
  if (m !== HEAD_LF_MD5) throw new Error(`HEAD LF xlplay md5 ${m} != ${HEAD_LF_MD5}`);
  return m;
}
export function removeHeadTree(dir) {
  if (!existsSync(dir)) return;
  const jn = join(dir, 'node_modules');
  if (existsSync(jn)) spawnSync('cmd.exe', ['/c', 'rmdir', jn.replace(/\//g, '\\')], { encoding: 'utf8' });
  if (existsSync(jn)) throw new Error('junction not removed, refusing recursive delete: ' + jn);
  rmSync(dir, { recursive: true, force: true });
}
export async function startServer(gameDir, port) {
  const srv = spawn(process.execPath, ['serve.mjs', String(port)], { cwd: gameDir, stdio: 'ignore' });
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`http://127.0.0.1:${port}/boardxl.html`)).ok) return srv; } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  srv.kill();
  throw new Error('server did not come up on ' + port);
}
export async function servedMd5(port) {
  return md5(Buffer.from(await (await fetch(`http://127.0.0.1:${port}/js/xlplay.js`, { cache: 'no-store' })).arrayBuffer()));
}
/* strict ports: never reuse a port another process listens on (2026-09-24T00:27Z: 5939 held by a foreign PID 6568) */
export function listeningPorts() {
  try { return new Set(execSync('netstat -ano -p TCP', { encoding: 'utf8' }).split(/\r?\n/).filter((l) => /LISTENING/.test(l)).map((l) => Number((l.trim().split(/\s+/)[1] || '').split(':').pop()))); }
  catch { return new Set(); }
}
export function nextFreePort(p) { const held = listeningPorts(); while (held.has(p) || held.has(p + 1)) p += 2; return p; }
export const adapters = () => {
  try { return execSync('powershell -NoProfile -Command "Get-CimInstance Win32_VideoController|Select Name,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate,Status|ConvertTo-Json -Compress"', { encoding: 'utf8' }).trim(); }
  catch { return 'unavailable'; }
};
/* ---- LOADED LAW (BRIEF-R20 section 2): system CPU % over a window from os.cpus() idle share; own CPU %
 * = every process whose ancestry reaches THIS node (the harness, its server, Chrome and its children, the
 * sampler's own powershell), billed from Win32_Process kernel+user time sampled every 5 s; foreign =
 * system - own. A launch with foreign > 60 % over the 10 s before it OR over the arm is LOADED. */
export const NCPU = cpus().length;
export const LOADED_FOREIGN_PCT = 60;
const cpuTimes = () => cpus().reduce((m, c) => { const t = c.times; m.idle += t.idle; m.total += t.user + t.nice + t.sys + t.idle + t.irq; return m; }, { idle: 0, total: 0 });
export function procTree(rootPid) {
  return new Promise((res) => {
    execFile('powershell.exe', ['-NoProfile', '-Command', 'Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,KernelModeTime,UserModeTime | ConvertTo-Json -Compress'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true }, (err, out) => {
      if (err) return res(null);
      let rows; try { rows = JSON.parse(out); } catch (e) { return res(null); }
      const kids = new Map(), byPid = new Map();
      for (const r of rows) { byPid.set(r.ProcessId, r); if (!kids.has(r.ParentProcessId)) kids.set(r.ParentProcessId, []); kids.get(r.ParentProcessId).push(r.ProcessId); }
      const tree = new Map(), stack = [rootPid];
      while (stack.length) { const p = stack.pop(); if (tree.has(p)) continue; const r = byPid.get(p); if (!r) continue; tree.set(p, Number(r.KernelModeTime || 0) + Number(r.UserModeTime || 0)); for (const k of kids.get(p) || []) if (k !== p) stack.push(k); }
      res(tree);
    });
  });
}
export class LoadMeter {
  async start() { this.c0 = cpuTimes(); this.w0 = Date.now(); this.base = (await procTree(process.pid)) || new Map(); this.last = new Map(this.base); this.samples = 1;
    this.timer = setInterval(() => { procTree(process.pid).then((t) => { if (!t) return; this.samples++; for (const [p, v] of t) this.last.set(p, v); }); }, 5000); return this; }
  async stop() { clearInterval(this.timer); const t = await procTree(process.pid); if (t) { this.samples++; for (const [p, v] of t) this.last.set(p, v); }
    const c1 = cpuTimes(), w1 = Date.now(), wallMs = Math.max(1, w1 - this.w0);
    const systemPct = 100 * (1 - (c1.idle - this.c0.idle) / Math.max(1, c1.total - this.c0.total));
    let own100ns = 0; for (const [p, v] of this.last) own100ns += Math.max(0, v - (this.base.get(p) || 0));
    const ownPct = 100 * own100ns / (wallMs * 1e4 * NCPU);
    return { wallMs, logicalCpus: NCPU, samples: this.samples, systemPct: +systemPct.toFixed(1), ownPct: +ownPct.toFixed(1), foreignPct: +(systemPct - ownPct).toFixed(1) }; }
}
export async function measureWindow(ms) { const m = await new LoadMeter().start(); await new Promise((r) => setTimeout(r, ms)); return m.stop(); }
export const loadedOf = (pre, arm) => !!((pre && pre.foreignPct > LOADED_FOREIGN_PCT) || (arm && arm.foreignPct > LOADED_FOREIGN_PCT));
