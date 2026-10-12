// qa-hype-start: ONE real VERSUS CPU match start against YOUR OWN dev server, RECORDED (Tim 2026-10-12, "de geluiden blenden niet goed in" +
// "het aftellen wanneer de game start ook helemaal niks"). Real headful Chrome, trusted clicks. Before the page builds its audio graph a
// recorder is hooked in (AudioNode.prototype.connect is observed, nothing in the game is changed): an AudioWorklet taps FIVE stems in stereo,
//   0 master   the limiter output (what the player hears)
//   1 voice    the voice bus (announcer)
//   2 sfxui    the sfx + ui buses after the tone stage (every hit, slam, cursor, tick, banner)
//   3 music    the music duck stage output (music AFTER the duck)
//   4 amb      the ambience duck stage output
// and the two duck-stage gains are sampled per render block. The FIRST shot clock is left to run out (no pick: the ticks and the auto-pick are
// part of the start), then the driver picks until --exchanges exchanges are done.
//
//   node scripts/qa-hype-start.mjs --port 5373 [--fighter "SORA YARI"] [--exchanges 2] --out <dir> [--tag before]
//
// Writes <dir>/<tag>-run.json (phase log, cue log, duck samples, sample rate) and <dir>/<tag>-stems.f32 (interleaved float32, 10 channels).
// Exit 0 ran; 2 could not run (a tool that cannot run is NOT a pass).
import fs from 'node:fs';
import path from 'node:path';
import { launchBrowser, parseArgs, sleep, trustedClick } from './lib/syncDriver.mjs';

const args = parseArgs(process.argv.slice(2), { port: '5373', fighter: 'SORA YARI', exchanges: '2', out: null, tag: 'run', maxMs: '90000' });
if (!args.out) {
  console.error('--out <dir> is required');
  process.exit(2);
}

