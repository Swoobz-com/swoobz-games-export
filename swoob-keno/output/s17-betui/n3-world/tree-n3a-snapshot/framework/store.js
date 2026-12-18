/* SWOOBZ ARCADE framework — safe localStorage. Every read/write is try/catch'd; the game must
 * render correctly with nothing stored. bigint fields are serialised as strings by the caller. */
export function makeStore(ns) {
  const key = k => `${ns}:${k}`;
  return {
    get(k, fallback) {
      try { const v = localStorage.getItem(key(k)); return v === null ? fallback : JSON.parse(v); }
      catch { return fallback; }
    },
    set(k, v) { try { localStorage.setItem(key(k), JSON.stringify(v)); } catch { /* private mode etc. */ } },
    del(k) { try { localStorage.removeItem(key(k)); } catch { /* ignore */ } },
  };
}
