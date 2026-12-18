from pathlib import Path
p=Path(r"C:\Users\Erstr\OneDrive\Bureaublad\swoobz-games-export\swoobz-games-export\swoobah-man\tools\s45\_probe-dispagree.mjs")
s=p.read_text(encoding="utf-8")

def rep(old,new,label):
    global s
    n=s.count(old)
    if n!=1: raise SystemExit(f"{label}: expected 1, found {n}")
    s=s.replace(old,new)

rep("""      if (!cells.rimCells) report.failures.push('s41 all-cells: no RIM record cells were walked - the rim half of the law is vacuous');
    }
    const last = keys['cam3750-f89'] || keys[Object.keys(keys).pop()];
""","""      if (!cells.rimCells) report.failures.push('s41 all-cells: no RIM record cells were walked - the rim half of the law is vacuous');
      if (cells.records > 2) report.failures.push('s41 all-cells: ' + cells.records + ' records walked under shipped S41_DISP_RECORDS_MAX=2');
    }
    /* ROUND 16: THE PATH THAT SHIPS. Every resident late ImageBitmap is compared 1:1 against the
     * product kernel for its exact (sheet,width,frame,slot). This population is independent from
     * rec.disp and was invisible to the old all-cells arm. */
    let late = null;
    if (cast === 's41') {
      late = await page.evaluate((controlNoMask) => {
        const P=window.SwoobahXLPlay, sh=window.SwoobahCastS41.__sheets();
        const diff=(a,b)=>{let px=0,mx=0;for(let q=0;q<a.length;q+=4){let d=0;for(let c=0;c<4;c++){const v=Math.abs(a[q+c]-b[q+c]);if(v>d)d=v;}if(d){px++;if(d>mx)mx=d;}}return [px,mx];};
        const out={keys:0,cells:0,body:0,rim:0,ge2:0,max:0,worst:[]};
        for(const fig in sh)for(const clip in sh[fig])for(const skin in sh[fig][clip]){
          const rec=sh[fig][clip][skin], map=rec&&rec.dispLate;if(!map)continue;
          for(const key in map){const e=map[key];if(!e||!e.bmp)continue;const parts=key.split('/'),slot=+parts[0],wh=parts[1].split('x'),frame=+parts[2],w=+wh[0],h=+wh[1];
            const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(e.bmp,0,0);
            const A=g.getImageData(0,0,w,h).data;if(controlNoMask&&out.cells===0)A[0]=A[0]<=253?A[0]+2:A[0]-2;
            const kc=slot?P.__s41DispRimScratch(rec,frame,w,h):P.__s41DispScratch(rec,frame,w,h);
            const K=kc.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data, d=diff(A,K);
            out.keys++;out.cells++;if(slot)out.rim++;else out.body++;if(d[1]>=2)out.ge2++;if(d[1]>out.max)out.max=d[1];
            if(d[1]>=2&&out.worst.length<12)out.worst.push({fig,clip,skin,key,px:d[0],max:d[1]});
          }
        }
        return out;
      }, CONTROL === 'nomask');
      console.log('late-cells:',late.cells,'resident bitmaps (body',late.body,'rim',late.rim,') max',late.max,'cells >=2',late.ge2);
      if (!late.cells) report.failures.push('s41 late-cell arm: no resident bitmap walked - the shipped late path is vacuous');
      if (late.max > LSB_MAX) report.failures.push('s41 late-cell arm: bitmap vs kernel max |delta| '+late.max+' on '+late.ge2+' of '+late.cells+' cells');
    }
    const last = keys['cam3750-f89'] || keys[Object.keys(keys).pop()];
""","late arm insertion")

rep("""    report.casts[cast] = { keys, census, errs, recordKeys, cells };
""","""    report.casts[cast] = { keys, census, errs, recordKeys, cells, late };
""","report late")

rep("""  if (CASTS.includes('s41') && !CONTROL) {
""","""  if (CASTS.includes('s41') && (!CONTROL || CONTROL === 'nomask')) {
""","phone nomask run")

rep("""        var A = bg.getImageData(200, 200, w, h).data;
""","""        var A = bg.getImageData(200, 200, w, h).data;
        if (${CONTROL === 'nomask'} && out.cells.length === 0) A[0] = A[0] <= 253 ? A[0] + 2 : A[0] - 2;
""","phone control mutation")

rep("""    report.phone = { dpr: phone.dpr, lsbMax: PHONE_LSB_MAX, worst, records: phone.records, cells: phone.cells, errs: perrs };
""","""    report.phone = { dpr: phone.dpr, lsbMax: PHONE_LSB_MAX, worst, records: phone.records, cells: phone.cells, errs: perrs };
    if (CONTROL === 'nomask') {
      const lateRed = report.casts.s41 && report.casts.s41.late && report.casts.s41.late.ge2 > 0;
      if (!lateRed) report.failures.push('nomask control did not make the late-cell arm RED');
      if (!(worst >= S38_MAX_DELTA_FLOOR)) report.failures.push('nomask control did not make the phone arm RED');
    }
""","phone control verdict")

p.write_text(s,encoding="utf-8",newline="\n")
print("patched dispagree")
