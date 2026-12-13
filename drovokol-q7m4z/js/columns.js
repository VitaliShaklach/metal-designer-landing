/* ---------- раскладка столбцами (#253, спека 2026-12-13-drovokol-v2-design.md, «Раскладка») ----------
   От левого края листа, столбец снизу доверху, потом следующий. Ручки первыми (участок с лезвием вдоль Y, только поворот),
   потом пластины парами зуб в зуб (переворачивать можно), затем уши, распорки и всё, что в столбцы не встало, — nestGen со start.
   Деталь кладётся на высоту курсора столбца и сдвигается влево до касания с зазором. Итог — того же вида, что у nestGen */
const bbOf=P=>[Math.min(...P.map(q=>q[0])),Math.min(...P.map(q=>q[1])),Math.max(...P.map(q=>q[0])),Math.max(...P.map(q=>q[1]))];
// контур P: зеркало по x (f), поворот (c, s), сдвиг так, что габарит начинается в (x0, y0) → {pts, tr, bb}; tr — для trPt
function orientAt(P,f,c,s,x0=0,y0=0){const Q=P.map(p=>{const x=f?-p[0]:p[0];return [c*x-s*p[1],s*x+c*p[1]];}),b=bbOf(Q),dx=x0-b[0],dy=y0-b[1],pts=Q.map(q=>[q[0]+dx,q[1]+dy]);
  return {pts,tr:{f,c,s,x:dx,y:dy},bb:[x0,y0,b[2]+dx,b[3]+dy]};}
// контур P не ближе gap ко всем деталям near (габариты сначала, точно — polyGap)
const gapFree=(P,gap,near)=>{const b=bbOf(P);return near.every(it=>it.bb[0]>=b[2]+gap||it.bb[2]<=b[0]-gap||it.bb[1]>=b[3]+gap||it.bb[3]<=b[1]-gap||polyGap(P,it.pts)>=gap);};
const shiftPts=(Q,x,y)=>Q.map(q=>[q[0]+x,q[1]+y]);
const COL_STEP=4;   // шаг сдвига влево, мм (тоньше самой узкой детали в столбцах — хвостовик 22); касание уточняется делением пополам до 0,05 мм
// самый левый x ≥ xMin, куда контур Q (габарит от 0, 0) встаёт на высоте y: движение влево от x0 (там заведомо свободно) до первого касания
function slideLeft(Q,y,x0,xMin,gap,near){const [,,w,h]=bbOf(Q),ok=x=>near.every(it=>!tooClose(Q,w,h,x,y,it,gap));let lo=x0;
  for(let x=x0-COL_STEP;lo>xMin;x-=COL_STEP){x=Math.max(x,xMin);if(!ok(x)){let a=x,b=lo;while(b-a>.05){const m=(a+b)/2;if(ok(m))b=m;else a=m;}return b;}lo=x;}
  return lo;}
// металл пластины по её контуру: шип длиной t − 1 выступает за ширину 100
const plateT=P=>{const b=bbOf(P);return Math.round((b[2]-b[0]-PLATE.W+TENON.weld)*10)/10;};
// самая плотная пара пластин при зазоре gap и металле t: перебор положений второй относительно первой (сдвиг по Y, влево до касания), меньше площадь габарита.
// {w, h, tr:[tr, tr]} — tr для правой пластины (platePart('R')), габарит пары от (0, 0); at — начало габарита каждой; o — [f, c] каждой
// Считается шагами (yield между сдвигами по Y), чтобы страница отвечала; platePair — то же без шагов
const PAIRS=new Map();
function platePair(gap,t=5){const g=platePairGen(gap,t);let v;do{v=g.next();}while(!v.done);return v.value;}
function* platePairGen(gap,t=5){const k=gap+'|'+t;if(PAIRS.has(k))return PAIRS.get(k);const P=platePart('R','none',t).pts;let best=null;
  const better=(p,q)=>!q||p.a<q.a-1e-6||Math.abs(p.a-q.a)<=1e-6&&p.h<q.h-1e-6;
  for(const [fa,ca] of [[false,-1],[true,1]])for(const [fb,cb] of [[false,1],[true,-1]]){const A=orientAt(P,fa,ca,0),B=orientAt(P,fb,cb,0),aw=A.bb[2],ah=A.bb[3],bw=B.bb[2],bh=B.bb[3];
    const try1=dy=>{const x=slideLeft(B.pts,dy,aw+gap,0,gap,[{pts:A.pts,bb:A.bb}]),w=Math.max(aw,x+bw),h=Math.max(ah,dy+bh)-Math.min(0,dy);return {x,dy,w,h,a:w*h};};
    let loc=null;for(let dy=-150;dy<=150;dy+=10){yield;const p=try1(dy);if(better(p,loc))loc=p;}
    for(let dy=loc.dy-9;dy<=loc.dy+9;dy++){yield;const p=try1(dy);if(better(p,loc))loc=p;}
    if(better(loc,best))best={...loc,fa,ca,fb,cb};}
  const y0=-Math.min(0,best.dy),A=orientAt(P,best.fa,best.ca,0,0,y0),B=orientAt(P,best.fb,best.cb,0,best.x,y0+best.dy);
  const r={w:best.w,h:best.h,tr:[A.tr,B.tr],at:[[0,y0],[best.x,y0+best.dy]],o:[[best.fa,best.ca],[best.fb,best.cb]]};PAIRS.set(k,r);return r;}
