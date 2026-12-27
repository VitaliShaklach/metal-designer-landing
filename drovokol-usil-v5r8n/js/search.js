/* ---------- перебор на контурах: мелкий заказ в самую узкую полосу вдоль левого края (#262, план 2026-12-15-drovokol-raskroy.md, задача 4) ----------
   Много проб, каждая до конца; остаётся самая узкая полоса. В пробе любой порядок крупных деталей, ручка с наклоном до 16°, уши и распорки под любым углом в пустоты.
   Занятость — сетка клеток SEARCH_CELL строками битов (32 клетки в слове). У положения детали две маски: raw — она сама, раздутая на полдиагонали клетки,
   fat — раздутая ещё и на зазор. Лежащая деталь занимает fat, новая проверяется по raw: пересеклись — ближе зазора, иначе точно не ближе.
   Готовая раскладка ещё раз сверяется с зазором на точных контурах (polyGap).
   Проба — чистая функция номера, ширины и длины полосы: случайность — хеш от номера пробы, места детали в очереди и положения на полосе; Math.random и часов нет.
   Поэтому раскладка длиной h повторяется на полосе любой длины от h до bh — на этом держится «Занято».
   Бюджет — в проверках места (слово сетки — одна проверка), а не в секундах: работы столько же — раскладка та же */
const SEARCH_CELL=.5;   // клетка сетки, мм
const SEARCH_FEW=30;    // перебор только на заказах не больше стольких деталей: на 60 и больше черновик не уложил ни одной пробы
const SEARCH_MISS=40;   // промахов подряд до первой находки — полоса шире на 10 %
// хеш трёх целых → [0, 1): вместо Math.random, одинаковый на любом компьютере
function searchHash(a,b,c){let h=Math.imul(a|0,0x9E3779B1)^Math.imul((b|0)+0x7F4A7C15,0x85EBCA77)^Math.imul((c|0)+0x165667B1,0xC2B2AE3D);
  h^=h>>>15;h=Math.imul(h,0x2C1B3C6D);h^=h>>>12;h=Math.imul(h,0x297A2D39);h^=h>>>15;return (h>>>0)/4294967296;}
// x-отрезок прямой y внутри полосы ширины d вокруг стороны a–e (два круга на концах и прямоугольник между ними): [lo, hi] или null
function searchBand(a,e,y,d){let lo=Infinity,hi=-Infinity;const add=x=>{if(x<lo)lo=x;if(x>hi)hi=x;};
  for(const p of [a,e]){const t=d*d-(y-p[1])*(y-p[1]);if(t>=0){const r=Math.sqrt(t);add(p[0]-r);add(p[0]+r);}}
  const dx=e[0]-a[0],dy=e[1]-a[1],l=Math.hypot(dx,dy);
  if(l>1e-12){const nx=-dy/l*d,ny=dx/l*d,R=[[a[0]+nx,a[1]+ny],[e[0]+nx,e[1]+ny],[e[0]-nx,e[1]-ny],[a[0]-nx,a[1]-ny]];
    for(let k=0;k<4;k++){const u=R[k],v=R[(k+1)%4];if((u[1]>y)!==(v[1]>y))add(u[0]+(y-u[1])*(v[0]-u[0])/(v[1]-u[1]));}}
  return hi>=lo?[lo,hi]:null;}
// маска контура q (габарит от 0, 0): клетки, чей центр внутри контура или не дальше d от него. Построчно, по пересечениям со строкой: [[j, a0, b0, a1, b1…]] — номера клеток
function searchMask(q,d){const C=SEARCH_CELL,b=bbOf(q),out=[];
  for(let j=Math.floor(-d/C)-1;j<=Math.ceil((b[3]+d)/C)+1;j++){const y=(j+.5)*C,iv=[],xs=[];
    for(let i=0;i<q.length;i++){const a=q[i],e=q[(i+1)%q.length];if((a[1]>y)!==(e[1]>y))xs.push(a[0]+(y-a[1])*(e[0]-a[0])/(e[1]-a[1]));
      if(y<Math.min(a[1],e[1])-d||y>Math.max(a[1],e[1])+d)continue;const r=searchBand(a,e,y,d);if(r)iv.push(r);}
    xs.sort((u,v)=>u-v);for(let k=0;k+1<xs.length;k+=2)iv.push([xs[k],xs[k+1]]);if(!iv.length)continue;iv.sort((u,v)=>u[0]-v[0]);
    const row=[j];let [s,z]=iv[0];const push=()=>{const A=Math.ceil(s/C-.5),B=Math.floor(z/C-.5);if(B>=A)row.push(A,B);};
    for(let k=1;k<iv.length;k++){const [u,v]=iv[k];if(u<=z+C)z=Math.max(z,v);else{push();s=u;z=v;}}push();if(row.length>1)out.push(row);}
  return out;}
