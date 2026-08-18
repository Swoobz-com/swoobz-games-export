/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** '1' hides VS FRIEND at BUILD TIME. Set only by the marketing demo build (phase 309).
   *
   *  VS FRIEND is a websocket relay that rides the same Node process that serves the game
   *  (server.mjs / vite). A purely STATIC host — Vercel, Netlify, GitHub Pages — runs no Node
   *  process, so `wss://<host>/fr-ws` cannot be answered there and CREATE ROOM would spin and fail.
   *  The mode is therefore hidden rather than left to fail in front of an audience.
   *
   *  UNSET on every normal build, so `npm run build` and `npm run dev` are unaffected and the mode
   *  is fully present. This is a DISPLAY gate only: the relay code, the transport and their 21
   *  tests are untouched, so pointing the demo at a Node host later is a rebuild without the flag,
   *  not a revert. */
  readonly VITE_STANDOFF_NO_RELAY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
