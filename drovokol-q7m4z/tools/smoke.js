// проверка ядра дровокола в Node: node drovokol-q7m4z/tools/smoke.js
// Файлы js/ склеиваются и исполняются в области одной функции (не в vm, как у коня: в vm каждое обращение к глобальной функции
// идёт через перехватчик контекста, раскладка там в ~17 раз медленнее, чем в браузере). run(s) — прямой eval в этой области
const fs=require('fs'),path=require('path'),P=__dirname+'/../js/';
const FILES=['geom','logo','engrave','nest','columns','strip','turn','rows','search','pack','dxf','order','calc-run','view','drawing','joint','tips'].filter(f=>fs.existsSync(P+f+'.js'));
const run=new Function(FILES.map(f=>fs.readFileSync(P+f+'.js','utf8')).join('\n;\n')+'\n;return s=>eval(s);')();
run('LIMIT.work=1e8');   // перебор на контурах (#262) — малый бюджет, около секунды на расчёт: иначе прогон растянулся бы на полчаса. Полный — tools/raskroy.js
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
const layoutOK=(res,o)=>{const S=run(`sheetWH(${JSON.stringify(o)})`),[W,H]=res.W?[res.W,res.H]:S;let good=Math.max(W,H)===S[0]&&Math.min(W,H)===S[1];
  // габариты сначала: дальше зазора друг от друга — контуры можно не сверять (иначе серия в 300 деталей проверяется минутами)
  res.sheets.forEach(s=>{const B=s.items.map(a=>bbox(a.pts)),far=(p,q)=>p[0]>=q[2]+o.gap||q[0]>=p[2]+o.gap||p[1]>=q[3]+o.gap||q[1]>=p[3]+o.gap;
    s.items.forEach((a,i)=>{const [x0,y0,x1,y1]=B[i];if(x0<o.margin-.01||y0<o.margin-.01||x1>W-o.margin+.01||y1>H-o.margin+.01)good=false;
    s.items.forEach((b,j)=>{if(j>i&&!far(B[i],B[j])&&c.polyGap(a.pts,b.pts)<o.gap-.01)good=false;});
    if(!a.holes.every(h=>c.inPoly([h[0],h[1]],a.pts)))good=false;});});return good;};
run("FULL={...ORDER_DEFAULT,struts:2,handles:[{type:'A',prof:1,len:60,form:'t',n:1}]}");   // полный комплект для проверок поведения: по умолчанию распорок нет, ручка без сужения
/* ---------- пластина ---------- */
{const p=run("platePart('R','none')"),[x0,y0,x1,y1]=bbox(p.pts);
  ok(near(x0,0)&&near(y0,0)&&near(x1,104)&&near(y1,420),`пластина: габарит с шипами 104 × 420 при 5 мм (${x1-x0} × ${y1-y0})`);
  ok(p.name==='Пп'&&p.kind==='plate'&&p.side==='R'&&p.flip===true&&Array.isArray(p.cuts)&&!p.cuts.length,'пластина: правая «Пп», без лого прорезей нет');
  ok(p.holes.length===1&&near(p.holes[0][0],21)&&near(p.holes[0][1],399)&&p.holes[0][2]===13,'пластина: одно отверстие, ось Ø13');
  ok(simple(p.pts),'пластина: контур замкнут, без самопересечений');
  ok(run("areaS(platePart('R','none').pts)")>0,'пластина: контур против часовой');
  ok(holesIn(p,3),'пластина: отверстия внутри металла, до края ≥ 3 мм');
  // голова R21: точки дуги на расстоянии 21 от оси; косынка с R10 у шейки; низ R40; 5 зубьев на высотах полок
  const arc=p.pts.filter(q=>q[0]<21+1e-6&&q[1]>378-1e-6);ok(arc.length>=19&&arc.every(q=>near(Math.hypot(q[0]-21,q[1]-399),21,1e-6)),'пластина: голова скруглена R21 вокруг оси');
  ok(p.pts.filter(q=>near(Math.hypot(q[0]-48,q[1]-339.08),10,.02)).length>=8,'пластина: R10 у шейки');
  const toe=(sl=>[30+40/Math.tan(sl/2),40])(Math.atan2(75,-4));   // центр скругления: от точки низа (30; 0) к кончику нижнего зуба (26; 75)
  ok(!p.pts.some(q=>near(q[0],30)&&near(q[1],0))&&p.pts.filter(q=>near(Math.hypot(q[0]-toe[0],q[1]-toe[1]),40,.05)).length>=15,'пластина: нижний угол R40');
  ok(near(run('PLATE.TOE_R'),40)&&run('PLATE.TEETH.map(z=>z.join("/")).join()')==='285/62,225/65,175/68,125/71,75/74'&&near(run('PLATE.BRACE_Y'),344),'пластина: R40 внизу, полки и кончики зубьев и косынка 344 прежние');
  {const lg=run("platePart('R','all')"),d=Math.min(...lg.cuts.flatMap(z=>z.map(q=>Math.min(...lg.pts.filter(w=>near(Math.hypot(w[0]-toe[0],w[1]-toe[1]),40,.05)).map(w=>Math.hypot(w[0]-q[0],w[1]-q[1]))))));ok(lg.cuts.length>0&&d>=5,`пластина: от прорезей значка до скругления ≥ 5 мм (${d.toFixed(1)})`);}
  const tips=[[285,38],[225,35],[175,32],[125,29],[75,26]];ok(tips.every(([y,x])=>p.pts.some(q=>near(q[0],x)&&near(q[1],y))),'пластина: 5 зубьев, кончики 62/65/68/71/74 от стены на полках 285/225/175/125/75');
  const l=run("platePart('L','none')"),k=P=>P.map(q=>q.map(v=>(Math.round(v*1e5)/1e5+0)).join()).sort().join(';');
  ok(l.name==='Пл'&&l.side==='L'&&k(l.pts.map(q=>[100-q[0],q[1]]))===k(p.pts)&&run("areaS(platePart('L','none').pts)")>0&&near(l.holes[0][0],79),'левая — зеркало правой, обход против часовой');
  const e=run('earPart()');
  ok(JSON.stringify(e.holes)==='[[20,20,10],[38,20,6],[82,20,6],[100,20,10]]','ухо: 2 × Ø10 и 2 × Ø6');
  for(const t of [3,4,5,6]){const q=run(`platePart('R','none',${t})`);
    ok(near(bbox(q.pts)[2],100+t-1)&&[8,32,198,222,388,412].every(y=>q.pts.some(z=>near(z[0],100+t-1)&&near(z[1],y)))&&simple(q.pts),`шипы ${t}: длина и высота`);}
  for(const t of [3,4,5,6])for(const play of [1,3,6]){const u=run(`earPart(${t},${play})`),b=u.cuts.map(bbox);
    ok(b.length===2&&b.every(z=>near(z[2]-z[0],t+.4)&&near(z[3]-z[1],24.4)&&near((z[1]+z[3])/2,20))&&near((b[1][0]+b[1][2]-b[0][0]-b[0][2])/2,2*t+play)&&near(b[0][0]+b[1][2],120),`пазы ${t}/${play}: размер и место`);
    ok(u.cuts.every(z=>Math.min(...z.map(c.polyDist(u.pts)))>=3&&u.holes.every(h=>c.polyDist(z)([h[0],h[1]])-h[2]/2>=3)&&simple(z)&&run(`areaS(${JSON.stringify(z)})`)>0),`пазы ${t}/${play}: ≥ 3 до края и отверстий`);
    const r=bbox(run(`strutPart(${t},${play})`).pts);ok(near(r[2]-r[0],148)&&near(r[3]-r[1],t+play)&&run(`gapOf(${t},${play})`)===t+play,`распорка ${t}/${play}: 148 × щель`);}
  const s=run('strutPart()');ok(s.name==='Р'&&s.kind==='strut'&&!s.holes.length&&!s.cuts.length&&s.flip===true&&run('areaS(strutPart().pts)')>0,'распорка: «Р», без отверстий');}

/* ---------- лого насквозь ---------- */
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
for(const s of ['L','R']){const all=run(`platePart('${s}','all')`),n=x=>run(`logoCuts('${s}','${x}')`).length;
  ok(n('none')===0&&n('text')>0&&n('icon')>0&&n('all')===n('text')+n('icon')&&all.cuts.length===n('all'),`лого ${s}: состав (букв ${n('text')}, значка ${n('icon')} прорезей)`);
  ok(all.cuts.every(simple)&&all.cuts.every(q=>run(`areaS(${JSON.stringify(q)})`)>0),`лого ${s}: контуры замкнуты, без самопересечений`);
  ok(all.cuts.every((a,i)=>all.cuts.every((b,j)=>j<=i||c.polyGap(a,b)>0)),`лого ${s}: прорези не пересекаются`);
  ok(all.cuts.every(q=>c.inPoly(q[0],all.pts)&&Math.min(...q.map(c.polyDist(all.pts)))>=5),`лого ${s}: внутри металла, до края ≥ 5`);
  ok(metalPieces(all,0)===1&&metalPieces(all,1)===1,`лого ${s}: ничего не вываливается, перемычки ≥ 2`);
  const t=bbox(run(`logoCuts('${s}','text')`).flat()),i=bbox(run(`logoCuts('${s}','icon')`).flat()),w=s==='R'?[74,84,45.25,84.75]:[16,26,15.25,54.75];
  ok(near(t[0],w[0],.1)&&near(t[2],w[1],.1)&&near(i[0],w[2],.1)&&near(i[2],w[3],.1)&&near(t[1],111,.1)&&near(t[3],363,.1)&&near(i[1],12,.1)&&near(i[3],63.3,.1),`лого ${s}: места по спеке`);}
{const L=run('LOGO'),sh=(A,dx)=>JSON.stringify(A.map(c=>c.map(p=>[p[0]+dx,p[1]]))),eq=(A,B)=>A.length===B.length&&A.every((c,i)=>c.length===B[i].length&&c.every((p,j)=>near(p[0],B[i][j][0],.01)&&near(p[1],B[i][j][1],.01)));
  ok(eq(JSON.parse(sh(L.L.text,58)),L.R.text)&&eq(JSON.parse(sh(L.L.icon,30)),L.R.icon),'лого: на правой текст и значок — сдвиг левых (58 и 30 мм), не зеркало: читается одинаково');
  ok(metalPieces(run("platePart('R','text')"),1)===1&&metalPieces(run("platePart('L','icon')"),1)===1,'лого: «только текст» и «только значок» тоже держатся');}

