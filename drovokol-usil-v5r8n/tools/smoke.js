// проверка ядра усиленного дровокола в Node: node drovokol-usil-v5r8n/tools/smoke.js [geom|order|nest|lay|hand|fill|pics] [k/n], без аргумента — всё; k/n — своя доля долгих проверок раскладки, чтобы гнать часть в несколько процессов
// Файлы js/ склеиваются и исполняются в области одной функции (как у Дровокола: в vm раскладка в ~17 раз медленнее). run(s) — прямой eval в этой области.
// Сами алгоритмы раскладки (столбцы, полоса, серия, перебор) проверяет smoke Дровокола: файлы здесь те же байт в байт, это сверяет часть geom
const fs=require('fs'),path=require('path'),P=__dirname+'/../js/';
const FILES=['geom','logo','engrave','nest','columns','strip','turn','rows','search','pack','corner','press','pattern','fill','lay','dxf','order','calc-run','view','ear','sharp','drawing','bar3d','play','bar-play','strut-play','stage','bar-scene','joint','tips','blocks'];
const PARTS=['geom','order','nest','lay','hand','fill','pics'],WANT=process.argv[2],[SHARD,SHARDS]=(process.argv[3]||'1/1').split('/').map(Number);
if(WANT&&!PARTS.includes(WANT)){console.error('нет такой части: '+WANT+', есть '+PARTS.join(', '));process.exit(2);}
const part=(name,fn)=>{if(!WANT||WANT===name){console.log('— '+name);fn();}};
const run=new Function(FILES.map(f=>fs.readFileSync(P+f+'.js','utf8')).join('\n;\n')+'\n;return s=>eval(s);')();
run('LIMIT.work=1e8');   // перебор на контурах — малый бюджет, около секунды на расчёт
const c=new Proxy({},{get:(_,k)=>run(String(k))});let bad=0;
const ok=(b,t)=>{console.log((b?'ok  ':'FAIL')+' '+t);if(!b)bad++;};
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
// контур замкнут (≥ 3 точек, без нулевых сторон) и без самопересечений
const simple=P=>{const n=P.length;if(n<3)return false;for(let i=0;i<n;i++){const a=P[i],b=P[(i+1)%n];if(Math.hypot(b[0]-a[0],b[1]-a[1])<1e-6)return false;}
  for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;if(c.segX(P[i],P[(i+1)%n],P[j],P[(j+1)%n]))return false;}return true;};
// отверстие внутри металла: центр внутри контура, до кромки не ближе m мм; отверстия не ближе m друг к другу
const holesIn=(p,m=3)=>{const d=c.polyDist(p.pts);return p.holes.every(h=>c.inPoly([h[0],h[1]],p.pts)&&d([h[0],h[1]])-h[2]/2>=m-1e-9)
  &&p.holes.every((h,i)=>p.holes.every((g,j)=>j<=i||Math.hypot(h[0]-g[0],h[1]-g[1])-(h[2]+g[2])/2>=m));};
const bbox=P=>{const xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];};

// детали не внахлёст (зазор ≥ gap) и не за краем с отступом
// лист стоймя (#259): у результата W и H свои, но стороны — те же, что в заказе
const layoutOK=(res,o,id)=>{const S=run(`sheetWH(${JSON.stringify(o)},'${id}')`),[W,H]=res.W?[res.W,res.H]:S;let good=Math.max(W,H)===S[0]&&Math.min(W,H)===S[1];
  // габариты сначала: дальше зазора друг от друга — контуры можно не сверять (иначе серия в 300 деталей проверяется минутами)
  res.sheets.forEach(s=>{const B=s.items.map(a=>bbox(a.pts)),far=(p,q)=>p[0]>=q[2]+o.gap||q[0]>=p[2]+o.gap||p[1]>=q[3]+o.gap||q[1]>=p[3]+o.gap;
    s.items.forEach((a,i)=>{const [x0,y0,x1,y1]=B[i];if(x0<o.margin-.01||y0<o.margin-.01||x1>W-o.margin+.01||y1>H-o.margin+.01)good=false;
    s.items.forEach((b,j)=>{if(j>i&&!far(B[i],B[j])&&c.polyGap(a.pts,b.pts)<o.gap-.01)good=false;});
    if(!a.holes.every(h=>c.inPoly([h[0],h[1]],a.pts)))good=false;});});return good;};
// куски металла детали: растр 0,1 мм, прорези и отверстия раздуты на grow мм с каждой стороны; куски мельче 0,5 мм² не считаются.
// 1 — ничего не вываливается; при grow = 1 — ещё и каждая перемычка не тоньше 2 мм (ход — check.js черновика лого)
function metalPieces(p,grow){const S=10,[bx0,by0,bx1,by1]=bbox(p.pts),ox=bx0-1,oy=by0-1,W=Math.ceil((bx1-bx0+2)*S),H=Math.ceil((by1-by0+2)*S),M=new Uint8Array(W*H);
  const fill=(P,v)=>{const [,y0,,y1]=bbox(P);for(let y=Math.max(0,Math.floor((y0-oy)*S));y<Math.min(H,Math.ceil((y1-oy)*S)+1);y++){const yy=oy+(y+.5)/S,xs=[];
    P.forEach((a,i)=>{const b=P[(i+1)%P.length];if((a[1]>yy)!==(b[1]>yy))xs.push(a[0]+(b[0]-a[0])*(yy-a[1])/(b[1]-a[1]));});xs.sort((a,b)=>a-b);
    for(let k=0;k+1<xs.length;k+=2)for(let x=Math.max(0,Math.ceil((xs[k]-ox)*S-.5));x<Math.min(W,(xs[k+1]-ox)*S-.5);x++)M[y*W+x]=v;}};
  const near0=(a,b,r)=>{for(let y=Math.max(0,Math.floor((Math.min(a[1],b[1])-r-oy)*S));y<Math.min(H,Math.ceil((Math.max(a[1],b[1])+r-oy)*S));y++)
    for(let x=Math.max(0,Math.floor((Math.min(a[0],b[0])-r-ox)*S));x<Math.min(W,Math.ceil((Math.max(a[0],b[0])+r-ox)*S));x++)if(c.ptSegD([ox+(x+.5)/S,oy+(y+.5)/S],a,b)<r)M[y*W+x]=0;};
  fill(p.pts,1);p.cuts.forEach(P=>{fill(P,0);if(grow>0)P.forEach((a,i)=>near0(a,P[(i+1)%P.length],grow));});p.holes.forEach(h=>near0([h[0],h[1]],[h[0],h[1]],h[2]/2+grow));
  let n=0;for(let i=0;i<M.length;i++)if(M[i]===1){let k=0;const st=[i];M[i]=2;while(st.length){const q=st.pop(),x=q%W;k++;for(const d of [x?q-1:-1,x<W-1?q+1:-1,q-W,q+W])if(d>=0&&d<M.length&&M[d]===1){M[d]=2;st.push(d);}}if(k>50)n++;}
  return n;}
const cutCount=d=>{const e=d.split('ENTITIES')[1];return {poly:(e.match(/POLYLINE\r\n8\r\nCUT/g)||[]).length,circ:(e.match(/CIRCLE\r\n8\r\nCUT/g)||[]).length,sheet:(e.match(/POLYLINE\r\n8\r\nSHEET/g)||[]).length};};

