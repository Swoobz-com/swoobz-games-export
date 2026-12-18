/* S7r6 M2 probe: long tasks at 4x CPU during the ceremony, WITH attribution and the host CPU load logged per run.
 *   node _s7r6-m2.mjs <port> <outDir> <mode> [runs=6] [burn=0] [scenarios=win10,win10turbo,loss10]
 *   mode = gate  : PerformanceObserver longtask + long-animation-frame (LoAF scripts) only, no tracing overhead
 *          trace : also a Chrome Performance trace per run (devtools.timeline + v8 sampling profiler) -> <outDir>/*.json,
 *                  and every main-thread task > 50 ms is broken down (self time by event, thread CPU time vs wall,
 *                  JS functions from the sampling profiler).
 *   burn = N busy-loop worker threads in a child process for the whole run (synthetic loaded box; killed in finally).
 * Windows: phase of a long task = pre (before commit) / draw / ceremony (ceremony-start .. terminal-beat, the M2 window)
 *          / tail (terminal-beat .. rearm) / after (rearm + 1.5 s).
 * CPU load (Win32_Processor LoadPercentage, all cores) is sampled right before and right after each run.
 * Exit 1 if any gate-mode run has a ceremony task > 50 ms. */
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { execFileSync, spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const puppeteer = createRequire(new URL('../package.json', import.meta.url))('puppeteer-core');

const [port = '5333', out = 'output/s7r6-trace', mode = 'gate', runsArg = '6', burnArg = '0', scenArg] = process.argv.slice(2);
const RUNS = Number(runsArg), BURN = Number(burnArg);
const SCEN = {
  win10: ['?forceDraw=1,2,3,4,5,6,7,8,9,10', [0,1,2,3,4,5,6,7,8,9], false],
  win10turbo: ['?forceDraw=1,2,3,4,5,6,7,8,9,10', [0,1,2,3,4,5,6,7,8,9], true],
  loss10: ['?forceDraw=1,2,13,14,15,16,17,18,19,20', [0,1,2,3,4,5,6,7,8,9], false],
  // CONTROL: same page, 10 picks, no round. Ambient animation only, for as long as a 10-hit round. Every task in the
  // window is counted as "ceremony", so it gives the base rate of > 50 ms tasks that the host alone produces.
  idle: ['?forceDraw=1,2,3,4,5,6,7,8,9,10', [0,1,2,3,4,5,6,7,8,9], false, true],
};
const scenarios = (scenArg || 'win10,win10turbo,loss10').split(',');
await mkdir(out, { recursive: true });
const cpu = () => Number(execFileSync('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average'], { encoding: 'utf8' }).trim());
const sleep = ms => new Promise(r => setTimeout(r, ms));
const stamp = () => new Date().toISOString();

let burner = null;
if (BURN > 0) {
  const src = `const { Worker } = require('node:worker_threads'); for (let i = 0; i < ${BURN}; i++) new Worker('let x=0; for(;;){ x = (x * 1103515245 + 12345) | 0; }', { eval: true });`;
  burner = spawn(process.execPath, ['-e', src], { stdio: 'ignore' });
  await sleep(1500);
}
const profile = await mkdtemp(join(tmpdir(), 'swoob-keno-s7r6-'));
const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', userDataDir: profile, protocolTimeout: 600000, args: ['--no-sandbox'] });
const base = `http://127.0.0.1:${port}/`;
const log = [];
let failed = false;

