/* ---------- раскладка «вниз, вверх и только потом вширь» (#307, спека 2026-12-28-drovokol-usil-raskladka-design.md) ----------
   Два способа рядом. Новый (layNew) — ручки узором (pattern.js) — считает в рабочей рамке края (corner.js). Нынешний (packGen) считает как считал.
   Раскладки обоих прижимаются к своему углу (press.js), лучшую выбирает layPick. «Занято» обещает только проверенное: заказ на одном листе
   кладётся тем же способом ещё раз, на обрезок такого размера */
// near — «почти та же полоса», мм; kinds — больше видов ручек стопками не складываем; bases — основ в проверку; wide — раздвижка пары ручек, мм; tries — проб мелочи рядами
const LAY={near:10,kinds:6,bases:40,wide:12,tries:300};
/* лучшая из C [{sheets, too, box: [полоса, высота], even}]: меньше не поместилось → меньше листов → из тех, что шире самой узкой не больше чем на LAY.near,
   ровные, если есть, → меньше ширина × высота → найденная раньше. Предел считается от самой узкой из всех: при сравнении парами ответ зависел бы от порядка */
function layPick(C){const least=(L,f)=>{const m=Math.min(...L.map(f));return L.filter(c=>f(c)===m);};let L=least(least(C,c=>c.too.length),c=>c.sheets.length);if(!L[0].box)return L[0];
  const w=Math.min(...L.map(c=>c.box[0]));L=L.filter(c=>c.box[0]<=w+LAY.near);const E=L.filter(c=>c.even);return least(E.length?E:L,c=>c.box[0]*c.box[1])[0];}
const layH=L=>L.reduce((m,i)=>Math.max(m,i.bb[3]),0);
/* новый способ на рабочем листе w × h: [{sheets: [[детали] …], too, box, even}] — до прижима, box — габарит последнего листа с отступом.
   Пока только заказы из одних ручек */
function* layNew(items,w,h,gap,margin){const hs=items.filter(i=>i.kind==='handle'),names=new Map(hs.map(o=>[o.no,o]));if(hs.length!==items.length||names.size>LAY.kinds)return [];
  const byId=new Map(items.map(i=>[i.id,i])),lone=new Set();for(const [n,o] of names){yield;if(!patternBlocks(o.pts,1,h,gap,margin).some(b=>b.len<=w-2*margin+1e-6))lone.add(n);}
  const too=hs.filter(o=>lone.has(o.no)).map(o=>({id:o.id,no:o.no})),sheets=[];let Q=hs.filter(o=>!lone.has(o.no));if(!Q.length)return [];
  for(;;){const R=yield* stacksGen(Q,w,h,gap,margin);if(!R.length)return [];
    if(!R[0].rest.length)return R.map(r=>{const S=[...sheets,r.L];return {sheets:S,too,box:usedBox(r.L,margin),even:S.every(L=>layEven(L,byId))};});
    sheets.push(R[0].L);Q=R[0].rest;}}
// раскладка кандидата c на листе W × H с выбранным краем: листы в координатах листа
function layOut(c,place,W,H){return c.sheets.map(L=>{const items=L.map(i=>cornerOut(i,place,W,H));return {items,len:rightOf(items),used:items.reduce((a,o)=>a+o.area,0)/(W*H)};});}
/* раскладка заказа: items — детали (orderItems), W — длинная сторона листа, H — короткая, place — край. yield {sheets, strip} — лучшее найденное;
   итог {sheets, too, W, H, box, now} в координатах листа, now {sheets, too, box} — числа нынешнего расчёта до прижима */
