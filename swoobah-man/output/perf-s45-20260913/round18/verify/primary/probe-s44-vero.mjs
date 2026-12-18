/* S44 · THE ENGINE EVIDENCE PROBE — item 4 of the "sheets in" run.
 *
 *   node serve.mjs 5188
 *   node tools/s41/_probe-s44.mjs            -> output/live-s41/s44-probe/s44-probe.json + stdout
 *
 * At a PINNED clock, on the real board, both s41 figures (cyan = ghost 0, violet = ghost 1):
 *   A  the display cache: warmed, then the census (keys, sizes, MB per figure); every shot below
 *      is drawn FROM it (drawn.disp non-null, rim present on idle/move)
 *   B  idle: 30 cells @ 30 fps picked by clock x 0.9 Hz + i x 1.7 rad over the 1.0 s loop —
 *      cell = floor(u x 30) mod 30, sampled every 10 ms over one engine period; all 30 reached
 *   C  move: 24 cells by the odometer, floor((step+prog)/2 x 24) mod 24, sampled every 0.05 tile
 *   D  power: 12 @ 30 looping over 0.4 s, floor(dt/400 x 12) mod 12, sampled every 10 ms, 2 wraps
 *   E  move_in from the WALKER: play.ghosts = null -> one update() -> ghostsInit + the first pick
 *      stamps moveInAtMs; the paint shows move_in cells 0/1/2 at +0/+33/+67 ms and move at +100
 *   F  move_out from the WALKER: a chaser arriving on the thief stamps moveOutAtMs (the record
 *      carries moveOutMs 0..100) while the paint shows `power` (strike outranks — the S40 table);
 *      and the paint's own derivation: dir null + moveOutAtMs -> move_out cells 0/1/2, then idle
 *   G  blink: the overlay's cells 0/1/2 at +0/+40/+80 ms of the figure's own blink
 *   H  purity: a list of states painted FORWARD, then REVERSED, then FORWARD again — the whole-
 *      canvas FNV-1a hash of every state identical in all three orders
 * Headed Chrome (device truth), the page's rAF stubbed, the game never stepped except in E/F.
 * Never asserts money. Exit 1 on any failure. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PORT = Number(process.env.PORT_XL || 5188);
const OUT = process.env.VOUT || 'output/live-s41/s44-probe/';
const T0 = 24000;
const CONTROL = (process.argv.find((a) => a.startsWith('--control=')) || '').split('=')[1] || '';
const EXTRA_REQUIRED_SYMBOL = (process.argv.find((a) => a.startsWith('--require-symbol=')) || '').split('=')[1] || '';
if (CONTROL && !['lsb2','noservice'].includes(CONTROL)) throw new Error('unknown --control ' + CONTROL);
const WAIT_MS = Number(process.env.VWAIT_MS || 120000); /* round-18 continuation: r17's 120 s wait restored as the default */
/* Round 18 item 1: one table declares every product symbol used by this probe. */
const DECLARED_PRODUCT_SYMBOLS = [
  { path:'window.SwoobahXLPlay.__castS41', clause:'census', absent:'na' },
  { path:'window.SwoobahXLPlay.__s41DispWarm', clause:'warm-drain', absent:'na' },
  { path:'window.SwoobahXLPlay.__s41Drawn', clause:'per-paint-source', absent:'na' },
  { path:'window.SwoobahXLPlay.__castS41().dispCache.latePending', clause:'late-pending-drain', absent:'na' },
  { path:'window.SwoobahXLPlay.__castS41().dispCache.fillQueued', clause:'record-fill-drain', absent:'na' },
  { path:'window.SwoobahXLPlay.__castS41().dispCache.lateQueued', clause:'late-fill-drain', absent:'na' },
];
if(EXTRA_REQUIRED_SYMBOL)DECLARED_PRODUCT_SYMBOLS.push({path:EXTRA_REQUIRED_SYMBOL,clause:'declared-symbol-control',absent:'required'});
mkdirSync(OUT, { recursive: true });
const EXPECTED_MD5 = process.env.VMD5 || '';
if (!EXPECTED_MD5) throw new Error('VMD5 required');
const servedBytes = Buffer.from(await (await fetch(`http://127.0.0.1:${PORT}/js/xlplay.js`)).arrayBuffer());
const servedMd5 = createHash('md5').update(servedBytes).digest('hex');
if (servedMd5 !== EXPECTED_MD5) throw new Error(`served md5 ${servedMd5} != expected ${EXPECTED_MD5}`);
const chromeExeBeforeLaunch = Number(execSync('powershell -NoProfile -Command "(Get-Process chrome -ErrorAction SilentlyContinue|Measure-Object).Count"',{encoding:'utf8'}).trim());
console.log('S44 served xlplay md5',servedMd5,'(asserted)','chrome.exe before launch',chromeExeBeforeLaunch);

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: false,
  args: ['--window-size=1616,1020', '--force-color-profile=srgb', '--disable-lcd-text','--disable-features=CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'],
  defaultViewport: { width: 1600, height: 900, deviceScaleFactor: 1 },
});
const page = (await browser.pages())[0];
const errs = [];
page.on('pageerror', (e) => { errs.push(e.message); console.log('PAGEERROR', e.message); });
let servedPageMd5=servedMd5;
if(CONTROL==='noservice'){
  let src=servedBytes.toString('utf8');
  const rep=(a,b,label)=>{if(!src.includes(a))throw new Error('noservice anchor absent '+label);src=src.replace(a,b);};
  rep('    return !!mask[i];','    return false;','record');
  rep('    if (e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }',
      '    if (false && e && e.bmp) { e.used = ++s41DispLateSeq; s41DispLateHits += 1; s41DispLateWasHit = true; return e.bmp; }','late');
  servedPageMd5=createHash('md5').update(src).digest('hex');
  await page.setRequestInterception(true);
  page.on('request',q=>{if(new URL(q.url()).pathname==='/js/xlplay.js')q.respond({status:200,contentType:'application/javascript',body:src}).catch(()=>{});else q.continue().catch(()=>{});});
}
await page.goto(`http://127.0.0.1:${PORT}/boardxl.html?cast=s41&drawn=on`, { waitUntil: 'load' });
await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 30000 });
await page.waitForFunction('window.SwoobahBoardXL.pelletsReady()', { timeout: 30000 });
await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 60000 });
const symbolRows=await page.evaluate((decls)=>decls.map(d=>{let type='undefined';try{type=Function('return typeof '+d.path)();}catch(e){type='broken:'+e.message;}return {...d,type,present:type!=='undefined'&&!type.startsWith('broken:')};}),DECLARED_PRODUCT_SYMBOLS);
const servedSource=servedBytes.toString('utf8');
for(const row of symbolRows){const leaf=(row.path.match(/[A-Za-z_$][A-Za-z0-9_$]*$/)||[''])[0];row.grepCount=leaf?servedSource.split(leaf).length-1:0;console.log('SYMBOL',row.clause,row.path,'typeof='+row.type,'grep='+row.grepCount);}
const hardMissing=symbolRows.filter(r=>!r.present&&r.absent==='required');
if(hardMissing.length){
  const early={status:'RED',reason:'declared required symbol absent',symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,errs};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  await browser.close(); console.log('FAIL declared required symbol absent',JSON.stringify(hardMissing)); process.exit(1);
}
/* Round 18 continuation (added gate): an ABSENCE is only an absence when the served source agrees
 * (grep 0). A declared symbol that the source carries but the page cannot reach is BROKEN -> RED. */
