/* ---------- раскладка полосой: «вверх по левому краю» и «вдоль нижнего края» (#259, план 2026-12-14-drovokol-v2-1.md, шаги 3 и 4) ----------
   Детали начинают с левого нижнего угла и занимают самую узкую полосу, в которую все помещаются:
   'up' — полоса вдоль левого края, ищем самую узкую; внутри сначала ниже, потом левее;
   'right' — полоса вдоль нижнего края, ищем самую низкую; внутри сначала левее, потом ниже.
   Ось m — вдоль полосы (0 — X, 1 — Y), k = 1 − m — поперёк. Ручки и пластины стоят вдоль Y, ручки не зеркалятся.
   Место ищется по самим контурам, без сетки nestGen: у той вокруг детали до 10 мм запаса, и обрезок «в обрез» она бы не приняла.
   Укладка зависит только от размеров угла листа (end): в такой же угол те же детали лягут так же — на этом держится «Занято» */
// группа G [{Q, w, h, dx, dy, key}] в точке p не ближе gap к лежащим L
const groupOK=(G,p,gap,L)=>G.every(g=>L.every(it=>!tooClose(g.Q,g.w,g.h,p[0]+g.dx,p[1]+g.dy,it,gap)));
// сдвинуть группу по оси a к началу (не дальше min) до касания; в точке p она свободна
function slideAxis(G,p,a,min,gap,L){const at=v=>a?[p[0],v]:[v,p[1]],ok=v=>groupOK(G,at(v),gap,L);let lo=p[a];
  while(lo>min){const v=Math.max(min,lo-COL_STEP);if(!ok(v)){let x=v,y=lo;while(y-x>.002){const c=(x+y)/2;if(ok(c))y=c;else x=c;}return at(y);}lo=v;}
  return at(lo);}
const r3=x=>Math.ceil(x*1e3-1e-6)/1e3;   // координаты — вверх до тысячной: одинаковые места дают одинаковые ответы sepOf, зазор от округления не убывает
// самое близкое место контура g над лежащим it по оси a: сдвиг начала габарита g от начала габарита it, при котором и дальше которого они не ближе gap.
// d — сдвиг по другой оси, до тысячной. Одинаковых пар деталей много — ответы копятся в S (Map). Вбок спрашиваем с запасом на 2 мкм больше, чем вдоль:
// иначе место вплотную сбоку округлением то занято, то свободно
const SEP_STEP=12;   // шаг поиска касания, мм: крупные детали шире
function sepOf(S,g,it,a,d,gap){const q=it.bb,c=1-a;if(d>=q[c+2]-q[c]+gap||d<=-(a?g.w:g.h)-gap)return -Infinity;   // поперёк не пересекаются
  const id=g.key+it.key+a;let M=S.get(id);if(!M)S.set(id,M=new Map());const k=Math.round(d*1e3);if(M.has(k))return M.get(k);
  const o=it.bb,size=[g.w,g.h],z=k/1e3,at=v=>a?tooClose(g.Q,g.w,g.h,o[0]+z,o[1]+v,it,gap):tooClose(g.Q,g.w,g.h,o[0]+v,o[1]+z,it,gap);
  let lo=o[a+2]-o[a]+gap,r=-Infinity;while(lo>-size[a]-gap){const v=lo-SEP_STEP;if(at(v)){let x=v,y=lo;while(y-x>.001){const c=(x+y)/2;if(at(c))x=c;else y=c;}r=y;break;}lo=v;}
  M.set(k,r);return r;}
