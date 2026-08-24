/**
 * _qa-pose.mjs — author the death's SPRITE POSES as pixel art, in the terminal.
 * Not part of the build (gitignored via `**\/_qa-*.mjs`).
 *
 * tables.js §7.3 documents DEATH_ANIM_FRAMES as "11 sprite frames × 8 game
 * frames": the arcade grammar is DISCRETE HELD POSES, not a continuous
 * per-frame erosion. The continuous version was built first and it reads as a
 * dissolve, not a collapse — 12 pixels of radius is not enough room for a
 * smooth rotation to register. This prints every pose so the silhouette change
 * per pose can be judged before anything is wired in.
 *
 *   #  volt (what is left of him)     + blood (the Warden's grip, and the core)
 *   :  dim volt (last pose's ghost)   .  taken
 */
const POSES = 11;

/* THE WINDING. He is wound down onto the dot he swallowed: the body is drawn
 * into a bar, the bar turns 45 degrees per sprite frame, and each turn takes
 * more of him. A turning bar is the one rotational signal that survives at 12
 * pixels — a rotating *outline* does not. */
const HALF_LEN = JSON.parse(process.argv[2] || '[6.6,6.6,6.2,5.7,5.1,4.4,3.7,3.0,2.4,1.8,1.2]');
const HALF_WID = JSON.parse(process.argv[3] || '[4.6,3.4,2.8,2.4,2.1,1.9,1.7,1.5,1.3,1.2,1.1]');
const CORE_GROW = Number(process.argv[4] || 0.18);
const STEP_DEG = 45;

function mask(k) {
  if (k < 0) return null;
  if (k >= POSES) return { on: () => false, grip: () => false };
  const a = (k * STEP_DEG * Math.PI) / 180;
  const ca = Math.cos(a), sa = Math.sin(a);
  const L = HALF_LEN[k], W = HALF_WID[k];
  const cl = 1 + k * CORE_GROW, cw = 1 + k * CORE_GROW * 0.34;
  return {
    on(u, v) {
      const along = Math.abs(u * ca + v * sa), across = Math.abs(-u * sa + v * ca);
      return along <= L && across <= W;
    },
    /* THE WARDEN GROWS FROM THE CORE. The blood is the dot he swallowed,
     * eating outward along the bar until the bar IS the dot. */
    grip(u, v) {
      const along = Math.abs(u * ca + v * sa), across = Math.abs(-u * sa + v * ca);
      return along <= cl && across <= cw;
    },
    /* 1px dim rim down the bar's long edges — the maze's own mass/line/core
     * tube grammar, applied to the thing being wound into it. */
    rim(u, v) { return Math.abs(-u * sa + v * ca) > W - 1; },
  };
}

function bodyMask(u, v) {
  const a = Math.max(0, Math.abs(u) - 2), b = Math.max(0, Math.abs(v) - 2);
  return a * a + b * b <= 16;
}

function pose(k) {
  const m = mask(k);
  const rows = [];
  let lit = 0;
  for (let iy = -6; iy <= 5; iy++) {
    let line = '';
    for (let ix = -6; ix <= 5; ix++) {
      const u = ix + 0.5, v = iy + 0.5;
      const core = Math.abs(u) <= 1 && Math.abs(v) <= 1;   // drawn by drawWarden, on top
      if (!bodyMask(u, v)) { line += '  '; continue; }
      if (k < 0) { line += '++'; lit++; continue; }        // the SEIZE
      if (m.on(u, v)) { line += m.grip(u, v) ? '++' : (m.rim(u, v) ? '::' : '##'); lit++; }
      else if (core) line += '++';
      else line += '. ';
    }
    rows.push(line);
  }
  return { rows, lit };
}

const list = [{ label: 'SEIZE', p: pose(-1) }];
for (let k = 0; k < POSES; k++) list.push({ label: `pose ${k + 1}`, p: pose(k) });
list.push({ label: 'REST', p: pose(POSES) });

const PER_ROW = 4;
console.log(`\n${POSES} sprite poses, 45° per pose`);
for (let i = 0; i < list.length; i += PER_ROW) {
  const chunk = list.slice(i, i + PER_ROW);
  console.log('\n' + chunk.map((c) => c.label.padEnd(28)).join(''));
  for (let r = 0; r < 12; r++) console.log(chunk.map((c) => c.p.rows[r].padEnd(28)).join(''));
  console.log(chunk.map((c) => `lit ${String(c.p.lit).padStart(3)}`.padEnd(28)).join(''));
}
console.log('\nlit per pose: ' + list.map((c) => c.p.lit).join(' → '));
