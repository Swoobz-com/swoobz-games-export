/* verify-r4d in-page probe, injected BEFORE page scripts (after vc.js: virtual clock + seeded crypto). READ-ONLY on the game.
 * __ac   AudioContext constructions (n), instances (ctxs), oscillator/buffer-source start() counts
 * __pl   play log [frame, name] (wraps every S.play*)  __f frame counter  __row()  per-frame row  __dom()  DOM serialisation */
(() => {
  const W = window;
  const A = W.__ac = { n: 0, osc: 0, buf: 0, ctxs: [], on: [] };
  for (const k of ['AudioContext']) {
    const O = W[k]; if (!O) continue;
    W[k] = new Proxy(O, { construct(t, a, nt) { const r = Reflect.construct(t, a, nt); A.n++; A.ctxs.push(r); A.on.push(W.__f | 0); return r; } });
  }
  const os = OscillatorNode.prototype.start, bs = AudioBufferSourceNode.prototype.start;
  OscillatorNode.prototype.start = function () { A.osc++; return os.apply(this, arguments); };
  AudioBufferSourceNode.prototype.start = function () { A.buf++; return bs.apply(this, arguments); };
  W.__f = 0; W.__pl = [];
  W.__wrapSfx = () => {
    const S = W.SwoobahXLSfx; if (!S || S.__w) return; S.__w = 1;
    for (const k in S) if (/^play/.test(k)) { const g = S[k]; S[k] = function () { W.__pl.push([W.__f, k, A.osc + A.buf]); return g.apply(this, arguments); }; }
  };
  /* freeze CSS transitions / animations so only discrete state is compared (CSS runs on real time, the game on the virtual clock) */
  W.__freeze = () => { const s = document.createElement('style'); s.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'; document.head.appendChild(s); };
  const fnv = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const U = W.__uniq = {};
  W.__dom = () => {
    /* EXCLUDED (they run on real time through Web Animations, not on the virtual clock): the aria-hidden number-roll overlay .ov and the
     * transient class token "rl" while a roll runs. The real value spans (the game's strings) stay in. */
    const c = document.body.cloneNode(true); c.querySelectorAll('script,.ov').forEach((e) => e.remove());
    c.querySelectorAll('.rl').forEach((e) => { e.classList.remove('rl'); if (!e.getAttribute('class')) e.removeAttribute('class'); });
    const html = document.title + '\n' + c.outerHTML;
    const cs = [...document.querySelectorAll('body *')].filter((e) => !e.closest('.ov')).map((e) => { const q = getComputedStyle(e); return e.tagName + (e.id ? '#' + e.id : '') + ':' + q.display + q.visibility + q.pointerEvents + q.color; }).join('|');
    const ae = document.activeElement; const act = ae ? ae.tagName + (ae.id ? '#' + ae.id : '') : '';
    const h1 = fnv(html), h2 = fnv(cs + act);
    U[h1] = html; U[h2] = cs + '#' + act;
    return [h1, h2];
  };
  W.__rw = () => {
    const P = W.SwoobahXLPlay, p = P.__play(), h = p.hunter, S = W.SwoobahXLSfx, d = W.__dom();
    return { f: W.__f, st: h ? h.stage : '', ph: P.roundState().phase.kind, ba: P.banner() || '', cu: P.cues ? Object.assign({}, P.cues()) : {}, eat: p.eatCalls,
      dom: d[0], cs: d[1], ti: document.title, ac: A.n, osc: A.osc, buf: A.buf, pl: W.__pl.length, on: S ? S.on() : null, hid: document.hidden ? 1 : 0, th: [p.col, p.row, p.prog.toFixed(3)].join() };
  };
  W.__st = async () => {
    const P = W.SwoobahXLPlay, p = P.__play();
    for (let k = 0; p.stalled && k < 25; k++) await new Promise((r) => setTimeout(r, 2));
    await W.__quiet(); if (W.__bon && !p.hunter) W.__bot.decide();
    W.__runRaf(16.667); W.__f++; return W.__rw();
  };
})();
