/* ---------- раскладка «вниз, вверх и только потом вширь» (#307, спека 2026-12-28-drovokol-usil-raskladka-design.md) ----------
   Два способа рядом. Новый (layNew) — ручки узором (pattern.js), пары пластин столбцами, мелочь во всех дырках (press.js) и рядами (fill.js) — считает в рабочей рамке края (corner.js). Нынешний (packGen) считает как считал.
   Раскладки обоих прижимаются к своему углу (press.js), лучшую выбирает layPick. «Занято» обещает только проверенное: заказ на одном листе
   кладётся тем же способом ещё раз, на обрезок такого размера */
// near — «почти та же полоса», мм; kinds — больше видов ручек стопками не складываем; bases — основ в проверку; wide — раздвижка пары ручек, мм; few — основ, где остаток мелочи кладётся рядами; tries — проб мелочи рядами
const LAY={near:10,kinds:6,bases:40,wide:12,few:4,tries:600};
/* лучшая из C [{sheets, too, box: [полоса, высота], even}]: меньше не поместилось → меньше листов → из тех, что шире самой узкой не больше чем на LAY.near,
   ровные, если есть, → меньше ширина × высота → найденная раньше. Предел считается от самой узкой из всех: при сравнении парами ответ зависел бы от порядка */
function layPick(C){const least=(L,f)=>{const m=Math.min(...L.map(f));return L.filter(c=>f(c)===m);};let L=least(least(C,c=>c.too.length),c=>c.sheets.length);if(!L[0].box)return L[0];
  const w=Math.min(...L.map(c=>c.box[0]));L=L.filter(c=>c.box[0]<=w+LAY.near);const E=L.filter(c=>c.even);return least(E.length?E:L,c=>c.box[0]*c.box[1])[0];}
const layH=L=>L.reduce((m,i)=>Math.max(m,i.bb[3]),0);
const itemsArea=I=>I.reduce((a,o)=>a+Math.abs(areaS(o.pts)),0);
/* пары пластин столбцами за правым краем лежащего L, снизу вверх, каждая пара сдвигается влево до касания; в последнем столбце пара может быть одна,
   нечётная пластина — тоже одна. Итог {L, rest} — всё вместе и что не влезло */
function* plateColsGen(L,plates,w,h,gap,margin){const S=[...L],Q=plateQueue(plates);if(!Q.length)return {L:S,rest:[]};const pair=yield* platePairGen(gap,plateT(Q[0].pts)),x1=S.length?rightOf(S)+gap:margin;let y=margin,i=0;
  while(i<Q.length){yield;const T=Q.slice(i,i+2),G=T.map((o,k)=>{const [f,c]=pairSide(pair,o,k),q=orientAt(o.pts,f,c,0);return {o,f,c,Q:q.pts,w:q.bb[2],h:q.bb[3],dx:T.length>1?pair.at[k][0]:0,dy:T.length>1?pair.at[k][1]:0};}),gw=T.length>1?pair.w:G[0].w,gh=T.length>1?pair.h:G[0].h;
    if(y>margin&&y+gh>h-margin+1e-6)y=margin;if(y+gh>h-margin+1e-6)break;
    const N=S.filter(k=>k.bb[1]<y+gh+gap&&k.bb[3]>y-gap),[x]=slideAxis(G,[Math.max(x1,S.length?rightOf(S)+gap:margin),y],0,margin,gap,N);if(x+gw>w-margin+1e-6)break;
    G.forEach(g=>S.push(layItem(g.o,orientAt(g.o.pts,g.f,g.c,0,x+g.dx,y+g.dy))));y+=gh+gap;i+=T.length;}
  return {L:S,rest:Q.slice(i)};}
// одна пластина лёжа над ручками, под верхним краем листа, как можно левее; не входит — null. Итог {L, rest — остальные пластины}
function topPlate(L,plates,w,h,gap,margin){const o=plateQueue(plates).pop(),xe=Math.min(w-margin,rightOf(L));if(!o||!L.length)return null;let best=null;
  for(const f of [false,true])for(const s of [1,-1]){const q=orientAt(o.pts,f,0,s),[,,a,b]=q.bb,y=h-margin-b,G=[{Q:q.pts,w:a,h:b,dx:0,dy:0}];if(y<margin)continue;for(let x=margin;x+a<=xe+1e-6;x+=HOLE_CELL)if(groupOK(G,[x,y],gap,L)){if(!best||x<best.x)best={x,y,f,s};break;}}
  return best&&{L:[...L,layItem(o,orientAt(o.pts,best.f,0,best.s,best.x,best.y))],rest:plates.filter(p=>p!==o)};}
