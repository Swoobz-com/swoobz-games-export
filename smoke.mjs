/* Headless smoke test — stubs DOM + Canvas2D, loads the real game scripts, and drives
 * many frames + inputs to prove the controller runs end-to-end without throwing.
 * (Visual look is verified separately in a browser; RTP/logic in sim.mjs.)
 * Run: node smoke.mjs
 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// ---- Canvas2D stub ----
function makeCtx() {
  const noop = () => {};
  const grad = { addColorStop: noop };
  return {
    clearRect: noop, save: noop, restore: noop, translate: noop, scale: noop, rotate: noop, setTransform: noop, drawImage: noop, clip: noop,
    beginPath: noop, moveTo: noop, lineTo: noop, arc: noop, arcTo: noop, quadraticCurveTo: noop,
    closePath: noop, fill: noop, stroke: noop, fillRect: noop, strokeRect: noop, fillText: noop,
    setLineDash: noop, measureText: () => ({ width: 20 }),
    createRadialGradient: () => grad, createLinearGradient: () => grad,
    fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', lineJoin: '',
    font: '', textAlign: '', textBaseline: '', globalAlpha: 1, shadowColor: '', shadowBlur: 0,
  };
}

// ---- element stub ----
function makeEl(id, attrs) {
  return {
    id, textContent: '', hidden: false, disabled: false, _html: '',
    width: 900, height: 600, style: {}, _attrs: attrs || {}, _l: {},
    children: [], scrollTop: 0, scrollHeight: 0,
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = v; if (v === '') this.children = []; },
    get firstChild() { return this.children[0]; },
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove() { for (var i = 0; i < arguments.length; i++) this._s.delete(arguments[i]); }, toggle(c, on) { if (on) this._s.add(c); else this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    addEventListener(t, fn) { (this._l[t] = this._l[t] || []).push(fn); },
    setAttribute(k, v) { this._attrs[k] = v; }, getAttribute(k) { return this._attrs[k]; },
    appendChild(c) { this.children.push(c); }, removeChild(c) { var i = this.children.indexOf(c); if (i >= 0) this.children.splice(i, 1); },
    getContext: () => CTX,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 900, height: 600 }),
    dispatch(t, ev) { (this._l[t] || []).forEach(fn => fn(ev || {})); },
  };
}

const CTX = makeCtx();
const els = {};
function el(id) { if (!els[id]) els[id] = makeEl(id); return els[id]; }
const segs = ['scout', 'runner', 'daredevil'].map(d => makeEl('seg-' + d, { 'data-diff': d }));
const chips = ['100', '500', '2000', 'max'].map(b => makeEl('chip-' + b, { 'data-bet': b }));
const stakeChips = [5, 10, 50, 100, 150, 200].map(op => makeEl('stake-' + op, { 'data-op': String(op) }));

global.window = {
  devicePixelRatio: 1,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  AudioContext: function () {
    return {
      currentTime: 0, state: 'running', destination: {}, resume() {},
      createOscillator: () => ({ type: '', frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} }),
      createGain: () => ({ gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }),
    };
  },
  addEventListener() {},
};
global.requestAnimationFrame = (fn) => { pendingRaf = fn; return 1; };
global.setTimeout = (fn) => { fn(); return 0; }; // audio arpeggio uses setTimeout; run inline

global.document = {
  readyState: 'complete',
  getElementById: (id) => (id === 'maze' ? el('maze') : el(id)),
  querySelectorAll: (sel) => (sel === '.seg' ? segs : sel === '.chip' ? chips : sel === '.stake-chip' ? stakeChips : []),
  createElement: () => makeEl('dyn'),
  addEventListener() {},
};

let pendingRaf = null;

// ---- load real scripts (they self-run init via readyState complete) ----
require('./js/rng.js');
require('./js/math.js');
require('./js/audio.js');
require('./js/game.js');

// ---- drive ----
let errors = [];
function step(ts) { try { if (pendingRaf) { const f = pendingRaf; pendingRaf = null; f(ts); } } catch (e) { errors.push('frame@' + ts + ': ' + e.message); throw e; } }
function click(e) { try { e.dispatch('click'); } catch (er) { errors.push('click ' + e.id + ': ' + er.message); throw er; } }
function pointer(x, y) { try { el('maze').dispatch('pointerdown', { clientX: x, clientY: y }); } catch (er) { errors.push('pointer: ' + er.message); throw er; } }

let ts = 0, rounds = 0, starts = 0;
const DT = 30;
// exercise difficulty + bet controls
click(segs[0]); click(segs[2]); click(segs[1]);
click(chips[0]); click(chips[1]); click(chips[3]);

for (let i = 0; i < 6000; i++) {
  ts += DT;
  step(ts);
  // keep starting rounds; onAction ignores if mid-round
  if (i % 140 === 0) { click(el('btn-action')); starts++; }
  // try to pick a tile on the active row (center of screen); harmless if not our turn
  if (i % 5 === 0) { pointer(150 + (i % 5) * 130, 300); }
  // occasionally cash out via keyboard 'c' path → dispatch on window? use action button
  if (i % 400 === 200) { click(el('btn-action')); }
}

// sanity: read some HUD outputs
const bal = el('balance').textContent, mult = el('mult-val').textContent, status = el('turn-status').textContent;
console.log('frames stepped: 6000, start-clicks:', starts);
console.log('HUD balance:', bal, '| mult:', mult, '| status:', status);
console.log('errors:', errors.length ? errors : 'NONE — controller ran clean end-to-end');

// ---- WINNER-TAKES-ALL path: switch mode → join → play several full pot rounds ----
console.log('\n--- winner-takes-all ---');
for (let i = 0; i < 2500; i++) { ts += DT; step(ts); } // let the in-progress solo round settle to 'ended'
click(el('mode-wta'));                 // setMode('wta') → lobby (allowed now that solo has ended)
click(stakeChips[2]);                  // pick 50 OP
click(el('btn-action'));               // lobby: JOIN
click(el('btn-action'));               // lobby: START NOW
let wtaRounds = 0;
for (let i = 0; i < 12000; i++) {
  ts += DT; step(ts);
  // on your turn, tapping the frontier row (~mid-canvas) commits a panel
  if (i % 3 === 0) [235, 343, 451, 559, 667].forEach(x => pointer(x, 300));
  // drive the whole cycle through the one action button: ended→lobby→join→start (all phase-guarded)
  if (i % 600 === 599) { click(el('btn-action')); click(el('btn-action')); click(el('btn-action')); wtaRounds++; }
}
console.log('WTA frames: 12000, action-cycles:', wtaRounds);
console.log('WTA HUD balance:', el('balance').textContent, '| win-mult:', el('mult-val').textContent, '| next:', el('mult-next').textContent);
console.log('WTA errors:', errors.length ? errors : 'NONE — WTA controller ran clean end-to-end');
