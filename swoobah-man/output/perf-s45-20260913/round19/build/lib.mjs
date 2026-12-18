/* Round 18 continuation helpers: LF HEAD archive tree (in-repo, node_modules junction, removed in a
 * finally by the caller), build-log append with UTC, md5, own-server spawn/kill. */
import { spawnSync, spawn, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const ROOT = resolve('C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man');
export const R19 = join(ROOT, 'output/perf-s45-20260913/round19');
export const CONT = join(R19, 'build');
export const LOG = join(R19, 'BUILD-LOG-R19.txt');
export const HEAD_LF_MD5 = '18650781923c1e7ad875167239c99625';
export const STOP_MARK = Date.parse('2026-09-23T14:20:53Z');
export const md5 = (b) => createHash('md5').update(b).digest('hex');
export const md5File = (p) => md5(readFileSync(p));
export const utc = () => new Date().toISOString().replace(/\.\d+Z$/, 'Z');
export function log(line) {
  const t = utc();
  const late = Date.now() > STOP_MARK ? ' [AFTER STOP MARK -> INVALID]' : '';
  appendFileSync(LOG, `${t}  ${line}${late}\n`);
  console.log(`${t}  ${line}${late}`);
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
export const cpuLoad = () => {
  try { return Number(execSync('powershell -NoProfile -Command "(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average"', { encoding: 'utf8' }).trim()); }
  catch { return -1; }
};
export const adapters = () => {
  try { return execSync('powershell -NoProfile -Command "Get-CimInstance Win32_VideoController|Select Name,CurrentHorizontalResolution,CurrentVerticalResolution,CurrentRefreshRate,Status|ConvertTo-Json -Compress"', { encoding: 'utf8' }).trim(); }
  catch { return 'unavailable'; }
};
export const CHROME_FLAGS = ['--disable-features=CalculateNativeWinOcclusion', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-lcd-text'];