/* ---------- геометрия и гравировка ---------- */
part('geom',()=>{
for(const f of ['nest','columns','strip','turn','rows','search','pack','dxf','logo'])ok(fs.readFileSync(P+f+'.js').equals(fs.readFileSync(__dirname+'/../../drovokol-q7m4z/js/'+f+'.js')),f+'.js — как в Дровоколе');
{const p=run("platePart('R','none')"),b=bbox(p.pts),T=bbox(run("logoCuts('R','text')").flat()),I=bbox(run("logoCuts('R','icon')").flat());
  ok(near(b[2],104)&&near(b[3],480)&&near(p.holes[0][0],21)&&near(p.holes[0][1],459)&&simple(p.pts),'пластина 480, ось 79 / 459');
  ok(run('PLATE.BRACE_Y')===404&&run('TENON.y.join()')==='20,240,460','косынка 404, шипы 20/240/460');
  ok([[285,38],[225,35],[175,32],[125,29],[75,26]].every(([y,x])=>p.pts.some(q=>near(q[0],x)&&near(q[1],y))),'зубья на месте');
  ok(near(T[1],141,.1)&&near(T[3],393,.1)&&near(I[1],12,.1)&&near(I[3],63.3,.1),'надпись +30, значок на месте');}
for(const s of ['L','R']){const p=run(`platePart('${s}','all')`);ok(metalPieces(p,0)===1&&metalPieces(p,1)===1&&p.cuts.every(q=>Math.min(...q.map(c.polyDist(p.pts)))>=5),`лого ${s}: ничего не вываливается, перемычки ≥ 2, до края ≥ 5`);}
const earOf=(t,k,p)=>{const e=run(`earPart(${t},${k},${p})`),[a,b]=e.cuts.map(bbox);return {e,len:e.len,inn:b[0]-a[2]+.4,out:b[2]-a[0]-.4,mid:(b[0]+b[2]-a[0]-a[2])/2,holes:e.holes.map(h=>h[0]).join(),d:Math.min(...e.holes.flatMap(h=>e.cuts.map(q=>c.polyDist(q)([h[0],h[1]])-h[2]/2)))};};
for(const [t,k,p,len,inn,out,mid,holes] of [[5,10,3,120,13,23,18,'20,38,82,100'],[8,10,3,122,13,29,21,'20,38,84,102'],[10,10,3,126,13,33,23,'20,38,88,106'],[10,10,6,130,16,36,26,'20,38,92,110'],[3,3,1,120,4,10,7,'20,38,82,100']]){const r=earOf(t,k,p);
  ok(r.len===len&&near(bbox(r.e.pts)[2],len)&&near(r.inn,inn)&&near(r.out,out)&&near(r.mid,mid)&&r.holes===holes,`ухо ${t}/${k}/${p}`);}
ok([3,4,5,6,7,8,9,10].every(t=>[3,6,10].every(k=>[1,3,6].every(p=>{const r=earOf(t,k,p);return r.d>=5-1e-6&&holesIn(r.e,3)&&simple(r.e.pts);}))),'ухо: от паза до отверстия ≥ 5 при всех толщинах');
{const H=['A','B'].flatMap(t=>[1,2,3,4,5].flatMap(p=>[60,70,80].flatMap(l=>['t','s'].map(f=>run(`handlePart('${t}',${p},${l},'${f}')`)))));
  ok(H.length===60&&H.every(h=>simple(h.pts)&&c.areaS(h.pts)>0&&holesIn(h,3)),'60 ножей: контур целый, против часовой');
  ok(H.every(h=>{const z=h.pts.filter(q=>q[0]>280&&q[0]<336&&q[1]>20.01);return near(Math.max(...z.map(q=>q[1])),44.33,.03)&&near(Math.min(...z.map(q=>q[0])),290.36,.03);}),'ограничитель на всех, остриё R2');}
ok([3,4,5,6,7,8,9,10].map(k=>run(`edgeAuto(${k})`)).join()==='5,6,8,10,11,13,14,16','кромка под 35°');
ok([[5,7],[10,7],[10,14],[10,16],[10,19]].map(q=>Math.round(run(`edgeAngle(${q})`))).join()==='39,71,39,35,29','углы заточки');
for(const k of [3,5,10])for(const e of [null,4,24]){const h=run(`handlePart('B',1,60,'s',{k:${k},edge:${e}})`),E=h.engr,y=20-(e??run(`edgeAuto(${k})`)),d=c.polyDist(h.pts);
  ok(E[E.length-1].join()===[40,y,300,y].join()&&E.slice(0,-1).every(z=>Math.max(z[1],z[3])<=y-2+1e-9)&&E.every(z=>[[z[0],z[1]],[z[2],z[3]]].every(q=>c.inPoly(q,h.pts)&&d(q)>=3-1e-9))&&JSON.stringify(h.pts)===JSON.stringify(run("handlePart('B',1,60,'s').pts")),`гравировка: нож ${k}, кромка ${e}`);}
// слово целиком у обуха, 29…37 мм от кромки. Полоска на ноже 10 — в 3 мм над линией, 19…31: на нижние 2 мм букв она заходит (Виталий, 27.12, #302)
{const E=run("handlePart('B',1,60,'s').engr"),W=E.slice(0,-4);ok(W.length>10&&near(Math.max(...W.flatMap(z=>[z[1],z[3]])),-9)&&near(Math.min(...W.flatMap(z=>[z[1],z[3]])),-17)&&run('BAR_UP')===3,'«ЛЕЗВИЕ»: 29…37 мм от кромки, 3 мм до края ножа');}
{const s=bbox(run('strutPart()').pts),q=bbox(run('barPart()').pts),a=run('strutAt(405,5)');
  ok(near(s[2],405)&&near(s[3],13)&&near(q[2],260)&&near(q[3],12)&&[a.r0,a.r1,a.y0,a.y1].join()==='29,34,75,480'&&run('strutAt(50,5).y0')===252.5,'распорка 405 × 13 на месте, полоска 260 × 12');
  ok([3,4,5,6,7,8,9,10].every(t=>{const z=run(`strutAt(405,${t})`);return ['L','R'].every(s=>run(`logoCuts('${s}','all')`).flat().every(([x,y])=>{const r=s==='L'?x:100-x;return !(r>z.r0&&r<z.r1&&y>z.y0&&y<z.y1);}));}),'распорка не заходит на прорези лого');
  ok([3,4,5,6,7,8,9,10].map(t=>run(`strutAt(405,${t}).r1`)).join()==='34,34,34,34,34,35,36,37','распорка: 34 от стены, у толстых пластин 35–37');
  ok(['A','B'].every(t=>[1,2,3,4,5].every(p=>{for(let a=90;a<=270;a+=a<262?2:.25)if(run(`polyGap(handlePart('${t}',${p},60,'s').pts.map(q=>rotPt(q,${a},...PLATE_PIVOT)),rectPts(66,75,71,480))`)<=0)return false;return true;})),'нож и клык не достают до распорки ни при каком угле, до самой вертикали');}
{const gap=k=>{const y=17-run(`edgeAuto(${k})`);let m=1e9;for(let a=90;a<=270;a++)m=Math.min(m,run(`polyGap(rectPts(40,${y-12},300,${y}).map(p=>rotPt(p,${a},...PLATE_PIVOT)),plateOutline(5))`));return m;};
  ok(gap(10)>=10-.01&&gap(8)>=7-.01&&gap(6)>=4-.01&&gap(5)>=2-.01,'полоска не задевает пластины у ножей 5–10');}
});

/* ---------- заказ: группы по толщине, боковины, DXF ---------- */
part('order',()=>{
const N=d=>`normOrder({...ORDER_DEFAULT,${d}})`,G=(d,id)=>run(`orderParts(${N(d)},'${id}').map(p=>p.part.name+'×'+p.n).join()`),KN2="handles:[{type:'B',prof:1,len:60,form:'s',n:2}]";
ok(G('','plates')==='Пл×1,Пп×1,У×3,Р×1'&&G('','knife')==='B1-60п×1','заказ по умолчанию по группам');
ok(run('orderGroups(ORDER_DEFAULT).map(g=>g.id+g.t).join()')==='plates5,knife10'&&run(`orderGroups(${N('k:5')}).map(g=>g.id+g.t).join()`)==='all5','группы по толщине');
ok(!G(KN2,'plates').includes('Бк')&&G('bars:3','plates').endsWith(',Бк×3')&&G('bars:3','knife')==='B1-60п×1'&&["''",'null','-2'].every(b=>!G('bars:'+b,'plates').includes('Бк'))&&run('wideOf(ORDER_DEFAULT)')===20,'полоски: ровно сколько вписано, пустое — 0, имя ножа прежнее');
{const d=run(`orderDxf(runOrder(${N('bars:3')},'plates'))`),k=run(`orderDxf(runOrder(${N('bars:2')},'knife'))`);ok(cutCount(d).poly===57&&k===run("orderDxf(runOrder(ORDER_DEFAULT,'knife'))"),'DXF: 3 полоски в пластинах, DXF ножа от полосок не меняется');}
ok(run(`(o=>[o.strutL,o.strutW,o.edge,strutWOf(o),edgeOf(o)].join())(${N("strutL:999,strutW:'',edge:''")})`)==='405,,,13,16'&&run(`(o=>[o.strutL,o.strutW,o.edge].join())(${N('strutL:10,strutW:99,edge:1')})`)==='50,30,4','пустые и вне границ');
const P1=run("P1=runOrder(ORDER_DEFAULT,'plates')"),K1=run("K1=runOrder(ORDER_DEFAULT,'knife')"),dp=run('orderDxf(P1)'),dk=run('orderDxf(K1)'),cp=cutCount(dp),ck=cutCount(dk);
ok(cp.poly===54&&cp.circ===14&&!/8\r\nENGRAVE\r\n62/.test(dp)&&P1.stats.pierces===68,'DXF пластин: 6 деталей + 6 пазов + 42 прорези, 14 отверстий, без гравировки');
ok(ck.poly===1&&ck.circ===3&&(dk.match(/LINE\r\n8\r\nENGRAVE/g)||[]).length===run("handlePart('B',1,60,'s').engr.length")&&K1.stats.pierces===4,'DXF ножа: один контур, 3 отверстия, гравировка');
ok(near(P1.stats.mass,2.794,.002)&&near(K1.stats.mass,1.913,.002)&&run('groupTotals([P1,K1])').pierces===72,'масса по своей толщине, общий итог');
ok(JSON.stringify(run(`runOrder(${N("kSheet:'1000x2000'")},'plates').sheets`))===JSON.stringify(P1.sheets)&&run(`runOrder(${N("kSheet:'1000x2000'")},'knife').W`)!==K1.W,'лист ножа меняет только раскладку ножа');
ok(cutCount(run(`orderDxf(runOrder(${N('k:5')},'all'))`)).poly===55,'одна толщина: один DXF, все 7 деталей');
ok(run(`runOrder(${N('handles:[]')},'knife').empty`)&&run(`runOrder(${N('platesL:0,platesR:0,ears:0,struts:0')},'plates').empty`),'пустая группа не падает');
ok(run("(r=>r.too.join()==='B1-60п'&&!r.sheets.length)(runOrder(normOrder({...ORDER_DEFAULT,kSheet:'own',kSW:300,kSL:300}),'knife'))"),'нож не лезет на свой обрезок');
ok(run('buyList(ORDER_DEFAULT)').map(r=>r.size+'×'+r.n).join('; ')==='M12 × 45×1; M12×1; M12×2; до 1,5 мм×2; 200 мм×2; M6 / Ø6×2; под Ø10×6; до 5,5 мм, под Ø6×6','что купить');
// ключ задания: каждая настройка его меняет; то, от чего раскладка та же, — нет
{const K=d=>run(`orderKey(${N(d)})`),K0=K(''),miss=['t:4','k:8',"sheet:'1500x3000'","kSheet:'1500x3000'",'gap:6','margin:12',"place:'bottom'",'platesL:2','platesR:2','play:2',"logo:'text'","side:'L'",'ears:4','struts:2','strutL:300','strutW:12','edge:12','bars:1',KN2].filter(d=>K(d)===K0);
  ok(!miss.length,'ключ меняется от каждой настройки'+(miss.length?' — не меняется от '+miss.join('; '):''));
  ok(K("k:5,kSheet:'1000x2000'")===K('k:5')&&K('struts:0,strutL:200,strutW:9')===K('struts:0')&&K('edge:16')===K0&&K('strutW:13')===K0&&K("bars:''")===K0,'ключ: лист ножа при равных толщинах, размеры ненужной распорки и числа, равные расчётным, его не меняют');}
ok(run("dxfName(ORDER_DEFAULT,'plates',new Date(2026,11,27))")==='drovokol-usil-plastiny-5mm-2026-12-27.dxf'&&run("dxfName({...ORDER_DEFAULT,place:'top'},'knife',new Date(2026,11,27))")==='drovokol-usil-nozh-10mm-2026-12-27-sverhu.dxf'&&run("dxfName({...ORDER_DEFAULT,k:5},'all',new Date(2026,11,27))")==='drovokol-usil-vse-5mm-2026-12-27.dxf','имена DXF');
ok(run("waitAll([{title:'Пластины, 5 мм',step:{ms:12300,sheets:1,strip:136}},{title:'Нож, 10 мм',done:true}])")==='Пластины, 5 мм · 12 с · полоса 136 мм; Нож, 10 мм · готово'&&run("waitAll([{title:'Нож, 10 мм'}])")==='Нож, 10 мм · 0 с','ход расчёта двух групп');
{const E=run(`orderDxf(runOrder(${N("edge:'',strutW:'',strutL:'',bars:''")},'plates'))+orderDxf(runOrder(${N('edge:99,strutW:0,strutL:1')},'plates'))+orderDxf(runOrder(${N('edge:-5')},'knife'))`);ok(!/NaN|undefined|null/.test(E),'DXF: пустые и крайние распорка и кромка — без NaN');}
ok(run(`JSON.stringify(orderParts(${N('bars:2')}).filter(x=>x.part.name!=='Бк'))===JSON.stringify(orderParts(ORDER_DEFAULT))`),'полоски: остальные детали заказа те же');
// поток расчёта (calc-worker.js) в Node: importScripts грузит файлы расчёта с меткой потока, на {o, id} в конце отвечает {res} — то же, что runOrder(o, id).
// Часы потока идут по 300 мс на каждый вопрос, поэтому шаги {step} точно будут
{let now=0;const vm=require('vm'),out=[],got=[],ctx={performance:{now:()=>now+=300},location:{search:'?v=t'},postMessage:m=>out.push(JSON.parse(JSON.stringify(m)))};ctx.self=ctx;
  ctx.importScripts=(...F)=>F.forEach(f=>{got.push(f);vm.runInContext(fs.readFileSync(P+f.split('?')[0],'utf8'),ctx);});vm.createContext(ctx);vm.runInContext(fs.readFileSync(P+'calc-worker.js','utf8'),ctx);
  for(const id of ['plates','knife']){out.length=0;const o=run(`normOrder({...ORDER_DEFAULT,platesL:0,platesR:0,ears:2,struts:0})`);ctx.onmessage({data:{o,id,lim:{work:1e7,ms:55000}}});const last=out.pop();
    ok(got.every(f=>f.endsWith('?v=t'))&&out.every(m=>m.step)&&last.res.stats.byKind[id==='knife'?'B1-60п':'У']===(id==='knife'?1:2)&&Object.keys(last.res.stats.byKind).length===1,`поток: ${id} — только свои детали`);}}
});