function analyse(events) {
  const allEvents = events;
  const marks = events.filter(e => e.cat && e.cat.includes('blink.user_timing') && e.name.startsWith('swoob:'));
  const pid = marks[0]?.pid;
  const names = new Map(events.filter(e => e.ph === 'M' && e.name === 'thread_name' && e.pid === pid).map(e => [e.tid, e.args.name]));
  const tid = [...names].find(([, n]) => n === 'CrRendererMain')?.[0];
  const mark = n => { const m = marks.find(e => e.name === 'swoob:' + n); return m ? m.ts : null; };
  const win = { commit: mark('shot-start'), ceremony: mark('ceremony-start'), terminal: mark('terminal-beat'), rearm: mark('rearm') };
  const main = events.filter(e => e.pid === pid && e.tid === tid && e.ph === 'X' && typeof e.dur === 'number').sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  const tops = [];
  for (const e of main) if ((e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask') && !(tops.length && e.ts < tops.at(-1).ts + tops.at(-1).dur)) tops.push(e);
  // sampling profiler: nodes + samples
  const nodes = new Map(); const samples = [];
  for (const e of events) {
    if (e.name === 'ProfileChunk' && e.pid === pid) {
      const d = e.args.data; let t = d.__t ?? null;
      for (const n of d.cpuProfile?.nodes || []) nodes.set(n.id, n);
      const ids = d.cpuProfile?.samples || [], deltas = d.timeDeltas || [];
      if (!prof.t) prof.t = events.find(x => x.name === 'Profile' && x.pid === pid)?.args?.data?.startTime ?? e.ts;
      for (let i = 0; i < ids.length; i++) { prof.t += deltas[i] || 0; samples.push({ t: prof.t, id: ids[i] }); }
    }
  }
  const phase = ts => ts < (win.commit ?? Infinity) ? 'pre' : ts < (win.ceremony ?? Infinity) ? 'draw' : ts < (win.terminal ?? Infinity) ? 'ceremony' : ts < (win.rearm ?? Infinity) ? 'tail' : 'after';
  const label = e => {
    const d = e.args?.data || {};
    if (e.name === 'FunctionCall') return `FunctionCall ${d.functionName || '(anon)'}@${(d.url || '').split('/').pop()}:${d.lineNumber ?? ''}`;
    if (e.name === 'EventDispatch') return `EventDispatch:${d.type}`;
    if (e.name === 'TimerFire' || e.name === 'FireAnimationFrame' || e.name === 'FireIdleCallback') return e.name;
    return e.name;
  };
  const attribute = t => {
    const inside = main.filter(e => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur + 1);
    // self time per event via a stack sweep
    const self = new Map(); const stack = [];
    const push = (e, v) => self.set(label(e), (self.get(label(e)) || 0) + v);
    const kids = new Map();
    for (const e of inside) {
      while (stack.length && e.ts >= stack.at(-1).ts + stack.at(-1).dur) stack.pop();
      if (stack.length) kids.set(stack.at(-1), (kids.get(stack.at(-1)) || 0) + e.dur);
      else kids.set(t, (kids.get(t) || 0) + e.dur);
      stack.push(e);
    }
    for (const e of inside) push(e, e.dur - (kids.get(e) || 0));
    self.set('(task self: scheduler/suspended)', t.dur - (kids.get(t) || 0));
    const bySelf = [...self].filter(([, v]) => v > 500).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}`);
    // JS functions from profiler samples inside the task (leaf = self, first app frame = owner)
    const fnSelf = new Map(), fnOwner = new Map();
    for (const s of samples) if (s.t >= t.ts && s.t <= t.ts + t.dur) {
      const n = nodes.get(s.id); if (!n) continue;
      const cf = n.callFrame; const leaf = `${cf.functionName || '(anon)'}@${(cf.url || '').split('/').pop()}:${cf.lineNumber + 1}`;
      fnSelf.set(leaf, (fnSelf.get(leaf) || 0) + 1);
      let p = n; let owner = null;
      while (p) { const u = p.callFrame.url || ''; if (/\/(js|framework)\//.test(u)) { owner = `${p.callFrame.functionName || '(anon)'}@${u.split('/').pop()}:${p.callFrame.lineNumber + 1}`; break; } p = nodes.get(p.parent) || [...nodes.values()].find(x => x.children?.includes(p.id)); }
      if (owner) fnOwner.set(owner, (fnOwner.get(owner) || 0) + 1);
    }
    const top = m => [...m].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => `${k} x${v}`);
    const styleEls = inside.filter(e => e.name === 'UpdateLayoutTree').map(e => e.args?.elementCount ?? e.args?.data?.elementCount ?? '?');
    const layoutObjs = inside.filter(e => e.name === 'Layout').map(e => `${e.args?.beginData?.dirtyObjects ?? '?'}/${e.args?.beginData?.totalObjects ?? '?'}`);
    const inv = new Map();
    for (const e of allEvents) if (e.pid === pid && /InvalidationTracking/.test(e.name) && e.ts >= t.ts - 60000 && e.ts <= t.ts + t.dur) {
      const d = e.args?.data || {}; const k = `${e.name.replace('InvalidationTracking', '')}:${d.nodeName || ''}${d.reason ? ' ' + d.reason : ''}${d.invalidationList ? ' ' + JSON.stringify(d.invalidationList.map(x => x.classes || x.id || x.tagName || x.attribute || x.pseudo)).slice(0, 80) : ''}${d.changedClass ? ' .' + d.changedClass : ''}${d.changedId ? ' #' + d.changedId : ''}${d.changedAttribute ? ' [' + d.changedAttribute + ']' : ''}${d.changedPseudo ? ' :' + d.changedPseudo : ''}`;
      inv.set(k, (inv.get(k) || 0) + 1);
    }
    return { atMs: +((t.ts - (win.commit ?? t.ts)) / 1000).toFixed(1), phase: phase(t.ts), wallMs: +(t.dur / 1000).toFixed(1), threadCpuMs: t.tdur != null ? +(t.tdur / 1000).toFixed(1) : null,
      selfMs: bySelf.slice(0, 10), jsLeaf: top(fnSelf), jsOwner: top(fnOwner), styleEls, layoutObjs, invalidations: [...inv].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} x${v}`) };
  };
  const long = tops.filter(t => t.dur > 50000).map(attribute);
  const heavy = {};
  for (const ph of ['draw', 'ceremony', 'tail']) heavy[ph] = tops.filter(t => phase(t.ts) === ph).sort((a, b) => b.dur - a.dur).slice(0, 6).map(attribute);
  // what the ceremony's tasks are: first child label histogram (count, wall, cpu)
  const hist = new Map();
  for (const t of tops.filter(t => phase(t.ts) === 'ceremony')) {
    const kid = main.find(e => e !== t && e.ts >= t.ts && e.ts < t.ts + t.dur);
    const k = kid ? label(kid) : '(empty)'; const h = hist.get(k) || [0, 0, 0];
    h[0]++; h[1] += t.dur / 1000; h[2] += (t.tdur || 0) / 1000; hist.set(k, h);
  }
  // every JS entry point + render step in the ceremony window: count, wall ms, thread-cpu ms
  const work = new Map();
  for (const e of main) if (phase(e.ts) === 'ceremony' && ['FunctionCall', 'TimerFire', 'FireAnimationFrame', 'EventDispatch', 'UpdateLayoutTree', 'Layout', 'Paint', 'PrePaint', 'Layerize', 'Commit', 'RunMicrotasks', 'FireIdleCallback', 'MinorGC', 'MajorGC', 'V8.GC_SCAVENGER', 'V8.GC_MARK_COMPACTOR'].includes(e.name)) {
    const k = label(e); const h = work.get(k) || [0, 0, 0]; h[0]++; h[1] += e.dur / 1000; h[2] += (e.tdur || 0) / 1000; work.set(k, h);
  }
  const ceremonyWork = [...work].sort((a, b) => b[1][1] - a[1][1]).slice(0, 16).map(([k, [n, w, c]]) => `${k} n${n} wall ${w.toFixed(1)} cpu ${c.toFixed(1)}`);
  const ceremonyHist = [...hist].sort((a, b) => b[1][2] - a[1][2]).slice(0, 8).map(([k, [n, w, c]]) => `${k} n${n} wall ${w.toFixed(0)} cpu ${c.toFixed(0)}`);
  const cer = tops.filter(t => phase(t.ts) === 'ceremony');
  const maxCerTask = cer.reduce((m, t) => Math.max(m, t.dur), 0) / 1000;
  const maxCerCpu = cer.reduce((m, t) => Math.max(m, t.tdur || 0), 0) / 1000;
  return { long, heavy, ceremonyHist, ceremonyWork, ceremonyTasks: cer.length, maxCeremonyTaskMs: +maxCerTask.toFixed(1), maxCeremonyTaskThreadCpuMs: +maxCerCpu.toFixed(1) };
}
const prof = {};

