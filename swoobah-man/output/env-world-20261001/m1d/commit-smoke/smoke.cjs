/* orchestrator smoke after the comment-only fix: own server on 5483, ?env=new desktop+phone ready, lantern ok, 0 non-finite canvas args, 0 page errors; default url requests no env file */
const puppeteer = require('puppeteer-core'); const cp = require('child_process'); const fs = require('fs'); const crypto = require('crypto');
const WT = 'C:/Users/Erstr/swoobz-work/swoobah-env-world/swoobah-man', PORT = 5483, BASE = 'http://127.0.0.1:' + PORT + '/';
const VP = { desktop: { width: 1600, height: 900, deviceScaleFactor: 1 }, phone: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const out = { md5: crypto.createHash('md5').update(fs.readFileSync(WT + '/js/envworld.js')).digest('hex'), runs: [] };
  await new Promise((res, rej) => { const s = require('net').createServer(); s.once('error', () => rej(new Error('port busy'))); s.listen(PORT, '127.0.0.1', () => s.close(res)); });
  const srv = cp.spawn(process.execPath, ['serve.mjs', String(PORT)], { cwd: WT, stdio: 'ignore' }); out.serverPid = srv.pid;
  let br;
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + 'boardxl.html')).ok) break; } catch (e) {} await sleep(200); }
    br = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-first-run'] });
    for (const vp of ['desktop', 'phone']) for (const url of ['boardxl.html?env=new', 'boardxl.html']) {
      const p = await br.newPage(); await p.setViewport(VP[vp]); const errs = [], envReq = [];
      p.on('pageerror', (e) => errs.push(String(e))); p.on('request', (r) => { if (/envworld|env-world/.test(r.url())) envReq.push(r.url().replace(BASE, '')); });
      await p.evaluateOnNewDocument(function () { const S = window.__sn = { nonFinite: 0 }; const P = CanvasRenderingContext2D.prototype; ['drawImage', 'translate', 'scale', 'setTransform', 'arc', 'ellipse', 'fillRect', 'moveTo', 'lineTo'].forEach((m) => { const f = P[m]; P[m] = function () { for (const a of arguments) if (typeof a === 'number' && !isFinite(a)) S.nonFinite++; return f.apply(this, arguments); }; }); });
      await p.goto(BASE + url, { waitUntil: 'load' });
      let st = null;
      if (url.includes('env=new')) { await p.waitForFunction('(function(){var E=window.SwoobahEnvWorld;if(!E)return false;var c=E.census();return !!(c.ready||c.failed);})()', { timeout: 60000 }).catch(() => {}); await sleep(3000);
        st = await p.evaluate('(function(){var c=window.SwoobahEnvWorld.census();return {ready:c.ready,failed:c.failed,guard:c.lantern&&c.lantern.guard,zones:(c.zones||[]).map(function(z){return z.id+":"+(z.ready?"ready":"not")})};})()'); }
      else await sleep(2500);
      out.runs.push({ vp, url, state: st, nonFinite: await p.evaluate('window.__sn.nonFinite'), pageErrors: errs, envRequests: url.includes('env=new') ? envReq.length : envReq });
      await p.close();
    }
  } finally { if (br) await br.close(); srv.kill(); }
  fs.writeFileSync(__dirname + '/smoke.json', JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
})().catch((e) => { console.error('SMOKE ERROR', e); process.exit(1); });