// крупные детали в порядке укладки: [{variants:[{G, size:[w, h], lay(x, y)}]}]; пластины — парами, нечётная — одна
function* stripBlocks(items,gap){const out=[],Q=plateQueue(items),
    lay=(o,f,c,s,x,y,key)=>{const q=orientAt(o.pts,f,c,s,x,y);return {id:o.id,no:o.no,flip:f,tr:q.tr,area:Math.abs(areaS(o.pts)),pts:q.pts,bb:q.bb,key};},
    part=(o,f,c,s,key,dx=0,dy=0)=>{const q=orientAt(o.pts,f,c,s);return {Q:q.pts,w:q.bb[2],h:q.bb[3],dx,dy,key};},
    one=(o,f,c,s,key)=>{const g=part(o,f,c,s,key);return {G:[g],size:[g.w,g.h],lay:(x,y)=>[lay(o,f,c,s,x,y,key)]};};
  handleQueue(items).forEach(o=>out.push({variants:[one(o,false,0,1,o.no+'^'),one(o,false,0,-1,o.no+'v')]}));
  if(Q.length){const pair=yield* platePairGen(gap,plateT(Q[0].pts)),fo=(o,i)=>[...pairSide(pair,o,i),0,'plate'+i];
    for(let i=0;i<Q.length;i+=2){const T=Q.slice(i,i+2);
      if(T.length<2)out.push({variants:[0,1].map(j=>one(T[0],...fo(T[0],j)))});
      else out.push({variants:[{G:T.map((o,j)=>part(o,...fo(o,j),...pair.at[j])),size:[pair.w,pair.h],lay:(x,y)=>T.map((o,j)=>{const [f,c,s,key]=fo(o,j);return lay(o,f,c,s,x+pair.at[j][0],y+pair.at[j][1],key);})}]});}}
  return out;}
/* мелочь (уши, распорки) — в пустоты: положения — вдоль осей и вдоль изгибов ручек заказа; обход по клеткам MINI_CELL от начала полосы, потом прижатие.
   in — точки внутри детали (не мельче MINI_IN от кромки): попала хоть одна в занятую клетку — место точно занято, контуры можно не сверять */
const MINI_CELL=2.5,MINI_IN=1.8;
function miniShapes(small,handles){const angs=[...new Set([0,90,...handles.map(i=>90+(i.part.type==='A'?1:-1)*(180-HANDLE_PROFILES[i.part.prof].angle))])],M=new Map();
  small.forEach(o=>{if(M.has(o.no))return;const b=bbOf(o.pts),d=polyDist(o.pts),ln=(a,z)=>{const n=Math.ceil((z-a-2*MINI_IN)/7);return Array.from({length:n+1},(_,i)=>a+MINI_IN+(z-a-2*MINI_IN)*i/Math.max(1,n));},I=[];
    for(const x of ln(b[0],b[2]))for(const y of ln(b[1],b[3]))if(inPoly([x,y],o.pts)&&d([x,y])>=MINI_IN-1e-6)I.push([x,y]);
    M.set(o.no,angs.map(g=>{const c=Math.cos(deg(g)),s=Math.sin(deg(g)),q=orientAt(o.pts,false,c,s);return {c,s,G:[{Q:q.pts,w:q.bb[2],h:q.bb[3],dx:0,dy:0}],size:[q.bb[2],q.bb[3]],in:I.map(p=>trPt(q.tr,p))};}));});
  return M;}
// занять клетки под деталью it, раздутой на r: r√2 ≤ gap, поэтому лишнего не занимаем
function markCells(C,it,r){const P=it.pts,b=it.bb,cell=MINI_CELL,y0=Math.max(0,Math.floor((b[1]-r)/cell)),y1=Math.min(C.h-1,Math.ceil((b[3]+r)/cell));
  for(let Y=y0;Y<=y1;Y++){const yc=(Y+.5)*cell;for(const y of [yc-r,yc,yc+r]){const xs=[];P.forEach((a,i)=>{const q=P[(i+1)%P.length];if((a[1]>y)!==(q[1]>y))xs.push(a[0]+(y-a[1])*(q[0]-a[0])/(q[1]-a[1]));});xs.sort((p,q)=>p-q);
    for(let i=0;i+1<xs.length;i+=2)C.a.fill(1,Y*C.w+Math.max(0,Math.ceil((xs[i]-r)/cell-.5)),Y*C.w+Math.max(0,Math.min(C.w-1,Math.floor((xs[i+1]+r)/cell-.5))+1));}}}
