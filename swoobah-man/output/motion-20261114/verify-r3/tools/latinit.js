window.__L = [];
const mark = (e) => { window.__m = { t: performance.now(), k: e.type }; };
const done = () => { const P = window.SwoobahXLPlay; if (window.__m) { window.__L.push({ k: window.__m.k, ms: +(performance.now() - window.__m.t).toFixed(3), run: P.roundRunning(), ph: P.roundState().phase.kind }); window.__m = null; } };
document.addEventListener('click', mark, true); document.addEventListener('click', done, false);
document.addEventListener('keydown', (e) => { if (e.code === 'Space') mark(e); }, true);
document.addEventListener('keydown', (e) => { if (e.code === 'Space') done(); }, false);
window.__seed = (n) => { const P = window.SwoobahXLPlay, R = window.SwoobahXLRound; const o = crypto.getRandomValues.bind(crypto); crypto.getRandomValues = (a) => { if (a.length === 32) { for (let i = 0; i < 32; i++) a[i] = (n * 31 + i * 7) & 255; return a; } return o(a); }; R.setFakeBusts(P.roundState(), true); };
