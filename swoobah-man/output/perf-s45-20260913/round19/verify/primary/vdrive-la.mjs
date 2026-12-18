/* VEROTTY R19 primary A4 driver: 150 s arms, HEAD and r19 interleaved in ONE session, one strict-port server+Chrome per launch (harness finally). */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, V, vlog, md5File, makeHeadTree, removeHeadTree, cpuLoad, chromeCount, R19_MD5 } from "./vlib.mjs";
const plan = (process.argv[2] || "").split(",").filter(Boolean);
const HEAD = join(V, "head-tree-a4-" + Date.now());
const OUT = join(V, "out-la"); mkdirSync(OUT, { recursive: true });
let port = 5810 + Math.floor(Math.random() * 30);
let fails = 0;
function arm(spec) {
  const [tree, control, suffix, file, bud, secsS] = spec.split(":"); const secs = Number(secsS || 150);
  const tag = (file ? file.slice(0,3).toUpperCase() : "A4C") + "-" + tree + "-" + (control || "main") + (suffix || "");
  const dir = join(OUT, tag); mkdirSync(dir, { recursive: true });
  const game = tree === "head" ? HEAD : ROOT;
  const vmd5 = md5File(join(game, "js/xlplay.js"));
  const env = { ...process.env, VGAME: game, VMD5: vmd5, VPORT: String(port++), VOUT: dir, VTAG: tag, VCONTROL: control || "", VSECS: String(secs), VSETTLE_MS: "10000", VTHR: "4", VPHONE: "0", VK: "3", VBUD: bud || "10.5" };
  const cpu = cpuLoad(), ch = chromeCount(), began = new Date().toISOString();
  const r = spawnSync(process.execPath, [join(V, file || "a4c-vero.mjs")], { cwd: ROOT, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: (secs + 270) * 1000 });
  writeFileSync(join(dir, "run.log"), (r.stdout || "") + (r.stderr || "") + " EXIT=" + r.status + " SIGNAL=" + r.signal + " BEGAN=" + began);
  let row = null; try { row = JSON.parse(readFileSync(join(dir, "vero-" + tag + ".json"), "utf8")).row; } catch {}
  if (r.status !== 0 || !row) { fails++; vlog("A4 " + tag + " INVALID exit=" + r.status + " signal=" + r.signal + " cpu=" + cpu + " chrome=" + ch + " tail=" + ((r.stderr || "") + (r.stdout || "")).slice(-300).split(String.fromCharCode(10)).join(" ")); return; }
  fails = 0;
  const P = row.product, I = P.instrument || {}, R = row.r19 || {}, L = row.last10 || {}, W = row.workingSet || {};
  vlog("A4 " + tag + " tree=" + tree + " served=" + row.servedMd5 + " treeMd5=" + row.treeMd5 + " cpu=" + cpu + " chrome.exe=" + row.chromeExeBeforeLaunch + " hz=" + (row.displayRefresh && row.displayRefresh.hz) + " pageErrors=" + row.pageErrors + " secs=" + row.secs + " paints/s=" + row.paintsPerSec + " paints/sLast10=" + R.paintsPerSecLast10 + " gapLast10=" + row.maxRafGapMsLast10 + "ms | observed2fig=" + P.observedMb + " MiB (records " + I.recordBytes + " B/" + I.recordAllocations + " + late " + I.lateBytes + " B/" + I.lateAllocations + ") proj6=" + P.sixFigureProjectionMb + " MiB growthLast10=" + R.observedLast10GrowthPct + "% | lateMax=" + P.lateMaxMb + " lateEvictedArm=" + R.lateEvictedArm + " evictedLast10=" + P.lateEvictedLast10 + " hitsLast10=" + P.lateHitsLast10 + " lateFill/sLast10=" + L.lateFillPerSec + " firstDemand/sLast10=" + L.firstDemandPerSec + " directBody/paint=" + L.productDirectBodyPerPaint + " directRim/paint=" + L.productDirectRimPerPaint + " allTimeDistinct=" + W.allTimeDistinct + " allTimeMiB=" + W.allTimeMb + " lateMissesArm=" + R.lateMissesArm + " walkInPaint=" + R.walkItersInPaint + " cachedEqWalked=" + R.cachedEqualsWalked);
  appendFileSync(join(OUT, "rows.jsonl"), JSON.stringify({ tag, tree, control, cpu, began, row }) + String.fromCharCode(10));
}
try {
  const hm = makeHeadTree(HEAD);
  vlog("A4 driver start plan=" + plan.join(",") + " HEAD LF tree " + HEAD.slice(ROOT.length + 1) + " md5 " + hm + " r19 " + md5File(join(ROOT, "js/xlplay.js")));
  for (const s of plan) { arm(s); if (fails >= 2) { vlog("A4 driver: two consecutive INVALID launches, stopping"); break; } }
} finally { removeHeadTree(HEAD); vlog("A4 driver end; HEAD tree removed (exists after: " + (function(){try{readFileSync(join(HEAD,"js/xlplay.js"));return true;}catch{return false;}})() + ")"); }