// уложить всё в угол листа до end = [x, y] (уже без отступа); не помещается — null, иначе [детали]
function* stripFill(T,end,gap,margin,place){const m=place==='up'?1:0,k=1-m,e=1e-6,S=[];
  for(const b of T.blocks){yield;let best=null;const rows=[...new Set([margin,...S.map(i=>r3(i.bb[m+2]+gap))])].sort((p,q)=>p-q);
    for(const v of b.variants){const z=end[k]-v.size[k];if(z<margin-e)continue;const at=new Set([margin,z]);
      // места поперёк полосы: у краёв, по кромкам лежащих и вплотную к ним на той же высоте
      S.forEach(i=>{at.add(r3(i.bb[k]));at.add(r3(i.bb[k+2]+gap));v.G.forEach(g=>{const q=sepOf(T.sepK,g,i,k,[g.dx,g.dy][m],gap+.003);if(q>-Infinity)at.add(r3(i.bb[k]+q-[g.dx,g.dy][k]));});});
      for(const x of at){if(x<margin-e||x>z+e)continue;let y=margin;
        for(const i of S)for(const g of v.G){const D=[g.dx,g.dy],q=sepOf(T.sepM,g,i,m,x+D[k]-i.bb[k],gap+.001);if(q>-Infinity)y=Math.max(y,i.bb[m]+q-D[m]);}
        // сверху место закрыто чужим углом, но на высоте ряда деталь встаёт — берём ряд
        y=r3(y);for(const t of rows){if(t>=y-STRIP_TIE||best&&t>=best.y+STRIP_TIE)break;if(groupOK(v.G,m?[x,t]:[t,x],gap,S)){y=t;break;}}
        if(y+v.size[m]>end[m]+e)continue;if(!best||y<best.y-STRIP_TIE||y<best.y+STRIP_TIE&&x<best.x-.1)best={v,x,y};   // почти та же высота — берём левее: ряды остаются ровными
     }}
    if(!best)return null;let q=m?[best.x,best.y]:[best.y,best.x];
    // sepOf идёт шагами и может проскочить касание углом — тогда отходим, пока не станет свободно
    while(!groupOK(best.v.G,q,gap,S)){q[m]+=.5;if(q[m]+best.v.size[m]>end[m]+e)return null;}
    for(const a of [k,m])q=slideAxis(best.v.G,q,a,margin,gap,S).map((x,j)=>Math.min(q[j],r3(x)));S.push(...best.v.lay(q[0],q[1]));}
  if(!T.small.length)return S;
  const cell=MINI_CELL,C={w:Math.ceil(end[0]/cell)+1,h:Math.ceil(end[1]/cell)+1},r=gap*.7,st=new Map();C.a=new Uint8Array(C.w*C.h);S.forEach(i=>markCells(C,i,r));
  const free=(v,x,y)=>{const I=v.in;for(let i=0;i<I.length;i++){const q=I[i];if(C.a[Math.floor((y+q[1])/cell)*C.w+Math.floor((x+q[0])/cell)])return false;}return groupOK(v.G,[x,y],gap,S);};
  // место i по оси a: через клетку от отступа, последнее — вплотную к дальнему краю
  const pos=(v,a,i)=>Math.min(margin+i*cell,end[a]-v.size[a]),cnt1=(v,a)=>end[a]-v.size[a]<margin-e?0:Math.ceil((end[a]-v.size[a]-margin-e)/cell)+1;
  for(const o of T.small){yield;let best=null;
    // st — с какого места продолжать: что было занято для этого положения раньше, свободным не станет
    for(const v of T.mini.get(o.no)){const M=cnt1(v,m),K=cnt1(v,k);let [i,j]=st.get(v)||[0,0],f=null;
      for(;i<M&&!f;i++,j=0){if(best&&pos(v,m,i)>best.p[m]+e)break;const z=pos(v,m,i);for(;j<K;j++){const x=pos(v,k,j);if(m?free(v,x,z):free(v,z,x)){f=m?[x,z]:[z,x];break;}}if(f)break;}
      st.set(v,[i,j]);if(f&&(!best||f[m]<best.p[m]-e||f[k]<best.p[k]-e))best={v,p:f};}
    if(!best)return null;let q=best.p;for(const a of [m,k,m])q=slideAxis(best.v.G,q,a,margin,gap,S);
    const t=orientAt(o.pts,false,best.v.c,best.v.s,q[0],q[1]),it={id:o.id,no:o.no,flip:false,tr:t.tr,area:Math.abs(areaS(o.pts)),pts:t.pts,bb:t.bb};S.push(it);markCells(C,it,r);}
  return S;}

