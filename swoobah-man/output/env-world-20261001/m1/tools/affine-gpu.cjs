/* F5: does AFFINE_EPS give the same result on a GPU-backed canvas?  Measures the raster step of F-N1 / F-B / S15 at the first sub-pixel move after load (load amplitude 0 -> 1/64 at the same motion phase), with
 * the epsilon (the worktree file) and without it (a derived copy with AFFINE_EPS = 0: the must-fail control), and E0 (amplitude 0) against v4's E0, in two raster modes:
 *   software  = headless Chrome with --disable-gpu (CPU raster / SwiftShader); evidence file says what the build reports
 *   gpu       = headed Chrome with --enable-gpu-rasterization --ignore-gpu-blocklist --disable-software-rasterizer; chrome://gpu is read and stored as the evidence that 2D canvas / raster are hardware
 *   NODE_PATH=<export>/node_modules node affine-gpu.cjs software|gpu   -> ../f5-affine-<mode>.json */
const L = require('./m1lib.cjs');
const mode = process.argv[2] || 'software';
const v7src = L.fs.readFileSync('C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man/js/envworld.js', 'utf8');
const eps0 = v7src.replace('var AFFINE_EPS = 1e-6;', 'var AFFINE_EPS = 0;');
if (eps0 === v7src) throw new Error('AFFINE_EPS line not found');
const v4src = L.fs.readFileSync(L.path.join(L.M1, '..', 'zone1', 'engine', 'source-snapshot', 'envworld.js'), 'utf8');
const crypto = require('crypto'); const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const RO = { FN1: { x: 2350, y: 575, w: 140, h: 130 }, FB: { x: 2280, y: 140, w: 140, h: 140 }, S15: { x: 1990, y: 740, w: 90, h: 85 } };

async function variant(browser, label, src) {
  const o = await L.openPage(browser, 'desktop', '?env=new', src ? { intercept: { 'js/envworld.js': { body: src } } } : {});
  const page = o.page;
  await L.settleArt(page); await L.freeze(page, 'desktop'); await L.installCmp(page);
  await page.evaluate(() => { const E = window.SwoobahEnvWorld; E.setOpt('events', false); E.setOpt('bubbles', false); });
  const shotAt = async (amp) => { await page.evaluate((a) => window.SwoobahEnvWorld.restartMotion(0, 200, 0, a), amp); await page.evaluate('window.__envStep(0)'); await L.sleep(250); await page.evaluate('window.pinDrift(1234)'); await L.sleep(250); return L.shot(page); };
  const f0 = await shotAt(0), f1 = await shotAt(259), f2 = await shotAt(370), f0b = await shotAt(0);
  const q = (a, b) => page.evaluate((x, y, R) => window.__m1.cmpUrls(x, y, R), a, b, RO);
  const res = { label, md5: src ? md5(src) : 'worktree', step_0_to_1of64: await q(f0, f1), step_1of64_to_2of64: await q(f1, f2), repeat_0_vs_0: await q(f0, f0b), errs: o.errs.filter((e) => !/404/.test(e)) };
  const frame0 = f0; await page.close();
  return { res, frame0 };
}
(async () => {
  const gpu = mode === 'gpu';
  const browser = await L.puppeteer.launch({ executablePath: L.CHROME, headless: !gpu, protocolTimeout: 900000, defaultViewport: null,
    args: ['--force-color-profile=srgb', '--no-first-run'].concat(gpu ? ['--enable-gpu-rasterization', '--ignore-gpu-blocklist', '--disable-software-rasterizer', '--window-position=0,0', '--window-size=1616,1020'] : ['--disable-gpu', '--disable-gpu-compositing']) });
  const out = { mode, at: new Date().toISOString() };
  try {
    const gp = await browser.newPage(); await gp.goto('about:blank');
    const cdp = await browser.target().createCDPSession();
    const si = await cdp.send('SystemInfo.getInfo');
    const dev = (si.gpu.devices || [])[0] || {};
    const wgl = await gp.evaluate(() => { try { const c = document.createElement('canvas'); const g = c.getContext('webgl2') || c.getContext('webgl'); const e = g.getExtension('WEBGL_debug_renderer_info'); return { renderer: e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : null, vendor: e ? g.getParameter(e.UNMASKED_VENDOR_WEBGL) : null }; } catch (x) { return { error: String(x) }; } });
    out.gpuEvidence = { headless: !gpu, featureStatus: si.gpu.featureStatus, device: { vendorString: dev.vendorString, deviceString: dev.deviceString, driverVendor: dev.driverVendor }, webgl: wgl, userAgentBrowser: (await browser.version()) };
    out.gpuEvidence.canvasIsHardware = !!(si.gpu.featureStatus && (si.gpu.featureStatus['2d_canvas'] === 'enabled' || /^enabled/.test(String(si.gpu.featureStatus['2d_canvas']))) && !/SwiftShader|Basic Render/i.test(String(wgl.renderer || '')));
    L.fs.writeFileSync(L.path.join(L.M1, `f5-chrome-gpu-${mode}.json`), JSON.stringify(out.gpuEvidence, null, 1));
    await gp.close();
    const w = await variant(browser, 'v7 (AFFINE_EPS 1e-6)', null);
    const c = await variant(browser, 'control: v7 with AFFINE_EPS = 0', eps0);
    out.v7 = w.res; out.controlEps0 = c.res;
    /* E0 against v4: v4 (interception) frame at amplitude 0 is its own E0 (v4 has no load amplitude: pin 0) */
    out.note = 'step = 0 -> 1/64 of the load amplitude at the same motion phase; n = pixels over 2 levels in the ROI, max = largest channel step';
    const s = (r, k) => ({ n: r.step_0_to_1of64[k].over2, max: r.step_0_to_1of64[k].max });
    out.summary = { v7_FN1: s(out.v7, 'FN1'), v7_FB: s(out.v7, 'FB'), eps0_FN1: s(out.controlEps0, 'FN1'), eps0_FB: s(out.controlEps0, 'FB'), v7_S15: s(out.v7, 'S15'), eps0_S15: s(out.controlEps0, 'S15'),
      repeatability_0_vs_0: [out.v7.repeat_0_vs_0.FN1.anyDiff, out.v7.repeat_0_vs_0.FB.anyDiff] };
    out.summary.v7StepAtMost2Levels = out.summary.v7_FN1.max <= 2 && out.summary.v7_FB.max <= 2;
    out.summary.controlShowsTheStep = out.summary.eps0_FN1.max > 2 || out.summary.eps0_FB.max > 2;
  } finally { await browser.close(); }
  L.fs.writeFileSync(L.path.join(L.M1, `f5-affine-${mode}.json`), JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ gpuEvidence: out.gpuEvidence, summary: out.summary }, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
