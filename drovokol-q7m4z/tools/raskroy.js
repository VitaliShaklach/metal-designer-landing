// приёмка раскроя: обе таблицы спеки «Сколько должно получиться» (2026-12-13-drovokol-v2-design.md, «Раскрой плотнее»), с полным временем на каждый заказ.
// node drovokol-q7m4z/tools/raskroy.js [фильтр] — фильтр по названию заказа (например, 200 — только серия «200 пластин, 100 ручек», шесть строк).
// На каждое число строка: заказ · лист · край · листов · полоса · сколько должно · секунд · принял ли обрезок размером с «Занято» (только у заказов на один лист).
// Код 1 — хоть одно число больше нормы, расчёт дольше 60 с или обрезок не принял заказ. Файлы расчёта — те же, что грузит поток страницы (calc-worker.js)
const fs=require('fs'),P=__dirname+'/../js/',FILES=JSON.parse(fs.readFileSync(P+'calc-worker.js','utf8').match(/CALC_FILES=(\[[^\]]*\])/)[1].replace(/'/g,'"'));
const run=new Function(FILES.map(f=>fs.readFileSync(P+f+'.js','utf8')).join('\n;\n')+'\n;return s=>eval(s);')();
const MAX_S=60,HS=n=>[{type:'A',prof:1,len:60,form:'s',n}];
// заказы спеки: металл 5, зазор 5, отступ 10, ручки A1-60п
const ORDERS=[['комплект',{}],['2 ручки, 2 пластины, 3 уха, 2 распорки',{platesL:1,platesR:1,ears:3,struts:2,handles:HS(2)}],['2 комплекта',{platesL:2,platesR:2,ears:6,handles:HS(2)}],
  ['10 комплектов',{platesL:10,platesR:10,ears:30,handles:HS(10)}],['40 пластин, 20 ручек, 60 ушей, 40 распорок',{platesL:20,platesR:20,ears:60,struts:40,handles:HS(20)}],['200 пластин, 100 ручек',{platesL:100,platesR:100,ears:0,handles:HS(100)}]];
const SHEETS=['1500x3000','1250x2500','1000x2000'];
// норма: [листов, полоса не больше], мм — по заказам, листам (как SHEETS) и краям; правый и верхний край — те же числа
const NORM={left:[[[1,127],[1,146],[1,165]],[[1,157],[1,173],[1,212]],[[1,212],[1,253],[1,324]],[[1,843],[1,1004],[1,1243]],[[1,1634],[1,1984],[2,518]],[[3,840],[4,495],[6,840]]],
  bottom:[[[1,127],[1,127],[1,127]],[[1,128],[1,128],[1,128]],[[1,127],[1,185],[1,185]],[[1,613],[1,613],[1,613]],[[1,971],[1,984],[2,495]],[[3,428],[4,290],[6,428]]]};
const PLACE_NAME={left:'вверх',bottom:'вдоль низа'},filt=process.argv[2]||'';
const jobs=[];ORDERS.forEach(([name,o],i)=>SHEETS.forEach((sheet,j)=>['left','bottom'].forEach(place=>{const t=`${name} · ${sheet.replace('x',' × ')} · ${PLACE_NAME[place]}`;if(name.includes(filt))jobs.push({t,o:{...o,sheet,place},norm:NORM[place][i][j],k:place==='left'?0:1});})));
let bad=0;
jobs.forEach(({t,o,norm,k},n)=>{const q=`normOrder({...ORDER_DEFAULT,...${JSON.stringify(o)}})`,t0=Date.now(),r=run(`runOrder(${q})`),s=(Date.now()-t0)/1000;
  const sheets=r.sheets.length,strip=r.stats.box?r.stats.box[k]:NaN,box=r.stats.box;let took='—';
  if(sheets===1){const c=run(`runOrder(normOrder({...ORDER_DEFAULT,...${JSON.stringify({...o,sheet:'own',sw:box[0],sl:box[1]})}}))`);took=c.sheets.length===1&&!c.too.length&&Math.min(c.W,c.H)===Math.min(...box)&&Math.max(c.W,c.H)===Math.max(...box)?'да':'НЕТ';}
  const good=!r.too.length&&(sheets<norm[0]||sheets===norm[0]&&strip<=norm[1])&&s<=MAX_S&&took!=='НЕТ';if(!good)bad++;
  console.log(`${good?'ok  ':'FAIL'} [${n+1}/${jobs.length}] ${t} · листов ${sheets}${r.too.length?` (не легло ${r.too.length})`:''} · полоса ${strip} · должно ${norm[0]} / ≤ ${norm[1]} · ${s.toFixed(1)} с · обрезок ${took}`);});
console.log(bad?`\n${bad} из ${jobs.length} не в норме`:`\nвсе ${jobs.length} в норме`);process.exit(bad?1:0);
