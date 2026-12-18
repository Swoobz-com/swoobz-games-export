from pathlib import Path
p=Path(r"C:/Users/Erstr/OneDrive/Bureaublad/swoobz-games-export/swoobz-games-export/swoobah-man/tools/s45/_probe-dispagree.mjs")
s=p.read_text(encoding="utf-8")
# Current phone body arm goes back to the shipped source. It owns R1 only.
old="    phoneLaunch.mutantMd5 = await installMutant(page, CONTROL === 'nomask' ? ['forcewant', 'nomask'] : ['forcewant']);\n"
assert old in s
s=s.replace(old,"",1)
old="""    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await sleep(800);
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c&&c.building===0&&c.queued===0&&(c.fillQueued||0)===0;})()', { timeout: 120000 });
    await page.evaluate('(function(){ if (window.pinDrift) window.pinDrift(0); window.requestAnimationFrame = function(){ return 0; }; })()');
"""
new="""    await page.evaluate('(function(){ var P=window.SwoobahXLPlay; P.startRound(); P.__pinClock(8000); })()');
    await sleep(800);
    await page.evaluate('(function(){ if (window.pinDrift) window.pinDrift(0); window.requestAnimationFrame = function(){ return 0; }; })()');
"""
assert old in s
s=s.replace(old,new,1)
a=s.index("      out.rim = { keys: 0, cells: 0, differing: 0, max: 0, worst: [] };")
b=s.index("      return out;",a)
s=s[:a]+s[b:]
a=s.index("    console.log('phone resident rim arm:'")
b=s.index("    if (phone.records > 0)",a)
s=s[:a]+s[b:]
old="    report.phone = { dpr: phone.dpr, bodyEvidenceLsbMax: PHONE_LSB_MAX, bodyEvidenceWorst: worst, rim: phone.rim, records: phone.records, cells: phone.cells, errs: perrs };\n"
new="    report.phone = { dpr: phone.dpr, lsbMax: PHONE_LSB_MAX, worst, records: phone.records, cells: phone.cells, errs: perrs };\n"
assert old in s
s=s.replace(old,new,1)
# Remove stale control assertions from body arm; the dedicated rim arm owns them.
old="""    if (CONTROL === 'nomask') {
      const lateRed = report.casts.s41 && report.casts.s41.late && report.casts.s41.late.ge2 > 0;
      if (!lateRed) report.failures.push('nomask control did not make the late-cell arm RED');
      if (!phone.rim || phone.rim.differing < 1) report.failures.push('nomask control did not make the forced-phone resident rim comparison RED');
    }
"""
assert old in s
s=s.replace(old,"",1)
# Insert a separate forced-cacheable phone-rim launch after the shipped phone body closes.
anchor="""    await browser.close(); browser = null;
  }
  report.verdict = report.failures.length ? 'RED' : 'GREEN';
"""
block="""    await browser.close(); browser = null;
  }
  /* R2/R6: a separate forced-cacheable phone-width arm. The force and the optional nomask defect
   * are served-product mutations installed by this harness; the shipped phone-body arm above stays
   * byte-identical to the product and keeps R1's screen-context assertion honest. */
  if (CASTS.includes('s41') && (!CONTROL || CONTROL === 'nomask')) {
    browser = await puppeteer.launch({ executablePath: CHROME, headless: false,
      args: ['--window-size=520,1000', '--force-color-profile=srgb', '--disable-lcd-text', '--no-first-run'],
      defaultViewport: null });
    const page = (await browser.pages())[0];
    const perrs = []; page.on('pageerror', (e) => perrs.push(e.message));
    const launch={cast:'s41',viewport:'phone-forced-cacheable-rim',treeMd5:servedMd5,chromeExeBeforeLaunch:chromeCount(),osDisplays:displays()}; report.launches.push(launch);
    launch.mutantMd5 = await installMutant(page, CONTROL === 'nomask' ? ['forcewant', 'nomask'] : ['forcewant']);
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true });
    await page.goto('http://127.0.0.1:' + PORT + '/boardxl.html?cast=s41&drawn=on', { waitUntil: 'load' });
    await page.waitForFunction('window.BOARD_XL_READY === true', { timeout: 60000 });
    await page.waitForFunction('window.SwoobahXLPlay.__artReady().all', { timeout: 120000 });
    await page.waitForFunction('window.SwoobahXLPlay.__castS41().ready', { timeout: 120000 });
    launch.displayRefresh=await page.evaluate(()=>new Promise(resolve=>{const d=[];let l=0;function f(t){if(l)d.push(t-l);l=t;if(d.length<60)requestAnimationFrame(f);else{d.sort((a,b)=>a-b);const m=d[d.length>>1];resolve({medianDeltaMs:+m.toFixed(2),hz:Math.round(1000/m)});}}requestAnimationFrame(f);}));
    await page.evaluate('(function(){var P=window.SwoobahXLPlay;P.startRound();P.__pinClock(8000);})()');
    await sleep(800);
    await page.evaluate('window.SwoobahXLPlay.__s41DispWarm && window.SwoobahXLPlay.__s41DispWarm(true)');
    await page.waitForFunction('(function(){var c=window.SwoobahXLPlay.__castS41().dispCache;return c&&c.building===0&&c.queued===0&&(c.fillQueued||0)===0;})()', { timeout: 120000 });
    await page.evaluate('(function(){if(window.pinDrift)window.pinDrift(0);window.requestAnimationFrame=function(){return 0;};})()');
    const rim = await page.evaluate(() => {
      const P=window.SwoobahXLPlay, sh=window.SwoobahCastS41.__sheets();
      const out={keys:0,cells:0,differing:0,max:0,worst:[]};
      for(const fig in sh)for(const clip in sh[fig])for(const skin in sh[fig][clip]){
        const rec=sh[fig][clip][skin],list=rec&&rec.disp;
        for(let z=0;list&&z<list.length;z++){
          const d=list[z];if(!d||!d.rim||!d.rimCells)continue;out.keys++;
          for(let f=0;f<rec.frames;f++){if(!d.rimCells[f])continue;
            const cv=document.createElement('canvas');cv.width=d.rimW;cv.height=d.rimH;const g=cv.getContext('2d',{willReadFrequently:true});
            g.drawImage(d.rim,f*d.rimW,0,d.rimW,d.rimH,0,0,d.rimW,d.rimH);const A=g.getImageData(0,0,d.rimW,d.rimH).data;
            const K=P.__s41DispRimScratch(rec,f,d.rimW,d.rimH).getContext('2d',{willReadFrequently:true}).getImageData(0,0,d.rimW,d.rimH).data;
            let px=0,mx=0;for(let q=0;q<A.length;q+=4){let dd=0;for(let c=0;c<4;c++){const v=Math.abs(A[q+c]-K[q+c]);if(v>dd)dd=v;}if(dd){px++;if(dd>mx)mx=dd;}}
            out.cells++;if(mx)out.differing++;if(mx>out.max)out.max=mx;if(mx&&out.worst.length<8)out.worst.push({fig,clip,skin,frame:f,px,max:mx});
          }
        }
      }
      return out;
    });
    console.log('phone resident rim arm:',rim.keys,'key(s),',rim.cells,'filled cells,',rim.differing,'differing, max',rim.max);
    if(!rim.keys||!rim.cells)report.failures.push('phone rim arm: no resident rim key/cell was compared - the forced-cacheable arm is vacuous');
    if(CONTROL!=='nomask'&&rim.max>LSB_MAX)report.failures.push('phone rim arm: resident rim bitmap vs product scratch max |delta| '+rim.max+' (must be <= '+LSB_MAX+')');
    if(CONTROL==='nomask'&&rim.differing<1)report.failures.push('nomask control did not move any resident phone rim cell through the product fill path');
    if(perrs.length)report.failures.push('phone rim arm: '+perrs.length+' page error(s): '+perrs.join(' | '));
    report.phoneRim={rim,errs:perrs,mutantMd5:launch.mutantMd5};
    if(CONTROL==='nomask'){
      const lateRed=report.casts.s41&&report.casts.s41.late&&report.casts.s41.late.ge2>0;
      if(!lateRed)report.failures.push('nomask control did not make the late-cell arm RED');
    }
    await browser.close(); browser=null;
  }
  report.verdict = report.failures.length ? 'RED' : 'GREEN';
"""
assert anchor in s
s=s.replace(anchor,block,1)
# Current top documentation no longer advertises URL switches.
s=s.replace("`?dispstrip=on`", "a harness-served strip mutant")
s=s.replace("`?dispnomask=on`", "a harness-served product-fill mutant")
s=s.replace("`?demandstick=on`", "a harness-served demand-flag mutant")
p.write_text(s,encoding="utf-8",newline="\n")
