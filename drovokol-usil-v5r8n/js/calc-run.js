/* ---------- «Рассчитать»: раскладка группы заказа (одной толщины) по листам, цифры, DXF ---------- */
const STEEL=7850;   // кг/м³
// самое просторное место внутри детали (для подписи на картинке листа): точка, дальше всего от кромок, отверстий и прорезей
function labelPt(p){const d=polyDist(p.pts),C=p.cuts||[],D=C.map(polyDist),xs=p.pts.map(q=>q[0]),ys=p.pts.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const v=q=>{if(!inPoly(q,p.pts))return -1;let m=d(q);p.holes.forEach(h=>{m=Math.min(m,Math.hypot(q[0]-h[0],q[1]-h[1])-h[2]/2);});C.forEach((c,i)=>{m=inPoly(q,c)?-1:Math.min(m,D[i](q));});return m;};
  let best=[(x0+x1)/2,(y0+y1)/2],bv=-1;const st=Math.max(x1-x0,y1-y0)/40;
  for(let x=x0+st/2;x<x1;x+=st)for(let y=y0+st/2;y<y1;y+=st){const q=[x,y],w=v(q);if(w>bv){bv=w;best=q;}}
  return best;}
// узкой детали подпись — вдоль неё: середина места под подпись, направление, ширина и длина места, мм; остальным — null.
// Ручка — на рукояти, от излома до среднего отверстия: на лезвии гравировка; распорка и полоска — посередине
function labelAlong(p){if(p.kind==='strut'){const [,,[L,w]]=p.pts;return {at:[L/2,w/2],dir:[1,0],w,len:L-6};}
  if(p.kind!=='handle')return null;const [,A,B]=p.axis,L=Math.hypot(B[0]-A[0],B[1]-A[1]),d=[(B[0]-A[0])/L,(B[1]-A[1])/L],a=8,b=L-p.tangLen/2-HANDLE.TANG_HOLE_D/2-3,m=(a+b)/2;
  return {at:[A[0]+d[0]*m,A[1]+d[1]*m],dir:d,w:p.form==='s'?HANDLE.W:HANDLE.TANG_W,len:b-a};}
// метры резки по видам: {rows:[{key, mm, n, each}], total}; строки с нулём штук не входят, each — мм на одну надпись, значок или ручку; total — с гравировкой
function cutStats(parts){const S={};for(const k of ['outline','holes','slots','text','logo','engrave'])S[k]={key:k,mm:0,n:0,each:null};
  const add=(k,mm,n)=>{S[k].mm+=mm;S[k].n+=n;},len=C=>C.reduce((a,c)=>a+perim(c),0);
  for(const p of parts){add('outline',perim(p.pts),1);add('holes',p.holes.reduce((a,h)=>a+Math.PI*h[2],0),p.holes.length);
    const C=p.cuts||[];if(p.kind==='ear')add('slots',len(C),C.length);
    // у пластины в cuts сначала прорези текста, потом значка — порядок logoCuts
    if(p.kind==='plate'){const m=p.logo==='all'||p.logo==='text'?LOGO[p.side].text.length:0;if(m)add('text',len(C.slice(0,m)),1);if(C.length>m)add('logo',len(C.slice(m)),1);}
    if(p.engr&&p.engr.length)add('engrave',p.engr.reduce((a,z)=>a+Math.hypot(z[2]-z[0],z[3]-z[1]),0),1);}
  const rows=Object.values(S).filter(r=>r.n);rows.forEach(r=>{if(['text','logo','engrave'].includes(r.key))r.each=r.mm/r.n;});
  return {rows,total:rows.reduce((a,r)=>a+r.mm,0)};}
