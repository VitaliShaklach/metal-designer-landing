/* ---------- раскладка заказа: порядок способов и выбор лучшего (#261, план 2026-12-15-drovokol-raskroy.md, «Как устроен расчёт») ----------
   1. Запасная — placeGen, как раньше: хуже неё не бывает.
   2. Ряды до самого верха листа — rowsGen на весь заказ.
   3. Всё на один лист рядами с выбранным краем (rowsFit) — если по площади может лечь: на листе, как его положила запасная, а если листов до сих пор больше одного
      или не всё легло — ещё и на повёрнутом. Это тот же вызов, которым проверяется «Занято», поэтому обрезок такого размера примет заказ, как бы его ни положил sheetWH.
   4. Последний лист: его детали заново кладут rowsGen и stripGen, остаётся самая узкая полоса. Ряды умеют только полосу вдоль левого края;
      «вдоль нижнего» — та же полоса на листе, поставленном набок, повёрнутая layDown.
   Что лучше — packBetter. «Занято» у рядов проверяется повтором rowsGen на листе точно по габариту: лёг — это «Занято», нет — весь лист */
// a строго лучше b: меньше не поместившихся деталей → меньше листов → у́же полоса последнего листа → она же короче. При равенстве остаётся найденное раньше
function packBetter(a,b,dir){const k=dir==='up'?0:1,box=(r,i)=>r.box?r.box[i]:0;
  for(const d of [b.too.length-a.too.length,b.sheets.length-a.sheets.length,box(b,k)-box(a,k),box(b,1-k)-box(a,1-k)])if(d)return d>0;return false;}
// раскладка с листа, поставленного набок (полоса вдоль левого края): поворот на 90° против часовой и сдвиг в левый нижний угол — полоса вдоль нижнего края
function layDown(L,margin){const y1=Math.max(...L.map(i=>i.bb[3])),x0=Math.min(...L.map(i=>i.bb[0]));return L.map(i=>turnItem(i,1,margin+y1,margin-x0));}
// items — детали заказа (orderItems); W — длинная сторона листа, H — короткая. yield {sheets, strip} — лучшее найденное (пока считает запасная — 0 и null);
// итог — как у placeGen: {sheets, too, W, H, box}
function* packGen(items,W,H,gap,margin,dir='up'){const k=dir==='up'?0:1,byId=new Map(items.map(i=>[i.id,i]));let best=null;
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
  return best;}
