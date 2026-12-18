/* verotty M1c (copy of M1b): load the SHIPPED js/envworld.js (md5 60f48e42) into a node vm with a stub board, expose its private
 * functions through a scratch (in-memory) patch, so the validator and the planner can be fuzzed without a browser.
 * The artifact on disk is never touched. */
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man';
const SRCPATH = process.env.VVSRC || (WT + '/js/envworld.js');
const SRC = fs.readFileSync(SRCPATH, 'utf8');
const MD5 = crypto.createHash('md5').update(SRC).digest('hex');
const WANT = process.env.VVMD5 || 'bec92b17259922372bfab3151071be05';
if (MD5 !== WANT) throw new Error('artifact md5 changed: ' + MD5);
function make() {
  const tail = 'root.SwoobahEnvWorld = api;';
  if (SRC.split(tail).length !== 2) throw new Error('tail anchor');
  const patched = SRC.replace(tail, tail + ' root.__vv = { validateManifest: validateManifest, plannedStart: plannedStart, nominalStart: nominalStart, popOf: popOf, planZone: planZone, planZones: planZones, planAudit: planAudit, dropAuditCulprit: (typeof dropAuditCulprit === "function" ? dropAuditCulprit : null), planWarn: (typeof planWarn === "function" ? planWarn : null), parseEvent: parseEvent, parseVent: parseVent, parsePool: parsePool, sigTotal: sigTotal, S: S, deriveTransientWindow: deriveTransientWindow, zoneTransientCheck: zoneTransientCheck, RANGES: { LANE_DILATE_PX: LANE_DILATE_PX } };');
  const B = { view: { x: 0, y: 0, scale: 1, baseW: 1600, baseH: 900 }, PLATE_W: 2752, PLATE_H: 1536, LANTERN_BREATH_MIN: 0.04, LANTERN_BREATH_MAX: 0.16, MOVE: { cols: 57, rows: 29 }, lanternAlpha: () => 0.1, laneAt: () => false, moveToCanvas: (i, j) => [i, j] };
  const win = { SwoobahBoardXL: B, performance: { now: () => 0 }, console };
  const ctx = vm.createContext(win); win.window = win;
  vm.runInContext(patched, ctx, { filename: 'envworld.v7b.patched.js' });
  return win.__vv;
}
module.exports = { make, MD5, WT, SRC };