// The in-page recorder. Runs before any game script (evaluateOnNewDocument).
function installRecorder() {
  try {
    if (localStorage.getItem('frozen-requiem.campaign.v1') === null) localStorage.setItem('frozen-requiem.campaign.v1', JSON.stringify({ v: 2, beaten: Array(10).fill(true) }));
  } catch {
    // best effort
  }
  const edges = new Map();
  const origC = AudioNode.prototype.connect;
  const origD = AudioNode.prototype.disconnect;
  const R = (window.__rec = { ready: false, on: false, chunks: [], duck: [], phases: [], err: null, sr: 0 });
  const WORKLET = `class Rec extends AudioWorkletProcessor{constructor(){super();this.on=false;this.port.onmessage=(e)=>{this.on=e.data;};}
process(inputs){if(!this.on)return true;const n=inputs[0][0]?inputs[0][0].length:128;const out=new Float32Array(10*n);
for(let s=0;s<5;s++){const inp=inputs[s];for(let c=0;c<2;c++){const ch=inp&&inp.length?(inp[c]||inp[0]):null;if(ch)for(let i=0;i<n;i++)out[i*10+s*2+c]=ch[i];}}
this.port.postMessage({t:currentTime,d:out},[out.buffer]);return true;}}registerProcessor('stem-rec',Rec);`;
  async function setup(limiter) {
    const ctx = limiter.context;
    const master = (edges.get(limiter) || [])[0];
    const into = (edges.get(master) || []).slice();
    const voice = into.find((n) => n instanceof GainNode);
    const tone = into.find((n) => n instanceof BiquadFilterNode);
    // a duck stage is fed by its bus (a GainNode); the shared room's return is fed by a ConvolverNode and belongs to the sfx stem
    const fedBy = (n, T) => (edges.get(n) || []).some((x) => x instanceof T);
    const gains = into.filter((n) => n instanceof GainNode && n !== voice && fedBy(n, GainNode));
    const roomRet = into.filter((n) => n instanceof GainNode && fedBy(n, ConvolverNode));
    const [duckMusic, duckAmb] = gains;
    R.sr = ctx.sampleRate;
    R.graph = { into: into.map((n) => n.constructor.name), voice: !!voice, tone: !!tone, ducks: gains.length, room: roomRet.length };
    const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    await ctx.audioWorklet.addModule(url);
    const node = new AudioWorkletNode(ctx, 'stem-rec', { numberOfInputs: 5, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 2, channelCountMode: 'explicit', channelInterpretation: 'speakers' });
    const sink = ctx.createGain();
    sink.gain.value = 0;
    origC.call(limiter, node, 0, 0);
    if (voice) origC.call(voice, node, 0, 1);
    if (tone) origC.call(tone, node, 0, 2);
    for (const r of roomRet) origC.call(r, node, 0, 2); // the room return sums into the sfx stem
    if (duckMusic) origC.call(duckMusic, node, 0, 3);
    if (duckAmb) origC.call(duckAmb, node, 0, 4);
    origC.call(node, sink);
    origC.call(sink, ctx.destination);
    node.port.onmessage = (e) => {
      R.chunks.push(e.data);
      if (R.chunks.length % 8 === 0) R.duck.push({ t: e.data.t, music: duckMusic ? duckMusic.gain.value : null, amb: duckAmb ? duckAmb.gain.value : null });
    };
    R.start = () => {
      R.chunks = [];
      R.duck = [];
      R.on = true;
      node.port.postMessage(true);
    };
    R.stop = () => {
      R.on = false;
      node.port.postMessage(false);
    };
    R.ctx = ctx;
    R.ready = true;
  }
  AudioNode.prototype.connect = function (dst, ...rest) {
    const res = origC.call(this, dst, ...rest);
    try {
      if (dst instanceof AudioNode && !(dst instanceof AudioDestinationNode)) {
        if (!edges.has(dst)) edges.set(dst, []);
        edges.get(dst).push(this);
      }
      if (dst instanceof AudioDestinationNode && this instanceof DynamicsCompressorNode && !R.limiter) {
        R.limiter = this;
        queueMicrotask(() => setup(this).catch((e) => (R.err = String(e && e.message))));
      }
    } catch {
      // the recorder never breaks the game
    }
    return res;
  };
  AudioNode.prototype.disconnect = function (...a) {
    try {
      if (a.length === 0) for (const list of edges.values()) for (let i = list.length - 1; i >= 0; i--) if (list[i] === this) list.splice(i, 1);
    } catch {
      // ignore
    }
    return origD.apply(this, a);
  };
  // the phase each frame shows (data-phase on .fr-viewport), stamped in context time as well
  const seen = { phase: null };
  const tick = () => {
    const el = document.querySelector('.fr-viewport');
    const p = el ? el.getAttribute('data-phase') : null;
    if (p !== seen.phase) {
      seen.phase = p;
      const ctx = R.ctx;
      R.phases.push({ phase: p, perf: performance.now(), ctx: ctx ? ctx.currentTime : null, outLat: ctx ? (ctx.outputLatency || 0) + (ctx.baseLatency || 0) : null });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

let browser;
try {
  browser = await launchBrowser();
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e.message || e)));
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.evaluateOnNewDocument(installRecorder);
  await page.goto(`http://127.0.0.1:${args.port}/?audiodebug=1`, { waitUntil: 'networkidle2', timeout: 180000 });
  await sleep(900);
  await page.bringToFront();
  if (!(await trustedClick(page, 'PRESS TO BEGIN', { wait: 900 }))) throw new Error('no PRESS TO BEGIN');
  let ready = false;
  for (let k = 0; k < 60 && !ready; k++) {
    ready = await page.evaluate(() => window.__rec.ready === true);
    if (!ready) await sleep(150);
  }
  if (!ready) throw new Error(`recorder not ready: ${await page.evaluate(() => JSON.stringify({ err: window.__rec.err, graph: window.__rec.graph }))}`);
  await page.evaluate(() => window.__rec.start());
  const t0 = Date.now();
  await trustedClick(page, 'WARDEN', { wait: 900 });
  // a few cursor moves on the select screen, then the fighter, then confirm
  const box = await page.evaluate((l) => {
    const el = [...document.querySelectorAll('.fr-select-tile')].find((e) => e.offsetParent !== null && e.getAttribute('aria-label') === l);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, args.fighter);
  if (!box) throw new Error(`fighter tile "${args.fighter}" not found`);
  await page.mouse.click(box.x, box.y);
  await sleep(1200);
  await trustedClick(page, 'CONFIRM', { wait: 900 });
  let firstPickingSeen = false;
  let exchanges = 0;
  while (Date.now() - t0 < Number(args.maxMs)) {
    // an exchange = one resolve phase seen by the recorder's phase log
    exchanges = await page.evaluate(() => window.__rec.phases.filter((p) => p.phase === 'resolve').length);
    if (exchanges >= Number(args.exchanges)) break;
    const phase = await page.evaluate(() => document.querySelector('.fr-viewport')?.getAttribute('data-phase') ?? null);
    if (phase === 'picking') {
      if (!firstPickingSeen) {
        firstPickingSeen = true; // the first clock runs out on its own (ticks + auto-pick)
      } else if (exchanges >= 1) {
        await page.evaluate(() => {
          const b = [...document.querySelectorAll('.fr-pickbar button')].find((x) => x.offsetParent !== null && !x.disabled && /^(STRIKE|THROW|BLOCK)/i.test((x.getAttribute('aria-label') || x.textContent || '').trim()));
          if (b) b.setAttribute('data-qa-pick', '1');
        });
        const p = await page.$('[data-qa-pick="1"]');
        if (p) {
          const r = await p.boundingBox();
          if (r) await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
        }
      }
      await sleep(300);
      continue;
    }
    let acted = false;
    for (const needle of ['+ FIGHT', 'CONTINUE', 'NEXT ROUND', 'FIGHT ON', 'CONFIRM']) {
      if (await trustedClick(page, needle, { wait: 350 })) {
        acted = true;
        break;
      }
    }
    if (!acted) await sleep(150);
  }
  await sleep(4000);
  await page.evaluate(() => window.__rec.stop());
  const meta = await page.evaluate(() => {
    const R = window.__rec;
    const n = R.chunks.reduce((a, c) => a + c.d.length / 10, 0);
    return { sr: R.sr, graph: R.graph, frames: n, t0: R.chunks.length ? R.chunks[0].t : null, chunkT: R.chunks.map((c) => c.t), gaps: R.chunks.slice(1).filter((c, i) => Math.abs(c.t - (R.chunks[i].t + R.chunks[i].d.length / 10 / R.sr)) > 0.002).length, phases: R.phases, duck: R.duck, cueLog: window.__standoffAudio.cueLog(), stats: window.__standoffAudio.stats() };
  });
  // pull the float32 stems in pieces (base64), so no single evaluate carries the whole buffer
  const stemFile = path.join(args.out, `${args.tag}-stems.f32`);
  const fd = fs.openSync(stemFile, 'w');
  const total = await page.evaluate(() => window.__rec.chunks.length);
  for (let k = 0; k < total; k += 400) {
    const b64 = await page.evaluate((a, b) => {
      const part = window.__rec.chunks.slice(a, b);
      const len = part.reduce((s, c) => s + c.d.length, 0);
      const all = new Float32Array(len);
      let o = 0;
      for (const c of part) {
        all.set(c.d, o);
        o += c.d.length;
      }
      const u8 = new Uint8Array(all.buffer);
      let s = '';
      for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
      return btoa(s);
    }, k, k + 400);
    fs.writeSync(fd, Buffer.from(b64, 'base64'));
  }
  fs.closeSync(fd);
  fs.writeFileSync(path.join(args.out, `${args.tag}-run.json`), JSON.stringify({ ...meta, exchanges, pageErrors }, null, 1));
  console.log(`recorded ${(meta.frames / meta.sr).toFixed(1)} s at ${meta.sr} Hz, block gaps ${meta.gaps}, graph ${JSON.stringify(meta.graph)}, phases ${meta.phases.length}, cues ${meta.cueLog.length}, exchanges ${exchanges}, page errors ${pageErrors.length}`);
  await browser.close();
  process.exit(0);
} catch (e) {
  console.error(`could not run: ${e && e.message}`);
  try {
    await browser?.close();
  } catch {
    // ignore
  }
  process.exit(2);
}