/* ---------- раскладка обеих групп ---------- */
part('nest',()=>{
// nest: 8 пластин, 12 ушей, 4 распорки, 16 ножей разной формы; layoutOK берёт лист группы
run("OB=normOrder({...ORDER_DEFAULT,platesL:4,platesR:4,ears:12,struts:4,handles:[['A',1,60],['B',1,60],['A',3,80],['B',5,70]].flatMap(([type,prof,len])=>['t','s'].map(form=>({type,prof,len,form,n:2}))),bars:6})");
for(const place of ['left','right','bottom','top'])for(const id of ['plates','knife']){const r=run(`runOrder({...OB,place:'${place}'},'${id}')`);ok(!r.too.length&&layoutOK(r,run('OB'),id),`раскладка ${id}, ${place}: зазор и край соблюдены`);}
});

/* ---------- раскладка вниз, вверх и только потом вширь (#307): общие помощники ---------- */
// долгая проверка: идёт, если она в своей доле; вложенная — вместе с внешней
let jobNo=0,jobIn=false;const job=f=>(...a)=>{if(jobIn)return f(...a);if(jobNo++%SHARDS!==SHARD-1)return;jobIn=true;try{return f(...a);}finally{jobIn=false;}};
const PL=['left','right','bottom','top'],KH=(type,n,len=80,form='s',prof=1)=>({type,prof,len,form,n}),HS=(...L)=>'handles:'+JSON.stringify(L),ORD=(d,place='left')=>`normOrder({...ORDER_DEFAULT,${d?d+',':''}place:'${place}'})`;
const MIX='platesL:4,platesR:4,ears:12,struts:4,bars:6,'+HS(...[['A',1,60],['B',1,60],['A',3,80],['B',5,70]].flatMap(([type,prof,len])=>['t','s'].map(form=>KH(type,2,len,form,prof))));
const GOK=run('groupOK'),box0=P=>{const b=bbox(P);return {Q:P.map(p=>[p[0]-b[0],p[1]-b[1]]),w:b[2]-b[0],h:b[3]-b[1],dx:0,dy:0};},put=(g,x,y)=>({pts:g.Q.map(p=>[p[0]+x,p[1]+y]),bb:[x,y,x+g.w,y+g.h]});
// листы результата в рамке края: начало — нижний левый угол, полоса вверх
const frame=(r,place)=>{const {W,H}=r,to={left:p=>p,right:([x,y])=>[W-x,y],bottom:([x,y])=>[y,x],top:([x,y])=>[H-y,x]}[place];return r.sheets.map(s=>s.items.map(a=>{const pts=a.pts.map(to);return {id:a.id,name:a.name,pts,bb:bbox(pts)};}));};
// направления прямых кромок ручек, градусы 0…180: вдоль них ложится мелочь между ручками
const dirs=L=>[...new Set([0,90,...L.flatMap(({pts})=>pts.flatMap((a,i)=>{const b=pts[(i+1)%pts.length],x=b[0]-a[0],y=b[1]-a[1];return Math.hypot(x,y)>100?[Math.round(Math.atan2(y,x)*180/Math.PI+360)%180]:[];}))])];
// самое низкое место для контура под углами D: не правее xe, низ ниже ye, верх не выше top; шаг 10 × 5 мм
const spot=(P,D,K,xe,ye,top,o)=>{const G=D.map(t=>{const c=Math.cos(t*Math.PI/180),s=Math.sin(t*Math.PI/180);return box0(P.map(([x,y])=>[c*x-s*y,s*x+c*y]));});for(let y=o.margin;y<ye;y+=5)for(const g of G)if(y+g.h<=top)for(let x=o.margin;x+g.w<=xe;x+=10)if(GOK([g],[x,y],o.gap,K))return put(g,x,y);return null;};
// что лежит не до упора на листе высотой h: P — контуры мелочи по id, last — последний лист
const tidy=(L,o,h,P,last)=>{const bad=[],m=o.margin,top=h-m,R=Math.max(...L.map(a=>a.bb[2])),small=a=>a.id in P,D=dirs(L.filter(a=>!small(a)));
  for(const a of L){const g=box0(a.pts),K=L.filter(k=>k!==a);if([[a.bb[0]-5,a.bb[1]],[a.bb[0],a.bb[1]-5]].some(([x,y])=>x>=m&&y>=m&&GOK([g],[x,y],o.gap,K)))bad.push(a.name+' сдвигается');}
  for(const n of new Set(L.filter(small).map(a=>a.name))){const A=L.filter(k=>k.name===n),hi=A.reduce((p,q)=>q.bb[1]>p.bb[1]?q:p),rt=A.reduce((p,q)=>q.bb[0]>p.bb[0]?q:p);
    if(spot(P[hi.id],D,L,hi.bb[2],hi.bb[1]-5,top,o))bad.push('дырка под '+n);if(spot(P[rt.id],D,L,rt.bb[0],top,top,o))bad.push('левее '+n+' пусто');}
  const E=L.filter(a=>a.bb[2]>R-1),K=L.filter(a=>!E.includes(a));if(last&&E.every(small)&&E.every(a=>{const q=spot(P[a.id],D,K,R-1,top,top,o);if(q)K.push(q);return q;}))bad.push('край полосы влезает внутрь');
  return bad;};
// все правила раскладки разом: t — подпись, d — заказ, id — группа; итог — размер полосы у каждого края
const rules=job((t,d,id,places=PL)=>places.map(place=>{const q=ORD(d,place),o=run(q),r=run(`runOrder(${q},'${id}')`),I=run(`orderItems(${q},'${id}')`),P=Object.fromEntries(I.filter(i=>i.kind==='ear'||i.kind==='strut').map(i=>[i.id,i.pts])),up=place==='left'||place==='right',k=up?0:1,F=frame(r,place),n=r.now,bad=[];
  if(!layoutOK(r,o,id))bad.push('зазор или край');if(r.sheets.reduce((a,s)=>a+s.items.length,0)+r.too.length!==I.length)bad.push('потеряна деталь');
  if(!r.sheets.every(s=>s.items.every(a=>(I[a.id].kind!=='handle'||!a.tr.f)&&I[a.id].pts.every((p,i)=>{const z=c.trPt(a.tr,p);return near(z[0],a.pts[i][0])&&near(z[1],a.pts[i][1]);}))))bad.push('ручка перевёрнута или tr не от этого места');
  F.forEach((L,i)=>{if([0,1].some(a=>!near(Math.min(...L.map(q=>q.bb[a])),o.margin,.06)))bad.push('не в своём углу');bad.push(...tidy(L,o,up?r.H:r.W,P,i===F.length-1));});
  if(n.too===r.too.length&&(r.sheets.length>n.sheets||r.sheets.length===n.sheets&&r.stats.box[k]>n.box[k]+10))bad.push('хуже нынешнего');
  ok(!bad.length,`${t}, ${place}: полоса ${r.stats.box[k]}, листов ${r.sheets.length}`+(bad.length?' — '+[...new Set(bad)].join('; '):''));return r.stats.box[k];}));
const edges=job((t,d,id)=>{const [a,b,e,f]=rules(t,d,id);ok(Math.abs(a-b)<=10&&Math.abs(e-f)<=10,`${t}: справа как слева, сверху как снизу (${[a,b,e,f].join(', ')})`);});
// обрезок размером с «Занято» принимает тот же заказ; второй расчёт кладёт так же
const takes=job((t,d,id,place='left')=>{const q=ORD(d,place),r=run(`runOrder(${q},'${id}')`),[a,b]=r.stats.box,own=id==='knife'?`kSheet:'own',kSW:${a},kSL:${b}`:`sheet:'own',sw:${a},sl:${b}`,z=run(`runOrder(${ORD([d,own].filter(Boolean).join(),place)},'${id}')`),pos=x=>JSON.stringify(x.sheets.map(s=>s.items.map(i=>i.tr)));
  ok(z.sheets.length===1&&!z.too.length&&pos(run(`runOrder(${q},'${id}')`))===pos(r),`${t}, ${place}: обрезок ${a} × ${b} принимает, второй расчёт тот же`);});
// числа из таблиц спеки: [заказ, правка заказа, листов, полоса, высота или 0]
const norm=(id,T)=>T.forEach(job(([t,d,n,w,h])=>{const r=run(`runOrder(${ORD(d)},'${id}')`),[a,b]=r.stats.box;ok(r.sheets.length===n&&!r.too.length&&a<=w&&(!h||b<=h),`${t}: ${a} × ${b}, листов ${r.sheets.length} — должно ${n} / ${w}${h?' × '+h:''}`);}));