// порядок укладки, общий для столбцов и полосы (strip.js): ручки — длинные первыми; пластины — левая, правая, левая… — соседние складываются в пару
const handleQueue=items=>items.filter(i=>i.kind==='handle').sort((a,b)=>b.part.len-a.part.len||(a.no<b.no?-1:a.no>b.no?1:0));
function plateQueue(items){const P=items.filter(i=>i.kind==='plate'),L=P.filter(p=>p.side==='L'),R=P.filter(p=>p.side!=='L'),Q=[];while(L.length||R.length){if(L.length)Q.push(L.shift());if(R.length)Q.push(R.shift());}return Q;}
// [f, c] пластины o на месте i пары: у левой зеркало противоположно правой — контур тот же
const pairSide=(pair,o,i)=>[o.side==='L'?!pair.o[i][0]:pair.o[i][0],pair.o[i][1]];
// items: [{id, no, pts, flip, kind, side, part}] (от orderItems); yield {done, of}
function* columnsGen(items,W,H,gap,margin){const N=items.length,sheets=[],rest=[];let S=null,cy=margin,done=0;
  const lay=(o,f,c,s,x,y)=>{const q=orientAt(o.pts,f,c,s,x,y);return {id:o.id,no:o.no,flip:f,tr:q.tr,area:Math.abs(areaS(o.pts)),pts:q.pts,bb:q.bb};};
  // вариант постановки: G — контуры [{Q, dx, dy}] (каждый с габаритом от 0, 0, dx dy — его место в группе), w × h — габарит группы, place(x, y) — положить
  const xAt=(v,y)=>{if(y+v.h>H-margin+1e-9)return null;const near=S.items.filter(it=>it.bb[1]<y+v.h+gap&&it.bb[3]>y-gap),x0=Math.max(margin,...near.map(it=>it.bb[2]+gap));
    let x=margin;if(near.length){v.G.forEach(g=>{x=Math.max(x,slideLeft(g.Q,y+g.dy,x0+g.dx,margin+g.dx,gap,near)-g.dx);});if(!v.G.every(g=>gapFree(shiftPts(g.Q,x+g.dx,y+g.dy),gap,near)))x=x0;}
    return x+v.w<=W-margin+1e-9?x:null;};
  const fit=(vs,y)=>{let b=null;if(S)for(const v of vs){const x=xAt(v,y);if(x!=null&&(!b||x<b.x))b={v,x};}if(b){b.v.place(b.x,y);cy=y+b.v.h+gap;}return !!b;};
  // на курсор столбца; потом новым столбцом; потом на новый лист — пустой лист, на который не встало, убирается
  const here=vs=>fit(vs,cy);
  const later=vs=>{if(fit(vs,margin))return true;const keep=S;S={items:[]};sheets.push(S);if(fit(vs,margin))return true;sheets.pop();S=keep;return false;};
  const one=(o,f,c,s)=>{const q=orientAt(o.pts,f,c,s);return {G:[{Q:q.pts,dx:0,dy:0}],w:q.bb[2],h:q.bb[3],place:(x,y)=>S.items.push(lay(o,f,c,s,x,y))};};
  const handles=handleQueue(items),Q=plateQueue(items);
  for(const o of handles){yield {done,of:N};const vs=[one(o,false,0,1),one(o,false,0,-1)];if(here(vs)||later(vs))done++;else rest.push(o);}
  if(Q.length){const pg=platePairGen(gap,plateT(Q[0].pts));let pv;while(!(pv=pg.next()).done)yield {done,of:N};const pair=pv.value,fo=(o,i)=>pairSide(pair,o,i);
    const two=(a,b)=>{const [fa,ca]=fo(a,0),[fb,cb]=fo(b,1);return {G:[[a,fa,ca],[b,fb,cb]].map(([o,f,c],i)=>({Q:orientAt(o.pts,f,c,0).pts,dx:pair.at[i][0],dy:pair.at[i][1]})),w:pair.w,h:pair.h,
      place:(x,y)=>S.items.push(lay(a,fa,ca,0,x+pair.at[0][0],y+pair.at[0][1]),lay(b,fb,cb,0,x+pair.at[1][0],y+pair.at[1][1]))};};
    for(let i=0;i<Q.length;){yield {done,of:N};const a=Q[i],b=Q[i+1],P2=b&&[two(a,b)],P1=[one(a,...fo(a,0),0)];
      const k=b&&here(P2)?2:here(P1)?1:b&&later(P2)?2:later(P1)?1:0;
      if(k){done+=k;i+=k;}else{rest.push(a);i++;}}}
  items.forEach(o=>{if(o.kind!=='handle'&&o.kind!=='plate')rest.push(o);});
  const g=nestGen(rest,W,H,gap,margin,2.5,2,sheets);let v;while(!(v=g.next()).done)yield {done:done+v.value.done,of:N};
  return v.value;}
// раскладка заказа: столбцы; если листов больше нижней границы (площадь деталей / площадь листа без отступов), считается и прежний поиск nestGen —
// берётся он, только если листов меньше и не помещается не больше. Счётчик: столбцы — первая половина, прежний поиск — вторая.
// Нет ни ручек, ни пластин — столбцы и есть прежний поиск (nestGen без start, те же детали в том же порядке): второй раз не считаем, счётчик целиком
function* layoutGen(items,W,H,gap,margin){const N=items.length,solo=!items.some(i=>i.kind==='handle'||i.kind==='plate');let v,g=columnsGen(items,W,H,gap,margin);
  while(!(v=g.next()).done)yield {done:solo?v.value.done:Math.floor(v.value.done/2),of:N};const C=v.value;if(solo)return C;
  const lb=Math.ceil(items.reduce((a,o)=>a+Math.abs(areaS(o.pts)),0)/((W-2*margin)*(H-2*margin)));if(C.sheets.length<=lb)return C;
  g=nestGen(items,W,H,gap,margin);while(!(v=g.next()).done)yield {done:Math.floor((N+v.value.done)/2),of:N};const F=v.value;
  return F.sheets.length<C.sheets.length&&F.too.length<=C.too.length?F:C;}
