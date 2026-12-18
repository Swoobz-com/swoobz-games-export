/* verify-r4f in-page model of a context that reads "suspended" for a while (injected AFTER p2.js, before page scripts).
 * Every AudioContext built gets an instance getter `state`:  __pin ? 'suspended' : (now - t0 < __D ? 'suspended' : real state)
 * t0 = creation time and the time of every resume() call (resume() also clears __pin). now = performance.now() (virtual under vc.js).
 * Voices still start for real; the model only changes what the page READS. __D defaults 0 (model off). */
(() => {
  const W = window; W.__D = 0; W.__pin = false;
  const O = W.AudioContext; if (!O) return;
  const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state').get;
  W.AudioContext = new Proxy(O, { construct(t, a, nt) {
    const c = Reflect.construct(t, a, nt); let t0 = performance.now();
    Object.defineProperty(c, 'state', { configurable: true, get() { const r = real.call(c); return W.__pin ? 'suspended' : (performance.now() - t0 < W.__D ? 'suspended' : r); } });
    const rs = c.resume.bind(c); c.resume = function () { t0 = performance.now(); W.__pin = false; (W.__rsLog = W.__rsLog || []).push([W.__f | 0, performance.now()]); return rs(); };
    return c;
  } });
})();