/* ---------- ручки: 30 вариантов ---------- */
{const V=[];for(const t of ['A','B'])for(const p of [1,2,3,4,5])for(const l of [60,70,80])V.push([t,p,l]);
  const H=V.map(([t,p,l])=>run(`handlePart('${t}',${p},${l})`)),PR=run('HANDLE_PROFILES');
  ok(H.length===30&&new Set(H.map(h=>h.name)).size===30&&H[0].name==='A1-60'&&H[29].name==='B5-80','ручки: 30 вариантов, имена A1-60 … B5-80');
  const errs=[];
  H.forEach(h=>{const pf=PR[h.prof],[a0,P1,P2]=h.axis,L1=Math.hypot(P1[0],P1[1]),L2=Math.hypot(P2[0]-P1[0],P2[1]-P1[1]),tang=h.len*10-20-340-pf.stub;
    const ang=180-Math.abs(Math.atan2(P2[1]-P1[1],P2[0]-P1[0]))*180/Math.PI,d2=[(P2[0]-P1[0])/L2,(P2[1]-P1[1])/L2];
    const end=h.pts.filter(q=>near((q[0]-P2[0])*d2[0]+(q[1]-P2[1])*d2[1],0,1e-6)),endW=end.length===2?Math.hypot(end[0][0]-end[1][0],end[0][1]-end[1][1]):-1;
    const at=k=>[P2[0]-d2[0]*k,P2[1]-d2[1]*k],th=h.holes.slice(1),pv=h.holes[0],[x0,,,y1]=bbox(h.pts),e=[];
    if(!near(20+L1+L2,h.len*10,1e-6))e.push('длина по оси');
    if(!near(L1,340,1e-9)||!near(-a0[0],20))e.push('участок с лезвием');
    if(!near(h.tangLen,tang)||!near(L2,pf.stub+tang,1e-6))e.push('хвостовик длина');
    if(!near(endW,22,1e-6))e.push('хвостовик ширина '+endW);
    if(!near(ang,pf.angle,0.1))e.push('угол '+ang);
    if(!(pv[0]===0&&pv[1]===0&&pv[2]===13&&near(x0,-20,1e-9)&&near(Math.max(...h.pts.filter(q=>q[0]<=0).map(q=>q[1])),20,1e-9)))e.push('ось Ø13 в конце R20');
    if(!(th.length===2&&th.every(q=>q[2]===6.5)&&[25,tang/2].every((k,i)=>near(th[i][0],at(k)[0],1e-6)&&near(th[i][1],at(k)[1],1e-6))))e.push('отверстия хвостовика');
    if(!simple(h.pts))e.push('самопересечение');
    if(!(run(`areaS(handlePart('${h.type}',${h.prof},${h.len}).pts)`)>0))e.push('обход');
    if(!holesIn(h,3))e.push('отверстия внутри ≥ 3');
    if(e.length)errs.push(h.name+': '+e.join(', '));});
  ok(!errs.length,'ручки: длина по оси 600/700/800, лезвие 340, хвостовик 22 × (len·10 − 360 − переход), угол ±0.1°, ось Ø13 в R20, 2 отв. Ø6.5 (25 от конца и посередине), без самопересечений, отверстия ≥ 3 мм'+(errs.length?' — '+errs.join('; '):''));
  ok([1,2,3,4,5].every(p=>[60,70,80].every(l=>{const a=run(`handlePart('A',${p},${l})`),b=run(`handlePart('B',${p},${l})`);
    const k=(P,m)=>P.map(q=>(Math.round(q[0]*1e5)/1e5+0)+','+(Math.round(m*q[1]*1e5)/1e5+0)).sort().join(';');return a.pts.length===b.pts.length&&k(a.pts,-1)===k(b.pts,1)&&k(a.holes,-1)===k(b.holes,1);})),'ручки: B — зеркало A по оси участка с лезвием (те же точки и отверстия с y → −y)');
  ok([[1,60,200],[2,60,210],[3,60,220],[4,60,230],[5,60,230],[1,70,300],[3,80,420],[5,80,430]].every(([p,l,t])=>run(`tangLen(${p},${l})`)===t),'ручки: хвостовик 60 см — 200/210/220/230/230, 70 — 300…330, 80 — 400…430');
  /* гравировка «ЛЕЗВИЕ» */
  ok(['Л','Е','З','В','И','>'].every(ch=>run(`GLYPHS['${ch}']`)),'гравировка: шрифт знает Л, Е, З, В, И, >');
  /* ручка без сужения: полоса 40 до конца, накладки (#251) */
  const S=V.map(([t,p,l])=>run(`handlePart('${t}',${p},${l},'s')`)),se=[];
  S.forEach((h,i)=>{const g=H[i],[,P1,P2]=h.axis,L=Math.hypot(P2[0]-P1[0],P2[1]-P1[1]),d2=[(P2[0]-P1[0])/L,(P2[1]-P1[1])/L],e=[];
    const end=h.pts.filter(q=>near((q[0]-P2[0])*d2[0]+(q[1]-P2[1])*d2[1],0,1e-6)),endW=end.length===2?Math.hypot(end[0][0]-end[1][0],end[0][1]-end[1][1]):-1;
    if(!near(endW,40,1e-6))e.push('ширина конца '+endW);
    if(JSON.stringify([h.axis,h.holes,h.bladeEdge,h.tangLen])!==JSON.stringify([g.axis,g.holes,g.bladeEdge,g.tangLen]))e.push('ось, отверстия, кромка не как с сужением');
    if(h.name!==g.name+'п'||h.form!=='s'||g.form!=='t')e.push('имя или форма');
    if(!simple(h.pts))e.push('самопересечение');
    if(!(run(`areaS(handlePart('${h.type}',${h.prof},${h.len},'s').pts)`)>0))e.push('обход');
    if(!holesIn(h,3))e.push('отверстия внутри ≥ 3');
    if(e.length)se.push(h.name+': '+e.join(', '));});
  ok(S.length===30&&new Set(S.map(h=>h.name)).size===30&&!se.length,'ручки без сужения: 30 вариантов с «п», конец 40, ось, отверстия и кромка как с сужением, контуры целые, отверстия ≥ 3 мм'+(se.length?' — '+se.slice(0,5).join('; '):''));
  ok([1,2,3,4,5].every(p=>[60,70,80].every(l=>{const a=run(`handlePart('A',${p},${l},'s')`),b=run(`handlePart('B',${p},${l},'s')`);
    const k=(P,m)=>P.map(q=>(Math.round(q[0]*1e5)/1e5+0)+','+(Math.round(m*q[1]*1e5)/1e5+0)).sort().join(';');return a.pts.length===b.pts.length&&k(a.pts,-1)===k(b.pts,1)&&k(a.holes,-1)===k(b.holes,1);})),'ручки без сужения: B — зеркало A');
  ok(run("handleName('A',1,60,'s')")==='A1-60п'&&run("handleName('A',1,60,'t')")==='A1-60'&&run("handleName('A',1,60)")==='A1-60','имя ручки: A1-60п без сужения, A1-60 с сужением');
  /* «ЛЕЗВИЕ» развёрнуто, стрелка на месте */
  {const bad1=[];[...H,...S].forEach(h=>{const z=h.engr.slice(0,3),ey=h.bladeEdge[0][1],ar=h.engr.slice(-3),tip=[ar[0][2],ar[0][3]];
      if(!(z[1][1]<z[0][1]))bad1.push(h.name+': слово не развёрнуто');
      if(!(near(tip[1],ey-5)&&ar[0][1]<tip[1]&&ar.slice(1).every(q=>q[1]<tip[1]&&near(q[2],tip[0])&&near(q[3],tip[1]))))bad1.push(h.name+': стрелка не остриём к кромке');});
    ok(!bad1.length,'гравировка: «ЛЕЗВИЕ» развёрнуто (верх букв от кромки лезвия), стрелка остриём к кромке'+(bad1.length?' — '+bad1.slice(0,3).join('; '):''));}
  /* на картинке сборки слово читается: верх буквы выше низа, буквы идут слева направо */
  for(const [t,f] of [['A','t'],['B','s']]){const L=[...run(`asmSVG('${t}',1,{form:'${f}'})`).matchAll(/<line x1="([\d.-]+)" y1="([\d.-]+)" x2="([\d.-]+)" y2="([\d.-]+)" class="engr"/g)].map(m=>m.slice(1).map(Number)),n=run(`handlePart('${t}',1,60,'${f}').engr.length`);
    ok(L.length===n&&L[1][1]<L[0][1]&&L[n-4][0]>L[0][0],`сборка ${t}/${f}: «ЛЕЗВИЕ» нарисовано и не вверх ногами`);}
  {const t=run("asmSVG('A',1)"),s=run("asmSVG('A',1,{form:'s'})");
    ok(t.includes('class="tube"')&&!t.includes('class="pad"')&&s.includes('class="pad" stroke-width="40"')&&!s.includes('class="tube"')&&s.includes('data-form="s"'),'сборка: с сужением — труба, без — накладка шириной 40');
    const n=x=>(run(`asmSVG('A',1,${x})`).match(/<polygon[^>]*class="hole"/g)||[]).length,all=run("logoCuts('R','all').length");
    ok(n('{}')===all&&n("{logo:'none'}")===0&&n("{side:'L'}")===0&&n("{side:'R',logo:'icon'}")===run("logoCuts('R','icon').length"),'сборка: лого правой пластины по logo и side');}
  const eg=[];[...H,...S].forEach(h=>{const d=c.polyDist(h.pts);
    if(!h.engr.length)eg.push(h.name+': пусто');
    h.engr.forEach(z=>{const a=[z[0],z[1]],b=[z[2],z[3]];
      if(!c.inPoly(a,h.pts)||!c.inPoly(b,h.pts)||d(a)<2||d(b)<2)eg.push(h.name+': вне металла');
      if(h.pts.some((p,i)=>c.segX(a,b,p,h.pts[(i+1)%h.pts.length])))eg.push(h.name+': пересекает кромку');
      h.holes.forEach(q=>{if(c.ptSegD([q[0],q[1]],a,b)-q[2]/2<2)eg.push(h.name+': ближе 2 мм к отверстию');});});
    const top=Math.max(...h.engr.map(z=>Math.max(z[1],z[3])));if(!(top>h.bladeEdge[0][1]-8))eg.push(h.name+': стрелка не у кромки лезвия');});
  ok(!eg.length,'гравировка: на всех 60 ручках целиком внутри металла (≥ 2 мм от кромки), не ближе 2 мм к отверстиям, стрелка доходит к кромке лезвия'+(eg.length?' — '+[...new Set(eg)].slice(0,5).join('; '):''));
  const big=run("runOrder({...FULL,platesL:0,platesR:0,ears:0,struts:0,handles:['A','B'].flatMap(t=>[1,2,3,4,5].flatMap(p=>[60,70,80].map(l=>({type:t,prof:p,len:l,n:1}))))})");
  const its=big.sheets.flatMap(s=>s.items);
  ok(its.length===30&&!big.too.length&&layoutOK(big,run('FULL')),`раскладка 30 вариантов ручек: все на ${big.sheets.length} лист., не внахлёст, не за краем`);
  ok(its.every(it=>!it.tr.f&&run(`areaS(${JSON.stringify(it.pts)})`)>0),'раскладка: ручки только поворачиваются, не зеркалятся (A осталась A: обход контура тот же)');
  ok(its.every(it=>it.engr.length&&it.engr.every(z=>c.inPoly([z[0],z[1]],it.pts)&&c.inPoly([z[2],z[3]],it.pts))),'раскладка: гравировка едет вместе с ручкой, внутри контура на листе');
  const bs=run("runOrder({...FULL,platesL:0,platesR:0,ears:0,struts:0,handles:['A','B'].flatMap(t=>[1,2,3,4,5].flatMap(p=>[60,70,80].map(l=>({type:t,prof:p,len:l,form:'s',n:1}))))})"),si=bs.sheets.flatMap(s=>s.items);
  ok(si.length===30&&!bs.too.length&&layoutOK(bs,run('FULL'))&&si.every(it=>it.name.endsWith('п')&&!it.tr.f),`раскладка 30 ручек без сужения: все на ${bs.sheets.length} лист., с «п», не зеркальны`);}