/* ---------- свой угол, прижим, выбор ---------- */
part('lay',()=>{
{const C=(w,h,even,sheets=1,too=0)=>({box:[w,h],even,sheets:Array(sheets),too:Array(too)}),pick=(...L)=>L.indexOf(run('layPick')(L));
  ok(pick(C(200,1230,true),C(189,1230,false))===1&&pick(C(189,1230,false),C(198,1230,true))===1,'выбор: косая у́же на 11 мм побеждает, на 9 мм — проигрывает ровной');
  ok(pick(C(438,1228,true),C(443,1156,true))===1&&pick(C(300,1230,true,2),C(2400,1230,false))===1,'выбор: из ровных — меньше ширина × высота; меньше листов — всегда');
  ok(pick(C(205,1000,true),C(198,1230,true),C(189,1230,false))===1,'выбор: 10 мм считаются от самой узкой из всех, а не от соседней');}
edges('комплект, пластины','','plates');edges('комплект, нож','','knife');edges('смешанный, пластины',MIX,'plates');edges('смешанный, ножи',MIX,'knife');
rules('обрезок 300 × 2000 стоймя',"sheet:'own',sw:300,sl:2000,platesL:2,platesR:2,ears:6",'plates');rules('обрезок 300 × 2000, ножи',"kSheet:'own',kSW:300,kSL:2000,"+HS(KH('B',2)),'knife');
});

/* ---------- ручки узором ---------- */
part('hand',()=>{
{const B=(n,len)=>HS(KH('B',n,len)),AB=HS(KH('A',4),KH('B',4)),R=(d,place)=>run(`runOrder(${ORD(d,place)},'knife')`),tilts=r=>new Set(r.sheets[0].items.map(a=>Math.round((Math.atan2(a.tr.s,a.tr.c)*180/Math.PI+360)%180*10))).size;
  norm('knife',[['4 ручки 80',B(4),1,267,1149],['5 ручек 80',B(5),1,331,1164],['8 ручек 80',B(8),1,447,1160],['15 ручек 80',B(15),1,787,1164],['15 ручек 70',B(15,70),1,687,0],['15 ручек 60',B(15,60),1,588,0],['50 ручек 80',B(50),1,2348,1160],['100 ручек 80',B(100),2,2257,1160],['4 A + 4 B',AB,1,475,0],['15 ручек 80, зазор 10','gap:10,'+B(15),1,857,0]]);
  const low=R(B(15),'bottom').stats.box[1];ok(low<=450,`15 ручек 80 вдоль низа: ${low} ≤ 450`);ok(tilts(R(B(15)))===1&&tilts(R(B(15,70)))===1,'15 ручек: наклон у всех один');
  edges('15 ручек',B(15),'knife');edges('50 ручек',B(50),'knife');edges('4 A + 4 B',AB,'knife');takes('15 ручек',B(15),'knife');takes('4 A + 4 B',AB,'knife','right');
  const small="kSheet:'own',kSW:500,kSL:650,"+HS(KH('B',1),KH('B',2,60)),r=R(small);rules('ручка 80 не влезает на 500 × 650',small,'knife');ok(r.too.join()==='B1-80п'&&r.stats.byKind['B1-60п']===2,'не влезла только ручка 80, две по 60 лежат');}
});

/* ---------- мелочь во все дырки и рядами ---------- */
part('fill',()=>{
{const PS=(n,e=3*n,s=n)=>`platesL:${n},platesR:${n},ears:${e},struts:${s}`,ONE=(n,h,e,s)=>'t:10,k:10,'+PS(n,e,s)+','+HS(KH('B',h)),M62=ONE(1,15,45,0),w=d=>run(`runOrder(${ORD(d)},'plates')`).stats.box[0];
  norm('plates',[['20 пластин и 15 ушей',PS(10,15,0),1,672,0],['5 комплектов',PS(5),1,433,0],['10 комплектов',PS(10),1,820,0],['15 комплектов',PS(15),1,1202,0]]);
  norm('all',[['62 детали',M62,1,945,0],['2 комплекта на одном листе',ONE(2,2),1,315,0],['4 комплекта на одном листе',ONE(4,4),1,545,0]]);
  ok(w(PS(10,15,0))===w(PS(10,0,0)),'20 пластин и 15 ушей занимают столько же, сколько 20 пластин');
  ok(run(`runOrder(${ORD(PS(10))},'plates')`).sheets[0].items.every(a=>Math.abs(a.tr.c*a.tr.s)<1e-9),'10 комплектов: всё стоит или лежит, без наклона');
  edges('10 комплектов',PS(10),'plates');edges('62 детали',M62,'all');takes('10 комплектов',PS(10),'plates');takes('62 детали',M62,'all','bottom');takes('4 комплекта',ONE(4,4),'all');
  // нынешний расчёт сам по себе, с тем же пределом: лист кладётся так же (спека, раздел 6), полоса шире максимум на 10 мм
  const old=(d,id,p)=>run(`(()=>{const o=${ORD(d,p)},[W,H]=sheetWH(o,'${id}'),g=packGen(orderItems(o,'${id}'),W,H,o.gap,o.margin,PLACE_OF['${p}'].dir);let v;while(!(v=g.next()).done);return v.value;})()`);
  for(const [t,d,id,...P] of [['300 × 560, 1 комплект',"sheet:'own',sw:300,sl:560,"+PS(1),'plates','left'],['300 × 2000, 2 комплекта',"sheet:'own',sw:300,sl:2000,"+PS(2),'plates','bottom','top'],['300 × 2000, 2 B-80 и 2 A-60',"kSheet:'own',kSW:300,kSL:2000,"+HS(KH('B',2),KH('A',2,60)),'knife','bottom'],['400 × 700, 3 A-60',"kSheet:'own',kSW:400,kSL:700,"+HS(KH('A',3,60)),'knife','bottom']])
    for(const p of P)job(()=>{const r=run(`runOrder(${ORD(d,p)},'${id}')`),q=old(d,id,p),k=p==='left'?0:1;ok(r.sheets.length<q.sheets.length||r.W===q.W&&r.stats.box[k]<=q.box[k]+10,`обрезок ${t}, ${p}: лист ${r.W} × ${r.H}, полоса ${r.stats.box[k]} — у нынешнего ${q.W} × ${q.H}, ${q.box[k]}`);})();
  rules('зазор 6, отступ 0','gap:6,margin:0,'+PS(5),'plates');rules('зазор 20','gap:20,'+PS(3),'plates',['left']);rules('только мелочь','platesL:0,platesR:0,ears:20,struts:4,bars:6','plates');}
});