/* новый способ на рабочем листе w × h: [{sheets: [[детали] …], too, box, even}] — до прижима, box — габарит последнего листа с отступом; any — хватит первой
   раскладки, где всё на одном листе. Основа листа — крупные детали: ручки узором, пары которого раздвинуты на 0…LAY.wide мм, за ними столбцы пар пластин,
   или одна пластина сверху над ручками. Мелочь входит в дырки основы (holesGen), остаток — рядами сверху и справа (fillGen) */
function* layNew(items,w,h,gap,margin,any=false){const byId=new Map(items.map(i=>[i.id,i])),kind=k=>items.filter(i=>k?i.kind===k:isSmall(i)),names=new Map(items.map(o=>[o.no,o])),W=w-2*margin,H=h-2*margin;
  if(new Set(kind('handle').map(o=>o.no)).size>LAY.kinds)return [];
  // что не влезает и на пустой лист
  const lone=new Set();for(const [n,o] of names){yield;const b=bbOf(o.pts),a=b[2]-b[0],c=b[3]-b[1],e=1e-6;if(!(o.kind==='handle'?patternBlocks(o.pts,1,h,gap,margin).some(p=>p.len<=W+e):a<=W+e&&c<=H+e||isSmall(o)&&c<=W+e&&a<=H+e))lone.add(n);}
  const ok=L=>L.filter(o=>!lone.has(o.no)),too=items.filter(o=>lone.has(o.no)).map(o=>({id:o.id,no:o.no})),sheets=[];let A=ok(kind('handle')),P=ok(kind('plate')),M=ok(kind(''));if(!A.length&&!P.length&&!M.length)return [];
  const pack=(L,rest)=>({L,rest,strip:Math.ceil(rightOf(L)+margin-1e-6)});
  // мелочь M на основу L: в дырки, остаток рядами
  const small=function*(L){const q=yield* holesGen(L,M,rightOf(L)+margin,h,gap,margin,byId);return q.rest.length?yield* fillGen(q.L,q.rest,w,h,gap,margin,LAY.tries):q;};
  for(;;){const out=[],need=itemsArea([...A,...P,...M]),S=A.length?yield* stacksGen(A,w,h,gap,margin):[{L:[],rest:[],wider:()=>[]}];if(!S.length)return [];const full=S[0].rest.length>0;
    // основы: [{L, rest, strip}] от узкой к широкой; лист полон — только самая узкая без раздвижки
    const B=[],F=full?S.slice(0,1):layThin(S);
    for(const s of F)for(let d=0;d<=(A.length&&!full&&M.length?LAY.wide:0);d++){yield;const L=d?s.wider(d):s.L;if(rightOf(L)>w-margin+1e-6)break;const q=yield* plateColsGen(L,P,w,h,gap,margin);B.push(pack(q.L,[...s.rest,...q.rest]));
      const t=A.length&&!full?topPlate(L,P,w,h,gap,margin):null;if(t){const z=yield* plateColsGen(t.L,t.rest,w,h,gap,margin);B.push(pack(z.L,[...s.rest,...z.rest]));}}
    if(!A.length&&P.length&&!any&&!B[0].rest.length){const L=yield* layBase(P,w,h,gap,margin);if(L)B.push(pack(L,[]));}
    B.sort((a,b)=>a.rest.length-b.rest.length||a.strip-b.strip);
    const done=B.filter(b=>!b.rest.length),put=(L,rest)=>out.push({L,rest});
    if(!M.length)B.slice(0,done.length||1).forEach(b=>put(b.L,b.rest));
    else if(!done.length){const q=yield* small(B[0].L);put(q.L,[...B[0].rest,...q.rest]);}
    else if(!A.length)for(const b of done){for(const q of [yield* fillGen(b.L,M,w,h,gap,margin,LAY.tries),yield* small(b.L)])put(q.L,q.rest);}
    else{// первая основа, куда вошла вся мелочь, — самая узкая: по площади мимо, остальные делением пополам и потом подряд перед найденной
      const T=done.filter(b=>(b.strip-2*margin)*H>=need),fit=function*(b){if(b.q===undefined){const q=yield* holesGen(b.L,M,b.strip,h,gap,margin,byId);b.left=q.rest.length;b.q=q.rest.length?null:q;}return b.q;};
      let tries=LAY.bases,hit=null;for(let a=0,z=T.length-1;a<=z&&tries>0;){const m=(a+z)>>1;tries--;if(yield* fit(T[m])){hit=m;z=m-1;}else a=m+1;}
      if(hit!==null)for(let k=hit-1,n=0;k>=0&&tries>0&&n<LAY.bases/2;k--,n++){if(T[k].q===null)continue;tries--;if(yield* fit(T[k]))hit=k;}
      // и все почти такие же узкие: среди них выбирает layPick
      if(hit!==null&&!any)for(const b of T.filter(b=>b.strip<=T[hit].strip+LAY.near))if(tries>0&&b.q===undefined){tries--;yield* fit(b);}
      if(hit!==null)T.filter(b=>b.q&&b.strip<=T[hit].strip+LAY.near).forEach(b=>put(b.q.L,[]));
      if(hit===null||!any)for(const b of done.slice(0,LAY.few)){const q=yield* small(b.L);put(q.L,q.rest);}}
    const all=out.filter(o=>!o.rest.length);
    if(all.length)return all.map(o=>{const Z=[...sheets,o.L];return {sheets:Z,too,box:usedBox(o.L,margin),even:Z.every(L=>layEven(L,byId))};});
    // лист полон: где больше металла — остаётся, остальное на следующий
    const best=out.reduce((p,q)=>itemsArea(q.rest)<itemsArea(p.rest)-1e-6?q:p);if(!best.L.length||any)return [];sheets.push(best.L);const R=new Set(best.rest.map(o=>o.id));[A,P,M]=[A,P,M].map(L=>L.filter(o=>R.has(o.id)));}}