// занятый угол листа вместе с отступом от края, вверх до целого мм: [по X, по Y]; меньше MIN_SHEET лист на странице не задать
const usedBox=(L,margin)=>[0,1].map(a=>Math.max(MIN_SHEET,Math.ceil(Math.max(...L.map(i=>i.bb[a+2]))+margin-1e-6)));
const STRIP_TIE=2;   // разница вдоль полосы, мм, которая места не решает
const STRIP_FEW=30,STRIP_TRIES=40;   // «мелкий» заказ, деталей; проб ширины подряд
/* самая узкая полоса для items в углу листа W × H; top — шире не ищем. Итог {L, box} или null.
   box — «Занято»: угол, в который эти детали ложатся той же укладкой, поэтому обрезок такого размера их примет */
function* stripGen(items,W,H,gap,margin,place,top=Infinity){const k=place==='up'?0:1,big=i=>i.kind==='handle'||i.kind==='plate',hs=items.filter(i=>i.kind==='handle'),
    small=items.filter(i=>!big(i)).sort((a,b)=>Math.abs(areaS(b.pts))-Math.abs(areaS(a.pts))),T={blocks:yield* stripBlocks(items.filter(big),gap),small,mini:miniShapes(small,hs),sepK:new Map(),sepM:new Map()};
  const full=[W,H]=[W,H].map(Math.floor),hi=Math.min(full[k],top),area=items.reduce((a,i)=>a+Math.abs(areaS(i.pts)),0),
    lo=Math.max(MIN_SHEET,2*margin+Math.max(0,...T.blocks.map(b=>Math.min(...b.variants.map(v=>v.size[k]))),...small.map(i=>{const b=bbOf(i.pts);return Math.min(b[2]-b[0],b[3]-b[1]);})),2*margin+area/Math.max(1,full[1-k]-2*margin));
  const fill=B=>stripFill(T,[B[0]-margin,B[1]-margin],gap,margin,place);
  // B — угол, в который всё легло (итог L); сжимаем его до габарита деталей. В сам габарит те же детали изредка не ложатся (другие места у дальнего края) —
  // тогда берём самый тесный угол между ними, в который ложатся: «Занято» не обещает меньше, чем обрезку нужно
  const tight=function*(lim){let B=[W,H],L;B[k]=lim;if(!(L=yield* fill(B)))return null;
    for(;;){const n=usedBox(L,margin).map((v,a)=>Math.min(v,B[a])),d=[B[0]-n[0],B[1]-n[1]],most=Math.ceil(Math.max(...d));if(!most)return {L,box:B};let q=yield* fill(n),at=n;
      if(!q){for(let a=1,b=most-1;a<=b;){const c=Math.floor((a+b)/2),t=n.map((v,i)=>Math.min(B[i],v+Math.ceil(d[i]*c/most))),g=yield* fill(t);if(g){q=g;at=t;b=c-1;}else a=c+1;}}
      if(!q)return {L,box:B};L=q;B=at;}};
  if(lo>hi+1e-6)return null;let R=yield* tight(hi);if(!R)return null;
  // самая узкая: делим пополам до 1 мм. У мелкого заказа ширины идут не по порядку (уже — влезло, шире — нет), а считается он быстро: его проходим подряд, не больше STRIP_TRIES проб
  for(let a=Math.ceil(lo),b=R.box[k]-1;a<=b;){const c=Math.floor((a+b)/2),q=yield* tight(c);if(q){R=q;b=R.box[k]-1;}else a=c+1;}
  if(items.length<=STRIP_FEW)for(let c=Math.ceil(lo),st=Math.max(1,Math.ceil((R.box[k]-c)/STRIP_TRIES));c<R.box[k];c+=st){const q=yield* tight(c);if(q){R=q;break;}}
  return R;}
