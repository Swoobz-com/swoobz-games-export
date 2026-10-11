// Tiny DOM helpers for the audio preview page. Preview-only: nothing in the game imports this.

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Poll `test` every 40 ms until it is true (resolves true) or `ms` has passed (resolves false). */
export function until(test: () => boolean, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const tick = (): void => {
      if (test()) return resolve(true);
      if (performance.now() - t0 > ms) return resolve(false);
      setTimeout(tick, 40);
    };
    tick();
  });
}

/** The site base the dev server (or a build) serves from, always ending in a slash. */
export const BASE: string = import.meta.env.BASE_URL.endsWith('/') ? import.meta.env.BASE_URL : `${import.meta.env.BASE_URL}/`;
