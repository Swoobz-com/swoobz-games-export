import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { ROOT, CONT, md5File, makeHeadTree, removeHeadTree, log } from './lib.mjs';
const HEAD = join(CONT, 'head-tree-smoke');
try {
  makeHeadTree(HEAD);
  const R = md5File(join(ROOT,'js/xlplay.js')), H = md5File(join(HEAD,'js/xlplay.js'));
  const jobs = [['a1c-r18.mjs', HEAD, H, '', 'smoke-a1-head'], ['a2c-r18.mjs', ROOT, R, 'split', 'smoke-a2-r18'], ['a2c-r18.mjs', ROOT, R, 'splitnocache', 'smoke-a2nc-r18'], ['a7c-r18.mjs', ROOT, R, '', 'smoke-a7-r18'], ['a4c-r18.mjs', HEAD, H, '', 'smoke-a4-head']];
  let port = 5690;
  for (const [f, g, m, c, tag] of jobs) {
    const dir = join(CONT, 'smoke', tag); mkdirSync(dir, { recursive: true });
    const r = spawnSync(process.execPath, [join(CONT, f)], { cwd: ROOT, env: { ...process.env, VGAME: g, VMD5: m, VPORT: String(port++), VOUT: dir, VTAG: tag, VCONTROL: c, VSECS: '12', VSETTLE_MS: '3000', VTHR: '4', VWAIT_MS: '30000' }, encoding: 'utf8', timeout: 180000 });
    console.log('=====', tag, 'EXIT', r.status); console.log((r.stdout || '').slice(0, 2500)); console.log((r.stderr || '').slice(-1500));
  }
} finally { removeHeadTree(HEAD); }