/* раскладка заказа. Полные листы — layoutGen (столбцы или прежний поиск), выбранным способом перекладывается последний: листов не больше, чем было.
   Ручка или пластина не встаёт по короткой стороне листа, а по длинной встаёт (узкий обрезок) — лист ставится стоймя: W < H.
   yield {done, of}, done только растёт; итог — как у nestGen, с W, H и box («Занято» на последнем листе) */
function* placeGen(items,W,H,gap,margin,place='up',check=true){const N=items.length;let done=0;const tick=n=>({done:done=Math.max(done,n),of:N});
  const tall=Math.max(0,...items.filter(i=>i.kind==='handle'||i.kind==='plate').map(i=>{const b=bbOf(i.pts);return (i.kind==='handle'?b[2]-b[0]:b[3]-b[1])+2*margin;}).filter(v=>v<=W)),sides=tall>H?[[H,W],[W,H]]:[[W,H],[H,W]];
  const all=function*(g){let v;while(!(v=g.next()).done)yield tick(v.value?v.value.done:0);return v.value;};
  const sheet=(L,w,h)=>{const a=L.reduce((q,o)=>q+o.area,0);return {items:L,len:Math.max(...L.map(i=>i.bb[2])),used:a/(w*h)};};
  let [w,h]=sides[0];
  // столбцами на один лист не вышло, а по площади мог бы (обрезок в обрез) — пробуем полосой на весь лист: это быстрее прежнего поиска
  if(items.reduce((a,o)=>a+Math.abs(areaS(o.pts)),0)<(W-2*margin)*(H-2*margin)){const C=yield* all(columnsGen(items,w,h,gap,margin));
    if(C.too.length||C.sheets.length>1)for(const [a,b] of sides){const q=yield* all(stripGen(items,a,b,gap,margin,place));if(q)return {...C,W:a,H:b,sheets:[sheet(q.L,a,b)],too:[],box:q.box};}}
  let R=yield* all(layoutGen(items,w,h,gap,margin));
  // стоймя листов вышло больше, чем лёжа, — лист кладём, как раньше
  if(tall>H&&(R.too.length||R.sheets.length>1)){const q=yield* all(layoutGen(items,W,H,gap,margin));if(q.too.length<R.too.length||q.too.length===R.too.length&&q.sheets.length<R.sheets.length){R=q;[w,h]=[W,H];}}
  if(!R.sheets.length)return {...R,W:w,H:h,box:null};
  const end=R.sheets[R.sheets.length-1].items,ids=new Set(end.map(i=>i.id)),L=items.filter(i=>ids.has(i.id)),now=usedBox(end,margin);let q=yield* all(stripGen(L,w,h,gap,margin,place,place==='up'?now[0]:Infinity));
  if(q||!check)return {...R,W:w,H:h,sheets:q?[...R.sheets.slice(0,-1),sheet(q.L,w,h)]:R.sheets,box:q?q.box:now};
  // изредка столбцы или прежний поиск плотнее полосы — остаётся их лист. Обещать можно только тот обрезок, который проверен повтором:
  // сам габарит, габарит вместе с углом полосы, если она встаёт шире, и наконец весь лист
  const takes=function*(b){const t=yield* all(placeGen(L,Math.max(...b),Math.min(...b),gap,margin,place,false));return !t.too.length&&t.sheets.length===1;},all1=[w,h].map(Math.ceil);
  if(yield* takes(now))return {...R,W:w,H:h,box:now};
  q=yield* all(stripGen(L,w,h,gap,margin,place));const both=q&&now.map((v,a)=>Math.max(v,q.box[a]));
  return {...R,W:w,H:h,box:both&&(yield* takes(both))?both:all1};}
