// ONE process renders every key pose (full + isolations) at 16 px per game px into a scratch folder.
// Thief: patched r4 copy (single-pass for every non-quad draw, flag below); cyan: the S46 r4 library byte-copy.
// usage: node render_poses.mjs <outDir> [thief|cyan|all] [filter-substring]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const H = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(H);
const OUT = process.argv[2]; const which = process.argv[3] ?? 'all'; const filt = process.argv[4] ?? '';
const QUIET = path.resolve(ROOT, '../../perf-s45-20260913/round20/QUIET-BOX-CONFIRMED.txt');
const SS = 16;                                   // hi-res px per game px
const RIGS = {
  thief: { json: path.join(ROOT, 'thief/thief-poses.json'), lib: './renderer-r4-thief.mjs', singleAll: true,
    unit: SS * 45 / 55, W: 56 * SS, Hh: 58 * SS, rootX: 28 * SS, rootY: 54 * SS,
    skins: { F: 'front', S: 'side', B: 'back' },
    variants: { full: null, nobody: { hide: /_body$/ }, stubs: { only: /_stub-/ }, visor: { only: /_visor$/ }, visor0: { only: /_visor$/, neutral: /_visor$/ }, marked: { hide: /^$/, marked: true } } },
  cyan: { json: path.join(ROOT, 'cyan/cyan-poses.json'), lib: './renderer-r4-library.mjs', singleAll: false,
    unit: SS / 2, W: 60 * SS, Hh: 62 * SS, rootX: 30 * SS, rootY: 58 * SS,   // 60x56 contract cell + 6 px headroom above (hop apex)
    skins: { F: 'front', S: 'side', B: 'back' },
    variants: { full: null, dome: { only: /^(body|bottom-wave)$/ }, pupils: { only: /^pupil-/ }, face: { only: /^(eye-|pupil-|eyelid-|mouth)/ }, pupils0: { only: /^pupil-/, neutral: /^(face|pupil-L|pupil-R)$/ }, pupilsE0: { only: /^pupil-/, neutral: /^pupil-(L|R)$/ }, eyes: { only: /^eye-(L|R)$/ } } },
};
const log = [];
for (const [rig, R] of Object.entries(RIGS)) {
  if (which !== 'all' && which !== rig) continue;
  globalThis.__R4_SINGLE_PASS_ALL = R.singleAll;
  const lib = await import(R.lib);
  const doc = JSON.parse(fs.readFileSync(R.json, 'utf8'));
  const manifest = JSON.parse(fs.readFileSync(path.join(path.dirname(R.json), 'poses.json'), 'utf8'));
  const loaded = await lib.loadSkeleton({ doc, file: R.json, imagesDir: path.join(path.dirname(R.json), 'images') });
  const marked = rig === 'thief' ? await lib.loadSkeleton({ doc, file: R.json, imagesDir: path.join(path.dirname(R.json), '_instrument', 'images-marked') }) : null;
  const dir = path.join(OUT, rig); fs.mkdirSync(dir, { recursive: true });
  const bonesOut = {};
  let n = 0; const t0 = Date.now();
  for (const m of manifest) {
    for (const v of m.views) {
      const key = `${m.anim}__${v}`;
      if (filt && !key.includes(filt)) continue;
      if (fs.existsSync(QUIET)) { console.log('QUIET-BOX file appeared; stopping after', n, 'renders'); log.push({ paused: true, at: key }); fs.writeFileSync(path.join(OUT, `render-log-${rig}.json`), JSON.stringify({ log, bonesOut }, null, 1)); process.exit(3); }
      let anim = m.anim; let time = 0;
      if (rig === 'cyan' && m.anim === 's46idle.f0') anim = 'idle';
      else if (rig === 'cyan' && m.anim !== 'setup') anim = `${m.anim}.${v}`;
      const opts = { skin: R.skins[v] }; if (anim !== 'setup') opts.animation = anim;
      for (const [vname, sel] of Object.entries(R.variants)) {
        if (rig === 'thief' && vname.startsWith('visor') && v === 'B') continue;
        if (rig === 'cyan' && (vname.startsWith('pupils') || vname === 'face' || vname === 'eyes') && v === 'B') continue;
        const L = sel && sel.marked ? marked : loaded;
        const sk = lib.pose(L, opts, time);
        if (sel && sel.neutral) {   // counterfactual: gaze bones back to setup, everything else as keyed
          for (const b of sk.bones) if (sel.neutral.test(b.data.name)) b.setToSetupPose();
          sk.updateWorldTransform(L.spine.Physics.update);
        }
        if (sel) for (const s of sk.slots) {
          const nm = s.data.name;
          const keep = sel.only ? sel.only.test(nm) : !sel.hide.test(nm);
          if (!keep) s.color.a = 0;
        }
        const c = lib.createCanvas(R.W, R.Hh), x = c.getContext('2d');
        x.translate(R.rootX, R.rootY); x.scale(R.unit, -R.unit);
        lib.drawSkeleton(x, L, sk);
        fs.writeFileSync(path.join(dir, `${key}__${vname}.png`), c.toBuffer('image/png'));
        if (vname === 'full') {
          const b = {};
          for (const bone of sk.bones) if (bone.active !== false) b[bone.data.name] = [bone.worldX, bone.worldY, bone.getWorldRotationX ? bone.getWorldRotationX() : 0];
          bonesOut[key] = b;
        }
        n++;
      }
    }
  }
  fs.writeFileSync(path.join(OUT, `render-log-${rig}.json`), JSON.stringify({ n, seconds: (Date.now() - t0) / 1000, geometry: { unit: R.unit, W: R.W, H: R.Hh, rootX: R.rootX, rootY: R.rootY, SS }, bones: bonesOut }, null, 1));
  console.log(rig, 'renders', n, 'in', ((Date.now() - t0) / 1000).toFixed(1), 's', 'warnings', loaded.atlasWarnings);
}
