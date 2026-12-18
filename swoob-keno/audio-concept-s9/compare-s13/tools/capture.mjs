// s13-T2 capture: drives the REAL game page (live js/keno-audio.js graph, real sound files) in headless Chrome and records what the master bus
// sends to ctx.destination, through a READ-ONLY parallel tap (AudioWorklet, no output, gain 1.0): AudioNode.connect(destination) is patched to
// ALSO connect the same node to the tap. The game's own path is untouched: no gain stage, no limiter, no normalisation is added anywhere.
//   node capture.mjs normal|turbo|iso [--tapgain 0.9]  (tapgain = must-fail control for the level check, iso only)
// The page is served from a PINNED copy of the code (hash-checked against output/s11-t12-tree-hashes.txt) so a parallel edit of js/* cannot leak in;
// art comes from the live tree (it does not touch the audio).
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, cpSync, statSync } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { dirname, join, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = join(HERE, '..', '..', '..'), PORT = 5371;
const MODE = process.argv[2] || 'normal';
const TAPGAIN = process.argv.includes('--tapgain') ? +process.argv[process.argv.indexOf('--tapgain') + 1] : 1;
const OUT = process.env.COMPARE_OUT || 'C:/Users/Erstr/swoobz-archive/keno-s13/t2/raw';
const PIN = process.env.COMPARE_PIN || 'C:/Users/Erstr/AppData/Local/Temp/claude/C--Users-Erstr-OneDrive-Bureaublad-swoobz-games-export/cd6461a6-f65d-439f-bc60-0a0dcc2cb3f1/scratchpad/pin';
mkdirSync(OUT, { recursive: true });
process.env.KENO_PORT = String(PORT);
const H = await import('file:///' + join(ROOT, '_s10-game-harness.mjs').replace(/\\/g, '/'));
const { sleep } = H;
const SEEDS = JSON.parse(readFileSync(join(HERE, '..', 'seeds.json'), 'utf8'));
const md5 = f => createHash('md5').update(readFileSync(f)).digest('hex');
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');

// ---- pin the code, verify it is the s11-t12 tree of record ----
const PINNED = ['index.html', 'styles.css', 'js', 'framework', 'vendor'];
// the tree of record's own snapshot first (output/s11-t12-snapshot), the live tree only for what the snapshot lacks (vendor, the sound data packs): another agent edits js/* in parallel
for (const p of PINNED) { try { cpSync(join(ROOT, 'output', 's11-t12-snapshot', p), join(PIN, p), { recursive: true, force: true }); } catch { /* not in the snapshot */ } cpSync(join(ROOT, p), join(PIN, p), { recursive: true, force: false }); }
const rec = readFileSync(join(ROOT, 'output', 's11-t12-tree-hashes.txt'), 'utf8').trim().split(/\r?\n/).map(l => { const m = /^([0-9a-f]{32}) \*(.+)$/.exec(l); return m && [m[2], m[1]]; }).filter(Boolean);
const pinCheck = rec.filter(([f]) => /^(js\/|framework\/|index\.html$|styles\.css$)/.test(f)).map(([f, h]) => ({ file: f, tree_of_record_md5: h, pinned_md5: md5(join(PIN, f)), ok: md5(join(PIN, f)) === h }));
const liveDrift = pinCheck.filter(x => md5(join(ROOT, x.file)) !== x.tree_of_record_md5).map(x => x.file);
const audioFiles = ['js/keno-audio.js', 'js/keno-audio-data-opus.js', 'js/keno-audio-data-aac.js', 'js/game.js'].map(f => ({ file: f, sha256: sha(join(PIN, f)), bytes: statSync(join(PIN, f)).size }));
if (pinCheck.some(x => !x.ok)) { console.log('PIN MISMATCH', pinCheck.filter(x => !x.ok)); process.exit(3); }

// ---- own static server: pinned copy first, live tree for everything else (art) ----
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const srv = createServer(async (req, res) => {
  let rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (rel === '/') rel = '/index.html';
  for (const base of [PIN, ROOT]) {
    const p = join(base, normalize(rel)); if (!p.startsWith(base)) continue;
    try { await stat(p); res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(await readFile(p)); return; } catch { /* next base */ }
  }
  res.writeHead(404).end('404');
});
await new Promise((r, j) => { srv.once('error', j); srv.listen(PORT, '127.0.0.1', r); });

// ---- in-page tap + marks (installed before any game script) ----
const TAP = (arg) => {
  const cap = window.__cap = { chunks: [], ready: false, sr: 0, flushed: false, ctxs: 0, firstFrame: null };
  const marks = window.__marks = [];
  const src = 'class CapTap extends AudioWorkletProcessor {constructor(){super();this.A=[];this.B=[];this.n=0;this.f0=-1;this.g=' + arg.gain + ';this.port.onmessage=e=>{if(e.data==="flush"){this.send();this.port.postMessage({flushed:true});}};}' +
    'send(){if(!this.n)return;const L=new Float32Array(this.n),R=new Float32Array(this.n);let o=0;for(let i=0;i<this.A.length;i++){L.set(this.A[i],o);R.set(this.B[i],o);o+=128;}this.port.postMessage({f0:this.f0,L:L,R:R},[L.buffer,R.buffer]);this.A=[];this.B=[];this.n=0;this.f0=-1;}' +
    'process(inputs){const i=inputs[0],a=new Float32Array(128),b=new Float32Array(128);if(i&&i.length){const x=i[0],y=i[1]||i[0];for(let k=0;k<128;k++){a[k]=x[k]*this.g;b[k]=y[k]*this.g;}}if(this.f0<0)this.f0=currentFrame;this.A.push(a);this.B.push(b);this.n+=128;if(this.n>=16384)this.send();return true;}}registerProcessor("cap-tap",CapTap);';
  const oc = AudioNode.prototype.connect, OAC = window.AudioContext;
  class AC2 extends OAC {
    constructor(...a) {
      super(...a); cap.ctxs++; const ctx = this; ctx.__pend = []; ctx.__tap = null;
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      ctx.audioWorklet.addModule(url).then(() => {
        const n = new AudioWorkletNode(ctx, 'cap-tap', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'speakers' });
        n.port.onmessage = e => { const d = e.data; if (d.flushed) cap.flushed = true; else { if (cap.firstFrame == null) cap.firstFrame = d.f0; cap.chunks.push(d); } };
        ctx.__tap = n; cap.node = n; cap.sr = ctx.sampleRate; cap.ready = true; ctx.__pend.forEach(s => oc.call(s, n)); ctx.__pend = [];
      }).catch(e => { cap.err = String(e); });
    }
  }
  window.AudioContext = AC2;
  AudioNode.prototype.connect = function (d, ...r) {
    const res = oc.call(this, d, ...r);
    try { if (d instanceof AudioDestinationNode) { const c = this.context; if (c.__tap) oc.call(this, c.__tap); else if (c.__pend) c.__pend.push(this); } } catch (e) { /* the tap must never break the page */ }
    return res;
  };
  addEventListener('swoob:presentation-trace', e => {
    const d = e.detail || {}, k = window.KenoAudio, c = k && k._ctx ? k._ctx() : null;
    marks.push({ type: d.type, nonce: d.nonce ?? null, drawIndex: d.drawIndex ?? null, perf: performance.now(), ctx: c ? c.currentTime : null });
  });
  window.__capGet = (ch, off, len) => {
    const chunks = window.__snap, all = new Float32Array(chunks.reduce((s, c) => s + c.L.length, 0)); let o = 0;
    for (const c of chunks) { all.set(ch === 0 ? c.L : c.R, o); o += c.L.length; }
    const u = new Uint8Array(all.buffer, off, Math.min(len, all.byteLength - off)); let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  };
  window.__capInfo = () => {
    window.__snap = cap.chunks.slice(); const ch = window.__snap; let disc = 0, miss = 0, end = null;
    for (const c of ch) { if (end != null && c.f0 !== end) { disc++; miss += c.f0 - end; } end = c.f0 + c.L.length; }
    return { sr: cap.sr, chunks: ch.length, frames: ch.reduce((s, c) => s + c.L.length, 0), firstFrame: cap.firstFrame, discontinuities: disc, missingFrames: miss, ctxs: cap.ctxs, err: cap.err || null };
  };
};
// the display: a headless page runs its animation frames uncapped (~240 Hz here); a person sees <= 60-144 Hz. HZ60 gates the page's rAF callbacks to
// 16.67 ms (the shim of _s10-game-audio-check.mjs M3e, "forced 60 Hz"); the game's clocks are performance.now() so nothing else changes.
const HZ60 = () => {
  const nraf = window.requestAnimationFrame.bind(window); let q = new Map(), id = 0, last = -1e9, pending = false;
  const pump = ts => { pending = false; if (ts - last >= 1000 / 60 - 2) { last = ts; const cbs = [...q.values()]; q = new Map(); cbs.forEach(cb => { try { cb(ts); } catch (e) { setTimeout(() => { throw e; }); } }); }
    if (q.size) { pending = true; nraf(pump); } };
  window.requestAnimationFrame = cb => { const i = ++id; q.set(i, cb); if (!pending) { pending = true; nraf(pump); } return i; };
  window.cancelAnimationFrame = i => { q.delete(i); };
};
const SETTINGS = (arg) => { try { localStorage.setItem('swoobKeno.audio.v1', JSON.stringify(arg)); } catch (e) { /* none */ } };