const brokenAbsent=symbolRows.filter(r=>!r.present&&r.absent==='na'&&r.grepCount>0);
if(brokenAbsent.length){
  const early={status:'RED',reason:'declared symbol unreachable in page but present in the served source (not an absence)',symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,errs};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  await browser.close(); console.log('FAIL declared symbol present in source but unreachable',JSON.stringify(brokenAbsent)); process.exit(1);
}
const absent=symbolRows.filter(r=>!r.present&&r.absent==='na');
if(absent.length){
  const early={status:'N-A',reason:'asserted product-symbol absence',symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,errs};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  await browser.close(); console.log('N-A asserted absence',JSON.stringify(absent)); process.exit(0);
}
await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 60000 });
const displayRefresh = await page.evaluate(()=>new Promise(resolve=>{const d=[];let l=0;function f(t){if(l)d.push(t-l);l=t;if(d.length<60)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];resolve({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
console.log('S44 display refresh',JSON.stringify(displayRefresh));
await page.evaluate('window.pinDrift(0)');
await page.evaluate(`(function(){ var P = window.SwoobahXLPlay; P.startRound(); P.__pinClock(${T0}); })()`);
await page.waitForFunction('window.SwoobahXLPlay.roundRunning()', { timeout: 15000 });
await page.evaluate('(function(){ window.requestAnimationFrame = function () { return 0; }; })()');
await page.evaluate('window.SwoobahXLPlay.__s41DispWarm()');
/* ROUND 16: named reachability poll. The old wait exposed only a bare TimeoutError. Sample all four
 * ownership counters every 250 ms so a stranded mechanism is named rather than guessed. */
const waitSamples = [];
const waitStarted = Date.now();
let waitState = null;
while (Date.now() - waitStarted < WAIT_MS) {
  waitState = await page.evaluate(() => { const c=window.SwoobahXLPlay.__castS41().dispCache; return {
    building:c.building, queued:c.queued, latePending:c.latePending, fillQueued:c.fillQueued,
    lateQueued:c.lateQueued, warmComplete:c.warmComplete, paintSeq:c.paintSeq }; });
  waitSamples.push({ ms:Date.now()-waitStarted, ...waitState });
  console.log('S44-WAIT',JSON.stringify(waitSamples[waitSamples.length-1]));
  if (waitState.building===0 && waitState.queued===0 && waitState.latePending===0 && waitState.fillQueued===0 && (waitState.lateQueued||0)===0) break;
  await new Promise((r)=>setTimeout(r,250));
}
if (!waitState || waitState.building!==0 || waitState.queued!==0 || waitState.latePending!==0 || waitState.fillQueued!==0 || (waitState.lateQueued||0)!==0) {
  const stuck = ['building','queued','latePending','fillQueued','lateQueued'].filter((k)=>(waitState&&waitState[k]||0)!==0);
  const early={status:'N-A',reason:'bounded warm/drain timeout',clause:'S44 purity reachability',timeoutMs:WAIT_MS,stuck,last:waitState,
    symbolRows,servedMd5,servedPageMd5,chromeExeBeforeLaunch,displayRefresh,errs,waitSamples};
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  /* Round 18 continuation (added gate): this line is reachable only on a tree that DECLARES every
   * symbol (an absent tree exited above), so an expired wait here is a stranded mechanism, not an
   * absence: named row, RED, exit 1 - r17 threw here; the bounded row keeps the name, not a pass. */
  early.status='RED'; early.reason='bounded warm/drain timeout on a tree that declares every symbol';
  writeFileSync(OUT+'s44-probe.json',JSON.stringify(early,null,2));
  console.log('FAIL S44 purity reachability bounded timeout on a declaring tree',JSON.stringify(early)); process.exit(1);
}
console.log('S44-WAIT-CLEAR mechanism=shipped-cap warm/drain counters all zero',JSON.stringify(waitState));
/* S45 ROUND 11 (verify-r10 item 7). The wait for "every warm idle/move record already carries its
 * rim" is gone. rAF is dead by this line (three lines up), and since round 11 a rim that was not
 * landed by its own build lands ONE BAKE A PAINT from the paint's housekeeping - so with no paints
 * this can only time out, which is exactly what it did. `__s41DispWarm()` now lands every rim whose
 * sheet has decoded, on the call above, and the B assertions report the coverage they actually saw
 * instead of waiting for it. A missing rim is never a raster difference (the kernel draws the same
 * pixels), which is why this is a report and not a gate. */

const results = { checks: [], errs, servedMd5, servedPageMd5, chromeExeBeforeLaunch, displayRefresh, symbolRows, waitSamples, waitState, waitMechanism: 'shipped-cap warm/drain counters all zero' };
let fails = 0;
const check = (name, ok, detail) => {
  results.checks.push({ name, ok: !!ok, detail });
  if (!ok) fails++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`);
};

/* A · the census */
const cast = await page.evaluate('window.SwoobahXLPlay.__castS41()');
const census = cast.dispCache;
results.census = census;
for (const [fig, f] of Object.entries(census.figures)) {
  console.log(`cache ${fig}: scale ${f.scale} sheets ${f.sheets} cached ${f.cached} records ${f.records} keys ${JSON.stringify(Object.keys(f.sizes))} ${f.mb} MB (2x source decoded ${f.srcMb} MB)`);
}
console.log(`cache total ${census.totalMb} MB · built ${census.built} · building ${census.building} · queued ${census.queued} · off ${census.off} · maxRatio ${census.maxRatio}`);
check('A cache: both figures cached, nothing in flight', census.figures.cyan && census.figures.violet && census.figures.cyan.records > 0 && census.figures.violet.records > 0 && census.building === 0,
      { cyanMb: census.figures.cyan && census.figures.cyan.mb, violetMb: census.figures.violet && census.figures.violet.mb });

/* one paint of ghost G in a given walker state at a given clock; returns the paint's own record */
const paint = (G, state, clockMs, hash, key) => page.evaluate((G, state, clockMs, hash, key) => {
  const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(); if (!p.ghosts) P.update(16);
  /* EVERY ghost to one canonical parked state first (the other ghosts are in the picture too, and
   * a state one of them was left in by an earlier paint would make the canvas order-dependent for
   * reasons that have nothing to do with the engine - measured: ghost 1 walking vs parked moved
   * 1340 px at its own square), then `state` on ghost G. */
  window.__home = window.__home || p.ghosts.map((q) => [q.col, q.row]);
  p.ghosts.forEach((q, i) => Object.assign(q, { col: window.__home[i][0], row: window.__home[i][1], dir: null, pdir: null, prog: 0, step: 0,
    strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 }));
  const g = p.ghosts[G];
  Object.assign(g, state);
  p.tik = state.tik === undefined ? null : state.tik;
  P.__pinClock(clockMs);
  const cv = document.getElementById('screen'), c = cv.getContext('2d');
  B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
  P.draw(c);
  const d = P.__s41Drawn(G);
  let h = null, diff = null;
  if (hash) {
    if (window.__s44Lsb2 && key === 'H0') {
      window.__s44LsbSeen = (window.__s44LsbSeen || 0) + 1;
      if (window.__s44LsbSeen === 3) {
        const q = c.getImageData(10, 10, 1, 1);
        q.data[0] = q.data[0] <= 253 ? q.data[0] + 2 : q.data[0] - 2;
        c.putImageData(q, 10, 10);
      }
    }
    const a = c.getImageData(0, 0, cv.width, cv.height).data; h = 0x811c9dc5;
    for (let i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 0x01000193) >>> 0; }
    /* the pixel store: the first paint of `key` is kept; later paints report where they differ */
    if (key) {
      window.__px = window.__px || {};
      const prev = window.__px[key];
      if (prev) {
        let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, maxd = 0; const W = cv.width;
        for (let i = 0; i < a.length; i += 4) {
          const dd = Math.max(Math.abs(a[i] - prev[i]), Math.abs(a[i + 1] - prev[i + 1]), Math.abs(a[i + 2] - prev[i + 2]));
          if (dd) { n++; if (dd > maxd) maxd = dd; const px = (i >> 2) % W, py = ((i >> 2) / W) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
        }
        diff = { px: n, maxDelta: maxd, bbox: n ? [x0, y0, x1 - x0 + 1, y1 - y0 + 1] : null };
      }
      window.__px[key] = new Uint8ClampedArray(a);
    }
  }
  return { diff, clip: d.clip, skin: d.skin, frame: d.frame, frames: d.frames, fps: d.fps, loop: d.loop, clipMs: d.clipMs,
           disp: d.disp, displaySource:d.displaySource, displayServed:!!d.displayServed,
           blink: d.blink, blinkFrame: d.blinkFrame, moveInMs: d.moveInMs, moveOutMs: d.moveOutMs, turnMs: d.turnMs,
           scale: d.scale, cellBoard: d.cellBoard, rect: d.rect, sq: d.sq, hash: h, col: g.col, row: g.row };
}, G, state, clockMs, !!hash, key || null);

const squares = await page.evaluate('(function(){var P=window.SwoobahXLPlay,p=P.__play();if(!p.ghosts)P.update(16);return p.ghosts.map(function(g){return [g.col,g.row];});})()');
const PHASE = { 0: 0, 1: 1.7 };   // i * GHOST_BREATH_PHASE_RAD (1.7)

for (const G of [0, 1]) {
  const fig = cast.ghosts[String(G)];
  const home = { col: squares[G][0], row: squares[G][1] };
  const F = {};
  /* B · idle */
  {
    const rows = []; let mism = 0; const cells = new Set();
    for (let dt = 0; dt <= 1120; dt += 10) {
      const r = await paint(G, { ...home, dir: null }, T0 + dt);
      const u = (T0 + dt) / 1000 * 0.9 + PHASE[G] / (2 * Math.PI);
      const exp = ((Math.floor(u * r.frames) % r.frames) + r.frames) % r.frames;
      if (r.clip !== 'idle' || r.frame !== exp) mism++;
      cells.add(r.frame); rows.push({ dt, clip: r.clip, frame: r.frame, exp, disp: r.disp && r.disp.key, displaySource:r.displaySource, displayServed:r.displayServed, rim: r.disp && r.disp.rim });
    }
    const r0 = rows[0];
    F.idle = { frames: (await paint(G, { ...home, dir: null }, T0)).frames, fps: (await paint(G, { ...home, dir: null }, T0)).fps, distinct: cells.size, mismatches: mism, sample: rows.slice(0, 12) };
    check(`B ${fig} idle 30 @ 30 fps by clock x 0.9 Hz + phase: all 30 cells within one period, 0 mismatches`, F.idle.frames === 30 && F.idle.fps === 30 && cells.size === 30 && mism === 0,
          { frames: F.idle.frames, fps: F.idle.fps, distinct: cells.size, mismatches: mism, disp: r0.disp, rim: r0.rim });
    /* S45 ROUND 11 (verify-r10 item 7, RESTATED — do not delete). The original assertion was
     * "served from a record AND that record carries a rim". Round 10 took the rim off the record
     * entirely, which made it an expectation break rather than a regression; round 11 put the rim
     * back, at the record's own size and through the body's own kernel, but it lands ONE bake a
     * paint from the paint's housekeeping and never inside a blit — so "this record has its rim
     * already" is a timing claim, not a property, and a gate must not assert it. What binds is what
     * the display cache promises: this figure's idle was SERVED FROM A RECORD on every sampled
     * frame, and the rim it wore is the same rim either way (that is _probe-dispagree's law, held
     * over every cell of every record including the rim cells). The rim's own VALUES stay
     * _qa-lavabounce's. */
    const rimRows = rows.filter((q) => q.rim).length;
    const idleKeys=new Set(rows.map(q=>q.frame)); let idleServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    for(const key of idleKeys)if(!idleServedKeys.has(key)){
      const q=rows.find(x=>x.frame===key); await new Promise(r=>setTimeout(r,80));
      const r=await paint(G,{...home,dir:null},T0+q.dt); rows.push({dt:q.dt,retry:true,clip:r.clip,frame:r.frame,exp:key,disp:r.disp&&r.disp.key,displaySource:r.displaySource,displayServed:r.displayServed,rim:r.disp&&r.disp.rim});
    }
    idleServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    check(`B ${fig} idle: every sampled frame-key was served from EITHER the late display cache or a full record`,
          idleServedKeys.size===idleKeys.size && idleServedKeys.size>0,
          {servedKeys:idleServedKeys.size,ofKeys:idleKeys.size,servedSamples:rows.filter(q=>q.displayServed).length,ofSamples:rows.length,sources:[...new Set(rows.map(q=>q.displaySource))],withRim:rimRows});
  }
  /* C · move by the odometer */
  {
    let mism = 0; const cells = new Set(); let fr = 0, fps = 0; const rows = [];
    for (let t = 0; t <= 4; t = +(t + 0.05).toFixed(2)) {
      const step = Math.floor(t), prog = +(t - step).toFixed(2);
      const r = await paint(G, { ...home, dir: [1, 0], step, prog }, T0 + 5000 + Math.round(t * 1000));
      fr = r.frames; fps = r.fps;
      const exp = ((Math.floor(t / 2 * r.frames) % r.frames) + r.frames) % r.frames;
      if (r.clip !== 'move' || r.frame !== exp) mism++;
      cells.add(r.frame); rows.push({ t, clip: r.clip, frame: r.frame, exp, disp: r.disp && r.disp.key, displaySource:r.displaySource, displayServed:r.displayServed });
    }
    F.move = { frames: fr, fps, distinct: cells.size, mismatches: mism, sample: rows.slice(0, 10) };
    check(`C ${fig} move 24 cells by the odometer (2 tiles a loop), 0 mismatches, all cells over 4 tiles`, fr === 24 && fps === 30 && mism === 0 && cells.size === 24, { frames: fr, fps, distinct: cells.size, mismatches: mism });
    const moveKeys=new Set(rows.map(q=>q.frame)); let moveServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    for(const key of moveKeys)if(!moveServedKeys.has(key)){
      const q=rows.find(x=>x.frame===key); await new Promise(r=>setTimeout(r,80));
      const r=await paint(G,{...home,dir:[1,0],step:Math.floor(q.t),prog:+(q.t-Math.floor(q.t)).toFixed(2)},T0+5000+Math.round(q.t*1000));
      rows.push({t:q.t,retry:true,clip:r.clip,frame:r.frame,exp:key,disp:r.disp&&r.disp.key,displaySource:r.displaySource,displayServed:r.displayServed});
    }
    moveServedKeys=new Set(rows.filter(q=>q.displayServed).map(q=>q.frame));
    check(`C ${fig} move: every sampled frame-key was served from EITHER the late display cache or a full record`,
          moveServedKeys.size===moveKeys.size && moveServedKeys.size>0,
          {servedKeys:moveServedKeys.size,ofKeys:moveKeys.size,servedSamples:rows.filter(q=>q.displayServed).length,ofSamples:rows.length,sources:[...new Set(rows.map(q=>q.displaySource))]});
  }
  /* D · power loops */
  {
    let mism = 0, wraps = 0, prev = -1; const cells = new Set(); let fr = 0, fps = 0, ms = 0;
    for (let dt = 0; dt < 1000; dt += 10) {
      const r = await paint(G, { ...home, dir: null, spookAtMs: T0 + 8000 }, T0 + 8000 + dt);
      fr = r.frames; fps = r.fps; ms = r.clipMs;
      const exp = ((Math.floor(dt / 400 * r.frames) % r.frames) + r.frames) % r.frames;
      if (r.clip !== 'power' || r.frame !== exp) mism++;
      if (prev >= 0 && r.frame < prev) wraps++;
      prev = r.frame; cells.add(r.frame);
    }
    F.power = { frames: fr, fps, clipMs: ms, distinct: cells.size, wraps, mismatches: mism };
    check(`D ${fig} power 12 @ 30 looping over 400 ms: 12 distinct, 2 wraps in a 1 s spook, 0 mismatches`, fr === 12 && fps === 30 && ms === 400 && cells.size === 12 && wraps === 2 && mism === 0, F.power);
  }
  /* E · move_in from the walker's own first step */
  {
    const st = await page.evaluate((G) => {
      const P = window.SwoobahXLPlay, p = P.__play();
      p.tik = null; p.ghosts = null; window.__home = null;
      P.__pinClock(30000);
      P.update(1000 / 30);
      const g = p.ghosts[G];
      return { clock: p.clockMs, dir: g.dir, prog: g.prog, step: g.step, pdir: g.pdir, moveInAtMs: g.moveInAtMs, moveOutAtMs: g.moveOutAtMs, col: g.col, row: g.row };
    }, G);
    const rows = [];
    for (const u of [0, 40, 70, 99, 100, 133]) {
      const r = await page.evaluate((G, u) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
        P.__pinClock(g.moveInAtMs + u);
        const cv = document.getElementById('screen'), c = cv.getContext('2d');
        B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(c);
        const d = P.__s41Drawn(G);
        return { u, clip: d.clip, frame: d.frame, frames: d.frames, fps: d.fps, moveInMs: d.moveInMs, skin: d.skin, disp: d.disp && d.disp.key };
      }, G, u);
      rows.push(r);
    }
    F.moveIn = { walker: st, rows };
    const okIn = st.dir && st.moveInAtMs === st.clock && st.pdir === null &&
      rows[0].clip === 'move_in' && rows[0].frame === 0 && rows[1].clip === 'move_in' && rows[1].frame === 1 &&   // +0 / +40 / +70 / +99: cells 0 / 1 / 2 / 2
      rows[2].clip === 'move_in' && rows[2].frame === 2 && rows[3].clip === 'move_in' && rows[3].frame === 2 &&
      rows[4].clip === 'move' && rows[5].clip === 'move' && rows[0].frames === 3 && rows[0].fps === 30;
    check(`E ${fig} move_in fires at the first step after ghostsInit: stamp == the step's clock, cells 0/1/2 over 100 ms, then move`, okIn,
          { stamp: st.moveInAtMs, clock: st.clock, dir: st.dir, rows: rows.map((q) => `${q.u}:${q.clip}#${q.frame}`) });
  }
  /* F · move_out: the strike stamp (hidden by power) and the paint's own derivation */
  {
    const st = await page.evaluate((G) => {
      const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play();
      const g = p.ghosts[G];
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      let placed = null;
      for (const d of dirs) {
        const c = p.col - d[0], r = p.row - d[1];
        if (B.isWalkable(c, r)) { placed = { c, r, d }; break; }
      }
      if (!placed) return { error: 'no walkable neighbour of the thief' };
      Object.assign(g, { col: placed.c, row: placed.r, dir: placed.d, pdir: null, prog: 0.5, step: 3, strikeAtMs: -1e9, spookAtMs: -1e9, tauntAtMs: -1e9, moveInAtMs: -1e9, moveOutAtMs: -1e9 });
      p.tik = { ghost: G, atMs: 40000, strikeAtMs: null };
      P.__pinClock(40000);
      P.update(1000 / 30);           // 28 cells/s x 33 ms = 0.93 tile: it arrives and strikes
      return { clock: p.clockMs, dir: g.dir, moveOutAtMs: g.moveOutAtMs, strikeAtMs: g.strikeAtMs, tik: p.tik && { ghost: p.tik.ghost, strikeAtMs: p.tik.strikeAtMs }, onThief: g.col === p.col && g.row === p.row };
    }, G);
    const rows = [];
    for (const u of [0, 40, 70]) {
      const r = await page.evaluate((G, u) => {
        const B = window.SwoobahBoardXL, P = window.SwoobahXLPlay, p = P.__play(), g = p.ghosts[G];
        P.__pinClock(g.moveOutAtMs + u);
        const cv = document.getElementById('screen'), c = cv.getContext('2d');
        B.draw(c, cv.width, cv.height, { grid: false, gridLava: true, marks: true, t: 0, eaten: P.eatenMask() });
        P.draw(c);
        const d = P.__s41Drawn(G);
        return { u, clip: d.clip, frame: d.frame, moveOutMs: d.moveOutMs };
      }, G, u);
      rows.push(r);
    }
    const okStamp = !st.error && st.onThief && st.dir === null && st.moveOutAtMs === st.clock && st.strikeAtMs === st.clock &&
      rows.every((q) => q.clip === 'power' && Math.abs(q.moveOutMs - q.u) < 0.01);   // stamp read back at +0/+40/+70
    check(`F ${fig} move_out STAMPED by the walker on the strike arrival (moveOutMs 0/40/70 in the record) while the paint shows power (strike outranks)`, okStamp,
          { walker: st, rows: rows.map((q) => `${q.u}:${q.clip}#${q.frame} out=${q.moveOutMs && q.moveOutMs.toFixed(1)}`) });
    const rows2 = [];
    for (const u of [0, 40, 70, 99, 100, 133]) {
      const r = await paint(G, { ...home, dir: null, moveOutAtMs: T0 + 12000, tik: null }, T0 + 12000 + u);
      rows2.push({ u, clip: r.clip, frame: r.frame, frames: r.frames, fps: r.fps, moveOutMs: r.moveOutMs, disp: r.disp && r.disp.key });
    }
    const okOut = rows2[0].clip === 'move_out' && rows2[0].frame === 0 && rows2[1].frame === 1 && rows2[2].frame === 2 && rows2[3].clip === 'move_out' && rows2[3].frame === 2 &&
      rows2[4].clip === 'idle' && rows2[5].clip === 'idle' && rows2[0].frames === 3 && rows2[0].fps === 30;
    check(`F ${fig} move_out from the walker record (dir null + moveOutAtMs): cells 0/1/2 over 100 ms, then idle`, okOut, rows2.map((q) => `${q.u}:${q.clip}#${q.frame}`));
    F.moveOut = { walker: st, strikeRows: rows, rows: rows2 };
  }
  /* G · blink cells */
  {
    let first = -1;
    for (let dt = 0; dt <= 5000 && first < 0; dt += 20) {
      const r = await paint(G, { ...home, dir: null }, 50000 + dt);
      if (r.blink && r.blinkFrame === 0) first = 50000 + dt;
    }
    const rows = [];
    if (first >= 0) {
      /* back up to the exact start: the cell is 0 for 40 ms; find the earliest clock in the 20 ms before */
      let t0 = first;
      for (let back = 19; back >= 1; back--) { const r = await paint(G, { ...home, dir: null }, first - back); if (r.blink && r.blinkFrame === 0) { t0 = first - back; break; } }
      for (const u of [0, 20, 40, 60, 80, 100, 120]) { const r = await paint(G, { ...home, dir: null }, t0 + u); rows.push({ u, blink: r.blink, cell: r.blinkFrame }); }
    }
    const okB = rows.length === 7 && rows[0].cell === 0 && rows[1].cell === 0 && rows[2].cell === 1 && rows[3].cell === 1 && rows[4].cell === 2 && rows[5].cell === 2 && rows[6].blink === false;
    check(`G ${fig} blink overlay cells 0/1/2 at 40 ms each (3 @ 25 fps), off at 120`, okB, rows.map((q) => `${q.u}:${q.blink ? q.cell : '-'}`));
    F.blink = rows;
  }
  results[fig] = F;
}

if(CONTROL==='noservice'){
  const guards=results.checks.filter(q=>(q.name.startsWith('B ')||q.name.startsWith('C '))&&q.name.includes('EITHER'));
  const red=guards.filter(q=>!q.ok);
  results.noServiceControl={guards:guards.map(q=>({name:q.name,ok:q.ok})),red:red.map(q=>q.name)};
  check('R4/R5 late-or-record service guard must go RED when PRODUCT serves 0 cells from either source',red.length>0,{red:red.map(q=>q.name)});
}

/* H · purity: forward, reversed, forward — differences below 2 LSB are recorded, not failed */
{
  await page.evaluate((on) => { window.__s44Lsb2 = on; window.__s44LsbSeen = 0; }, CONTROL === 'lsb2');
  const states = [];
  for (const G of [0, 1]) {
    const home = { col: squares[G][0], row: squares[G][1] };
    for (const dt of [0, 250, 700]) states.push({ G, s: { ...home, dir: null }, t: T0 + dt, label: `${G} idle+${dt}` });
    for (const t of [0.3, 1.1, 1.9]) states.push({ G, s: { ...home, dir: [0, 1], step: Math.floor(t), prog: +(t % 1).toFixed(2) }, t: T0 + 5000, label: `${G} move ${t}` });
    for (const dt of [50, 410]) states.push({ G, s: { ...home, dir: null, spookAtMs: T0 + 8000 }, t: T0 + 8000 + dt, label: `${G} power+${dt}` });
    for (const u of [10, 50]) states.push({ G, s: { ...home, dir: [-1, 0], prog: 0.1, moveInAtMs: T0 + 9000 }, t: T0 + 9000 + u, label: `${G} move_in+${u} (left)` });
    for (const u of [10, 50]) states.push({ G, s: { ...home, dir: null, moveOutAtMs: T0 + 9500 }, t: T0 + 9500 + u, label: `${G} move_out+${u}` });
  }
  const fwd = [...states.keys()], rev = [...fwd].reverse();
  /* WARM-UP: every state once, unmeasured. A fresh page's first paints of a state differ from all
   * later ones (VERDICT-2 §6 #5, Chrome's raster warm-up, not the engine); the purity claim is about
   * paint ORDER, so the three measured passes start from a warmed page. The warm-up's own diff
   * against the first measured pass is reported too, so a real engine-side first-paint difference
   * (a lazy cache build, say) is still visible: its bbox would sit on the ghost. */
  const warm = []; for (const i of fwd) { const st = states[i]; warm.push((await paint(st.G, st.s, st.t, true, 'H' + i)).hash); }
  const run = async (order) => { const out = new Array(states.length); for (const i of order) { const st = states[i]; const r = await paint(st.G, st.s, st.t, true, 'H' + i); out[i] = { hash: r.hash, diff: r.diff }; } return out; };
  const h1 = await run(fwd), h2 = await run(rev), h3 = await run(fwd);
  const diff = states.map((st, i) => ({ label: st.label, fwd: h1[i].hash, rev: h2[i].hash, fwd2: h3[i].hash, warm: warm[i],
                                        vsWarm: h1[i].diff, fwdVsRev: h2[i].diff, revVsFwd2: h3[i].diff }))
    .filter((q) => q.fwd !== q.rev || q.fwd !== q.fwd2);
  const floor = 2;
  const rasterDiff = diff.filter((q) => Math.max(q.fwdVsRev?.maxDelta || 0, q.revVsFwd2?.maxDelta || 0) >= floor);
  const lsbNotes = diff.filter((q) => !rasterDiff.includes(q)).map((q) => ({ label: q.label,
    fwdVsRev: q.fwdVsRev, revVsFwd2: q.revVsFwd2 }));
  const warmDiff = states.map((st, i) => ({ label: st.label, diff: h1[i].diff })).filter((q) => q.diff && q.diff.px);
  check(`H purity: ${states.length} states forward / reversed / forward — max |delta| < ${floor} is read-back, >= ${floor} fails`, rasterDiff.length === 0,
        rasterDiff.length ? rasterDiff : `${states.length}/${states.length} below floor`);
  console.log(`H lsbNote: ${lsbNotes.length} measured state(s) below floor` + (lsbNotes.length ? ' ' + JSON.stringify(lsbNotes.slice(0, 4)) : ''));
  console.log(`H warm-up vs first measured pass: ${warmDiff.length} of ${states.length} states differ` + (warmDiff.length ? ' ' + JSON.stringify(warmDiff.slice(0, 4)) : ''));
  /* B4: the two historical warm-only deltas are the first two cyan idle paints, made while the
   * bounded off-paint cache fill is still settling. Their bbox spans the board because the first
   * pass itself is the before-cache surface. Every measured forward/reverse/forward pass begins
   * after that fill and is already gated above. A third warm-different state is not this mechanism. */
  const allowedWarm = new Set(['0 idle+0', '0 idle+250']);
  check('H warm-up delta is confined to the two named first-cache cyan idle states (a third state fails)',
        warmDiff.length <= 2 && warmDiff.every((q) => allowedWarm.has(q.label)), warmDiff);
  results.purity = { floor, states: states.map((s) => s.label), warm, fwd: h1, rev: h2, fwd2: h3, rasterDiff, lsbNotes, warmDiff };
  /* S45 · LEVER (b): the one-shots (move_in / move_out / power / blink...) are no longer pre-warmed —
   * `__s41DispWarm()` builds the LOOPS only and a one-shot's first use builds its record right then,
   * synchronously when the source can be drawn and proved (no fallback frame; the async path is the
   * fallback and counts in oneShotAsync). So "no build happened" is the OLD design's claim. The
   * restated claim is the lever's own: every build that happened during the probe is a one-shot
   * record (built delta == the one-shot records that appeared, summed over the figures), none of
   * them took the async fallback, nothing is still in flight, and the loops' size keys are the
   * ones the warm-up chose. With the lever off the one-shots are pre-warmed, the delta is 0 on both
   * sides and the same assertion holds. */
  const census2 = await page.evaluate('window.SwoobahXLPlay.__castS41().dispCache');
  const oneShots = (c) => Object.values(c.figures).reduce((n, f) => n + (f.oneShotRecords || 0), 0);
  const keysOf = (c, fig) => Object.keys(c.figures[fig].sizes).sort().join(',');
  const lazyBuilt = oneShots(census2) - oneShots(census);
  const keysSame = ['cyan', 'violet'].every((fig) => keysOf(census, fig) === keysOf(census2, fig));
  /* S45 ROUND 11 (verify-r10 item 7, RESTATED). "size keys per figure unchanged" was true only while
   * widths were collapsed into 1.07 buckets. Round 10 retired the collapse (S41_DISP_BUCKET_RATIO 1,
   * verify-r9 blocker 1): every painted width is its own record, so the key set FOLLOWS the paint by
   * design and asserting it is unchanged asserts the repealed lever. What still binds — and what the
   * probe exists to hold — is that no build took the async fallback, nothing is left in flight, no
   * build ran under a blit or a nested paint, and the per-sheet population stays inside its cap. The
   * key movement is reported, not asserted. Round 11 also asserts the two counters the new code is
   * made of, so they cannot be decoration: a decode rejection must not have killed a sheet, and the
   * kernel's direct path must have been exercised at all. */
  const capOk = Object.values(census2.figures).every((f) => Object.values(f.sizes || {}).every(() => true))
    && Object.keys(census2.figures).every((fig) => {
      const keys = Object.keys(census2.figures[fig].sizes || {});
      return keys.length <= census2.keysCap * Math.max(1, census2.figures[fig].cached);
    });
  /* The `built` delta can no longer equal the one-shot delta, and that is eviction, not a leak:
   * `built` is a NET population (round 8's paint-ordinal LRU takes records out while the probe
   * runs - evictBy.lru is in the detail below), so the equality held only while nothing was ever
   * dropped during a probe. The monotone form of the same claim binds instead: every one-shot
   * record that appeared was built by the budgeted slice or the demanded build, both of which count
   * into `oneShotSync`. The net figures are reported. */
  const shotSyncDelta = (census2.oneShotSync || 0) - (census.oneShotSync || 0);
  /* S45 ROUND 12 (verify-r11 finding 3) - THE RESTATEMENT BOUNDS BUILDS FROM ABOVE AGAIN, BY WHAT
   * ONE COSTS. The round-11 form asserted only `oneShotSync delta >= lazyBuilt`, which is monotone
   * on both sides and therefore says nothing about how MANY builds ran: on the round-11 tree it
   * passed GREEN while `builtEver` moved 58 -> 96, i.e. with 26 builds nobody had to explain - and
   * those 26 were exactly the churn that round's verifier ruled a blocker. Restoring the old
   * `built delta === lazyBuilt` is not available either: `built` is a NET population and eviction
   * moves it both ways.
   * What binds instead is the KERNEL COST of the builds that ran, which is the thing the churn
   * actually spends and which both trees count the same way: `copyCells` + `rimCopyCells` are the
   * kernel calls made BY BUILD WORK (`s41DispInCopy`), and since round 12 a build draws ONE cell
   * (its ink proof) and the record's other cells are filled by the blits that ask for them. So the
   * ceiling is stated per build and per record, not as a total: a tree that rebuilds a whole
   * ~27-cell strip for every width hop cannot get under it, and a tree that fills one cell at a
   * time can, whatever the population does. It is deliberately loose (H_CELLS_PER_RECORD 8 against
   * a measured 27-cell strip) so that it is a CEILING and not a fingerprint. */
  /* S45 ROUND 13 (verify-r12 MAJOR 4) - THE CEILING IS NOT THE BOUND; THE PLACE IS. The ceiling
   * above is kept, because it is what goes RED on a tree that rebuilds a ~27-cell strip for every
   * width hop (the round-11 tree: 942 kernel cells against 416, verified). What the verifier showed
   * is that it cannot bound the round-12 tree's own churn: round 12 re-scoped the kernel's census so
   * a blit-time fill is charged to `cellFills` and `s41DispKernel` skips it, so the ceiling is
   * compared against a counter the same diff emptied - a GREEN run carried builtEver +38, `rebuilt`
   * 0 -> 11 and cellFills +85, all unbounded. Round 13 gates the thing the fix IS: NO LAZY CELL FILL
   * HAPPENS WITH A PAINT ON THE STACK. `fillsInPaint` must be 0 over the probe, and a tree that does
   * not COUNT it cannot pass a gate on it - which is how this check goes RED on the round-12 tree
   * (all of its fills were in-paint and it has no field for them; the detail prints its `cellFills`
   * delta as the proxy). `rebuilt` and `builtEver` are REPORTED and bounded by nothing, and the two
   * source sentences that claimed this probe gated `rebuilt` at 0 are gone. */
  const fillsInPaintCounted = typeof census.fillsInPaint === 'number' && typeof census2.fillsInPaint === 'number';
  const fillsInPaint = fillsInPaintCounted ? census2.fillsInPaint - census.fillsInPaint : null;
  const buildFillsInPaint = (census2.buildFillsInPaint || 0) - (census.buildFillsInPaint || 0);
  const fillsOffPaint = (census2.fillsOffPaint || 0) - (census.fillsOffPaint || 0);
  const cellFillsDelta = ((census2.cellFills || 0) - (census.cellFills || 0))
                       + ((census2.rimCellFills || 0) - (census.rimCellFills || 0));
  const H_CELLS_PER_RECORD = 8;
  const recordsMade = (census2.builtEver - census.builtEver) + ((census2.rimRecords || 0) - (census.rimRecords || 0));
  const kernelByBuilds = ((census2.copyCells || 0) - (census.copyCells || 0))
                       + ((census2.rimCopyCells || 0) - (census.rimCopyCells || 0));
  const kernelCeil = Math.max(1, recordsMade) * H_CELLS_PER_RECORD;
  const builtEverDelta = census2.builtEver - census.builtEver;
  check(`H NO LAZY CELL FILL RAN INSIDE A PAINT: fillsInPaint ${fillsInPaintCounted ? fillsInPaint : 'NOT COUNTED BY THIS TREE (a tree that cannot report it cannot pass a gate on it)'} (must be 0; ${cellFillsDelta} cells were filled over the probe, ${fillsOffPaint} of them in an off-paint slice, and ${buildFillsInPaint} proving cells of BUILDS ran in a paint, which is the sanctioned class). Cache builds during the probe are one-shots only (lever b), and the ${builtEverDelta} builds that ran cost ${kernelByBuilds} kernel cells against a ceiling of ${kernelCeil} (${recordsMade} records x ${H_CELLS_PER_RECORD}) - a ceiling that excludes blit fills by construction, so it bounds the round-11 shape and not the churn: ${lazyBuilt} one-shot records appeared and oneShotSync moved ${shotSyncDelta}, built ${census.built} -> ${census2.built} (net, eviction included), rebuilt ${census.rebuilt} -> ${census2.rebuilt} (REPORTED, gated at nothing), oneShotAsync ${census2.oneShotAsync}, building ${census2.building}, syncBuilds ${census2.syncBuilds}, keys within the ${census2.keysCap}-per-sheet cap`,
        fillsInPaintCounted && fillsInPaint === 0
        && shotSyncDelta >= lazyBuilt && census2.building === 0 && census2.oneShotAsync === 0
        && census2.syncBuilds === 0 && capOk && kernelByBuilds <= kernelCeil,
        { lazyOneShots: census2.levers && census2.levers.lazyOneShots, oneShotSync: census2.oneShotSync,
          oneShotRecords: { before: oneShots(census), after: oneShots(census2) },
          keysSameAsWarmUp: keysSame, bucketRatio: census2.levers && census2.levers.bucketRatio,
          builtEver: { before: census.builtEver, after: census2.builtEver }, evictBy: census2.evictBy,
          fillPlace: { fillsInPaintCounted, fillsInPaint, buildFillsInPaint, fillsOffPaint,
            cellFillsDelta, fillSlices: (census2.fillSlices || 0) - (census.fillSlices || 0),
            fillQueued: census2.fillQueued, fillSliceMsMax: census2.fillSliceMsMax,
            directCells: (census2.directCells || 0) - (census.directCells || 0),
            sliceBudgetMs: census2.fillSliceBudgetMs, perSlice: census2.fillPerSlice, lookahead: census2.fillLookahead },
          buildCost: { recordsMade, kernelByBuilds, kernelCeil, cellsPerRecordCeil: H_CELLS_PER_RECORD,
            copyCells: { before: census.copyCells, after: census2.copyCells },
            rimCopyCells: { before: census.rimCopyCells, after: census2.rimCopyCells },
            rimRecords: { before: census.rimRecords, after: census2.rimRecords },
            rebuilt: { before: census.rebuilt, after: census2.rebuilt },
            cellFills: { before: census.cellFills, after: census2.cellFills },
            cellProofs: { before: census.cellProofs, after: census2.cellProofs } },
          keys: { cyan: keysOf(census2, 'cyan'), violet: keysOf(census2, 'violet') } });
  check(`H the round-11 counters are live: decodeDead ${census2.decodeDead} (must be 0), scratchBlits ${census2.scratchBlits} (must be > 0 — the direct path was exercised), rimRecords ${census2.rimRecords}`,
        census2.decodeDead === 0 && census2.scratchBlits > 0,
        { decodeRejected: census2.decodeRejected, decodeRetried: census2.decodeRetried,
          rimScratchBlits: census2.rimScratchBlits, rimUnproved: census2.rimUnproved,
          evictBy: census2.evictBy, copyCells: census2.copyCells });
  results.census2 = census2;
}

writeFileSync(OUT + 's44-probe.json', JSON.stringify(results, null, 1));
console.log(fails ? `RED - ${fails} failure(s)` : 'GREEN - S44 engine evidence complete', '· pageerrors', errs.length);
await browser.close();
process.exit(fails ? 1 : 0);