/* новый способ с двух сторон: как есть и вверх ногами — зеркальные контуры, а готовое отражено по высоте, поэтому детали снова обычные.
   Узор ручек несимметричный, и щель между ним и пластинами с одной стороны бывает у́же: без этого полоса справа расходилась бы с полосой слева */
function* layBoth(items,w,h,gap,margin,any=false){const R=yield* layNew(items,w,h,gap,margin,any);if(any&&R.some(r=>r.sheets.length===1&&!r.too.length))return R;
  const D=yield* layNew(items.map(mirItem),w,h,gap,margin,any);return [...R,...D.map(r=>({...r,sheets:r.sheets.map(L=>L.map(i=>turnItem(cornerOut(i,'right',w,h),2,w,h)))}))];}
// из узоров S от узкого к широкому — самый узкий и дальше только заметно ниже: на 8 мм
function layThin(S){const out=[];let t=Infinity;for(const s of S){const v=layH(s.L);if(v<=t-8){out.push(s);t=v;}}return out;}
// пластины нынешним расчётом без перебора — вторая основа; лист лёг не так или не один — null
// (зовём, только если столбцы пар легли на один лист: иначе он уходит в медленный перебор и на обрезке 300 × 560 считает 10 с)
function* layBase(plates,w,h,gap,margin){const low=h>w,g=packGen(plates,Math.max(w,h),Math.min(w,h),gap,margin,low?'low':'up',{work:0,ms:5000});let v;while(!(v=g.next()).done)yield;const N=v.value;
  if(N.sheets.length!==1||N.too.length||N.W!==Math.max(w,h))return null;return N.sheets[0].items.map(i=>low?cornerIn(turnItem(i,2,N.W,N.H),'top',N.W,N.H):i);}
// сначала «не поместилось», потом листы: меньше — лучше
const many=c=>c.too.length*1e4+c.sheets.length;
// раскладка кандидата c на листе W × H с выбранным краем: листы в координатах листа
function layOut(c,place,W,H){return c.sheets.map(L=>{const items=L.map(i=>cornerOut(i,place,W,H));return {items,len:rightOf(items),used:items.reduce((a,o)=>a+o.area,0)/(W*H)};});}
/* раскладка заказа: items — детали (orderItems), W — длинная сторона листа, H — короткая, place — край. yield {sheets, strip} — лучшее найденное;
   итог {sheets, too, W, H, box, now} в координатах листа, now {sheets, too, box} — числа нынешнего расчёта до прижима */
