import pp from'puppeteer-core';const z=n=>new Promise(r=>setTimeout(r,n));
const b=await pp.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-sandbox']}),p=await b.newPage();
p.on('response',r=>r.status()>=400&&console.log(r.status(),r.url()));
await p.goto('http://127.0.0.1:'+process.argv[2]+'/boardxl.html',{waitUntil:'networkidle0'});
await z(5000);await p.click('#go');await z(2500);await b.close();
