/* ---------- раскладка заказа: порядок способов и выбор лучшего (#261, план 2026-12-15-drovokol-raskroy.md, «Как устроен расчёт») ----------
   1. Запасная — placeGen, как раньше: хуже неё не бывает.
   2. Ряды до самого верха листа — rowsGen на весь заказ.
   3. Всё на один лист рядами с выбранным краем (rowsFit) — если по площади может лечь: на листе, как его положила запасная, а если листов до сих пор больше одного
      или не всё легло — ещё и на повёрнутом. Это тот же вызов, которым проверяется «Занято», поэтому обрезок такого размера примет заказ, как бы его ни положил sheetWH.
   4. Последний лист: его детали заново кладут rowsGen и stripGen, остаётся самая узкая полоса. Ряды умеют только полосу вдоль левого края;
      «вдоль нижнего» — та же полоса на листе, поставленном набок, повёрнутая layDown.
   5. Мелкий заказ (не больше SEARCH_FEW деталей, #262) — перебор на контурах searchGen: если заказ ещё не лёг на один лист — весь заказ на один лист (лёжа и стоя,
      до трети бюджета), потом последний лист лучшей раскладки на остаток бюджета; «Занято» перебора проверяется повтором шага «всё на один лист» на обрезке.
   Что лучше — packBetter. «Занято» у рядов проверяется повтором rowsGen на листе точно по габариту: лёг — это «Занято», нет — весь лист; у перебора — повтором той же пробы (searchTight) */
// пределы перебора: work — бюджет в проверках места (раскладка от него не зависит от скорости компьютера), ms — страховка по времени от начала расчёта, мс.
// Страница шлёт их потоку вместе с заказом; тесты уменьшают work
const LIMIT={work:7e9,ms:55000};
// a строго лучше b: меньше не поместившихся деталей → меньше листов → у́же полоса последнего листа → она же короче. При равенстве остаётся найденное раньше
function packBetter(a,b,dir){const k=dir==='up'?0:1,box=(r,i)=>r.box?r.box[i]:0;
  for(const d of [b.too.length-a.too.length,b.sheets.length-a.sheets.length,box(b,k)-box(a,k),box(b,1-k)-box(a,1-k)])if(d)return d>0;return false;}
