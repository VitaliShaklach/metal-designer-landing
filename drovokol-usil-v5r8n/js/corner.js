/* ---------- рабочая рамка края листа (#307, план 2026-12-28-drovokol-usil-raskladka.md, «Как устроен расчёт») ----------
   Прижим, новый способ раскладки и выбор знают один случай: угол — нижний левый, полоса растёт вправо, h — высота, которую надо заполнить до верха.
   Остальные края — пересчёт координат. Справа и снизу рамка зеркальна листу: там новый способ кладёт зеркальные контуры, и на листе деталь снова обычная.
   Точка листа (x, y) в рамке: left (x, y), right (W − x, y), bottom (y, x), top (H − y, x) */
const CORNER_MIR={left:false,right:true,bottom:true,top:false};
// размеры рамки [w, h] для листа W × H
const cornerSheet=(place,W,H)=>place==='bottom'||place==='top'?[H,W]:[W,H];
const CORNER_IN={left:p=>p,right:([x,y],W)=>[W-x,y],bottom:([x,y])=>[y,x],top:([x,y],W,H)=>[H-y,x]};
const CORNER_OUT={left:p=>p,right:([x,y],W)=>[W-x,y],bottom:([x,y])=>[y,x],top:([x,y],W,H)=>[y,H-x]};
// место детали tr (trPt) из рамки на лист и обратно; у зеркальной рамки tr в ней — от зеркального контура
const CORNER_TR={left:t=>t,right:({f,c,s,x,y},W)=>({f,c,s:-s,x:W-x,y}),bottom:({f,c,s,x,y})=>({f,c:-s,s:-c,x:y,y:x}),top:({f,c,s,x,y},W,H)=>({f,c:s,s:-c,x:y,y:H-x})};
const CORNER_BACK={...CORNER_TR,top:({f,c,s,x,y},W,H)=>({f,c:-s,s:c,x:H-y,y:x})};
// зеркальный контур: пластина становится другой стороной, ручка — другим типом
const mirItem=i=>({...i,pts:i.pts.map(([x,y])=>[-x,y]),side:i.side==='L'?'R':i.side==='R'?'L':i.side,part:i.part.type?{...i.part,type:i.part.type==='A'?'B':'A'}:i.part});
const cornerItems=(items,place)=>CORNER_MIR[place]?items.map(mirItem):items;
const cornerMap=(it,F,tr,W,H)=>{const pts=it.pts.map(p=>F(p,W,H));return {...it,tr,pts,bb:bbOf(pts)};};
const cornerIn=(it,place,W,H)=>cornerMap(it,CORNER_IN[place],CORNER_BACK[place](it.tr,W,H),W,H);
const cornerOut=(it,place,W,H)=>cornerMap(it,CORNER_OUT[place],CORNER_TR[place](it.tr,W,H),W,H);