/* ---------- картинки, чертежи, подсказки ---------- */
part('pics',()=>{
{const S=run('placeSheets(ORDER_DEFAULT)'),b=(A,k)=>bbox(A.find(q=>q.cls===k).pts),is=(i,...side)=>side.every(k=>near(b(S[i],'sheetbox')[k],b(S[i],'hl')[k]));
  ok(is(0,0,1)&&is(1,2,1)&&is(2,0,1)&&is(3,0,3)&&S.every(A=>A.filter(q=>q.cls==='metal').every(q=>c.areaS(q.pts)>0)),'подсказка «Размещение»: полоса в своём углу, ручка не перевёрнута');}
const tx=h=>[...String(h).matchAll(/<text[^>]*>([^<]*)</g)].map(m=>m[1]),cntT=(h,s)=>tx(h).filter(q=>q===s).length;
// на виде есть все подписи L (числа — точь-в-точь, слова — внутри подписи) и нет NaN
const has=(e,L,t)=>{let h='';try{h=run(e);}catch(x){ok(false,t+': '+x.message);return;}const miss=L.filter(v=>!tx(h).some(s=>s===v||(/[а-яё]{4}/.test(v)&&s.includes(v))));ok(!miss.length&&!/NaN|undefined/.test(h),t+(miss.length?' — нет: '+miss.join(', '):''));};
// всё рисуется на обычном и крайних заказах без NaN
{const O=['ORDER_DEFAULT','normOrder({...ORDER_DEFAULT,t:10,k:10,play:6,struts:0,edge:24})',"normOrder({...ORDER_DEFAULT,t:3,k:3,play:1,strutL:50,strutW:30,edge:4,logo:'none',handles:[]})",'normOrder({...ORDER_DEFAULT,t:8,k:4})'],bad1=[];
  for(const o of O){for(const f of ['drawPlate','drawLogo','drawEar','drawStrut','drawFront','drawTop','earSVG','earCutSVG','earSlotNote','sharpHtml','edgeSumHtml','barEndSVG','bar3dHtml'])if(/NaN|undefined/.test(run(`${f}(${o})`)))bad1.push(f+' '+o);
    for(const k of Object.keys(run('TIPS'))){const f=run(`!!TIP_FIG['${k}']`),h=run(`tipFig('${k}',${o})`);if(f&&!/<svg/.test(h)||/NaN|undefined/.test(h)||!run(`TIPS['${k}'].text`))bad1.push('tip '+k+' '+o);}
    for(const [k,h] of [...Object.keys(run('BLOCK_PIC')).map(k=>[k,run(`BLOCK_PIC['${k}'](${o})`)]),['strutPics',run(`strutPics(${o})`)]])if(!/<svg/.test(h)||/NaN|undefined/.test(h))bad1.push('блок '+k+' '+o);
    if(/NaN|undefined|null/.test(Object.values(run(`orderBrief(${o})`)).join()))bad1.push('итог '+o);}
  for(const t of ['A','B'])for(const p of [1,2,3,4,5])for(const l of [60,70,80])for(const f of ['t','s'])for(const h of [run(`asmSVG('${t}',${p},{form:'${f}',len:${l},boxLen:80,k:3,edge:4,bars:2,strutL:50})`),run(`drawHandle('${t}',${p},${l},'${f}',{k:3})`),run(`thumbSVG('${t}',${p})`)])if(/NaN|undefined/.test(h))bad1.push('ручка '+t+p+'-'+l+f);
  ok(!bad1.length,'чертежи, сборки и подсказки: без NaN'+(bad1.length?' — '+bad1.join('; '):''));}
// ухо с размерами
{const a=run('earSVG(ORDER_DEFAULT)'),b=run('earSVG({...ORDER_DEFAULT,t:8,k:6,play:2})');
  ok(['ВНУТРИ 13','СНАРУЖИ 23','НОЖ 10'].every(s=>cntT(a,s)===1)&&cntT(a,'пластина 5')===2&&cntT(a,'прокладка 1,5')===2&&!tx(a).includes('18'),'ухо: внутри, снаружи, нож, прокладки');
  ok(['ВНУТРИ 8','СНАРУЖИ 24','НОЖ 6'].every(s=>cntT(b,s)===1)&&cntT(b,'пластина 8')===2&&cntT(b,'прокладка 1')===2,'ухо 8/6/2');
  ok(/data-in="13" data-out="23" data-len="120"/.test(a)&&/data-len="126"/.test(run('earSVG({...ORDER_DEFAULT,t:10})'))&&(a.match(/class="plate slot"/g)||[]).length===2&&!/class="ear hl"/.test(a)&&/class="ear hl"/.test(run('earSVG(ORDER_DEFAULT,true)')),'ухо: числа в data, две пластины едут, подсветка флагом');}
// голое ухо в блоке «Уши к стене» (#305): пазы — ровно те, что идут в DXF, числа — от ножа, пластин и хода
{const N=d=>`normOrder({...ORDER_DEFAULT,${d}})`,C=d=>run(`earCutSVG(${N(d)})`),has3=(d,L)=>L.every(s=>cntT(C(d),s)===1);
  ok(has3('',['ВНУТРИ 13','СНАРУЖИ 23','паз 5,4 × 24,4'])&&has3('k:8',['ВНУТРИ 11','СНАРУЖИ 21'])&&has3('t:8,play:2',['ВНУТРИ 12','СНАРУЖИ 28','паз 8,4 × 24,4'])&&!/пластина|НОЖ|18/.test(tx(C('')).join()),'ухо под лазер: внутри, снаружи, паз; без ножа, пластин и размера между серединами');
  ok(['','k:3,t:3,play:1','t:10,play:6'].every(d=>{const h=C(d),e=run(`(o=>earPart(o.t,o.k,o.play))(${N(d)})`),[X]=[...h.matchAll(/<polygon points="([^"]+)" class="hole"/g)].map(m=>m[1].split(' ').map(q=>+q.split(',')[0])).filter(q=>q.length===4),n=(h.match(/<polygon[^>]*class="hole"/g)||[]).length;return n===2&&(h.match(/<circle/g)||[]).length===4&&near(Math.max(...X)-Math.min(...X),bbox(e.cuts[0])[2]-bbox(e.cuts[0])[0],.11);}),'ухо под лазер: два паза и четыре отверстия, паз по размеру из DXF');
  ok(/между краями пазов 12,6, а не 13\./.test(run('earSlotNote(ORDER_DEFAULT)'))&&/ 10,6, а не 11\./.test(run(`earSlotNote(${N('k:8')})`)),'пояснение: паз шире пластины на 0,4');}
// сборки
for(const [t,l,r] of [['A',60,'240'],['B',70,'340'],['B',80,'440']]){const h=run(`asmSVG('${t}',1,{len:${l},strutL:405})`);
  ok(cntT(h,r)===(l===70?2:1)&&tx(h).includes('340')&&tx(h).includes('480')&&tx(h).includes('ограничитель')&&/class="strutline"/.test(h)&&/class="blade"/.test(h)&&/class="edgel"/.test(h),`сборка ${t}1, ${l} см: размеры, ограничитель, линия, распорка`);}
ok(!/strutline/.test(run("asmSVG('B',1)")),'сборка: без распорки её контура нет');
{const vb=e=>run(e).match(/viewBox="([^"]+)"/)[1];ok(vb("asmSVG('A',2,{len:60,boxLen:80})")===vb("asmSVG('B',5,{len:80})")&&vb("asmSVG('A',1)")!==vb("asmSVG('A',1,{len:80})"),'сборки: рамка общая, по длинной ручке');}
// полоски на сборках: при числе больше 0, в 3 мм над линией заточки, 260 × 12; размеры остаются
for(const t of ['A','B'])for(const l of [60,70,80]){const e=n=>run(`asmSVG('${t}',1,{len:${l},bars:${n},strutL:405})`),h=e(2),P=(h.match(/<polygon points="([^"]+)" class="strip"/)||['',''])[1].split(' ').map(p=>p.split(',').map(Number)),d=(i,j)=>Math.hypot(P[i][0]-P[j][0],P[i][1]-P[j][1]),R=(h.match(/x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)" class="edgel"/)||[]).slice(1).map(Number);
  ok(P.length===4&&near(d(0,1),260,.2)&&near(d(1,2),12,.2)&&[[R[0],R[1]],[R[2],R[3]]].every(q=>P.some(p=>near(Math.hypot(p[0]-q[0],p[1]-q[1]),3,.2)))&&tx(h).includes('боковина 260 × 12')&&['340','480',String(l*10-360)].every(s=>tx(h).includes(s))&&!/strip|боковина/.test(e(0)),`сборка ${t}, ${l} см: полоска в 3 мм над линией заточки, при 0 её нет`);}
// нож с боковинами с торца
{const a=tx(run('barEndSVG(ORDER_DEFAULT)')),b=tx(run('barEndSVG({...ORDER_DEFAULT,t:3,k:6})'));ok(a.includes('20')&&a.includes('НОЖ 10')&&b.includes('12')&&b.includes('НОЖ 6')&&['полоска 12 × 5','шов сзади','шов спереди','угол снят'].every(s=>a.includes(s)),'нож с торца: общая ширина 20 и 12, полоски, швы, снятый угол');}
// снятый угол — плавно: от линии заточки до бока полоски, без ребра; в нож не заходит, выше полоски не поднимается
{const bad2=[];for(const [t,k,e] of [[5,10,null],[10,10,24],[3,3,4],[10,3,null],[3,10,8.5]]){const {b,h,skin:P}=run(`barSizes(normOrder({...ORDER_DEFAULT,t:${t},k:${k},edge:${e}}))`),dir=(a,q)=>Math.atan2(q[1]-a[1],q[0]-a[0])*180/Math.PI,A=[Math.atan2(h,b)*180/Math.PI,...P.slice(1).map((q,i)=>dir(P[i],q)),0],n=P.length-1;
    const turn=Math.max(...A.slice(1).map((v,i)=>Math.abs(v-A[i])));
    if(turn>12||!near(P[0][0],b)||!near(P[0][1],h)||!near(P[n][1],h+t)||P[n][0]>b+15||P.some((q,i)=>i&&q[0]<=P[i-1][0])||P.some(q=>q[0]>=b&&q[1]<h-1e-9))bad2.push([t,k,e,turn.toFixed(1)].join('/'));}
  ok(!bad2.length,'снятый угол плавный: соседние куски поворачивают не больше чем на 12°'+(bad2.length?' — '+bad2.join('; '):''));}
// нож с боковинами в 3/4: у каждой ручки целиком (сварка, полоска, рукоять), на гравировку смотрим прямо; в разрезе — обе полоски
{const miss=[];for(const t of ['A','B'])for(const p of [1,5])for(const l of [60,80])for(const f of ['t','s'])for(const [T,k,e] of [[5,10,null],[10,10,24],[3,3,4],[10,3,null]]){const h=run(`bar3dHtml(normOrder({...ORDER_DEFAULT,t:${T},k:${k},edge:${e},handles:[{type:'${t}',prof:${p},len:${l},form:'${f}',n:1}]}))`);
    if(/NaN|undefined|Infinity/.test(h)||!tx(h).includes('полоска 260 × 12, такая же с другой стороны')||!tx(h).includes('снятый угол')||(h.match(/class="hole"/g)||[]).length!==3)miss.push([t,p,l,f,T,k].join('/'));}
  ok(!miss.length,'нож в 3/4: все ручки и крайние толщины'+(miss.length?' — '+miss.join('; '):''));
  // камера прямо напротив плоской стороны: масштаб 1, ось справа, лезвие внизу; ближе к камере — крупнее; изнанка не видна
  ok(run("(V=>{const a=V.on([0,0,0]),b=V.on([100,0,0]),c=V.on([0,20,0]),d=V.on([100,0,50]);return near2(a,[0,0])&&near2(b,[-100,0])&&near2(c,[0,-20])&&d[0]<-105&&V.sees([0,0,1],[0,0,0])&&!V.sees([0,0,-1],[0,0,0]);function near2(p,q){return Math.hypot(p[0]-q[0],p[1]-q[1])<1e-9;}})(view3(0,0,1000,[0,0,0]))"),'нож в 3/4: ось справа, лезвие вниз, со стороны гравировки');}
// нож с боковинами по шагам (#302): семь рисунков, что на каком есть. Части размечены в SVG: data-part
{const O="normOrder({...ORDER_DEFAULT,t:5,k:10})",N=run('BAR_STEPS.length'),T=(o,i)=>run(`BAR_STEPS[${i}].title(${o})`),S=(o,i)=>run(`barStepSVG(${o},${i})`),parts=h=>new Set([...h.matchAll(/data-part="([\w-]+)"/g)].map(m=>m[1]));
  ok(N===7&&T(O,0)==='Вырезано: нож и две полоски 260 × 12'&&/на 3 мм выше красной линии, прижать/.test(T(O,1))&&/^Сзади сплошной шов по всей длине, торцы тоже проварить/.test(T(O,2))&&/^Спереди такой же сплошной шов, до красной линии/.test(T(O,3))&&/другой стороны.*линию.*сам/.test(T(O,4))&&/^Снять угол: от красной линии через шов до бока полоски, ребро скруглить/.test(T(O,5)),'по шагам: семь подписей по порядку');
  ok(/нож 20 мм/.test(T(O,6))&&/нож 12 мм/.test(T('normOrder({...ORDER_DEFAULT,t:3,k:6})',6)),'по шагам: в последней подписи толщина готового ножа');
  const P=Array.from({length:N},(_,i)=>parts(S(O,i))),is=(i,yes,no)=>yes.every(k=>P[i].has(k))&&!no.some(k=>P[i].has(k));
  ok(is(0,['knife','strip'],['back','ends','front','cut']),'шаг 1: детали, швов нет');
  ok(is(1,['strip','clamp'],['back','ends','front','cut']),'шаг 2: полоска прижата, швов нет');
  ok(is(2,['strip','back','ends','rod'],['front','cut']),'шаг 3: только задние швы и торцы');
  ok(is(3,['strip','back','front','rod'],['cut']),'шаг 4: ещё и передний шов');
  ok(is(4,['strip','back','front'],['cut','engr'])&&P[0].has('engr'),'шаг 5: с другой стороны гравировки нет');
  ok(is(5,['cut','off','grinder'],['bevel'])&&is(6,['cut','bevel','back','ends','front'],['off','grinder','strip']),'шаги 6 и 7: угол снимают, потом снят и лезвие наточено');
  // швы сплошные: кусков, номеров и миллиметров длины шва нет нигде — ни на рисунках, ни в подсказке
  ok(!/data-piece|по 30 мм|5 швов|номер|вразбивку/.test(Array.from({length:N},(_,i)=>S(O,i)+T(O,i)).join()+run('TIPS.bars.text+bar3dHtml(ORDER_DEFAULT)'))&&/сплошн/.test(run('TIPS.bars.text'))&&/прихват/.test(run("JOINTS.find(j=>j.id==='K').note")),'швы сплошные, без кусков и номеров');
  // линия заточки не под швом: на шагах 2, 4, 5 она видна целиком
  ok([1,3,4].every(i=>/class="edgel/.test(S(O,i))),'красная линия видна и после сварки');
  // любая толщина, заточка и ручка: без NaN, подписи в кадре и не налезают друг на друга (ширина буквы — 0,6 кегля)
  const bad3=[];for(const t of [3,5,10])for(const k of [3,4,5,6,7,8,9,10])for(const a of [25,30,35,45,60])for(const hd of ["type:'B',prof:1,len:60,form:'s'","type:'A',prof:1,len:80,form:'t'"]){const o=`normOrder({...ORDER_DEFAULT,t:${t},k:${k},edge:edgeFor(${k},${a}),handles:[{${hd},n:1}]})`;
    for(let i=0;i<N;i++){const h=S(o,i),[W,H]=h.match(/viewBox="0 0 (\d+) (\d+)"/).slice(1).map(Number),B=[...h.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)" font-size="([\d.]+)" text-anchor="(\w+)">([^<]*)</g)].map(([,x,y,f,an,s])=>{const w=s.length*f*.6,l=an==='middle'?x-w/2:an==='end'?x-w:+x;return [l,y-f*.8,l+w,+y+f*.25,s];});
      if(/NaN|undefined|Infinity/.test(h)||W/H!==4/3||!B.length||B.some(q=>q[0]<0||q[1]<0||q[2]>W||q[3]>H)||B.some((q,j)=>B.some((r,l)=>l>j&&q[0]<r[2]&&r[0]<q[2]&&q[1]<r[3]&&r[1]<q[3])))bad3.push([i+1,t,k,a].join('/'));}}
  ok(!bad3.length,'по шагам: толщины 3…10, заточка 25…60°, обе ручки — без NaN, подписи в кадре и не налезают'+(bad3.length?' — '+bad3.slice(0,6).join('; '):''));
  // выноска не перечёркивает чужую подпись: 40 точек линии против рамок остальных текстов
  const cross=[];for(const [t,k,a] of [[5,10,35],[3,3,60],[3,5,60],[10,10,25],[10,3,35],[3,10,60],[10,5,25]])for(let i=0;i<N;i++){const h=S(`normOrder({...ORDER_DEFAULT,t:${t},k:${k},edge:edgeFor(${k},${a})})`,i),G=[...h.matchAll(/<g class="dm[^>]*>(?:<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"\/>)?<text x="([-\d.]+)" y="([-\d.]+)" font-size="([\d.]+)" text-anchor="(\w+)">([^<]*)</g)].map(([,a,b,c,d,x,y,f,an,s])=>{const w=s.length*f*.6,l=an==='middle'?x-w/2:an==='end'?x-w:+x;return {ln:a&&[a,b,c,d].map(Number),x0:l,x1:l+w,y0:y-f*.75,y1:+y+f*.2,s};});
    G.forEach((g,j)=>{if(g.ln)G.forEach((q,m)=>{if(m!==j&&Array.from({length:41},(_,n)=>n/40).some(v=>{const x=g.ln[0]+(g.ln[2]-g.ln[0])*v,y=g.ln[1]+(g.ln[3]-g.ln[1])*v;return x>q.x0&&x<q.x1&&y>q.y0&&y<q.y1;}))cross.push([i+1,t,k,a,q.s].join('/'));});});}
  ok(!cross.length,'по шагам: выноски не идут поверх чужих подписей'+(cross.length?' — '+cross.slice(0,5).join('; '):''));
  ok(S(O,1)!==S('normOrder({...ORDER_DEFAULT,k:5})',1)&&S(O,1)!==S('normOrder({...ORDER_DEFAULT,edge:12})',1)&&S(O,0)!==S("normOrder({...ORDER_DEFAULT,handles:[{type:'A',prof:3,len:80,form:'t',n:1}]})",0),'по шагам: рисунки меняются с толщиной ножа, заточкой и ручкой');}
// подсказки
{const html=fs.readFileSync(__dirname+'/../index.html','utf8'),btn=[...html.matchAll(/data-tip="([\w ]+)"/g)].map(m=>m[1].split(' ')),keys=Object.keys(run('TIPS'));
  ok(keys.length===21&&btn.flat().slice().sort().join()===keys.slice().sort().join()&&btn.map(k=>k.length).join()==='6,8,4,1,1,1','подсказки: 21 поле, «?» — одна на блок и у «Размещения», ни одно поле не потеряно');
  // поля формы — все на месте, каждое в своём блоке
  const F0={sheet:'oSheet oKSheet oSW oSL oKSW oKSL oGap oMargin',plates:'oT oPlatesL oPlatesR oLogo oSide oStruts oStrutL oStrutW',knife:'oK hrows oPlay',bars:'oBars',ears:'oEars'},B=[...html.matchAll(/data-block="(\w+)"([\s\S]*?)<\/details>/g)];
  ok(B.map(b=>b[1]).join()===Object.keys(F0).join()&&B.every(([,k,h])=>[...h.matchAll(/ id="(o[A-Z]\w*|hrows)"/g)].map(m=>m[1]).join(' ')===F0[k])&&!/<details[^>]*open/.test(html),'пять блоков по порядку, поля на месте, при открытии свёрнуты');
  const v=[...html.matchAll(/\?v=([\w-]+)/g)].map(m=>m[1]);ok(v.length>20&&new Set(v).size===1,'метка ?v= одна у всех тегов');
  const F=FILES.filter(f=>!html.includes(`js/${f}.js?v=`));ok(!F.length,'все файлы подключены на странице'+(F.length?' — нет '+F:''));}
{const b=run("tipFig('bars',ORDER_DEFAULT)");ok(['1. Вырезать','2. Приварить','3. Снять угол','4. Наточить'].every(s=>tx(b).includes(s))&&['260','12','20'].every(s=>tx(b).includes(s)),'боковины: четыре шага');
  ok(/с одной стороны/.test(run('TIPS.edge.text'))&&tx(run("tipFig('edge',ORDER_DEFAULT)")).includes('35°'),'кромка: линия с одной стороны, угол на рисунке');}
// чертежи
has('drawPlate(ORDER_DEFAULT)',['480','79','21','Ø13','R21','R10','R40','3 шипа 4 × 24'],'чертёж пластины');has('drawLogo(ORDER_DEFAULT)',['480','прорезь 2'],'чертёж лого');
has('drawEar(ORDER_DEFAULT)',['120','18','между серединами пазов','2 паза 5,4 × 24,4'],'чертёж уха');has('drawEar({...ORDER_DEFAULT,t:8})',['122','21','2 паза 8,4 × 24,4'],'чертёж уха: пластины 8');
has('drawStrut(ORDER_DEFAULT)',['405','13'],'распорка');has('drawStrut({...ORDER_DEFAULT,strutL:300,strutW:12})',['300','12'],'распорка: свой размер');
has('drawFront(ORDER_DEFAULT)',['480','23','нож, 10','пластина левая, 5','распорка'],'вид спереди');has('drawTop(ORDER_DEFAULT)',['13','5','нож, 10','распорка'],'вид сверху');
has("drawHandle('B',1,60,'s')",['340','240','40','260','300','25','16','R2','R3','2 отв. Ø6,5'],'ручка: ограничитель и линия заточки');has("drawHandle('B',1,60,'s',{edge:12})",['12'],'ручка: своя кромка');has("drawHandle('A',3,80,'t',{k:8})",['420','22','13','25'],'ручка A с сужением, нож 8');
for(const L of [405,200,50]){const m=run(`drawFront(normOrder({...ORDER_DEFAULT,strutL:${L}}))`),H=+m.match(/viewBox="0 0 [\d.]+ ([\d.]+)"/)[1],top=run('PLATE.H')+50,y1=top-+m.match(/y1="([\d.]+)"[^>]*\/><text[^>]*>распорка/)[1],a=run(`strutAt(${L},5)`);ok(y1>=a.y0&&y1<=a.y1,`вид спереди: выноска попадает в распорку ${L}`);}
ok(!/распорк|class="r"/.test(run('drawFront({...ORDER_DEFAULT,struts:0})+drawTop({...ORDER_DEFAULT,struts:0})')),'без распорки на видах её нет');
// заточка: угол ↔ миллиметры, оценка, варианты
ok([[10,35],[10,30],[10,25],[10,45],[10,60],[10,20],[10,179],[5,35],[5,30],[4,35],[3,35]].map(q=>run(`edgeFor(${q})`)).join()==='16,18.5,22.5,12,8.5,24,4,8,9.5,6,5','угол → линия от кромки: шаг 0,5, границы 4…24, 35° — по расчёту');
ok([26,27,32,33,41,42,54,55].map(a=>run(`edgeGrade(${a}).text`)).join('|')==='слишком тонко, быстро сомнётся|острее, но слабее|острее, но слабее|хорошо|хорошо|туповато|туповато|тупо, мнёт дерево','оценка угла: границы');
{const V=k=>[...run(`edgePicksHtml(${k})`).matchAll(/data-angle="(\d+)"[\s\S]*?<b>([^<]+)<\/b>[\s\S]*?<span>([^<]+)</g)].map(m=>m.slice(1).join(' ')).join('; ');
  ok(V(10)==='25 22,5 мм 25°; 30 18,5 мм 30°; 35 16 мм 35°; 45 12 мм 45°; 60 8,5 мм 61°'&&V(3)==='25 7 мм 24°; 30 5,5 мм 31°; 35 5 мм 33°','варианты: ножу 10 — пять, ножу 3 — те, что в границах');}
{const h=run('edgeSumHtml(ORDER_DEFAULT)').replace(/<[^>]+>/g,''),g=run('edgeSumHtml({...ORDER_DEFAULT,edge:8})').replace(/<[^>]+>/g,'');ok(h.includes('Нож 10 мм · точить на 16 мм от кромки · угол 35°')&&h.includes('хорошо')&&g.includes('угол 64°')&&g.includes('тупо, мнёт дерево'),'итог заточки');}
const ang=o=>[...run(`sharpHtml(${o})`).matchAll(/data-angle="(\d+)"/g)].map(m=>m[1]).join();
ok(ang('ORDER_DEFAULT')==='35,39,71,39,29'&&ang('{...ORDER_DEFAULT,k:6,edge:12}').startsWith('28,39,71,39,35,29'),'заточка: «Ваш нож» и пять разрезов');
ok(/Ваш нож[\s\S]*выбрано[\s\S]*подходит[\s\S]*тупо, мнёт дерево[\s\S]*как у колуна[\s\S]*слабее/.test(run('sharpHtml(ORDER_DEFAULT)'))&&/Ваш нож[\s\S]*подходит[\s\S]*как у колуна[\s\S]*выбрано[\s\S]*слабее/.test(run('sharpHtml({...ORDER_DEFAULT,edge:8})')),'заточка: порядок и подписи, свой нож второй раз не повторяется');
// строки-итоги блоков и предупреждения (#303)
{const B=(p={})=>run(`orderBrief(normOrder({...ORDER_DEFAULT,...${JSON.stringify(p)}}))`),D=B(),W=p=>run(`orderWarns(normOrder({...ORDER_DEFAULT,...${JSON.stringify(p)}}))`).map(w=>w.block+': '+w.brief).join('; ');
  ok(D.sheet==='1250 × 2500 · между 5, от края 10 мм'&&D.plates==='1 левая + 1 правая · 5 мм · лого на всех · распорка 1 шт, 405 × 13'&&D.knife==='1 шт · 10 мм · B1, 60 см · заточка 35° · ход 3'&&D.bars==='0 шт · нож обычный, 10 мм'&&D.ears==='3 шт · 120 × 40 · внутри 13, снаружи 23','итоги блоков по умолчанию');
  ok(B({bars:2}).bars==='2 шт · нож станет 20 мм'&&B({struts:0,logo:'none',platesL:2,platesR:11}).plates==='2 левые + 11 правых · 5 мм · без лого · распорка 0 шт'&&B({logo:'icon',side:'L',strutW:12.5}).plates.includes('значок на левых · распорка 1 шт, 405 × 12,5'),'итоги: полоски, лого, распорка');
  // любое поле меняет строку своего блока
  const h={type:'B',prof:1,len:60,form:'s',n:1},F={sheet:[{sheet:'1000x2000'},{kSheet:'1500x3000'},{sheet:'own',sw:700,sl:900},{kSheet:'own',kSW:300,kSL:900},{gap:6},{margin:5}],plates:[{t:6},{platesL:2},{platesR:0},{logo:'text'},{side:'R'},{struts:2},{strutL:300},{strutW:12}],
    knife:[{k:8},{edge:20},{play:2},...[{type:'A'},{prof:2},{len:80},{form:'t'},{n:2}].map(x=>({handles:[{...h,...x}]})),{handles:[h,{...h,prof:3}]}],bars:[{bars:1}],ears:[{ears:2},{t:6},{k:8},{play:2},{t:10,play:6}]};
  ok(B({k:8}).ears==='3 шт · 120 × 40 · внутри 11, снаружи 21'&&B({t:10,play:2.5}).ears.endsWith('внутри 12,5, снаружи 32,5'),'итог ушей: внутри и снаружи — от ножа, пластин и хода');
  const same=Object.entries(F).flatMap(([k,L])=>L.filter(p=>B(p)[k]===D[k]).map(p=>k+JSON.stringify(p)));ok(!same.length,'каждое поле видно в итоге своего блока'+(same.length?' — нет '+same:''));
  ok(W({})===''&&W({t:7})==='plates: лого может оплавиться'&&W({t:7,logo:'none'})===''&&W({t:7,platesL:0,platesR:0})===''&&W({t:7,side:'L',platesL:0})===''&&B({platesL:0,platesR:0}).plates==='0 левых + 0 правых · 5 мм · распорка 1 шт, 405 × 13'&&W({strutW:12})==='plates: распорка 12, а щель 13'&&W({struts:0,strutW:12})===''&&W({bars:3})==='bars: на нож идут две'&&W({handles:[{...h,type:'A'}]})==='knife: ручка A: берегите пальцы'&&W({handles:[{...h,type:'A',n:0}]})==='','предупреждения — в своих блоках');}
// подписи узких деталей на листе — вдоль детали и целиком на ней
{const o="normOrder({...ORDER_DEFAULT,t:10,k:10,platesL:0,platesR:0,ears:2,struts:4,bars:4,handles:[{type:'A',prof:3,len:80,form:'t',n:2},{type:'B',prof:1,len:60,form:'s',n:1},{type:'B',prof:5,len:60,form:'t',n:1}]})",R=run(`runOrder(${o},'all')`),bad2=[];let n=0;
  for(const s of R.sheets){const svg=run('sheetSVG')(s,R.W,R.H),T=[...svg.matchAll(/translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)"[^>]*font-size="([\d.]+)"[^>]*>([^<]+)</g)],L=s.items.filter(i=>i.along);n+=T.length;if(T.length!==L.length)bad2.push('число');
    T.forEach((m,i)=>{const [x,y,a,fs]=m.slice(1,5).map(Number),w=m[5].length*.3*fs,q=.365*fs,r=-a*Math.PI/180;if(Math.abs(a)>90.01)bad2.push('вверх ногами '+m[5]);
      for(const [u,v] of [[-w,-q],[w,-q],[w,q],[-w,q]])if(!c.inPoly([x+u*Math.cos(r)-v*Math.sin(r),R.H-y+u*Math.sin(r)+v*Math.cos(r)],L[i].pts))bad2.push(m[5]);});}
  // распорка 3 мм: подписи крупнее неё, но не мельче половины обычной и друг на друга не налезают
  const Q=run("runOrder(normOrder({...ORDER_DEFAULT,platesL:0,platesR:0,ears:0,struts:5,strutW:3}),'plates')"),M=[...run('sheetSVG')(Q.sheets[0],Q.W,Q.H).matchAll(/translate\(([-\d.]+) ([-\d.]+)\)[^>]*font-size="([\d.]+)"/g)].map(m=>m.slice(1).map(Number));
  ok(M.length===5&&M.every(([x,y,fs],i)=>fs>15&&M.every(([u,v],j)=>i===j||Math.hypot(x-u,y-v)>=fs*1.09)),'подписи распорок 3 мм читаются и не слипаются');
  ok(n===12&&!bad2.length,'подписи узких деталей: вдоль и внутри своей детали'+(bad2.length?' — нет '+bad2:''));}
// варианты сборки: с распоркой, без неё, нож с боковинами
{const J=run('JOINTS'),miss=J.filter(j=>!j.steps).flatMap(j=>j.shots.map((s,i)=>[s,j.id+i])).filter(([s,n])=>!s.title||!fs.existsSync(path.join(__dirname,'..','img','joint',n+'.png'))).map(q=>q[1]);
  ok(J.map(j=>j.id+' '+j.title+' '+run(`jointFrames(JOINTS.find(j=>j.id==='${j.id}'),ORDER_DEFAULT).length`)).join('; ')==='R С распоркой 10; N Без распорки 8; K Нож с боковинами 7'&&J.every(j=>j.note),'варианты: «С распоркой» первый, «Нож с боковинами» третий, 10, 8 и 7 рисунков');
  ok(!miss.length,'варианты: у каждого рисунка подпись и файл'+(miss.length?' — нет '+miss:''));
  const st=k=>run(`jointState(${k},true,true)`);ok(st(0).knife&&st(0).welds&&!st(.5).knife&&!st(.5).welds&&st(1).k===1,'«Собрано – Разобрано»: нож и швы только на собранном');
  // швы распорки: [пластина −1 первая / 1 вторая, спереди ли, низ, верх]
  const S=run('JWELDS.R.seams');
  ok(S.every(([,,a,b])=>a>=75&&b<=480&&a<b)&&S.filter(q=>q[1]).every(([,,a,b])=>b<150||a>170)&&[-1,1].every(p=>[true,false].every(f=>S.some(q=>q[0]===p&&q[1]===f))),'швы распорки: по её длине, спереди не там, где клык; обе пластины — спереди и сзади');
  // сзади ко второй пластине варят уже в ушах: швы — в просветах между ними
  {const E=run('TENON.y').map(y=>[y-run('EAR.W')/2,y+run('EAR.W')/2]),B=S.filter(q=>q[0]===1&&!q[1]);ok(B.length===4&&B.every(([,,a,b])=>E.every(([p,q])=>b<=p||a>=q)),'задние швы второй пластины: четыре, все между ушами');}
  ok(!run('JWELDS.N.seams').length&&['R','N'].every(id=>run(`JWELDS.${id}.ears`).map(String).sort().join(' ')==='-1,20 -1,240 -1,460 1,20 1,240 1,460'),'пластины к ушам: все шесть швов в обоих вариантах');
  ok(run('drawTop(ORDER_DEFAULT)').includes('шов спереди')&&!/шов сзади/.test(run('drawTop(ORDER_DEFAULT)')+fs.readFileSync(__dirname+'/../index.html','utf8')),'вид сверху: ухо варят спереди, сзади шва нет');
  // пластина в 3D: u — от стены (ухо 0…5, пластина от 5), шип уходит в паз до u = 1
  for(const s of ['L','R']){const p=run(`jointPlate('${s}')`),u=P=>P.map(q=>q[0]);
    ok(Math.min(...u(p.pts))===5&&p.tenons.length===3&&p.tenons.every(t=>Math.min(...u(t))===1&&Math.max(...u(t))===5)&&p.cuts.length===run(`logoCuts('${s}','all').length`),'3D '+s+': пластина от уха, 3 шипа до 1 мм от стены, все прорези');}}
/* ползунок «Ножа с боковинами» (#304): barPlay — что где стоит при v от 0 до 6 */
const every=(n,f)=>Array.from({length:n*200+1},(_,i)=>i/200).filter(v=>!f(v));   // положения ползунка, где правило нарушено
const O0='normOrder({...ORDER_DEFAULT,t:5,k:10})';
{const B=v=>run(`barPlay(${O0},${v})`),L=260,none=w=>!w.back&&!w.endT&&!w.endF&&!w.front,full=w=>w.back===L&&w.endT===12&&w.endF===12&&w.front===L,M=Array.from({length:7},(_,i)=>B(i)),sum=a=>a[0]+a[1];
  ok(sum(M[0].place)===0&&M[0].weld.every(none)&&!M[0].turn&&!M[0].clamp&&!M[0].rod&&!M[0].grinder&&!M[0].grip,'нож, отметка 1: полоски рядом, ничего не сварено');
  ok(M[1].place.join()==='1,0'&&M[1].clamp&&M[1].clamp.on===1&&M[1].clamp.side===0&&M[1].weld.every(none),'нож, отметка 2: полоска на месте, прижата, швов нет');
  ok(M[2].weld[0].back===L&&M[2].weld[0].endT===12&&M[2].weld[0].endF===12&&!M[2].weld[0].front&&none(M[2].weld[1])&&!M[2].clamp&&M[2].rod,'нож, отметка 3: сзади и торцы, спереди ещё нет, струбцин нет');
  ok(full(M[3].weld[0])&&none(M[3].weld[1])&&!M[3].turn&&M[3].rod,'нож, отметка 4: первая сторона сварена');
  ok(M[4].turn===1&&M[4].place.join()==='1,1'&&M[4].weld.every(full)&&M[4].mark===1&&!sum(M[4].cut)&&!M[4].rod&&!M[4].clamp,'нож, отметка 5: перевёрнут, вторая сторона сварена, линия размечена');
  ok(!M[5].turn&&M[5].cut.join()==='260,260'&&!sum(M[5].sharp)&&M[5].grinder,'нож, отметка 6: угол снят с двух сторон, лезвие ещё нет');
  ok(!M[6].turn&&M[6].sharp.join()==='260,260'&&M[6].grip===1&&!M[6].grinder&&!M[6].rod,'нож, отметка 7: наточен, рукоять на месте, инструмента нет');
  const grow=s=>[...s.place,...s.weld.flatMap(w=>[w.back,w.endT,w.endF,w.front]),...s.cut,...s.sharp,s.grip,s.mark];
  let bad4=every(6,v=>{if(!v)return true;const a=grow(B(v-.005)),b=grow(B(v));return b.every((q,i)=>q>=a[i]-1e-9);});ok(!bad4.length,'нож: швы, снятый угол и заточка только растут'+(bad4.length?' — '+bad4.slice(0,4):''));
  bad4=every(6,v=>{const s=B(v),n=B(Math.min(6,v+.005)),w=i=>JSON.stringify(s.weld[i])!==JSON.stringify(n.weld[i]);
    return (!w(0)||s.turn===0&&s.place[0]===1&&!s.clamp)&&(!w(1)||s.turn===1&&s.place[1]===1&&!s.clamp)&&(!sum(s.cut)||s.weld.every(full))&&(!sum(s.sharp)||sum(s.cut)===2*L)&&(!s.grip||sum(s.sharp)===2*L)
      &&[0,1].every(i=>s.cut[i]===n.cut[i]&&s.sharp[i]===n.sharp[i]||s.turn===i)&&(s.place[1]===n.place[1]||s.turn===1&&s.mark===1);});
  ok(!bad4.length,'нож: порядок — вторую сторону варят после переворота, угол снимают со сваренного, точат после этого'+(bad4.length?' — '+bad4.slice(0,4):''));
  bad4=every(6,v=>{const s=B(v);return (!s.rod||v>1&&v<4)&&(!s.clamp||v>.5&&v<1.2||v>3.2&&v<3.6)&&(!s.grinder||v>4&&v<5.8)&&[s.rod,s.clamp,s.grinder].filter(Boolean).length<2;});ok(!bad4.length,'нож: инструмент виден только на своём участке и по одному'+(bad4.length?' — '+bad4.slice(0,4):''));
  // электрод — у растущего конца шва
  {const F=40,s=B(1.4),f=B(2.5);ok(near(s.rod.tip[0],F+s.weld[0].back,1e-6)&&s.weld[0].back>50&&s.weld[0].back<L&&near(f.rod.tip[0],300-f.weld[0].front,1e-6)&&f.weld[0].front>50,'нож: электрод у конца растущего шва');}
  const fin=x=>typeof x==='number'?Number.isFinite(x):!x||typeof x!=='object'||Object.values(x).every(fin);
  const bad5=[];for(const t of [3,5,10])for(const k of [3,5,10])for(const e of [4,16,24])for(const hd of ["type:'B',prof:1,len:60,form:'s'","type:'A',prof:5,len:80,form:'t'"]){const o=`normOrder({...ORDER_DEFAULT,t:${t},k:${k},edge:${e},handles:[{${hd},n:1}]})`;
    if(Array.from({length:121},(_,i)=>i/20).some(v=>!fin(run(`[barPlay(${o},${v}),barCam(${o},${v})]`))||run(`barCam(${o},${v})`).dist<200))bad5.push([t,k,e].join('/'));}
  ok(!bad5.length,'нож: крайние толщины, заточка и ручки — камера без NaN'+(bad5.length?' — '+bad5.slice(0,4):''));
  // камера не прыгает: соседние положения ползунка — близкие ракурсы
  const jump=(cam,n)=>every(n,v=>{if(!v)return true;const [a,b]=[v-.005,v].map(q=>run(cam+q+')'));return Math.abs(a.yaw-b.yaw)<25&&Math.abs(a.el-b.el)<15&&Math.abs(a.dist-b.dist)<120&&Math.hypot(...a.at.map((q,i)=>q-b.at[i]))<60;});
  bad4=jump(`barCam(${O0},`,6);ok(!bad4.length,'нож: камера едет плавно'+(bad4.length?' — '+bad4.slice(0,6):''));
  bad4=jump('strutCam(',9);ok(!bad4.length,'распорка: камера едет плавно'+(bad4.length?' — '+bad4.slice(0,6):''));}
/* ползунок «С распоркой» (#304): strutPlay — v от 0 до 9, швы — из JWELDS.R */
{const S=v=>run(`strutPlay(${v})`),W=run('JWELDS.R'),key=(q,f)=>W.seams.filter(s=>s[0]===q&&s[1]===f).length,M=Array.from({length:10},(_,i)=>S(i)),
    done=(s,q,f)=>s.welds.seams.filter(x=>x[0]===q&&x[1]===f&&W.seams.some(w=>w.join()===x.join())).length===key(q,f),no=(s,q,f)=>!s.welds.seams.some(x=>x[0]===q&&x[1]===f),ears=s=>s.welds.ears.filter(e=>e[2]===30).length;
  ok(M[0].lay===1&&M[0].table===1&&M[0].sx>50&&!M[0].right&&!M[0].ears&&!M[0].welds.seams.length&&!M[0].knife,'распорка, отметка 1: первая пластина на столе, распорка над ней');
  ok(M[1].sx===0&&M[1].lay===1&&!M[1].welds.seams.length,'распорка, отметка 2: стоит на ребре');
  ok(done(M[2],-1,true)&&no(M[2],-1,false)&&M[2].rod,'распорка, отметка 3: сварена спереди');
  ok(done(M[3],-1,true)&&done(M[3],-1,false)&&!M[3].right&&M[3].rod,'распорка, отметка 4: сварена и сзади');
  ok(M[4].right===1&&M[4].kx===0&&M[4].lay===1&&!M[4].rod,'распорка, отметка 5: вторая пластина легла');
  ok(M[5].lay===0&&M[5].k===0&&M[5].ears===1&&!M[5].table&&!ears(M[5]),'распорка, отметка 6: стоит, шипы в ушах, к ушам ещё не варили');
  ok(ears(M[6])===6&&no(M[6],1,true)&&M[6].rod,'распорка, отметка 7: шесть швов к ушам');
  ok(done(M[7],1,true)&&no(M[7],1,false)&&M[7].rod,'распорка, отметка 8: вторая пластина сварена спереди');
  ok(done(M[8],1,false)&&!M[8].knife&&M[8].rod,'распорка, отметка 9: и сзади');
  ok(M[9].knife===1&&M[9].bolt===1&&!M[9].rod&&M[9].welds.seams.length===W.seams.length&&M[9].welds.ears.length===6,'распорка, отметка 10: нож на оси, все швы на месте');
  const mm=s=>s.welds.seams.reduce((a,q)=>a+q[3]-q[2],0)+s.welds.ears.reduce((a,q)=>a+q[2],0);
  let bad6=every(9,v=>!v||mm(S(v))>=mm(S(v-.005))-1e-9);ok(!bad6.length,'распорка: швы только растут'+(bad6.length?' — '+bad6.slice(0,4):''));
  bad6=every(9,v=>{const s=S(v);return (!s.right||done(s,-1,true)&&done(s,-1,false))&&(!s.ears||s.lay===0)&&(!s.lay||!s.ears)&&(!(s.k<1&&s.lay<1)||s.ears===1||!s.ears&&s.lay>0)&&(!s.welds.ears.length||s.k===0&&s.ears===1)&&(!s.knife||done(s,1,false)&&!s.rod&&v>8)&&(!s.table||s.lay===1);});
  ok(!bad6.length,'распорка: порядок — вторая пластина после двух сторон, в уши только стоя, нож последним'+(bad6.length?' — '+bad6.slice(0,4):''));
  // сзади электрод идёт между пластинами и не задевает уши: Ø5,2 от кончика к держателю
  bad6=[];for(let v=7.22;v<=7.95;v+=.01){const r=S(v).rod,L=Math.hypot(...r.dir),d=r.dir.map(q=>q/L),g=run('JGAP')/2;for(let m=0;m<60;m++){const [x,y,z]=r.tip.map((q,i)=>q+d[i]*m),R=m<8?1.6:2.6;if(z>0&&z<34&&Math.abs(x)>g-R+.01||z>-R&&z<5+R&&run('TENON.y').some(c=>Math.abs(y-c)<20+R))bad6.push(v.toFixed(2)+'/'+m);}}
  ok(!bad6.length,'распорка: сзади электрод проходит между пластинами мимо ушей'+(bad6.length?' — '+bad6.slice(0,4):''));}
ok(JSON.stringify([0,.4,1,1.01,5.99,6].map(v=>run(`stepAt(${v},7)`)))==='[0,1,1,2,6,6]','подпись: на отметке — её шаг, между отметками — тот, который делают');
ok(!/\bORDER\b/.test(fs.readFileSync(P+'joint.js','utf8')),'«Варианты сборки» заказ не читают');
});
console.log(bad?`\n${bad} FAIL`:'\nвсё ok');process.exit(bad?1:0);
