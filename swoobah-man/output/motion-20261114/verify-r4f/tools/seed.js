(() => { const C = crypto; let sd = 0, on = 0; const G = C.getRandomValues.bind(C);
  window.__seed = (s) => { on = 1; sd = s | 0; };
  C.getRandomValues = (a) => { if (!on) return G(a); const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); for (let i = 0; i < u.length; i++) { sd = Math.imul(sd, 1664525) + 1013904223 | 0; u[i] = sd >>> 24; } return a; };
})();