// раскладка группы id заказа o по шагам: yield {sheets, strip} — листов и полоса последнего листа с отступом, мм, у лучшей найденной раскладки (пока её нет — 0 и null); в конце — результат
// {sheets:[{items:[{id, name, pts, holes, cuts, engr, lab, along, tr}], used, len}], too:[name], W, H, stats:{sheets, fill, cutLen, pierces, mass, byKind, box, cuts}, empty, now}; W < H — лист стоит стоймя;
// now {sheets, too, box} — сколько вышло у нынешнего расчёта (packGen) до прижима: листов, не поместилось, «Занято»;
// box — «Занято»: [по X, по Y] последнего листа вместе с отступом, целые мм (листов нет — null)
// детали заказа для раскладки: [{id, no, pts, flip, shape, kind, side, part}] — id по порядку, part — деталь целиком (для подписи, DXF и цифр)
function orderItems(o,id){const items=[];orderParts(o,id).forEach(({part,n,flip})=>{for(let i=0;i<n;i++)items.push({id:items.length,no:part.name,pts:part.pts,flip,shape:part.name,kind:part.kind,side:part.side,part});});return items;}
function* runOrderGen(o,id,lim=LIMIT){const [W0,H0]=sheetWH(o,id),items=orderItems(o,id),labs=new Map(),byId=items.map(({part})=>{if(!labs.has(part))labs.set(part,{along:labelAlong(part),lab:labelPt(part)});return {part,...labs.get(part)};});
  const empty=!items.length;
  const N=empty?{sheets:[],too:[],W:W0,H:H0,box:null,now:{sheets:0,too:0,box:null}}:yield* layGen(items,W0,H0,o.gap,o.margin,o.place,lim),{W,H}=N;
  const sheets=N.sheets.map(s=>({used:s.used,len:s.len,items:s.items.map(it=>{const {part,lab,along:g}=byId[it.id],T=q=>trPt(it.tr,q),p=g&&T(g.at),q=g&&T([g.at[0]+g.dir[0],g.at[1]+g.dir[1]]);
    return {id:it.id,name:part.name,pts:it.pts,holes:part.holes.map(h=>[...T(h),h[2]]),cuts:(part.cuts||[]).map(c=>c.map(T)),engr:(part.engr||[]).map(z=>[...T([z[0],z[1]]),...T([z[2],z[3]])]),lab:T(lab),along:g&&{at:p,dir:[q[0]-p[0],q[1]-p[1]],w:g.w,len:g.len},tr:it.tr};})}));
  const placed=sheets.flatMap(s=>s.items.map(it=>byId[it.id].part)),byKind={};
  placed.forEach(p=>{byKind[p.name]=(byKind[p.name]||0)+1;});
  const stats={sheets:sheets.length,fill:sheets.length?sheets.reduce((a,s)=>a+s.used,0)/sheets.length:0,
    cutLen:placed.reduce((a,p)=>a+partCut(p),0),pierces:placed.reduce((a,p)=>a+1+p.holes.length+(p.cuts||[]).length,0),
    mass:placed.reduce((a,p)=>a+partArea(p)*partT(o,p),0)*1e-9*STEEL,byKind,box:N.box,cuts:cutStats(placed)};
  return {sheets,too:N.too.map(t=>byId[t.id].part.name),W,H,stats,empty,now:N.now};}
function runOrder(o,id){const g=runOrderGen(o,id);let v;do{v=g.next();}while(!v.done);return v.value;}
// итог по всем группам: листов, масса, кг, метры реза с гравировкой, мм, врезок
const groupTotals=L=>L.reduce((a,{stats:s})=>({sheets:a.sheets+s.sheets,mass:a.mass+s.mass,cut:a.cut+s.cuts.total,pierces:a.pierces+s.pierces}),{sheets:0,mass:0,cut:0,pierces:0});
// DXF группы: листы рядом по X через 100 мм; SHEET — контур листа, CUT — контуры и прорези (POLYLINE) и отверстия (CIRCLE), ENGRAVE — гравировка (LINE)
const SHEET_STEP=100;
function orderDxf(res){const e=[];
  res.sheets.forEach((s,i)=>{const ox=i*(res.W+SHEET_STEP);
    dxfPoly(e,[[0,0],[res.W,0],[res.W,res.H],[0,res.H]],'SHEET',ox,0);
    s.items.forEach(it=>{dxfPoly(e,it.pts,'CUT',ox,0);it.holes.forEach(h=>dxfCircle(e,h[0],h[1],h[2],'CUT',ox,0));(it.cuts||[]).forEach(c=>dxfPoly(e,c,'CUT',ox,0));if(it.engr.length)dxfSegs(e,it.engr,'ENGRAVE',ox,0);});});
  return dxfDoc(e);}
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const DXF_WHAT={plates:'plastiny',knife:'nozh',all:'vse'};
const dxfName=(o,id,d=new Date())=>`drovokol-usil-${DXF_WHAT[id]}-${id==='knife'?o.k:o.t}mm-${ymd(d)}${PLACE_OF[o.place].tail}.dxf`;