try {
  for (let run = 1; run <= RUNS; run++) {
    for (const name of scenarios) {
      const [query, picks, turbo, idle] = SCEN[name];
      const before = cpu();
      const page = await browser.newPage();
      await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
      await page.bringToFront();
      await page.goto(base + query, { waitUntil: 'networkidle0' });
      await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
      await page.reload({ waitUntil: 'networkidle0' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => document.documentElement.dataset.rig === 'spine' || document.documentElement.dataset.rig === 'procedural', { timeout: 20000 }).catch(() => {});
      await page.evaluate(() => {
        window.__trace = []; window.__long = []; window.__loaf = [];
        addEventListener('swoob:presentation-trace', e => { window.__trace.push(e.detail); performance.mark('swoob:' + e.detail.type); });
        new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long.push({ start: e.startTime, duration: e.duration }); }).observe({ type: 'longtask' });
        new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration > 50) window.__loaf.push({ start: e.startTime, duration: e.duration, blocking: e.blockingDuration, render: e.renderStart ? e.startTime + e.duration - e.renderStart : 0, styleLayout: e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0, scripts: e.scripts.map(s => ({ invoker: s.invoker, type: s.invokerType, fn: s.sourceFunctionName, url: (s.sourceURL || '').split('/').pop(), dur: +s.duration.toFixed(1), forcedLayout: +s.forcedStyleAndLayoutDuration.toFixed(1) })) }); }).observe({ type: 'long-animation-frame' });
      });
      for (const i of picks) await page.click(`.cell[data-index="${i}"]`);
      if (turbo) await page.click('#turbo');
      await sleep(300);
      const client = await page.target().createCDPSession();
      await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      const tracePath = `${out}/${mode}-${name}-run${run}${BURN ? '-burn' + BURN : ''}.json`;
      if (mode === 'trace') await page.tracing.start({ path: tracePath, categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'toplevel', 'blink.user_timing', 'v8.execute', 'disabled-by-default-v8.cpu_profiler', 'disabled-by-default-v8.gc', 'disabled-by-default-devtools.timeline.invalidationTracking'] });
      const t0 = await page.evaluate(() => performance.now());
      // no waitForFunction: its rAF polling would run probe code in every frame of the window it measures
      if (idle) {
        await page.evaluate(() => { const at = performance.now(); for (const type of ['shot-start', 'ceremony-start']) window.__trace.push({ type, at }); performance.mark('swoob:ceremony-start'); });
        await sleep(5400);
        await page.evaluate(() => { const at = performance.now(); for (const type of ['terminal-beat', 'rearm']) window.__trace.push({ type, at }); performance.mark('swoob:terminal-beat'); });
      } else {
        const settledP = page.evaluate(() => new Promise(resolve => addEventListener('swoob:round-settled', resolve, { once: true })));
        await page.click('#play');
        await settledP;
      }
      await sleep(1500);
      if (mode === 'trace') await page.tracing.stop();
      const res = await page.evaluate(t0 => {
        const at = type => window.__trace.find(e => e.type === type)?.at;
        const w = { ceremony: at('ceremony-start'), terminal: at('terminal-beat'), rearm: at('rearm'), shot0: at('shot-start') };
        const ph = s => s < w.shot0 ? 'pre' : s < w.ceremony ? 'draw' : s < w.terminal ? 'ceremony' : s < w.rearm ? 'tail' : 'after';
        // a task overlaps the ceremony if it ends after ceremony-start and starts before terminal-beat
        const inCer = e => e.start + e.duration > w.ceremony && e.start < w.terminal;
        return { wallMs: +(w.rearm - t0).toFixed(1), long: window.__long.map(e => ({ ms: +e.duration.toFixed(1), phase: inCer(e) ? 'ceremony' : ph(e.start) })),
          loaf: window.__loaf.filter(e => e.start + e.duration > w.shot0).map(e => ({ ...e, phase: inCer(e) ? 'ceremony' : ph(e.start), start: undefined })) };
      }, t0);
      await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await page.close();
      const after = cpu();
      const cerLong = res.long.filter(e => e.phase === 'ceremony');
      const row = { at: stamp(), run, scenario: name, burn: BURN, cpuBefore: before, cpuAfter: after, wallMs: res.wallMs,
        longAll: res.long.map(e => `${e.ms}(${e.phase})`), ceremonyMaxMs: Math.max(0, ...cerLong.map(e => e.ms)), pass: cerLong.every(e => e.ms <= 50), loaf: res.loaf };
      if (mode === 'trace') {
        const events = JSON.parse(await readFile(tracePath, 'utf8')).traceEvents;
        prof.t = 0; row.trace = analyse(events); row.tracePath = tracePath;
      }
      if (!row.pass && !idle) failed = true;
      log.push(row);
      console.log(`${row.at} run ${run} ${name} burn ${BURN} cpu ${before}->${after} wall ${row.wallMs} long [${row.longAll.join(' ')}] ceremonyMax ${row.ceremonyMaxMs} ${row.pass ? 'PASS' : 'FAIL'}` +
        (row.trace ? ` | trace: ceremony tasks ${row.trace.ceremonyTasks}, max ${row.trace.maxCeremonyTaskMs} ms wall / ${row.trace.maxCeremonyTaskThreadCpuMs} ms thread-cpu` : ''));
      if (row.trace) console.log(`   ceremony task mix: ${row.trace.ceremonyHist.join(' | ')}
   ceremony work: ${row.trace.ceremonyWork.join(' | ')}`);
      for (const [ph, list] of Object.entries(row.trace?.heavy || {})) for (const l of list) console.log(`   heavy[${ph}] ${l.wallMs} ms wall, ${l.threadCpuMs} ms cpu @${l.atMs} :: ${l.selfMs.slice(0, 6).join(' | ')}
      js: ${l.jsOwner.slice(0, 4).join(' | ')}
      style els ${l.styleEls.join(',')} layout ${l.layoutObjs.join(',')}
      inv: ${l.invalidations.join(' | ')}`);
      for (const l of row.trace?.long || []) console.log(`   long ${l.wallMs} ms wall, ${l.threadCpuMs} ms cpu @${l.atMs} ${l.phase} :: ${l.selfMs.join(' | ')}\n      js: ${l.jsOwner.join(' | ')}`);
      for (const l of row.loaf.filter(x => x.phase === 'ceremony')) console.log(`   LoAF ${l.duration.toFixed(1)} blocking ${l.blocking.toFixed(1)} styleLayout ${l.styleLayout.toFixed(1)} :: ${l.scripts.map(s => `${s.invoker}[${s.fn}@${s.url}] ${s.dur} (forced ${s.forcedLayout})`).join(' | ')}`);
    }
  }
} finally {
  await writeFile(`${out}/${mode}${BURN ? '-burn' + BURN : ''}-${Date.now()}.json`, JSON.stringify(log, null, 1));
  await browser.close().catch(() => {});
  if (burner) burner.kill();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
process.exit(failed ? 1 : 0);
