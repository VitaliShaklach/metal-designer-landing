// приёмка раскроя (#307): таблицы «Сколько должно получиться» спеки 2026-12-28-drovokol-usil-raskladka-design.md, с полным временем на каждый заказ, как на странице.
// node drovokol-usil-v5r8n/tools/raskroy.js [фильтр] [k/n] — фильтр по названию строки; k/n — своя доля заказов, чтобы гнать в несколько процессов.
// Строка: [N/всего] заказ · листов · полоса × высота · сколько должно · нынешний расчёт (packGen) · секунд · принял ли обрезок размером с «Занято» (заказы на один лист).
// На листах 1000 × 2000 и 1500 × 3000 норма — нынешний расчёт: листов не больше, полоса шире максимум на 10 мм.
// На обрезках норма — нынешний расчёт, посчитанный отдельно со своим полным временем: внутри нового ему достаётся остаток.
// Шире нормы до 10 мм можно, только если ширина × высота меньше (спека, раздел 2, пункт 4). Код 1 — число больше нормы, дольше 60 с или обрезок не принял
const fs=require('fs'),P=__dirname+'/../js/',FILES=JSON.parse(fs.readFileSync(P+'calc-worker.js','utf8').match(/CALC_FILES=(\[[^\]]*\])/)[1].replace(/'/g,'"'));
const run=new Function(FILES.map(f=>fs.readFileSync(P+f+'.js','utf8')).join('\n;\n')+'\n;return s=>eval(s);')();
const MAX_S=60,NEAR=10,arg=process.argv.slice(2),part=arg.find(a=>/^\d+\/\d+$/.test(a))||'1/1',filt=arg.find(a=>a!==part)||'',[K,N]=part.split('/').map(Number);
const H=(type,n,len=80,prof=1,form='s')=>({type,prof,len,form,n}),hs=(...L)=>({handles:L}),plates=(n,ears=3*n,struts=n)=>({platesL:n,platesR:n,ears,struts,handles:[]}),one=(n,h,ears=3*n,struts=n)=>({...plates(n,ears,struts),t:10,k:10,handles:[H('B',h)]});
const AB=(a,b)=>hs(H('A',a),H('B',b)),M62=one(1,15,45,0);
// [название, правка заказа, группа, [листов, полоса, высота или 0]]; нормы нет — не хуже нынешнего
const T=[...[[3,60,162],[4,80,267,1149],[5,80,331,1164],[8,80,447,1160],[15,80,787,1164],[15,70,687],[15,60,588],[30,80,1443,1160],[50,80,2348,1160]].map(([n,l,w,h=0])=>[`${n} ручек ${l} см`,hs(H('B',n,l)),'knife',[1,w,h]]),
  ['100 ручек 80 см',hs(H('B',100)),'knife',[2,2257,1160]],['4 A + 4 B',AB(4,4),'knife',[1,475,0]],['8 A + 7 B',AB(8,7),'knife',[1,807,0]],['10 A + 10 B',AB(10,10),'knife',[1,1017,0]],
  ['62 детали',M62,'all',[1,945,0]],['1 комплект, всё 10 мм',one(1,1),'all',[1,172,0]],['2 комплекта, всё 10 мм',one(2,2),'all',[1,315,0]],['4 комплекта, всё 10 мм',one(4,4),'all',[1,545,0]],
  ['15 ручек 80 см вдоль нижнего края',{...hs(H('B',15)),place:'bottom'},'knife',[1,450,0]],
  ['20 пластин и 15 ушей',plates(10,15,0),'plates',[1,672,0]],['5 комплектов пластин',plates(5),'plates',[1,433,0]],['10 комплектов пластин',plates(10),'plates',[1,820,0]],['15 комплектов пластин',plates(15),'plates',[1,1202,0]],['40 пластин',plates(20,0,0),'plates',[1,1225,0]],
  ...['1000x2000','1500x3000'].flatMap(s=>[...[4,8,15,50].map(n=>[`${n} ручек 80 см`,hs(H('B',n)),'knife']),['4 A + 4 B',AB(4,4),'knife'],...[5,10,15].map(n=>[`${n} комплектов пластин`,plates(n),'plates']),['62 детали',M62,'all']].map(([t,o,id])=>[`${t}, лист ${s.replace('x',' × ')}`,{...o,sheet:s,kSheet:s},id,null])),
  ['30 видов ручек по 2',hs(...['A','B'].flatMap(a=>[1,2,3,4,5].flatMap(p=>[60,70,80].map(l=>H(a,2,l,p))))),'knife',null],['750 деталей',plates(100,450,100),'plates',null],
  ...[[300,560,1],[400,560,2],[520,560,3]].map(([sw,sl,n])=>[`${n} комплектов пластин, обрезок ${sw} × ${sl}`,{...plates(n),sheet:'own',sw,sl},'plates','old'])];
const jobs=T.filter(([t])=>t.includes(filt)).map((q,i)=>({q,i})).filter(({i})=>i%N===K-1),all=T.filter(([t])=>t.includes(filt)).length,full=run('LIMIT.work');let bad=0;
const calc=(o,id)=>{const t0=Date.now(),r=run(`runOrder(normOrder({...ORDER_DEFAULT,...${JSON.stringify(o)}}),'${id}')`);return {r,s:(Date.now()-t0)/1000};};
const old=(o,id)=>run(`(()=>{const o=normOrder({...ORDER_DEFAULT,...${JSON.stringify(o)}}),[W,H]=sheetWH(o,'${id}'),g=packGen(orderItems(o,'${id}'),W,H,o.gap,o.margin,PLACE_OF[o.place].dir);let v;while(!(v=g.next()).done);return {sheets:v.value.sheets.length,too:v.value.too.length,box:v.value.box};})()`);
jobs.forEach(({q:[t,o,id,nrm],i})=>{const {r,s}=calc(o,id),norm=nrm==='old'?null:nrm;if(nrm==='old')r.now=old(o,id);const low=o.place==='bottom',flat=b=>low?[b[1],b[0]]:b,[w,h]=flat(r.stats.box),n=r.sheets.length,[nw,nh]=flat(r.now.box),[W,HH]=low?[r.H,r.W]:[r.W,r.H];let took='—';
  // обрезок: сначала коротким расчётом — лёг, значит, полным тоже ляжет; не лёг — полным
  if(n===1&&!r.too.length){const [a,b]=r.stats.box,own=id==='knife'?{kSheet:'own',kSW:a,kSL:b}:{sheet:'own',sw:a,sl:b},fits=v=>{run('LIMIT.work='+v);const z=calc({...o,...own},id).r;run('LIMIT.work='+full);return z.sheets.length===1&&!z.too.length;};took=fits(1e8)||fits(full)?'да':'НЕТ';}
  const inNorm=norm?n<norm[0]||n===norm[0]&&(w<=norm[1]&&(!norm[2]||h<=norm[2])||w<=norm[1]+NEAR&&w*h<norm[1]*(norm[2]||HH)):n<r.now.sheets||n===r.now.sheets&&w<=nw+NEAR,good=r.too.length<=(norm?0:r.now.too||0)&&inNorm&&s<=MAX_S&&took!=='НЕТ';if(!good)bad++;
  console.log(`${good?'ok  ':'FAIL'} [${i+1}/${all}] ${t} · листов ${n}${r.too.length?` (не легло ${r.too.length})`:''} · ${w} × ${h} · должно ${norm?`${norm[0]} / ≤ ${norm[1]}${norm[2]?' × '+norm[2]:''}`:'не хуже нынешнего'}${norm&&good&&w>norm[1]?' (шире, но ширина × высота меньше)':''} · нынешний ${r.now.sheets} / ${nw} × ${nh} · ${s.toFixed(1)} с · обрезок ${took}`);});
console.log(bad?`\n${bad} из ${jobs.length} не в норме`:`\nвсе ${jobs.length} в норме`);process.exit(bad?1:0);
