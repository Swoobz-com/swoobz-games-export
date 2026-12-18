/* SWOOBZ ARCADE presentation timing.
 * Numeric cadence lives in framework/arcade.css custom properties. JS reads it once;
 * game state, wager and outcomes never alter these values. */

function cssValue(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function parseMilliseconds(value, name) {
  if (value.endsWith('ms')) return Number.parseFloat(value);
  if (value.endsWith('s')) return Number.parseFloat(value) * 1000;
  const parsed = Number.parseFloat(value);
  if (Number.isFinite(parsed)) return parsed;
  throw new Error(`missing CSS timing token ${name}`);
}

export function readTimings(schema) {
  const values = {};
  for (const [key, property] of Object.entries(schema)) values[key] = parseMilliseconds(cssValue(property), property);
  return Object.freeze(values);
}

export function readMotionToken(name) {
  const value = cssValue(name);
  if (!value) throw new Error(`missing CSS motion token ${name}`);
  return value;
}