// real-time capture of a real page: wait (up to CPU_WAIT_MIN minutes) for the box to be quiet, as the S10 gates do (CPU < 60 %), then run anyway and LABEL the load
let cpu0 = H.cpu(); const waitStart = Date.now();
while (!(cpu0 < 60) && Date.now() - waitStart < (+process.env.CPU_WAIT_MIN || 10) * 60000) { await sleep(15000); cpu0 = H.cpu(); }
const cpuWaitedS = Math.round((Date.now() - waitStart) / 1000);
const { browser, close } = await H.launch('s13');
const result = { mode: MODE, tapgain: TAPGAIN, started: new Date().toISOString(), cpuBefore: cpu0, cpuWaitedS, pin: { checked: pinCheck.length, allOk: pinCheck.every(x => x.ok), liveDriftSinceRecord: liveDrift, audioFiles }, chrome: null };
let page;
try {
  const seeds = SEEDS.rounds.map(r => r.serverSeed).join(',');
  const url = 'http://localhost:' + PORT + '/index.html?serverSeeds=' + seeds + '&clientSeed=' + SEEDS.clientSeed;
  const onNewDoc = [{ fn: TAP, arg: { gain: TAPGAIN } }]; if (!process.argv.includes('--native-hz')) onNewDoc.push({ fn: HZ60 });
  if (MODE === 'iso') onNewDoc.push({ fn: SETTINGS, arg: { v: 1, track: 'A', vol: { music: 0, amb: 0, sfx: 0.85 } } });   // beds silent, sfx at the game default: master ceiling identical to the game's
  ({ page } = await H.openGame(browser, { url, vp: H.VIEWS.desktop, turbo: MODE.startsWith('turbo'), onNewDoc }));
  const THROTTLE = MODE === 'turbo4x' ? 4 : 0;          // EXTRA variant: the main thread 4x slower (a phone-class CPU), to reach the choke rule
  if (THROTTLE) { const cdp = await page.createCDPSession(); await cdp.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE }); result.cpuThrottle = THROTTLE; await sleep(500); }
  result.chrome = await browser.version();
  result.rafHz = await H.rafHz(page); result.hz = process.argv.includes('--native-hz') ? 'native (uncapped headless)' : 'forced 60 Hz';
  await page.waitForFunction(() => window.__cap.ready, { timeout: 10000 });
  // the module's log holds the live cue records; every record gets a diagnostic id the first time it is seen (two cues fired in the same
  // millisecond have identical timestamps, so a timestamp key would merge them: found in the first turbo4x run, HIT 5 of 6) and is re-read at each pull (its status settles later)
  const logs = [], idx = new Map();
  const pull = async () => {
    const l = await page.evaluate(() => { window.__n = window.__n || 0; const a = window.KenoAudio.log(); a.forEach(r => { if (r.__i == null) r.__i = ++window.__n; }); return JSON.parse(JSON.stringify(a)); });
    for (const r of l) { if (idx.has(r.__i)) logs[idx.get(r.__i)] = r; else { idx.set(r.__i, logs.length); logs.push(r); } }
  };

  if (MODE === 'iso') {
    await page.click('#board .cell[data-index="20"]');                    // a trusted gesture (the game itself marks it)
    await sleep(2500);
    await pull(); logs.length = 0; idx.clear();
    result.isoStartAt = await page.evaluate(() => { window.__marks.length = 0; return performance.now(); });
    const names = ['playPress', 'playRaftBreak', 'playBoatLand', 'playUnpick', 'playCannon', 'playDrawnSplash', 'playBoatHit', 'playChestSurface', 'playBoatSink', 'playLidHinge', 'playCoinJingle'];
    if (process.env.ISO_ORDER === 'rev') names.reverse();
    for (const n of names) { await page.evaluate(n => { const K = window.KenoAudio; K.anchor(performance.now() + 250); K[n](); }, n); await sleep(1500); }
    await sleep(800); await pull();
  } else {
    // the player's own input: eight real taps on the board (400 ms apart, like a person), then PLAY, four rounds in a row
    for (const n of SEEDS.picks) { await page.click('#board .cell[data-index="' + n + '"]'); await sleep(400); }
    await sleep(1200);
    result.rounds = [];
    for (let r = 0; r < 4; r++) {
      await page.click('#play');
      await page.waitForFunction(n => window.__rec.trace.some(t => t.type === 'round-settled' && t.nonce === n), { timeout: 60000 }, r);
      await sleep(1500);                                                   // the same pause in both tempi
      await pull();
      const ev = await page.evaluate(n => ({ settled: window.__rec.trace.find(t => t.type === 'round-settled' && t.nonce === n), turboRoot: document.documentElement.classList.contains('turbo') }), r);
      result.rounds.push({ nonce: r, record: ev.settled && ev.settled.record, visualMs: ev.settled && ev.settled.visualMs, turboRoot: ev.turboRoot });
    }
    result.cpuAfter = H.cpu();                                             // right after the last round, capture still running
    await sleep(1500); await pull();
  }
  result.state = await page.evaluate(() => { const s = window.KenoAudio.state(); return { version: s.version, masterGain: s.masterGain, outCeilGain: s.outCeilGain, vol: s.vol, sampleRate: s.sampleRate, bedFormat: s.bedFormat, track: s.track, reduced: s.reduced, muted: s.muted, baseLatency: s.baseLatency, outputLatency: s.outputLatency, ctx: s.ctx }; });
  result.marks = await page.evaluate(() => window.__marks);
  result.pageErrors = await page.evaluate(() => window.__rec.errors);
  await page.evaluate(() => { window.__cap.flushed = false; window.__cap.node.port.postMessage('flush'); });
  await page.waitForFunction(() => window.__cap.flushed, { timeout: 5000 });
  await sleep(200);
  result.capture = await page.evaluate(() => window.__capInfo());
  result.ctxNow = await page.evaluate(() => window.KenoAudio._ctx().currentTime);
  // pull the raw float32 (L then R), 3 MB slices of base64
  const frames = result.capture.frames, tag = MODE + (TAPGAIN !== 1 ? '-tap' + TAPGAIN : '') + (process.env.ISO_ORDER ? '-' + process.env.ISO_ORDER : '');
  for (const [ch, name] of [[0, 'L'], [1, 'R']]) {
    const parts = []; for (let off = 0; off < frames * 4; off += 3 * 1024 * 1024) parts.push(Buffer.from(await page.evaluate((c, o, l) => window.__capGet(c, o, l), ch, off, Math.min(3 * 1024 * 1024, frames * 4 - off)), 'base64'));
    writeFileSync(join(OUT, tag + '.' + name + '.f32'), Buffer.concat(parts));
  }
  result.cueLog = logs;
  if (result.cpuAfter == null) result.cpuAfter = H.cpu();
} catch (e) { result.error = String(e && e.stack || e); }
finally {
  await close().catch(() => {}); srv.close();
  result.finished = new Date().toISOString();
  const nm = MODE + (TAPGAIN !== 1 ? '-tap' + TAPGAIN : '') + (process.env.ISO_ORDER ? '-' + process.env.ISO_ORDER : '') + '.json';
  writeFileSync(join(OUT, nm), JSON.stringify(result, null, 1));
  console.log(nm, result.error ? 'ERROR ' + result.error.split('\n')[0] : 'ok', 'frames', result.capture && result.capture.frames, 'disc', result.capture && result.capture.discontinuities, 'raf', result.rafHz && result.rafHz.toFixed(1), 'cpu', result.cpuBefore, result.cpuAfter);
}