function* layGen(items,W,H,gap,margin,place,lim=LIMIT){const t0=Date.now(),{dir,half}=PLACE_OF[place],flat=b=>b&&(dir==='up'?b:[b[1],b[0]]),mine=cornerItems(items,place),byId=new Map(mine.map(i=>[i.id,i])),C=[];
  // по ходу — лучшее из найденного и того, что сообщает сам способ
  let top={sheets:0,strip:null};const note=(n,s)=>{if(n&&s!=null&&(!top.sheets||n<top.sheets||n===top.sheets&&s<top.strip))top={sheets:n,strip:s};},all=function*(g){let v;while(!(v=g.next()).done){if(v.value)note(v.value.sheets,v.value.strip);yield top;}return v.value;};
  const press=(L,w,h)=>all(pressGen(L,w,h,gap,margin,byId)),even=S=>S.every(L=>layEven(L,byId));
  // раскладки нового способа на листе a × b: из многих прижимаем самую узкую и те, что ближе всего к победе
  const fresh=function*(a,b){const [w,h]=cornerSheet(place,a,b),R=yield* all(layNew(mine,w,h,gap,margin));if(!R.length)return [];const m=Math.min(...R.map(r=>r.box[0])),area=r=>r.box[0]*r.box[1];
    const P=[...new Set([R.reduce((p,q)=>q.box[0]<p.box[0]?q:p),...R.filter(r=>r.box[0]<=m+LAY.near).sort((p,q)=>area(p)-area(q)).slice(0,3)])],out=[];
    for(const r of P){const S=[];for(const L of r.sheets)S.push(yield* press(L,w,h));const box=usedBox(S[S.length-1],margin),c={sheets:S,too:r.too,W:a,H:b,w,h,box,raw:r.box,even:even(S),fresh:true};note(S.length,box[0]);out.push(c);}
    return out;};
  C.push(...(yield* fresh(W,H)));
  // повёрнутый лист — только если на нём ложится больше деталей или листов меньше: полосы вдоль разных сторон листа не сравнить
  if(W!==H&&!C.some(c=>c.sheets.length===1&&!c.too.length)){const n=c=>c.too.length*1e4+c.sheets.length,m=Math.min(...C.map(n));C.push(...(yield* fresh(H,W)).filter(c=>n(c)<m));}
  // нынешний расчёт — в тех же координатах, что раньше, и с тем же пределом; его раскладка прижимается к своему углу
  const N=yield* all(packGen(items,W,H,gap,margin,dir,{...lim,ms:lim.ms-(Date.now()-t0)})),now={sheets:N.sheets.length,too:N.too.length,box:N.box};
  // «Занято» нынешнего — его собственное, уже проверенное; переложенная выше мелочь его поднимает
  if(N.sheets.length){const S=[],[w,h]=cornerSheet(place,N.W,N.H),b=flat(N.box);for(const s of N.sheets)S.push(yield* press(s.items.map(i=>cornerIn(half?turnItem(i,2,N.W,N.H):i,place,N.W,N.H)),w,h));
    const own=usedBox(S[S.length-1],margin);C.push({sheets:S,too:N.too,W:N.W,H:N.H,box:[Math.max(b[0],own[0]),Math.max(b[1],own[1])],even:even(S)});}
  if(!C.length)return {...N,now};
  // обрезок a × b (рамка края) принимает заказ новым способом, как бы его ни положил sheetWH
  const takes=function*(a,b){for(const [w,h] of [[a,b],[b,a]]){const R=yield* all(layNew(mine,w,h,gap,margin));if(R.some(r=>r.sheets.length===1&&!r.too.length))return true;}return false;};
  for(;;){const c=layPick(C);
    if(!c.fresh||c.sure||c.sheets.length>1||c.too.length)return {sheets:layOut(c,place,c.W,c.H),too:c.too,W:c.W,H:c.H,box:flat(c.box),now};
    // «Занято» — первый обрезок лестницы, который заказ принял; он больше прежнего — выбираем ещё раз
    const full=[c.w,c.h].map(v=>Math.floor(v+1e-6));c.sure=true;for(const b of [c.box,[c.box[0],full[1]],c.raw.map((v,i)=>Math.max(v,c.box[i])),full])if(b===full||(yield* takes(...b))){c.box=b;break;}}}