/* ---------- заказ ---------- */
const NONE='platesL:0,platesR:0,ears:0,struts:0,handles:[]';   // пустой заказ — основа для «только это»
const names=o=>run(`orderParts(${o}).map(p=>p.part.name+'×'+p.n).join()`);
ok(names('ORDER_DEFAULT')==='Пл×1,Пп×1,A1-60п×1,У×3','заказ по умолчанию: пластины, ручка без сужения, уши; распорок нет');
ok(run("(o=>[o.t,o.sheet,o.gap,o.margin,o.platesL,o.platesR,o.play,o.logo,o.side,o.ears,o.struts].join())(normOrder(ORDER_DEFAULT))")==='5,1250x2500,5,10,1,1,3,all,both,3,0'&&run('JSON.stringify(ORDER_DEFAULT.handles)')==='[{"type":"A","prof":1,"len":60,"form":"s","n":1}]','заказ по умолчанию: все настройки по таблице');
ok(run("(P=>P.every(x=>x.flip===(x.part.kind!=='handle')))(orderParts(FULL))"),'заказ: пластины, уши и распорки можно зеркалить, ручку нельзя');
ok(run("(o=>o.platesL===0&&o.platesR===0&&o.ears===0&&o.struts===0)(normOrder({...FULL,platesL:-3,platesR:'',ears:'',struts:'x'}))"),'заказ: отрицательное и пустое количество → 0');
ok(run("(o=>o.sw===1250&&o.sl===2500)(normOrder({...FULL,sheet:'own',sw:'',sl:'abc'}))"),'заказ: свой лист с пустой шириной → прошлое значение, не NaN');
ok(run("(o=>o.handles.length===1&&o.handles[0].n===5)(normOrder({...FULL,handles:[{type:'A',prof:3,len:70,n:2},{type:'A',prof:3,len:70,n:3}]}))"),'заказ: две строки A3-70 × 2 и × 3 → одна × 5');
ok(run("(o=>o.handles.map(h=>h.form+h.n).join()==='t3,s3')(normOrder({...FULL,handles:[{type:'A',prof:1,len:60,n:1},{type:'A',prof:1,len:60,form:'s',n:3},{type:'A',prof:1,len:60,form:'t',n:2}]}))"),'заказ: A1-60 и A1-60п не складываются; строка без form — с сужением');
ok(names(`{...FULL,${NONE},handles:[{type:'A',prof:1,len:60,form:'s',n:2}]}`)==='A1-60п×2','заказ: ручка без сужения идёт в детали как A1-60п');
ok(run("plateLogo({logo:'text',side:'L'},'L')")==='text'&&run("plateLogo({logo:'text',side:'L'},'R')")==='none'&&run("plateLogo({logo:'icon',side:'R'},'R')")==='icon'&&run("plateLogo({logo:'all',side:'both'},'L')")==='all','лого: сторона «где» учтена');
for(const [logo,side] of [['all','both'],['text','L'],['icon','R'],['none','L']]){
  const got=run(`orderParts({...FULL,logo:'${logo}',side:'${side}',platesL:2,platesR:3}).filter(x=>x.part.kind==='plate').map(x=>x.part.side+x.n+':'+x.part.cuts.length).join()`);
  const want=['L','R'].map(s=>s+(s==='L'?2:3)+':'+run(`logoCuts('${s}','${side==='both'||side===s?logo:'none'}').length`)).join();
  ok(got===want,`лого одно на весь заказ: ${logo} / ${side} → на каждой пластине своей стороны (${got})`);}
ok(run("normOrder({...FULL,logo:'xx',side:'zz'}).logo")==='all'&&run("normOrder({...FULL,side:'zz'},{...FULL,side:'R'}).side")==='R','незнакомый выбор → прошлое значение');
ok(run("normOrder({...FULL,logo:'none',side:'L'}).side")==='L','«без лого» не сбрасывает сторону');
ok(run("normOrder({...FULL,play:''}).play")===3&&run("normOrder({...FULL,play:'abc'}).play")===3&&run("normOrder({...FULL,play:0}).play")===1&&run("normOrder({...FULL,play:-2}).play")===1&&run("normOrder({...FULL,play:9}).play")===6,'ход ножа: пусто → прошлый, границы 1…6');
ok(run("normOrder({...FULL,play:'2.5'}).play")===2.5&&run("normOrder({...FULL,play:2.3}).play")===2.5,'ход ножа: шаг 0,5');
{const P=run("orderParts({...FULL,t:4,play:2}).map(x=>x.part)"),u=P.find(p=>p.kind==='ear'),r=P.find(p=>p.kind==='strut'),b=u.cuts.map(bbox),q=bbox(r.pts);
  ok(near((b[1][0]+b[1][2]-b[0][0]-b[0][2])/2,10)&&near(q[3]-q[1],6),'заказ: металл и ход ножа доходят до пазов в ушах и ширины распорок');}
ok(new Set(run("['all','text','icon','none'].map(logo=>orderKey({...FULL,logo}))")).size===4,'ключ меняется от состава лого');
ok(new Set(run("['both','L','R'].map(side=>orderKey({...FULL,side}))")).size===3,'ключ меняется от стороны');
{const same=['platesL:2','platesR:2','ears:4','struts:3','play:2','t:4','gap:6','margin:12',"place:'bottom'","sheet:'1500x3000'","handles:[{type:'A',prof:1,len:60,form:'s',n:1}]","handles:[{type:'A',prof:1,len:60,form:'t',n:2}]"].filter(d=>run(`orderKey(FULL)===orderKey({...FULL,${d}})`));
  ok(!same.length,'ключ меняется от каждой настройки заказа'+(same.length?' — не меняется от '+same.join('; '):''));}

/* ---------- метры резки (#272) ---------- */
{const st=q=>run(`runOrder(normOrder({...ORDER_DEFAULT,...${q}}))`),keys=r=>r.stats.cuts.rows.map(x=>x.key+':'+x.n).join(),has=(r,k)=>r.stats.cuts.rows.some(x=>x.key===k);
  const d=st('{}'),engr=d.sheets.flatMap(s=>s.items.flatMap(i=>i.engr)).reduce((a,z)=>a+Math.hypot(z[2]-z[0],z[3]-z[1]),0);
  ok(keys(d)==='outline:6,holes:17,slots:6,text:2,logo:2,engrave:1','метры: строки и штуки по умолчанию ('+keys(d)+')');
  ok(near(d.stats.cuts.total,d.stats.cutLen+engr,1e-6),'метры: «Всего» = длина реза + гравировка');
  const t=st("{logo:'text'}"),i=st("{logo:'icon'}"),n=st("{logo:'none'}");
  ok(!has(t,'logo')&&has(t,'text')&&!has(i,'text')&&has(i,'logo')&&!has(n,'text')&&!has(n,'logo'),'метры: без значка, без текста, без лого — нет строк-нулей');
  ok(/text:1,logo:1/.test(keys(st("{side:'L'}"))),'метры: лого только на левой — по одной штуке');
  ok(!has(st('{ears:0}'),'slots')&&!has(st('{handles:[]}'),'engrave'),'метры: без ушей нет пазов, без ручек нет гравировки');
  const s=st("{sheet:'own',sw:500,sl:500,handles:[{type:'A',prof:1,len:80,form:'s',n:1}]}");
  ok(s.too.length>0&&!has(s,'engrave')&&s.stats.cuts.rows[0].n===s.sheets.reduce((a,x)=>a+x.items.length,0),'метры: непомещающаяся деталь не считается');}