function* layGen(items,W,H,gap,margin,place,lim=LIMIT){const t0=Date.now(),{dir,half}=PLACE_OF[place],flat=b=>b&&(dir==='up'?b:[b[1],b[0]]),mine=cornerItems(items,place),byId=new Map(mine.map(i=>[i.id,i])),C=[];
  // по ходу — лучшее из найденного и того, что сообщает сам способ
  let top={sheets:0,strip:null};const note=(n,s)=>{if(n&&s!=null&&(!top.sheets||n<top.sheets||n===top.sheets&&s<top.strip))top={sheets:n,strip:s};},all=function*(g){let v;while(!(v=g.next()).done){if(v.value)note(v.value.sheets,v.value.strip);yield top;}return v.value;};
  const press=(L,w,h)=>all(pressGen(L,w,h,gap,margin,byId)),even=S=>S.every(L=>layEven(L,byId));
  // раскладки нового способа на листе a × b: из многих прижимаем самую узкую и те, что ближе всего к победе
  const fresh=function*(a,b){const [w,h]=cornerSheet(place,a,b),Z=yield* all(layBoth(mine,w,h,gap,margin));if(!Z.length)return [];const k=Math.min(...Z.map(many)),R=Z.filter(r=>many(r)===k),m=Math.min(...R.map(r=>r.box[0])),area=r=>r.box[0]*r.box[1];
    const P=[...new Set([R.reduce((p,q)=>q.box[0]<p.box[0]?q:p),...R.filter(r=>r.box[0]<=m+LAY.near).sort((p,q)=>area(p)-area(q)).filter((r,i,L)=>!i||r.box.join()!==L[i-1].box.join()).slice(0,3)])],out=[];
    for(const r of P){const S=[];for(const L of r.sheets)S.push(yield* press(L,w,h));const box=usedBox(S[S.length-1],margin),c={sheets:S,too:r.too,W:a,H:b,w,h,box,raw:r.box,even:even(S),fresh:true};note(S.length,box[0]);out.push(c);}
    return out;};
  C.push(...(yield* fresh(W,H)));
  // не легло на один лист — может быть, на повёрнутом листов меньше
  const both=W!==H&&!C.some(c=>c.sheets.length===1&&!c.too.length);if(both)C.push(...(yield* fresh(H,W)));
  // нынешний расчёт — в тех же координатах, что раньше, и с тем же пределом; его раскладка прижимается к своему углу.
  // Дальше ещё проверка «Занято», поэтому потраченное вычитаем дважды, но не меньше половины времени — его
  const N=yield* all(packGen(items,W,H,gap,margin,dir,{...lim,ms:Math.max(lim.ms/2,lim.ms-2*(Date.now()-t0))})),now={sheets:N.sheets.length,too:N.too.length,box:N.box};
  // «Занято» нынешнего — его собственное, уже проверенное; переложенная выше мелочь его поднимает
  if(N.sheets.length){const S=[],[w,h]=cornerSheet(place,N.W,N.H),b=flat(N.box);for(const s of N.sheets)S.push(yield* press(s.items.map(i=>cornerIn(half?turnItem(i,2,N.W,N.H):i,place,N.W,N.H)),w,h));
    const own=usedBox(S[S.length-1],margin),c={sheets:S,too:N.too,W:N.W,H:N.H,box:[Math.max(b[0],own[0]),Math.max(b[1],own[1])],even:even(S)};
    // лежит лист или стоит стоймя — как у нынешнего: полосы вдоль разных сторон листа не сравнить. Другое положение — только если деталей легло больше или листов меньше
    if(N.W!==W&&!both)C.push(...(yield* fresh(N.W,N.H)));C.push(c);const m=Math.min(...C.filter(c=>c.W===N.W).map(many));C.splice(0,C.length,...C.filter(c=>c.W===N.W||many(c)<m));}
  if(!C.length)return {...N,now};
  // обрезок a × b (рамка края) принимает заказ новым способом, как бы его ни положил sheetWH
  const takes=function*(a,b){for(const [w,h] of [[a,b],[b,a]]){const R=yield* all(layBoth(mine,w,h,gap,margin,true));if(R.some(r=>r.sheets.length===1&&!r.too.length))return true;}return false;};
  for(;;){const c=layPick(C);
    if(!c.fresh||c.sure||c.sheets.length>1||c.too.length)return {sheets:layOut(c,place,c.W,c.H),too:c.too,W:c.W,H:c.H,box:flat(c.box),now};
    // «Занято» — первый обрезок лестницы, который заказ принял; он больше прежнего — выбираем ещё раз
    const full=[c.w,c.h].map(v=>Math.floor(v+1e-6));c.sure=true;for(const b of [c.box,[c.box[0],full[1]],c.raw.map((v,i)=>Math.max(v,c.box[i])),full])if(b===full||(yield* takes(...b))){c.box=b;break;}}}
