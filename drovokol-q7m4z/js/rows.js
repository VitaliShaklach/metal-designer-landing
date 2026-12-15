/* ---------- серия: ряды до самого верха листа (#261, план 2026-12-15-drovokol-raskroy.md, задача 3) ----------
   Ручки — как в columnsGen: столбцами вдоль левого края, длинные первыми. Пары пластин — в местах двух прямоугольников: над ручками и правее них
   (на листе без ручек — весь лист). В прямоугольнике снизу ряды стоячих пар, сколько влезет, остаток высоты — ряды лежачих (та же пара, повёрнутая на 90°).
   Места листа сортируются по правому краю, пары занимают первые: так полоса последнего листа выходит узкой. Нечётная пластина ложится одна.
   Пары стоят по своим габаритам через зазор, поэтому зазор между ними соблюдён точно. Уши, распорки и что не встало — nestGen со start в пустоты всех листов.
   Итог — того же вида, что у columnsGen: {sheets, too, W, H, …} */
function* rowsGen(items,W,H,gap,margin){const e=1e-6,Q=plateQueue(items),hs=items.filter(i=>i.kind==='handle'),rest=items.filter(i=>i.kind!=='handle'&&i.kind!=='plate'),byId=new Map(items.map(i=>[i.id,i]));
  let sheets=[];
  if(hs.length){const g=columnsGen(hs,W,H,gap,margin);let v;while(!(v=g.next()).done)yield;sheets=v.value.sheets.map(s=>({items:s.items}));v.value.too.forEach(t=>rest.push(byId.get(t.id)));}
  if(Q.length){const pg=platePairGen(gap,plateT(Q[0].pts));let pv;while(!(pv=pg.next()).done)yield;const pair=pv.value,{w,h}=pair;
    // пластина o на месте i пары, пара стоит габаритом от (x, y); down — пара лежит: та же, повёрнутая на 90° против часовой, габарит h × w от (x, y)
    const lay=(o,i,x,y,down)=>{const [f,c]=pairSide(pair,o,i),[ax,ay]=pair.at[i],q=orientAt(o.pts,f,c,0,down?ax:x+ax,down?ay:y+ay),it={id:o.id,no:o.no,flip:f,tr:q.tr,area:Math.abs(areaS(o.pts)),pts:q.pts,bb:q.bb};
      return down?turnItem(it,1,x+h,y):it;};
    // места пар в прямоугольнике x0…x1 × y0…y1: {r — правый край, x, y, down}
    const spots=(x0,y0,x1,y1)=>{const out=[],n=Math.max(0,Math.floor((y1-y0+gap+e)/(h+gap))),top=y0+n*(h+gap),m=Math.max(0,Math.floor((y1-top+gap+e)/(w+gap)));
      for(let x=x0;x+w<=x1+e;x+=w+gap)for(let r=0;r<n;r++)out.push({r:x+w,x,y:y0+r*(h+gap),down:false});
      for(let x=x0;x+h<=x1+e;x+=h+gap)for(let r=0;r<m;r++)out.push({r:x+h,x,y:top+r*(w+gap),down:true});
      return out;};
    let i=0;for(let si=0;i<Q.length;si++){yield;if(si===sheets.length)sheets.push({items:[]});const S=sheets[si],L=S.items;
      const R=L.length?(xe=>[...spots(margin,Math.max(...L.map(t=>t.bb[3]))+gap,xe,H-margin),...spots(xe+gap,margin,W-margin,H-margin)])(Math.max(...L.map(t=>t.bb[2]))):spots(margin,margin,W-margin,H-margin);
      if(!R.length&&!L.length){sheets.pop();break;}   // на пустой лист ни одна пара не встаёт — остаток раскладывает nestGen
      R.sort((a,b)=>a.r-b.r);for(const p of R){if(i>=Q.length)break;for(let j=0;j<2&&i<Q.length;j++,i++)L.push(lay(Q[i],j,p.x,p.y,p.down));}}
    for(;i<Q.length;i++)rest.push(Q[i]);}
  const g=nestGen(rest,W,H,gap,margin,2.5,2,sheets);let v;while(!(v=g.next()).done)yield;
  return v.value;}
