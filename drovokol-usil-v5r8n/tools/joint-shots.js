// рисунки вкладки «Варианты сборки»: node drovokol-usil-v5r8n/tools/joint-shots.js [R0 N3 …] → img/joint/R{0..9}.png и N{0..7}.png, 1200 × 900
// Сервер не нужен: файлы репозитория отдаются браузеру прямо с диска. Каждый кадр — отдельной загрузкой ?joint=R0:
// несколько кадров подряд в скрытом браузере выходят пустыми
const fs=require('fs'),path=require('path'),{chromium}=require('@playwright/test');
const ROOT=path.join(__dirname,'..','..'),OUT=path.join(__dirname,'..','img','joint'),HOST='http://joint.local/';
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png'};
const ALL=[['R',10],['N',8]].flatMap(([v,n])=>Array.from({length:n},(_,i)=>v+i));
(async()=>{const list=process.argv.length>2?process.argv.slice(2):ALL;fs.mkdirSync(OUT,{recursive:true});
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:1200,height:900}});
  await page.route(HOST+'**',r=>{let p=decodeURIComponent(new URL(r.request().url()).pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
    return fs.existsSync(f)?r.fulfill({body:fs.readFileSync(f),contentType:TYPES[path.extname(f)]||'application/octet-stream'}):r.fulfill({status:404});});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const code of list){await page.goto(HOST+'drovokol-usil-v5r8n/?joint='+code);await page.waitForSelector(`body[data-ready="${code}"]`,{timeout:60000});
    const url=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png'));
    fs.writeFileSync(path.join(OUT,code+'.png'),Buffer.from(url.split(',')[1],'base64'));process.stdout.write(code+' ');}
  await browser.close();console.log(errors.length?'\nОшибки: '+errors.join('; '):'\nготово');process.exit(errors.length?1:0);})();