/* ---------- раскладка ---------- */
const cutsN=(s,l='all')=>run(`logoCuts('${s}','${l}').length`);
{const o=run('FULL'),res=run('R0=runOrder(FULL)');
  ok(res.sheets.length===1&&res.sheets[0].items.length===8&&!res.too.length,'раскладка полного комплекта (FULL): комплект из 8 деталей на одном листе');
  ok(layoutOK(res,o),'раскладка полного комплекта: детали не внахлёст и не за краем с отступом');
  const k=res.stats.byKind,pierces=2*2+cutsN('L')+cutsN('R')+4+3*7+2;
  ok(k['Пл']===1&&k['Пп']===1&&k['A1-60']===1&&k['У']===3&&k['Р']===2&&res.stats.pierces===pierces&&res.stats.mass>0&&res.stats.cutLen>0,`цифры: комплект, врезок ${pierces}, масса ${res.stats.mass.toFixed(2)} кг, рез ${(res.stats.cutLen/1000).toFixed(2)} м`);
  const m1=run("(partArea(platePart('L','all'))+partArea(platePart('R','all'))+partArea(handlePart('A',1,60))+3*partArea(earPart())+2*partArea(strutPart()))*5*1e-9*7850");ok(near(res.stats.mass,m1,1e-9),'цифры: масса = площадь металла × 5 мм × 7850');}
{const o=run(`O40={...FULL,${NONE},platesL:20,platesR:20}`),res=run('runOrder(O40)');
  ok(res.sheets.reduce((a,s)=>a+s.items.length,0)===40&&!res.too.length&&layoutOK(res,o),`раскладка 40 пластин: все на ${res.sheets.length} лист., не внахлёст, не за краем`);
  ok(res.sheets.some(s=>s.items.some(it=>it.tr.f)),'раскладка: пластину можно зеркалить (хотя бы одна зеркальная)');}
ok(run(`(r=>r.empty&&r.sheets.length===0)(runOrder({...FULL,${NONE}}))`),'пустой заказ: листов 0, «Нечего резать»');
ok(run(`(r=>r.too.length===1&&r.too[0]==='Пп'&&r.sheets.length===0)(runOrder({...FULL,${NONE},sheet:'own',sw:300,sl:300,platesR:1}))`),'деталь больше листа: в too, остальное не падает');

/* ---------- раскладка столбцами (#253) ---------- */
{const I="(o=>orderItems(o))(normOrder({...FULL,platesL:3,platesR:2,ears:4}))";
  ok(run(`JSON.stringify(nest(${I},2500,1250,5,10))===JSON.stringify(nest(${I},2500,1250,5,10,2.5,2,[]))`),'nestGen: пустой start — тот же результат, что без него');
  const st=run(`(()=>{const a=nest(${I}.slice(0,2),2500,1250,5,10),b=nest(${I}.slice(2),2500,1250,5,10,2.5,2,a.sheets.map(s=>({items:s.items})));return {a,b};})()`),bi=st.b.sheets[0].items;
  ok(st.b.sheets.length===1&&bi.length===st.a.sheets[0].items.length+10&&JSON.stringify(bi.slice(0,2).map(i=>i.pts))===JSON.stringify(st.a.sheets[0].items.map(i=>i.pts))&&layoutOK({sheets:st.b.sheets.map(s=>({items:s.items.map(i=>({...i,holes:[]}))}))},run('FULL')),'nestGen со start: лежащие детали на месте, новые в свободных местах, без нахлёста');}
ok(run('platePair(5).w')<=133&&run('platePair(5).h')<=476,`пара пластин ≤ 133 × 476 (${run('platePair(5).w').toFixed(1)} × ${run('platePair(5).h').toFixed(1)})`);
{const lay=(o,t)=>{const q=`normOrder({...FULL,...${JSON.stringify(o)}})`,r=run(`runOrder(${q})`),f=run(q);ok(layoutOK(r,f),t+': без нахлёста, зазор и отступ');return r;};
  const H1=(len,n)=>[{type:'A',prof:1,len,form:'t',n}];
  const d=lay({},'полный комплект');ok(d.sheets.length===1&&near(Math.min(...d.sheets[0].items.flatMap(i=>i.pts.map(q=>q[0]))),10,.1),'первый столбец у левого края');
  const a=lay({platesL:20,platesR:20,ears:60,struts:40,handles:H1(60,20)},'40 пластин, 20 ручек, 60 ушей, 40 распорок');
  ok(a.sheets.flatMap(s=>s.items).length===160&&!a.too.length,'всё разложено');
  ok(a.sheets.flatMap(s=>s.items).filter(i=>/^[AB]/.test(i.name)).every(i=>!i.tr.f&&Math.abs(i.tr.c)<1e-6),'ручки вдоль короткой стороны, не зеркальны');
  const old=run("(()=>{const o=normOrder({...FULL,platesL:20,platesR:20,ears:60,struts:40,handles:[{type:'A',prof:1,len:60,form:'t',n:20}]}),[W,H]=sheetWH(o);return nest(orderItems(o),W,H,o.gap,o.margin).sheets.length;})()");
  ok(a.sheets.length<=old,`листов не больше, чем у прежнего поиска (${a.sheets.length} ≤ ${old})`);
  ok(lay({platesL:3,platesR:0,ears:0,handles:[]},'три левых').stats.byKind['Пл']===3,'три левых разложены');
  for(const gap of [1,20])lay({gap,platesL:6,platesR:6},'зазор '+gap);
  const s5=lay({sheet:'own',sw:500,sl:500,handles:H1(80,1)},'лист 500 × 500');ok(s5.too.join()==='A1-80'&&s5.stats.byKind['Пл']===1,'500 × 500: ручка не влезла, остальное лежит');
  lay({sheet:'own',sw:300,sl:2000,platesL:4,platesR:4,handles:[]},'лист 300 × 2000');
  // предел «15 с» отменён спекой 15.12 (до минуты на заказ): время здесь не проверяем
  const b=run("runOrder(normOrder({...FULL,platesL:100,platesR:100,handles:[{type:'A',prof:1,len:60,form:'t',n:100}]}))");
  ok(b.sheets.flatMap(s=>s.items).length===305&&!b.too.length,`200 пластин + 100 ручек: всё разложено, ${b.sheets.length} лист.`);
  const pr=run("(()=>{const g=runOrderGen(normOrder({...FULL,platesL:20,platesR:20,handles:[{type:'A',prof:1,len:60,form:'t',n:10}]}));let v,n=0,good=true;while(!(v=g.next()).done){n++;const s=v.value;if(!(Number.isInteger(s.sheets)&&(s.sheets===0?s.strip===null:s.strip>0)))good=false;}return {n,good};})()");
  ok(pr.n>0&&pr.good,'ход расчёта: по шагам {sheets, strip}, пока листов 0 — полосы нет');}
ok(run("waitText({ms:3400,sheets:0,strip:null})")==='· 3 с'&&run("waitText({ms:23900,sheets:1,strip:144})")==='· 23 с · полоса 144 мм'&&run("waitText({ms:41000,sheets:4,strip:495})")==='· 41 с · листов 4, на последнем полоса 495 мм','строка хода расчёта');
// поток расчёта (calc-worker.js) в Node: importScripts грузит файлы расчёта с меткой потока, на {o} в конце отвечает {res} — то же, что runOrder(o).
// Часы потока идут по 300 мс на каждый вопрос, поэтому шаги {step} точно будут
{let now=0;const vm=require('vm'),out=[],got=[],ctx={performance:{now:()=>now+=300},location:{search:'?v=t'},postMessage:m=>out.push(JSON.parse(JSON.stringify(m)))};ctx.self=ctx;
  ctx.importScripts=(...F)=>F.forEach(f=>{got.push(f);vm.runInContext(fs.readFileSync(P+f.split('?')[0],'utf8'),ctx);});vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(P+'calc-worker.js','utf8'),ctx);const o=run("normOrder({...ORDER_DEFAULT,platesL:0,platesR:0,ears:2,handles:[],place:'right'})");ctx.onmessage({data:{o}});
  const res=out.length&&out[out.length-1].res,want=JSON.parse(JSON.stringify(run('runOrder')(o))),html=fs.readFileSync(__dirname+'/../index.html','utf8');
  ok(got.length>0&&got.every(f=>f.endsWith('.js?v=t')&&html.includes(`src="js/${f.split('?')[0]}?v=`)),`поток грузит файлы расчёта страницы с меткой потока (${got.length})`);
  ok(res&&JSON.stringify(res)===JSON.stringify(want)&&out.length>1&&out.slice(0,-1).every(m=>m.step&&m.step.ms>=300&&m.step.sheets>=0&&'strip' in m.step),`поток: на заказ отвечает тем же, что runOrder, ход — {step} (${out.length-1})`);}