// слова маски m при сдвиге на sub клеток (0…31) и отступе сетки PW слов: [строка, слово, биты, …]; строки — вразброс (через 64, 32, … 1): занятое находится раньше
function searchWords(m,sub,PW){const seen=new Uint8Array(m.length),ord=[],L=[];for(let st=64;st>=1;st>>=1)for(let i=0;i<m.length;i+=st)if(!seen[i]){seen[i]=1;ord.push(i);}
  for(const i of ord){const r=m[i],W=new Map();for(let k=1;k<r.length;k+=2)for(let g=r[k]+sub+32*PW,z=r[k+1]+sub+32*PW;g<=z;){const w=g>>5,e=Math.min(z,(w<<5)+31),n=e-g+1;W.set(w,(W.get(w)||0)|(n===32?-1:((1<<n)-1)<<(g&31)));g=e+1;}
    for(const [w,b] of W)L.push(r[0],w,b|0);}
  return Int32Array.from(L);}
// положения детали o: [[угол, зеркало]]. Ручка — лезвием вверх и вниз с наклоном до 16° через 1°, не зеркалится никогда; пластина — стоя и вверх ногами,
// с зеркалом и без; ухо — через 4°, распорка — через 3°
const searchRange=(a,b,s)=>{const r=[];for(let v=a;v<=b+1e-9;v+=s)r.push(v);return r;};
function searchAngles(o){if(o.kind==='handle')return [...searchRange(-16,16,1).map(t=>90+t),...searchRange(-16,16,1).map(t=>-90+t)].map(a=>[a,false]);
  if(o.kind==='plate')return [[0,false],[180,false],...(o.flip?[[0,true],[180,true]]:[])];
  if(o.kind==='ear')return searchRange(0,178,4).map(a=>[a,false]);
  if(o.kind==='strut')return searchRange(0,177,3).map(a=>[a,false]);
  return [0,90,180,270].map(a=>[a,false]);}
// положения детали с масками; одинаковые контуры (сотни одинаковых деталей и повторные расчёты того же заказа) считаются один раз. Ключ — сам контур целиком,
// поэтому совпасть могут только одинаковые детали; больше SEARCH_KEEP контуров не держим
const SEARCH_SHAPES=new Map(),SEARCH_KEEP=64;let SEARCH_ID=0;
function searchShapes(o,gap){const k=o.kind+'|'+o.flip+'|'+gap+'|'+JSON.stringify(o.pts);if(SEARCH_SHAPES.has(k))return SEARCH_SHAPES.get(k);if(SEARCH_SHAPES.size>=SEARCH_KEEP)SEARCH_SHAPES.clear();
  const V=searchAngles(o).map(([a,f])=>{const r=a*Math.PI/180,q=orientAt(o.pts,f,Math.cos(r),Math.sin(r));
    return {id:++SEARCH_ID,f,pts:q.pts,tr:q.tr,w:q.bb[2],h:q.bb[3],raw:searchMask(q.pts,.36),fat:searchMask(q.pts,gap+.36),rw:[],fw:[]};});
  SEARCH_SHAPES.set(k,V);return V;}
// положения и маски деталей заказа; детали — по id, поэтому та же проба на том же заказе кладёт так же, в каком бы порядке их ни передали
function searchSet(items,gap,margin){const d=(gap+.36)/SEARCH_CELL,its=[...items].sort((a,b)=>a.id-b.id);
  return {gap,margin,PR:Math.ceil(d)+3,PW:Math.ceil((d+3)/32),area:its.reduce((s,o)=>s+Math.abs(areaS(o.pts)),0),
    items:its.map(o=>({id:o.id,no:o.no,kind:o.kind,big:o.kind==='handle'||o.kind==='plate',len:o.part?o.part.len:0,area:Math.abs(areaS(o.pts)),V:searchShapes(o,gap)}))};}
