/* F4: no queued cues on a context that is not running; the wake grace; first gesture PLAY gives playStart.
 * node f4.mjs  -> ../data/f4.json, one console line per run.  Virtual clock (vc.js), seeded rounds (seed 19), real PLAY click / real key.
 * Variants: new (CA), old (before-files), m1 (CA + xlsfx with live() = state only: grace removed), m2 (CA + live() = true: no gate at all).
 * Scenarios: S1 real ctx.suspend()/resume(); S2 state model (p3.js): pinned 'suspended' without gesture, then a real key press, state reads
 * suspended for 600 ms after the resume request; S3 PLAY click as first gesture with the state reading suspended for 100 ms after creation. */
import fs from 'node:fs';
import { launch, open, LOOP, realClick, save, rd } from './lib4f.mjs';
const SRC = fs.readFileSync('C:/Users/Erstr/swoobz-work/scratch-r4a/swoobah-man/js/xlsfx.js', 'utf8');
const LIVE = "function live() { return ctx.state === 'running' || performance.now() - woke <= WAKE_MS; }";
if (!SRC.includes(LIVE)) throw new Error('live() text not found');
const MUT = { m1: SRC.replace(LIVE, "function live() { return ctx.state === 'running'; }"), m2: SRC.replace(LIVE, 'function live() { return true; }') };
const P3 = rd('p3.js');
const VAR = { new: {}, old: { pre: '/old' }, m1: { mut: MUT.m1 }, m2: { mut: MUT.m2 } };
const INS = () => { window.__ss = []; for (const C of [OscillatorNode, AudioBufferSourceNode]) { const s = C.prototype.start; C.prototype.start = function () { window.__ss.push([window.__f, this.context.state]); return s.apply(this, arguments); }; } window.__bot.mode = 'x'; window.__seed(19); };
const cu = (r) => r[3].split(',').map(Number);
/* rises per row i (>=1): number of components that increased; frame key = r.f - 1 (the poll runs before __f++) */
const risesBy = (rows) => { const m = {}; for (let i = 1; i < rows.length; i++) { const a = cu(rows[i - 1]), b = cu(rows[i]); let n = 0; for (let j = 0; j < a.length; j++) if (b[j] > a[j]) n++; if (n) m[rows[i][0] - 1] = n; } return m; };
const playsBy = (pl) => { const m = {}; for (const x of pl) m[x[0]] = (m[x[0]] || 0) + 1; return m; };
const R = {};
async function mk(v, env, vp, D) {
  const b = await launch(), o = { virtual: true, env, vp, init: P3, ...VAR[v] }; const p = await open(b, o);
  await p.evaluate((D) => { window.__D = D; }, D | 0); await p.evaluate(INS); return [b, p];
}
async function S1(v, env, vp) {
  const [b, p] = await mk(v, env, vp, 0);
  await realClick(p, '#go'); const A = await p.evaluate(LOOP, 60);
  const first = await p.evaluate(() => ({ made: __ac.n, state: __ac.ctxs[0] && __ac.ctxs[0].state, plays: __pl.slice(0, 3).map((x) => x[1]), osc: __ac.osc + __ac.buf }));
  const sus = await p.evaluate(async () => { await __ac.ctxs[0].suspend(); return { state: __ac.ctxs[0].state, f: __f }; });
  const B = await p.evaluate(LOOP, 120);
  const res = await p.evaluate(async () => { await __ac.ctxs[0].resume(); return { state: __ac.ctxs[0].state, f: __f }; });
  const C = await p.evaluate(LOOP, 91);
  const d = await p.evaluate(() => ({ pl: __pl.map((x) => [x[0], x[1]]), ss: __ss.slice() }));
  const rb = risesBy([A[A.length - 1], ...B, ...C]), pb = playsBy(d.pl);
  const inW = (m, lo, hi) => Object.entries(m).filter(([f]) => +f >= lo && +f < hi).reduce((s, [, n]) => s + n, 0);
  const susRises = inW(rb, sus.f, res.f), susPlays = inW(pb, sus.f, res.f), susStarts = d.ss.filter((x) => x[0] >= sus.f && x[0] < res.f).length;
  const post = Object.keys(rb).map(Number).filter((f) => f >= res.f);
  const postRises = post.reduce((s, f) => s + rb[f], 0), postPlays = inW(pb, res.f, 1e9);
  const mism = post.filter((f) => (pb[f] || 0) !== rb[f]).length;
  const out = { v, env, vp, first, susState: sus.state, resState: res.state, susFrames: res.f - sus.f, susRises, susPlays, startsWhileSuspendedLogged: susStarts, startsSuspendedState: d.ss.filter((x) => x[1] !== 'running').length,
    resumeFrame: { plays: pb[res.f] || 0, starts: d.ss.filter((x) => x[0] === res.f).length, nextFramePlays: pb[res.f + 1] || 0 }, postRises, postPlays, postFrameMismatch: mism, maxPlaysOneFrame: Math.max(0, ...Object.values(pb)), pe: p.__errs };
  await b.close(); return out;
}
async function S2(v, env, vp) {
  const [b, p] = await mk(v, env, vp, 600);
  await realClick(p, '#go'); await p.evaluate(LOOP, 60);
  await p.evaluate(() => { window.__pin = true; });
  const gA = await p.evaluate(() => __f); const A = await p.evaluate(LOOP, 30);
  const g = await p.evaluate(() => __f); const sn0 = await p.evaluate(() => __ac.ctxs[0].state);
  await p.keyboard.press('x');
  const sn1 = await p.evaluate(() => __ac.ctxs[0].state);
  const B = await p.evaluate(LOOP, 80);
  const d = await p.evaluate(() => ({ pl: __pl.map((x) => [x[0], x[1]]), ss: __ss.slice(), rs: window.__rsLog }));
  const pb = playsBy(d.pl);
  const noGestureRises = Object.keys(risesBy(A)).length, noGesturePlays = Object.entries(pb).filter(([f]) => +f >= gA && +f < g).reduce((s, [, n]) => s + n, 0);
  const rbB = risesBy([A[A.length - 1], ...B]);
  const table = Object.keys(rbB).map(Number).sort((a, c) => a - c).map((f) => { const k = f - g + 1, exp = k <= 14 || k >= 36; return { k, rises: rbB[f], plays: pb[f] || 0, expectPlay: exp, ok: exp ? (pb[f] || 0) >= 1 : (pb[f] || 0) === 0 }; });
  const out = { v, env, vp, stateBeforeGesture: sn0, stateAfterGesture: sn1, resumeCalls: d.rs && d.rs.length, noGestureRises, noGesturePlays, table: table.map((t) => `${t.k}:${t.plays}${t.ok ? '' : '!'}`).join(' '), bands: { within250: table.filter((t) => t.k <= 14).length, dropBand: table.filter((t) => t.k > 14 && t.k < 36).length, after600: table.filter((t) => t.k >= 36).length }, bad: table.filter((t) => !t.ok).length, badDrop: table.filter((t) => !t.ok && !t.expectPlay).length, badPlay: table.filter((t) => !t.ok && t.expectPlay).length, pe: p.__errs };
  await b.close(); return out;
}
async function S3(v, env, vp) {
  const [b, p] = await mk(v, env, vp, 100);
  await realClick(p, '#go'); const A = await p.evaluate(LOOP, 40);
  const d = await p.evaluate(() => ({ made: __ac.n, pl: __pl.slice(0, 4).map((x) => [x[0], x[1]]), osc: __ac.osc + __ac.buf, f: __f, st: __ss.slice(0, 3) }));
  const out = { v, env, vp, made: d.made, firstPlays: d.pl, firstIsPlayStart: d.pl.length > 0 && d.pl[0][1] === 'playStart', voicesByFrame40: d.osc, startStates: d.st, pe: p.__errs };
  await b.close(); return out;
}
const lines = [];
const run = async (name, fn, v, env, vp) => { const t = await fn(v, env, vp); R[`${name}_${v}_${env ? 'env' : 'def'}_${vp}`] = t; const s = JSON.stringify(t); console.log(name, v, env ? 'env' : 'def', vp, s.slice(0, 700)); };
for (const [env, vp] of [[false, 'd1280'], [true, 'd1280'], [true, 'p390']]) for (const v of ['new', 'old']) await run('S1', S1, v, env, vp);
for (const [env, vp] of [[false, 'd1280'], [true, 'p390']]) for (const v of ['new', 'old', 'm1', 'm2']) await run('S2', S2, v, env, vp);
for (const [env, vp] of [[false, 'd1280'], [true, 'p390']]) for (const v of ['new', 'old', 'm1', 'm2']) await run('S3', S3, v, env, vp);
save('f4.json', R);