/* ---------- два размещения и «Занято» (#259) ---------- */
run("ORD=(o,place)=>normOrder({...ORDER_DEFAULT,...o,place})");
// раскладка заказа o при размещении place: {r — результат, o — заказ, box — «Занято»}; общие условия проверяются сразу
const same=(A,B)=>A.length===B.length&&A.every((p,i)=>Math.hypot(p[0]-B[i][0],p[1]-B[i][1])<1e-6);
const placed=(o,place,t)=>{const q=`ORD(${JSON.stringify(o)},'${place}')`,f=run(q),r=run(`runOrder(${q})`),its=r.sheets.flatMap(s=>s.items),want=run(`orderItems(${q})`),part=new Map(want.map(w=>[w.id,w.part]));
  const bad3=[];if(!layoutOK(r,f))bad3.push('нахлёст, зазор или отступ');if(r.too.length||its.length!==want.length||new Set(its.map(i=>i.id)).size!==want.length)bad3.push('разложено не всё');
  if(!its.every(i=>part.get(i.id).kind!=='handle'||!i.tr.f))bad3.push('зеркальная ручка');
  if(!its.every(i=>same(part.get(i.id).pts.map(q=>c.trPt(i.tr,q)),i.pts)))bad3.push('tr не даёт контур');
  ok(!bad3.length,`${t}, «${place}»: всё разложено без нахлёста, ручки не зеркальны, tr даёт контур${bad3.length?' — '+bad3.join(', '):''}`);
  return {r,o:f,box:r.stats.box,kind:i=>part.get(i.id).kind};};
// «Занято» обещает: обрезок такого размера примет тот же заказ целиком
const fitsBox=(o,place,box)=>{const r=run(`runOrder(ORD(${JSON.stringify({...o,sheet:'own',sw:box[0],sl:box[1]})},'${place}'))`);return r.sheets.length===1&&!r.too.length&&Math.min(r.W,r.H)===Math.min(...box)&&Math.max(r.W,r.H)===Math.max(...box);};
const HS=(n,type='A',prof=1,len=60,form='s')=>[{type,prof,len,form,n}],two={platesL:1,platesR:1,ears:3,struts:2,handles:HS(2)},ser={platesL:20,platesR:20,ears:60,struts:40,handles:HS(20)};
// ширина, которую занимает нынешняя раскладка (столбцы или прежний поиск) на последнем листе, и её число листов
const before=o=>run(`(()=>{const o=ORD(${JSON.stringify(o)},'left'),[W,H]=sheetWH(o),g=layoutGen(orderItems(o),W,H,o.gap,o.margin);let v;do{v=g.next();}while(!v.done);const S=v.value.sheets,L=S[S.length-1].items;return {n:S.length,w:Math.max(...L.map(i=>i.bb[2]))+o.margin};})()`);
for(const [t,o] of [['заказ по умолчанию',{}],['2 ручки, пара, 3 уха, 2 распорки',two],['серия 40 / 20 / 60 / 40',ser],['разные ручки',{ears:6,struts:4,platesL:2,platesR:3,handles:[...HS(2,'A',1,80,'t'),...HS(1,'B',3,70),...HS(1,'B',5,60)]}],['только пластины',{platesL:2,platesR:2,ears:0,handles:[]}],['только мелочь',{platesL:0,platesR:0,ears:5,struts:3,handles:[]}],['зазор 1, отступ 0',{...two,gap:1,margin:0}],['зазор 20, металл 3',{...two,gap:20,t:3,play:1}]]){
  const old=before(o),U=placed(o,'left',t),R=placed(o,'bottom',t);
  ok(U.r.sheets.length<=old.n&&R.r.sheets.length<=old.n,`${t}: листов не больше, чем сейчас (${U.r.sheets.length} и ${R.r.sheets.length} ≤ ${old.n})`);
  ok(U.box[0]<=Math.ceil(old.w)&&R.box[1]<=U.box[1],`${t}: вверх не шире, чем сейчас (${U.box.join(' × ')}, было ${old.w.toFixed(0)}), вдоль низа не выше, чем вверх (${R.box.join(' × ')})`);
  for(const [p,q] of [['left',U],['bottom',R]]){const L=q.r.sheets[q.r.sheets.length-1].items,far=a=>Math.max(...L.flatMap(i=>i.pts.map(z=>z[a])))+q.o.margin;
    ok(q.box.every((v,a)=>Number.isInteger(v)&&v>=far(a)-1e-6),`${t}, «${p}»: «Занято» — целые мм вместе с отступом`);
    ok(fitsBox(o,p,q.box),`${t}, «${p}»: обрезок ${q.box.join(' × ')} принимает тот же заказ целиком`);}}

// тесный обрезок и заказы, где столбцы плотнее полосы: «Занято» и там не обещает лишнего, а вверх не шире прежнего
for(const [t,o,ps] of [['тесный лист 420 × 859',{platesL:2,platesR:2,ears:3,margin:5,sheet:'own',sw:420,sl:859,handles:HS(2,'B',1,70)},['left','bottom']],['тесный лист 280 × 1108',{t:4,platesL:0,platesR:2,ears:0,struts:2,margin:5,sheet:'own',sw:280,sl:1108,handles:HS(2,'B',2,70,'t')},['left','bottom']],
  ['2 Пл, 16 Пп, 3 ручки B3-80',{platesL:2,platesR:16,ears:0,handles:HS(3,'B',3,80)},['left']]])for(const p of ps){const q=placed(o,p,t),old=before(o),wide=Math.max(...q.r.sheets[0].items.map(i=>Math.max(...i.pts.map(z=>z[0]))))+q.o.margin;
  ok(q.r.sheets.length===1&&fitsBox(o,p,q.box),`${t}, «${p}»: «Занято» ${q.box.join(' × ')} принимает тот же заказ`);if(p==='left'&&q.r.W>q.r.H)ok(wide<=old.w+.01,`${t}: вверх не шире, чем сейчас (${wide.toFixed(0)} ≤ ${old.w.toFixed(0)})`);}
{const q=placed({sheet:'own',sw:160.5,sl:1100.4},'left','дробный лист 160,5 × 1100,4');ok(q.box.every(Number.isInteger),`дробный лист: «Занято» — целые мм (${q.box.join(' × ')})`);}

/* ---------- четыре края листа (#260) ---------- */
// правый край — раскладка левого, верхний — нижнего, повёрнутые вместе с листом на 180°
{const t={f:true,c:.6,s:.8,x:30,y:-7},q=[12,5],[x,y]=c.trPt(t,q),is=(a,b)=>near(a[0],b[0])&&near(a[1],b[1]),T=s=>c.trPt(run(`turnTr(${JSON.stringify(t)},${s})`),q);
  ok(is(T('2,2500,1250'),[2500-x,1250-y])&&is(T('1,100,0'),[100-y,x]),'поворот раскладки: 180° и 90° против часовой');}
// DXF и картинка листа — одно и то же числами: вершины контуров и прорезей, центры и радиусы отверстий, концы линий гравировки (в SVG Y вниз)
const dxfEnts=d=>{const a=d.split('\r\nENTITIES\r\n')[1].split('\r\n'),E=[];for(let i=0;i+1<a.length;i+=2)if(a[i]==='0')E.push({t:a[i+1]});else E[E.length-1][a[i]]=a[i+1];return E;};
const dxfAsPic=(r,o)=>{const E=dxfEnts(run('orderDxf')(r,o)),P=[],C=[],G=[];for(const e of E){if(e.t==='POLYLINE')P.push({lay:e[8],p:[]});if(e.t==='VERTEX')P[P.length-1].p.push([+e[10],+e[20]]);if(e.t==='CIRCLE')C.push([+e[10],+e[20],+e[40]]);if(e.t==='LINE')G.push([+e[10],+e[20],+e[11],+e[21]]);}
  const X=r.sheets.map((s,i)=>run('sheetSVG')(s,r.W,r.H)).map((v,i)=>{const ox=i*(r.W+100),pt=([x,y])=>[x+ox,r.H-y];return {
    p:[...v.matchAll(/<polygon points="([^"]+)"/g)].map(m=>m[1].split(' ').map(z=>pt(z.split(',').map(Number)))),c:[...v.matchAll(/<circle cx="([\d.-]+)" cy="([\d.-]+)" r="([\d.]+)"/g)].map(m=>[...pt([+m[1],+m[2]]),+m[3]]),
    g:[...v.matchAll(/M([\d.-]+) ([\d.-]+)L([\d.-]+) ([\d.-]+)/g)].map(m=>[...pt([+m[1],+m[2]]),...pt([+m[3],+m[4]])])};});
  const eq=(a,b)=>a.length===b.length&&a.every((v,i)=>v.length===b[i].length&&v.every((z,j)=>near(z,b[i][j],.06))),cut=P.filter(q=>q.lay==='CUT'),pics=X.flatMap(x=>x.p);
  return cut.length>0&&cut.length===pics.length&&cut.every((q,i)=>eq(q.p,pics[i]))&&eq(C,X.flatMap(x=>x.c))&&eq(G,X.flatMap(x=>x.g));};
for(const [t,o] of [['комплект',{}],['A1-60п и B3-70',{platesL:2,platesR:2,ears:6,struts:2,handles:[...HS(1),...HS(1,'B',3,70,'t')]}],['серия на двух листах',{...ser,sheet:'1000x2000'}],['лист стоймя 300 × 2000',{platesL:4,platesR:4,handles:[],sheet:'own',sw:300,sl:2000}]])
  for(const [from,to] of [['left','right'],['bottom','top']]){const A=placed(o,from,t),B=placed(o,to,t),{W,H}=A.r,eq=(P,Q)=>P.length===Q.length&&P.every((p,i)=>near(W-p[0],Q[i][0])&&near(H-p[1],Q[i][1])),ends=z=>z.flatMap(e=>[[e[0],e[1]],[e[2],e[3]]]);
    ok(A.box.join()===B.box.join()&&B.r.W===W&&B.r.H===H&&A.r.sheets.length===B.r.sheets.length&&A.r.sheets.every((s,i)=>s.items.every((a,j)=>{const b=B.r.sheets[i].items[j];return a.name===b.name&&a.tr.f===b.tr.f&&eq(a.pts,b.pts)&&eq(a.holes,b.holes)&&a.holes.every((h,k)=>h[2]===b.holes[k][2])&&a.cuts.every((z,k)=>eq(z,b.cuts[k]))&&eq(ends(a.engr),ends(b.engr));})),`${t}: «${to}» — раскладка «${from}», повёрнутая на 180° без зеркала`);
    ok(dxfAsPic(A.r,A.o)&&dxfAsPic(B.r,B.o),`${t}: DXF совпадает с картинкой, «${from}» и «${to}»`);
    if(t.startsWith('серия'))ok(A.r.sheets.length===2,'серия: листов два');if(t.startsWith('лист стоймя'))ok(W===300&&H===2000,'лист 300 × 2000 стоит стоймя');}