// раскладка с листа, поставленного набок (полоса вдоль левого края): поворот на 90° против часовой и сдвиг в левый нижний угол — полоса вдоль нижнего края
function layDown(L,margin){const y1=Math.max(...L.map(i=>i.bb[3])),x0=Math.min(...L.map(i=>i.bb[0]));return L.map(i=>turnItem(i,1,margin+y1,margin-x0));}
// items — детали заказа (orderItems); W — длинная сторона листа, H — короткая. yield {sheets, strip} — лучшее найденное (пока считает запасная — 0 и null);
// итог — как у placeGen: {sheets, too, W, H, box}
function* packGen(items,W,H,gap,margin,dir='up',lim=LIMIT){const t0=Date.now(),k=dir==='up'?0:1,byId=new Map(items.map(i=>[i.id,i]));let best=null;
  const all=function*(g){let v;while(!(v=g.next()).done)yield best&&best.sheets.length?{sheets:best.sheets.length,strip:best.box[k]}:{sheets:0,strip:null};return v.value;};
  const sheet=(L,w,h)=>({items:L,len:Math.max(...L.map(i=>i.bb[2])),used:L.reduce((a,o)=>a+o.area,0)/(w*h)});
  // детали L рядами на один лист w × h с выбранным краем: [детали] или null
  const rowsOne=function*(L,w,h){const lo=dir==='low',R=yield* all(rowsGen(L,lo?h:w,lo?w:h,gap,margin));if(R.too.length||R.sheets.length!==1)return null;const P=R.sheets[0].items;return lo?layDown(P,margin):P;};
  const rowsFit=function*(L,w,h){const P=yield* rowsOne(L,w,h);if(!P)return null;const box=usedBox(P,margin);return {L:P,box:(yield* rowsOne(L,box[0],box[1]))?box:[w,h].map(Math.ceil)};};
  // последний лист раскладки c заново: рядами, а если strip — ещё и полосой stripGen (не шире рядов). Лучшее из c и найденного; c без «Занято» — весь лист
  const finish=function*(c,strip){const S=c.sheets,L=S[S.length-1].items.map(i=>byId.get(i.id)),r=yield* rowsFit(L,c.W,c.H),s=strip?yield* all(stripGen(L,c.W,c.H,gap,margin,dir,r?r.box[k]:Infinity)):null;
    let b=c.box?c:{...c,box:[c.W,c.H].map(Math.ceil)};
    for(const q of [r,s])if(q){const d={...c,sheets:[...S.slice(0,-1),sheet(q.L,c.W,c.H)],box:q.box};if(packBetter(d,b,dir))b=d;}
    return b;};
  const take=c=>{if(packBetter(c,best,dir))best=c;};
  // ряды на весь заказ на листе w × h; сразу с последним листом заново
  const rows=function*(w,h){const R=yield* all(rowsGen(items,w,h,gap,margin));return R.sheets.length?yield* finish({sheets:R.sheets,too:R.too,W:w,H:h,box:null},true):null;};
  best=yield* all(placeGen(items,W,H,gap,margin,dir));if(!best.sheets.length)return best;
  best=yield* finish(best,false);
  const {W:w,H:h}=best,R2=yield* rows(w,h);if(R2)take(R2);
  // весь заказ — один лист рядами a × b; rows(w, h) на одном листе уже это посчитал (finish зовёт rowsFit на всех деталях)
  const one=function*(a,b){const q=yield* rowsFit(items,a,b);return q&&{sheets:[sheet(q.L,a,b)],too:[],W:a,H:b,box:q.box};};
  if(items.reduce((a,o)=>a+Math.abs(areaS(o.pts)),0)<=(W-2*margin)*(H-2*margin)){if(!R2||R2.sheets.length>1){const c=yield* one(w,h);if(c)take(c);}
    if(best.sheets.length>1||best.too.length){const c=yield* one(h,w);if(c)take(c);}}
  if(items.length>SEARCH_FEW)return best;
  // перебор на контурах (#262): только мелкий заказ. work — общий счётчик проверок места, stop — страховка по времени от начала расчёта
  const work={n:0,max:0},stop=()=>Date.now()-t0>=lim.ms;
  // полоса деталей L на листе a × b (a — по X) перебором; from — полоса, которую надо превзойти, null — заказ ещё не лёг на один лист; max — до какого счётчика.
  // «вдоль нижнего» — полоса на листе, поставленном набок, повёрнутая layDown. По ходу — найденная полоса, если она у́же лучшей. Итог {L, box} или null
  const seek=function*(L,a,b,from,max,one){if(stop()||work.n>=max)return null;work.max=max;const lo=dir==='low',g=searchGen(searchSet(L,gap,margin),lo?b:a,lo?a:b,from,work,stop);let v;
    while(!(v=g.next()).done){const s=v.value.strip,o=best.box?best.box[k]:null;yield s==null?{sheets:best.sheets.length,strip:o}:one?{sheets:1,strip:s}:{sheets:best.sheets.length,strip:o==null?s:Math.min(o,s)};}
    const r=v.value;return r&&(lo?{L:layDown(r.L,margin),box:[r.box[1],r.box[0]]}:r);};
  // всё на один лист, если по площади может лечь: до трети бюджета (столько же потом стоит проверка обрезка, а весь расчёт — не дольше 50 с). Сначала лист, у которого поперёк полосы короткая сторона (так стоит обрезок «в обрез»), потом другой
  const cap=Math.floor(lim.work/3),sides=(w,h)=>dir==='low'?[[w,h],[h,w]]:[[h,w],[w,h]],prev=best;
  if((best.sheets.length>1||best.too.length)&&items.reduce((a,o)=>a+Math.abs(areaS(o.pts)),0)<=(W-2*margin)*(H-2*margin))
    for(const [a,b] of sides(W,H)){const r=yield* seek(items,a,b,null,cap,true);if(r)take({sheets:[sheet(r.L,a,b)],too:[],W:a,H:b,box:r.box});}
  const got3=best!==prev?best:null;   // заказ лёг на этот лист целиком только перебором
  // последний лист лучшей раскладки — перебором, на весь остаток бюджета; найденная полоса у́же прежней
  if(!best.too.length){const S=best.sheets,L=S[S.length-1].items.map(i=>byId.get(i.id)),r=yield* seek(L,best.W,best.H,best.box[k],lim.work,false);
    if(r)take({...best,sheets:[...S.slice(0,-1),sheet(r.L,best.W,best.H)],box:r.box});}
  /* «Занято» перебора обещает обрезок, если заказ на одном листе. Обрезок размером с этот лист примет заказ: шаг «всё на один лист» на нём уже нашёл раскладку (got3).
     Обрезок меньше — повторить, что на нём сделает шаг «всё на один лист» (пробы с № 1 на полной ширине, тот же бюджет), до первой находки.
     Не нашлось — раскладка шага «всё на один лист» с «Занято» во весь этот лист (он проверен), а без неё — раскладка без перебора: обещать можно только проверенное */
  // Время вышло (страховка, медленный компьютер) — остаётся лучшее найденное без проверки обрезка: так допускает план («Что может пойти не так», 1)
  const fits=function*(c){if(c===prev||c.sheets.length>1||stop())return true;
    if(got3&&[...c.box].sort((p,q)=>p-q).join()===[W,H].map(v=>Math.floor(v+1e-6)).sort((p,q)=>p-q).join())return true;
    const [w2,h2]=[Math.max(...c.box),Math.min(...c.box)],T=searchSet(items,gap,margin),sim={n:0,max:cap},lo=dir==='low';
    for(const [a,b] of sides(w2,h2)){const g=searchGen(T,lo?b:a,lo?a:b,null,sim,stop);let v;
      while(!(v=g.next()).done){if(v.value.strip!=null)return true;yield {sheets:1,strip:c.box[k]};}if(v.value)return true;}
    return stop();};
  if(!(yield* fits(best)))best=got3?{...got3,box:[got3.W,got3.H].map(v=>Math.floor(v+1e-6))}:prev;
  return best;}