// очередь пробы no: пробы 1–9 без случайности — 3 порядка (ручки, потом пластины; пластины, потом ручки; ручка и две пластины по очереди) × 3 правила места;
// дальше крупные в случайном порядке. Уши и распорки — после крупных, уши первыми
function searchQueue(T,no){const big=T.items.filter(o=>o.big),hs=big.filter(o=>o.kind==='handle').sort((a,b)=>b.len-a.len||a.id-b.id),ps=big.filter(o=>o.kind!=='handle'),
    small=[...T.items.filter(o=>!o.big&&o.kind==='ear'),...T.items.filter(o=>!o.big&&o.kind!=='ear')];
  let B;if(no<=9){const s=Math.floor((no-1)/3);if(s===0)B=[...hs,...ps];else if(s===1)B=[...ps,...hs];else{B=[];const h=[...hs],p=[...ps];while(h.length||p.length){if(h.length)B.push(h.shift());B.push(...p.splice(0,2));}}}
  else{B=[...big];for(let i=B.length-1;i>0;i--){const j=Math.floor(searchHash(no,i,1)*(i+1));[B[i],B[j]]=[B[j],B[i]];}}
  return [...B,...small];}
/* одна проба no на полосе bw × bh (целые мм вместе с отступами): {L — детали раскладки, w, h — занятый габарит с отступом, целые мм} или null.
   Деталь идёт в самое низкое свободное место: крупная — около 10 мест поперёк полосы, мелочь — через 1 мм. Место выбирает правило: верх детали, середина или низ,
   у случайных проб ещё тяга влево и добавка до 8 мм. work — {n, max}: n растёт на число проверенных слов сетки; дошло до max — проба брошена (null) */
function searchProbe(T,no,bw,bh,work){const C=SEARCH_CELL,M=T.margin,W=bw-2*M,H=bh-2*M;if(W<=0||H<=0)return null;
  const cw=Math.floor(W/C+1e-6),ch=Math.floor(H/C+1e-6),{PR,PW}=T,nw=2*PW+(cw>>5)+3,A=new Int32Array(nw*(ch+2*PR)),cnt=work||{n:0,max:Infinity};
  const det=no<=9,rule=det?(no-1)%3:searchHash(no,0,4)<.6?0:1,lx=det?0:searchHash(no,0,2)*1.5,keep=det?1:.15+searchHash(no,0,3)*.5,Q=searchQueue(T,no),from=new Map(),L=[];
  for(let n=0;n<Q.length;n++){const o=Q[n],V=o.V;let best=null;
    for(let ri=0;ri<V.length;ri++){if(cnt.n>=cnt.max)return null;const S=V[ri];if(S.w>W+1e-6||S.h>H+1e-6)continue;if(o.kind==='handle'&&!det&&searchHash(no,n*100+ri,5)>keep)continue;
      const xm=Math.floor((W-S.w)/C+1e-6),ym=Math.floor((H-S.h)/C+1e-6),st=o.big?Math.max(1,Math.floor(xm/10)):2,lift=o.big?(rule===0?S.h:rule===1?S.h/2:0):0;
      for(let x=0;x<=xm;x=x===xm?xm+1:Math.min(xm,x+st)){const sub=x&31,t=S.rw[sub]||(S.rw[sub]=searchWords(S.raw,sub,PW)),b=x>>5,key=S.id*65536+x;
        const base=lift+lx*x*C*.1+(o.big&&!det?searchHash(no,n*100+ri,x+10)*8:0),lim=best?Math.min(ym,Math.ceil((best.c-base)/C)):ym;
        let y=from.get(key)||0;
        for(;y<=lim;y++){let i=0;const r0=(y+PR)*nw+b;for(;i<t.length;i+=3)if(A[(t[i])*nw+r0+t[i+1]]&t[i+2])break;cnt.n+=i/3+1;if(i>=t.length)break;}
        from.set(key,y);if(y>lim)continue;const c=base+y*C;if(!best||c<best.c)best={S,x,y,c};}}
    if(!best)return null;const {S,x,y}=best,sub=x&31,t=S.fw[sub]||(S.fw[sub]=searchWords(S.fat,sub,PW)),r0=(y+PR)*nw+(x>>5);
    for(let i=0;i<t.length;i+=3)A[t[i]*nw+r0+t[i+1]]|=t[i+2];
    const X=M+x*C,Y=M+y*C;L.push({id:o.id,no:o.no,flip:S.f,tr:{...S.tr,x:S.tr.x+X,y:S.tr.y+Y},area:o.area,pts:S.pts.map(p=>[p[0]+X,p[1]+Y]),bb:[X,Y,X+S.w,Y+S.h]});}
  // вся раскладка — к левому краю (нижний и так у отступа: первая деталь ложится на самый низ)
  const dx=Math.min(...L.map(i=>i.bb[0]))-M;
  if(dx>0)L.forEach(i=>{i.tr.x-=dx;i.pts=i.pts.map(p=>[p[0]-dx,p[1]]);i.bb=[i.bb[0]-dx,i.bb[1],i.bb[2]-dx,i.bb[3]];});
  // зазор на точных контурах
  for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i].bb,b=L[j].bb,g=T.gap;if(a[0]>=b[2]+g||b[0]>=a[2]+g||a[1]>=b[3]+g||b[1]>=a[3]+g)continue;if(polyGap(L[i].pts,L[j].pts)<g-1e-9)return null;}
  const side=a=>Math.max(MIN_SHEET,Math.ceil(Math.max(...L.map(i=>i.bb[a+2]))+M-1e-6));
  return {L,w:side(0),h:side(1)};}