// подпись целиком на картинке; буква шрифта страницы — 0,6 кегля
for(const p of ['left','right','bottom','top'])for(const [t,o] of [['1500 × 3000',{sheet:'1500x3000'}],['узкий 130 × 1100, отступ 0',{sheet:'own',sw:130,sl:1100,margin:0,platesL:0,platesR:0,struts:2}]]){const r=run(`runOrder(ORD(${JSON.stringify(o)},'${p}'))`),svg=run('sheetSVG')(r.sheets[0],r.W,r.H),T=[...svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"[^>]*font-size="([\d.]+)"[^>]*>([^<]+)</g)];
  ok(T.length===r.sheets[0].items.length&&T.every(([,x,y,fs,n])=>{const h=n.length*.6*fs/2;return +x-h>=-10.1&&+x+h<=r.W+10.1&&+y-fs/2>=-10.1&&+y+fs/2<=r.H+10.1;}),`подписи деталей целиком на картинке, ${t}, «${p}»`);}
ok(['left','right','bottom','top'].map(p=>run(`dxfName({t:5,place:'${p}'},new Date(2026,10,25))`).slice(23)).join()==='.dxf,-sprava.dxf,-snizu.dxf,-sverhu.dxf','DXF: край виден в имени файла');
ok(run('ORDER_DEFAULT.place')==='left'&&['right','bottom','top'].every(p=>run(`normOrder({...FULL,place:'${p}'}).place`)===p)&&['up','',null,7,'{}'].every(p=>run(`normOrder({...FULL,place:${JSON.stringify(p)}}).place`)==='left'),'заказ: четыре края, по умолчанию левый, мусор — левый');

/* ---------- серия: ряды до самого верха листа (#261) ---------- */
{const big={platesL:100,platesR:100,ears:0,handles:HS(100)};
  for(const [p,a,w] of [['left',0,495],['bottom',1,290]]){const q=placed(big,p,'200 пластин и 100 ручек');ok(q.r.sheets.length===4&&q.box[a]<=w,`200 + 100, «${p}»: 4 листа, полоса ${q.box[a]} ≤ ${w}`);}
  const r=run(`(g=>{let v;do{v=g.next();}while(!v.done);return v.value;})(rowsGen(orderItems(ORD(${JSON.stringify(big)},'left')),2500,1250,5,10))`),s=r.sheets[1].items;
  ok(s.some(i=>Math.abs(i.tr.c)<1e-6)&&Math.max(...s.map(i=>i.bb[3]))>1200,'ряды: лежачие пары до самого верха листа');}
for(const [t,o] of [['7 левых пластин без правых',{platesL:7,platesR:0,ears:3,handles:HS(1)}],['ручки трёх длин вперемешку',{platesL:6,platesR:6,ears:4,struts:2,handles:[...HS(2,'A',1,60),...HS(2,'B',2,70,'t'),...HS(2,'A',3,80)]}],
  ['серия рядами, зазор 1',{platesL:30,platesR:30,ears:6,handles:HS(10),gap:1,sheet:'1000x2000'}],['серия рядами, зазор 20',{platesL:30,platesR:30,ears:6,handles:HS(10),gap:20,sheet:'1000x2000'}]])
  for(const p of ['left','bottom']){const q=placed(o,p,t),old=before(o);ok(q.r.sheets.length<=old.n,`${t}, «${p}»: листов не больше, чем сейчас (${q.r.sheets.length} ≤ ${old.n})`);}
// сами ряды, без выбора лучшего: зазор, отступ, всё разложено, ручки не зеркальны
for(const [t,o,W,H] of [['7 левых пластин',{platesL:7,platesR:0,ears:3,handles:HS(1)},2500,1250],['ручки трёх длин',{platesL:6,platesR:6,ears:4,struts:2,handles:[...HS(2,'A',1,60),...HS(2,'B',2,70,'t'),...HS(2,'A',3,80)]},2500,1250],
  ['зазор 1',{platesL:30,platesR:30,ears:6,handles:HS(10),gap:1},2000,1000],['зазор 20',{platesL:30,platesR:30,ears:6,handles:HS(10),gap:20},2000,1000],['лист стоймя 1000 × 2000',{platesL:9,platesR:8,ears:3,handles:HS(3)},1000,2000]]){
  const q=`ORD(${JSON.stringify(o)},'left')`,f=run(q),r=run(`(g=>{let v;do{v=g.next();}while(!v.done);return v.value;})(rowsGen(orderItems(${q}),${W},${H},${f.gap},${f.margin}))`),its=r.sheets.flatMap(s=>s.items),n=run(`orderItems(${q}).length`),hid=new Set(run(`orderItems(${q}).filter(i=>i.kind==='handle').map(i=>i.id)`));
  ok(layoutOK({W,H,sheets:r.sheets.map(s=>({items:s.items.map(i=>({...i,holes:[]}))}))},{...f,sheet:'own',sw:W,sl:H})&&!r.too.length&&its.length===n&&new Set(its.map(i=>i.id)).size===n&&its.every(i=>!hid.has(i.id)||!i.tr.f),`ряды, ${t}: зазор, отступ, всё разложено, ручки не зеркальны (${r.sheets.length} л.)`);}
// «Занято», где побеждают ряды на одном листе: обрезок такого размера принимает тот же заказ, как бы sheetWH его ни положил
for(const [t,o] of [['10 комплектов, 1500 × 3000',{platesL:10,platesR:10,ears:30,handles:HS(10),sheet:'1500x3000'}],['40 / 20 / 60 / 40, 1250 × 2500',ser]])for(const p of ['left','bottom']){const q=placed(o,p,t);ok(q.r.sheets.length===1&&fitsBox(o,p,q.box),`${t}, «${p}»: обрезок ${q.box.join(' × ')} принимает тот же заказ`);}
ok(run("(()=>{const L=[{bb:[10,10,30,110],pts:[[10,10],[30,10],[30,110],[10,110]],tr:{f:false,c:1,s:0,x:10,y:10}}],D=layDown(L,10)[0];return D.bb.map(Math.round).join()+'|'+D.tr.c+','+D.tr.s;})()")==='10,10,110,30|0,1','layDown: полоса вдоль левого края встаёт вдоль нижнего, в левый нижний угол');
ok(run("packBetter({too:[],sheets:[1],box:[200,900]},{too:[],sheets:[1,2],box:[100,100]},'up')&&packBetter({too:[],sheets:[1],box:[140,900]},{too:[],sheets:[1],box:[150,100]},'up')&&packBetter({too:[],sheets:[1],box:[900,120]},{too:[],sheets:[1],box:[150,130]},'low')&&!packBetter({too:[],sheets:[1],box:[150,900]},{too:[],sheets:[1],box:[150,900]},'up')&&packBetter({too:[],sheets:[1],box:[150,800]},{too:[],sheets:[1],box:[150,900]},'up')"),'packBetter: меньше листов, потом у́же полоса, потом короче; равные — не лучше');

/* ---------- перебор на контурах (#262) ---------- */
{const T="searchSet(orderItems(ORD({},'left')),5,10)",key=r=>JSON.stringify(r.L.map(i=>[i.id,i.tr])),f=run(`(T=>{for(let no=1;no<400;no++){const r=searchProbe(T,no,160,1250);if(r&&r.h<1240)return {no,r};}})(${T})`);
  ok(f&&key(run(`searchProbe(${T},${f.no},160,${f.r.h})`))===key(f.r),'проба: на полосе по длине раскладки ложится так же');
  const trs=p=>JSON.stringify(run(`runOrder(ORD({},'${p}'))`).sheets.map(s=>s.items.map(i=>i.tr)));ok(trs('left')===trs('left'),'два расчёта подряд — одна раскладка');
  const two2={platesL:2,platesR:2,ears:6,handles:HS(2)};
  for(const sheet of ['1500x3000','1250x2500','1000x2000'])for(const [t,o] of [['комплект',{}],['2 ручки, пара, 3 уха, 2 распорки',two],['2 комплекта',two2]]){const q={...o,sheet},L=placed(q,'left',t+', '+sheet),B=placed(q,'bottom',t+', '+sheet);
    ok(L.box[0]<=Math.ceil(before(q).w)&&fitsBox(q,'left',L.box),`${t}, ${sheet}: вверх ${L.box[0]} не шире запасной, обрезок принимает`);
    ok(B.box[1]<=220&&fitsBox(q,'bottom',B.box),`${t}, ${sheet}: вдоль низа ${B.box[1]} ≤ 220 (запасная 613), обрезок принимает`);}
  run('LIMIT.ms=0');const z=placed({},'left','время вышло сразу');ok(z.box[0]<=Math.ceil(before({}).w),'время вышло — лучшее из найденного');run('LIMIT.ms=55000');}

/* ---------- DXF ---------- */
const cutCount=d=>{const e=d.split('ENTITIES')[1];return {poly:(e.match(/POLYLINE\r\n8\r\nCUT/g)||[]).length,circ:(e.match(/CIRCLE\r\n8\r\nCUT/g)||[]).length,sheet:(e.match(/POLYLINE\r\n8\r\nSHEET/g)||[]).length};};
{const d=run('D0=orderDxf(R0,FULL)');
  ok(d.startsWith('0\r\nSECTION'),'DXF: начинается с 0 / SECTION');
  ok(/\r\n2\r\nSHEET\r\n/.test(d)&&/\r\n2\r\nCUT\r\n/.test(d)&&/\r\n2\r\nENGRAVE\r\n/.test(d),'DXF: слои SHEET, CUT и ENGRAVE объявлены');
  ok(!/\r\n0\r\nTEXT\r\n/.test(d)&&!/MARK/.test(d),'DXF: подписей деталей нет (ни TEXT, ни слоя MARK)');
  ok((d.split('ENTITIES')[1].match(/LINE\r\n8\r\nENGRAVE/g)||[]).length===run("handlePart('A',1,60).engr.length"),'DXF: гравировка ручки — LINE на слое ENGRAVE');
  ok(!/NaN|undefined|Infinity/.test(d),'DXF: без NaN');
  const n=cutCount(d),want=8+6+cutsN('L')+cutsN('R');
  ok(n.poly===want&&n.circ===17&&n.sheet===1,`DXF: контуров CUT = 8 деталей + 6 пазов + прорези лого (${n.poly}), CIRCLE = отверстиям (${n.circ}), лист 1`);
  ok(d.trim().endsWith('EOF'),'DXF: кончается EOF');
  ok(run("dxfName({t:5,place:'left'},new Date(2026,10,25))")==='drovokol-5mm-2026-11-25.dxf','DXF: имя drovokol-5mm-<дата>.dxf');}
for(const [logo,side] of [['none','both'],['text','L'],['icon','R']]){
  const n=cutCount(run(`(o=>orderDxf(runOrder(o),o))({...FULL,logo:'${logo}',side:'${side}'})`)),extra=(side==='both'?['L','R']:[side]).reduce((a,s)=>a+cutsN(s,logo),0);
  ok(n.poly===14+extra,`DXF: лого ${logo} / ${side} — контуров CUT ${n.poly} = 14 + ${extra} прорезей`);}

/* ---------- прорези насквозь: раскладка, цифры, DXF, картинка листа ---------- */
{const res=run("(f=>{orderParts=()=>[{part:platePart('R','all'),n:1,flip:true}];try{return RL=runOrder(FULL);}finally{orderParts=f;}})(orderParts)"),p=run("platePart('R','all')"),n=p.cuts.length,it=res.sheets[0].items[0];
  const d=run('orderDxf(RL,FULL)'),ents=d.split('ENTITIES')[1];
  ok((ents.match(/POLYLINE\r\n8\r\nCUT/g)||[]).length===1+n&&(ents.match(/CIRCLE\r\n8\r\nCUT/g)||[]).length===1&&res.stats.pierces===2+n,`DXF: пластина с лого — POLYLINE на CUT = 1 + ${n} прорезей, CIRCLE = 1, врезок ${2+n}`);
  ok(it.cuts.length===n&&it.cuts.every(q=>c.inPoly(q[0],it.pts)&&q.every(z=>c.inPoly(z,it.pts))),'раскладка: прорези едут вместе с пластиной, внутри контура на листе');
  ok(near(res.stats.cutLen,run("partCut(platePart('R','none'))")+p.cuts.reduce((a,q)=>a+run(`perim(${JSON.stringify(q)})`),0),1e-6)&&run("partArea(platePart('R','all'))")<run("partArea(platePart('R','none'))"),'цифры: длина реза и масса учитывают прорези');
  ok((run('sheetSVG(RL.sheets[0],RL.W,RL.H)').match(/<polygon[^>]*class="hole"/g)||[]).length===n&&(run("partSVG(platePart('L','all'))").match(/<polygon[^>]*class="hole"/g)||[]).length===n,'картинки: прорези на листе и на детали');
  ok(!/NaN|undefined|Infinity/.test(d),'DXF с прорезями: без NaN');}
{const s=run("partSVG(earPart())");ok((s.match(/<polygon[^>]*class="hole"/g)||[]).length===2&&near(run('partArea(earPart())'),Math.abs(run('areaS(earPart().pts)'))-Math.PI*(2*25+2*9)-2*5.4*24.4,1e-6),'ухо: пазы на картинке и вычтены из площади');}

/* ---------- ухо к стене ---------- */
{const e=run('earPart()'),[x0,y0,x1,y1]=bbox(e.pts);
  ok(near(x1-x0,120,1e-9)&&near(y1-y0,40,1e-9),`ухо: габарит 120 × 40 (${x1-x0} × ${y1-y0})`);
  const arcL=e.pts.filter(q=>q[0]<20-1e-6),arcR=e.pts.filter(q=>q[0]>100+1e-6);
  ok(arcL.length>=30&&arcR.length>=30&&arcL.every(q=>near(Math.hypot(q[0]-20,q[1]-20),20,1e-9))&&arcR.every(q=>near(Math.hypot(q[0]-100,q[1]-20),20,1e-9)),'ухо: концы — полукруги R20');
  ok(simple(e.pts)&&run('areaS(earPart().pts)')>0&&holesIn(e,3),'ухо: контур замкнут, без самопересечений, отверстия внутри ≥ 3 мм (плоское, без гиба — одна деталь)');
  const o=run("OE={...FULL,ears:20,logo:'none'}"),res=run('RE=runOrder(OE)');
  ok(res.stats.byKind['У']===20&&!res.too.length&&layoutOK(res,o),`раскладка с 20 ушами: все на листах (${res.sheets.length} л.), не внахлёст, не за краем`);
  const d=run('orderDxf(RE,OE)'),ents=d.split('ENTITIES')[1];
  ok((ents.match(/POLYLINE\r\n8\r\nCUT/g)||[]).length===25+40&&(ents.match(/CIRCLE\r\n8\r\nCUT/g)||[]).length===5+80&&res.stats.pierces===10+20*7,'DXF с ушами: контуров 65 (25 деталей + 40 пазов), отверстий 85, врезок 151');}

/* ---------- «Что купить» ---------- */
{const buy=d=>run(`buyList({...FULL,${d}})`),row=L=>L.map(r=>r.name+' | '+r.size+' | '+r.n);
  const L=run('buyList(FULL)'),want=['Болт M12 — ось ручки | M12 × 40 | 1','Гайка M12 самоконтрящаяся | M12 | 1','Шайба M12 наружная | M12 | 2',
    'Шайба M12 тонкая — между ножом и пластинами | до 1,5 мм | 2','Труба рукояти Ø28 × 2 | 200 мм | 1','Болт M6 с гайкой или заклёпка | M6 / Ø6 | 3',
    'Анкер M8 — ухо к стене | под Ø10 | 6','Саморез — ухо к стене | до 5,5 мм, под Ø6 | 6'];
  ok(JSON.stringify(row(L))===JSON.stringify(want),'«Что купить» полного комплекта — по таблице спеки, накладок нет: '+row(L).join('; '));
  const M=(d)=>buy(d).find(r=>/Болт M12/.test(r.name)).size;
  ok([3,4,5,6].map(t=>M('t:'+t)).join()==='M12 × 30,M12 × 35,M12 × 40,M12 × 40'&&M('t:5,play:6')==='M12 × 40','«Что купить»: болт M12 = 3 × металл + ход + 18, вверх до 5 мм');
  const w=p=>buy('play:'+p).find(r=>/тонкая/.test(r.name)).size;
  ok(w(3)==='до 1,5 мм'&&w(2)==='до 1 мм','«Что купить»: тонкая шайба не толще половины хода');
  const S=buy("handles:[{type:'A',prof:1,len:60,form:'s',n:2}]");
  ok(S.filter(r=>/Накладка/.test(r.name)).reduce((a,r)=>a+r.n,0)===4&&!S.some(r=>/Труба/.test(r.name))&&S.find(r=>/M6/.test(r.name)).n===6,'«Что купить»: без сужения × 2 — накладок 4, трубы нет, M6 × 6');
  const B=buy("ears:3,handles:[{type:'A',prof:3,len:70,n:2},{type:'B',prof:4,len:70,n:1},{type:'B',prof:1,len:80,n:1},{type:'A',prof:1,len:60,form:'s',n:1}]"),g=re=>B.filter(r=>re.test(r.name));
  ok(g(/Труба/).map(r=>r.size+'×'+r.n).join()==='320 мм×2,330 мм×1,400 мм×1'&&g(/Накладка/).map(r=>r.size+'×'+r.n).join()==='200 мм×2','«Что купить»: трубы по длинам хвостовиков только с сужением, накладки — только без');
  ok(g(/Болт M12/)[0].n===5&&g(/Гайка/)[0].n===5&&g(/наружная/)[0].n===10&&g(/тонкая/)[0].n===10&&g(/M6/)[0].n===15,'«Что купить»: крепёж ручек по числу ручек');
  ok(![L,S,B].some(P=>P.some(r=>/M10/.test(r.name+r.size))),'«Что купить»: M10 нет');
  {const D=run('buyList(ORDER_DEFAULT)').map(r=>r.name+' | '+r.size+' | '+r.n);ok(D.length===8&&D.includes('Накладка на ручку | 200 мм | 2')&&!D.some(r=>/Труба/.test(r)),'«Что купить» для заказа по умолчанию: накладки × 2, трубы нет, 8 строк');}
  ok(buy(NONE).length===0,'«Что купить»: пустой заказ — пусто');
  ok(!/Труба|Болт|Анкер/.test(run('orderDxf(R0,FULL)')),'DXF: покупного нет');}

/* ---------- чертежи (#254) ---------- */
{const T=h=>[...String(h).matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m=>m[1]);
  const has=(e,L,t)=>{let h='';try{h=run(e);}catch(x){ok(false,t+': '+x.message);return;}const miss=L.filter(v=>!T(h).some(s=>s===v||(/[а-яё]{4}/.test(v)&&s.includes(v))));ok(!miss.length&&!/NaN|undefined/.test(h),t+(miss.length?' — нет: '+miss.join(', '):''));};
  const O='FULL',o=d=>`{...FULL,${d}}`;
  has(`drawPlate(${O})`,['3 шипа 4 × 24','420','100','79','21','Ø13','R21','R10','R40','62','65','68','71','74','70'],'чертёж пластины: все размеры');
  has(`drawPlate(${o('t:6')})`,['3 шипа 5 × 24'],'чертёж пластины: шип по металлу');
  has(`drawEar(${O})`,['120','40','80','44','18','2 отв. Ø10','2 отв. Ø6','2 паза 5,4 × 24,4','13'],'чертёж уха');
  has(`drawEar(${o('play:2')})`,['12'],'чертёж уха: пазы по ходу ножа');
  has(`drawStrut(${O})`,['148','8'],'чертёж распорки');has(`drawStrut(${o('play:2')})`,['148','7'],'чертёж распорки: ширина по ходу ножа');
  has(`drawFront(${O})`,['распорка','18','150','420'],'вид спереди');has(`drawFront(${o('t:6')})`,['21'],'вид спереди: металл 6');
  has(`drawTop(${O})`,['распорка','8','нож, 5'],'вид сверху');
  {const z=o('struts:0'),F=run(`drawFront(${z})`),Tp=run(`drawTop(${z})`);ok(!T(F).some(s=>/распорк/.test(s))&&!T(Tp).some(s=>/распорк/.test(s))&&!/class="r"/.test(F)&&!/class="r"/.test(Tp)&&/class="r"/.test(run(`drawFront(${O})`))&&/class="r"/.test(run(`drawTop(${O})`)),'виды спереди и сверху: распорок 0 — ни подписи, ни зелёных деталей; больше 0 — как было');}
  has(`drawTop(${o('t:4,play:2')})`,['4','6','нож, 4'],'вид сверху: металл 4, ход 2');
  has("drawHandle('A',3,80,'t')",['170°','420','22','340','2 отв. Ø6,5','Ø13'],'чертёж ручки с сужением');
  has("drawHandle('A',3,80,'s')",['170°','40'],'чертёж ручки без сужения');ok(!T(run("drawHandle('A',3,80,'s')")).includes('22'),'ручка без сужения: размера 22 нет');
  has("drawHandle('B',1,60,'t')",['160°','200','22'],'чертёж ручки B');
  ok(run(`drawLogo(${o("logo:'none'")})`)==='','без лого — вида лого нет');
  const r=run(`drawLogo(${o("side:'R'")})`),l=run(`drawLogo(${o("side:'L'")})`),two=run(`drawLogo(${O})`),n=h=>(h.match(/<svg/g)||[]).length;
  ok(n(r)===1&&/Правая/.test(r)&&!/Левая/.test(r)&&n(l)===1&&/Левая/.test(l)&&n(two)===2,'лого: по стороне заказа, «на всех» — обе пластины');
  has(`drawLogo(${O})`,['прорезь 2','420'],'лого: размеры прорезей');
  has(`drawLogo(${o("logo:'icon'")})`,['прорезь 2'],'лого: только значок');ok(T(run(`drawLogo(${o("logo:'icon'")})`)).filter(s=>s.includes('прорезь')).length===2&&!T(run(`drawLogo(${O})`)).includes('прорезь 1,5'),'лого «только значок»: по одному ряду на сторону, букв нет; прорези 1,5 нигде нет');
  ok(run("logoRows(logoCuts('L','text')).length===2&&logoRows(logoCuts('L','icon')).length===1"),'лого: два слова и значок, а не каждая буква отдельно');
  ok(run("firstHandle({handles:[{type:'B',prof:2,len:70,form:'t',n:0},{type:'A',prof:3,len:80,form:'s',n:1}]}).prof")===3&&run("firstHandle({handles:[]}).prof")===1,'ручка по умолчанию — первая, что есть в заказе (не с нулём штук), иначе A1-60');
  const H=run('handleTable()');ok(run('HANDLE_LENS.every(l=>[1,2,3,4,5].every(p=>handleTable().includes(\'<td>\'+tangLen(p,l)+\'</td>\')))')&&/170°/.test(H),'таблица профилей: угол, переход, хвостовики');}

/* ---------- варианты сборки (#255) ---------- */
{const DIR=__dirname+'/..';let J=[];try{J=run('JOINTS');}catch(x){}
  ok(J.map(j=>j.id).join('')==='DABC'&&J.every(j=>!/режем/.test(j.title)),'варианты: Г первый, подписи «этот режем» нет ни у одного');
  ok(J.length===4&&J.every(j=>j.note&&j.shots.length===8&&j.shots.every((s,i)=>s.title&&fs.existsSync(path.join(DIR,'img/joint',j.id+i+'.png')))),'у каждого варианта 8 рисунков с подписями');
  const src=fs.existsSync(P+'joint.js')?fs.readFileSync(P+'joint.js','utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm,''):'';ok(src&&!/\bORDER\b/.test(src),'варианты: заказ не читают и не пишут');
  {const C=run("logoCuts('R','all')"),J=run('JINS');ok(J.every(([a,b])=>C.every(c=>{const ys=c.map(q=>q[1]);return Math.max(...ys)<=a||Math.min(...ys)>=b;})),'варианты: по высоте вставки не на лого');}
  // пластина в 3D: u — от стены (ухо 0…5, пластина от 5), шип уходит в паз до u = 1; контуры — те же, что в DXF
  for(const s of ['L','R']){let p=null;try{p=run(`jointPlate('${s}')`);}catch(x){}
    const u=P=>P.map(q=>q[0]);
    ok(p&&Math.min(...u(p.pts))===5&&p.tenons.length===3&&p.tenons.every(t=>Math.min(...u(t))===1&&Math.max(...u(t))===5),'3D '+s+': пластина от уха, 3 шипа до 1 мм от стены');
    ok(p&&p.cuts.length===run(`logoCuts('${s}','all').length`)&&p.cuts.every(C=>Math.min(...u(C))>=5+15.25-.011&&Math.max(...u(C))<=5+54.75+.011),'3D '+s+': прорези лого — все, на своих местах от стены');}}


/* ---------- подсказки «?» (#258) ---------- */
{const keys=Object.keys(run('TIPS')),html=fs.readFileSync(__dirname+'/../index.html','utf8'),btn=[...html.matchAll(/class="qm" data-tip="(\w+)"/g)].map(m=>m[1]);
  ok(keys.length===14&&keys.every(k=>run(`TIPS.${k}.text.length>20&&TIPS.${k}.name.length>2`)),'подсказки: у 14 полей есть название и текст');
  ok(keys.every(k=>btn.includes(k))&&btn.every(k=>keys.includes(k))&&btn.filter(k=>k==='handles').length===1,'подсказки: кнопки «?» в index.html — по одной на запись, у ручек одна');
  const orders=['ORDER_DEFAULT',"{...ORDER_DEFAULT,t:3,play:1,margin:0,sheet:'1500x6000',logo:'none',side:'L'}","{...ORDER_DEFAULT,t:6,play:6,gap:30,margin:80,sheet:'own',sw:300,sl:200,logo:'icon',handles:[{type:'B',prof:5,len:80,form:'t',n:2}]}","{...ORDER_DEFAULT,handles:[],ears:0}"];
  let good=true,bad2='';for(const k of keys)for(const o of orders){let f='';try{f=run(`tipFig('${k}',${o})`);}catch(x){f='ERR '+x.message;}
    if(!/^<svg[^>]+viewBox="0 0 [\d.]+ [\d.]+"/.test(f)||/NaN|undefined|Infinity/.test(f)||!/<polygon/.test(f)){good=false;bad2+=k+' ';}}
  ok(good,'подсказки: рисунок каждой есть, без NaN, из деталей'+(bad2?' — плохие: '+bad2:''));
  const g=t=>+run(`earMark({...ORDER_DEFAULT,play:${t}}).match(/data-gap="([\\d.]+)"/)[1]`);
  ok(g(3)===13&&g(4)===14,'подсказки: ход ножа 3 → 4 — паз-паз 13 → 14 мм, разошлись на 1');
  ok(/slot/.test(run('earMark(ORDER_DEFAULT)'))&&(run('earMark(ORDER_DEFAULT).match(/class="hole slot"/g)').length===2)&&/ear hl/.test(run('earMark(ORDER_DEFAULT,true)'))&&!/ear hl/.test(run('earMark(ORDER_DEFAULT)')),'подсказки: в ухе два паза, подсветка включается флагом');
  // «Размещение»: четыре листа, у каждого полоса у своего края
  const f=run("tipFig('placement',ORDER_DEFAULT)"),box=k=>[...f.matchAll(new RegExp('<polygon points="([^"]+)" class="'+k+'"','g'))].map(m=>bbox(m[1].split(' ').map(z=>z.split(',').map(Number)))),S=box('sheetbox'),B=box('hl'),side=S.map((q,i)=>B[i]&&q.map((v,a)=>near(v,B[i][a],.2)));
  ok(S.length===4&&B.length===4&&JSON.stringify(side.map(q=>q[0]+','+q[1]+','+q[2]+','+q[3]))===JSON.stringify(['true,false,false,true','false,true,true,false','true,false,false,true','false,true,true,false'])&&B[0][3]-B[0][1]>B[0][2]-B[0][0]&&B[2][3]-B[2][1]<S[2][3]-S[2][1],'подсказка «Размещение»: четыре схемы — полоса слева, справа, снизу, сверху');
  const src=fs.readFileSync(P+'tips.js','utf8');ok(!/\.png|\.jpg|\.svg['"]/.test(src.replace(/\/\*[\s\S]*?\*\//g,'')),'подсказки: файлов-картинок нет');}

console.log(bad?`\n${bad} FAIL`:'\nвсё ok');process.exit(bad?1:0);