// «Занято» пробы no, которая легла на полосе bw × bh (r): самый тесный угол, на котором та же проба ложится. Каждый угол проверен самой пробой:
// габарит r; не лёг — полная ширина и длина r; не лёг и он — вся полоса. {L — раскладка на этом углу, box: [w, h]}
function searchTight(T,no,bw,bh,r,work){let L=r.L,box=[bw,bh];const at=(w,h)=>{const q=searchProbe(T,no,w,h,work);if(q){L=q.L;box=[w,h];}return q;};
  let q=r.w<bw||r.h<bh?at(r.w,r.h):null;
  if(q)for(let k=0;k<4&&q&&(q.w<box[0]||q.h<box[1]);k++)q=at(q.w,q.h);
  else if(r.h<bh)at(bw,r.h);
  return {L,box};}
/* самая узкая полоса вдоль левого края полосы листа W × H (W — поперёк, H — вдоль; с отступами, дробное — вниз до целого). Генератор: yield {strip} — ширина лучшей найденной
   (пока нет — null); итог {L, box: [w, h]} или null. from — полоса, которую надо превзойти (найденная у́же неё); null — заказ ещё не лёг на один лист: все пробы на полной ширине.
   work — {n, max}, общий счётчик проверок; stop() — страховка по времени. Ширина: начать с меньшего из «from − 1» и «1,75 × нижний предел»;
   нашли — следующая проба на 1 мм у́же найденного и снова с № 1: номер найденной пробы — сколько проб было на её ширине, столько же (не больше) пройдёт и обрезок; SEARCH_MISS промахов подряд до первой находки — шире на 10 %, но у́же from; дошли до предела + 1 мм — конец */
function* searchGen(T,W,H,from,work,stop=()=>false){W=Math.floor(W+1e-6);H=Math.floor(H+1e-6);const M=T.margin,inH=H-2*M;if(!T.items.length||inH<=0)return null;
  let need=0;for(const o of T.items){let m=Infinity;for(const S of o.V)if(S.h<=inH+1e-6)m=Math.min(m,S.w);need=Math.max(need,m);}
  if(need===Infinity)return null;
  const low=Math.ceil(Math.max(MIN_SHEET,2*M+need,2*M+T.area/inH)-1e-6),top=from==null?W:Math.min(W,from-1);if(top<low||from!=null&&from<=low+1)return null;
  let bw=from==null?top:Math.min(top,Math.ceil(1.75*low)),best=null,miss=0;
  for(let no=1;work.n<work.max&&!stop();no++){const r=searchProbe(T,no,bw,H,work);
    if(r){best=searchTight(T,no,bw,H,r,work);bw=best.box[0]-1;no=0;if(best.box[0]<=low+1)break;}
    else if(!best&&from!=null&&++miss%SEARCH_MISS===0&&bw<top)bw=Math.min(top,Math.ceil(bw*1.1));
    yield {strip:best?best.box[0]:null};}
  return best;}
