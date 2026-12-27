/* ---------- заказ: что режем, на чём и с каким зазором ----------
   Заказ задаётся в панели «Заказ», в браузере не запоминается, кроме края листа (ui.js).
   Толщин две: t — пластины, уши, распорка и полоски боковин, k — нож. У каждой свой лист, свой расчёт и свой DXF (orderGroups); толщины равны — всё вместе на листе пластин. */
const METALS=[3,4,5,6,7,8,9,10];
// листы — как у коня: длинная сторона по X раскладки
const SHEETS={'1000x2000':[1000,2000],'1250x2500':[1250,2500],'1500x3000':[1500,3000],'1500x6000':[1500,6000]};
// зазор и отступ — как у коня (лазер: 5 мм между деталями, 10 мм от края листа)
// при открытии — один комплект: 2 пластины, 3 уха, распорка, ручка B1-60 без сужения; лого одно на весь заказ: logo — что резать, side — на каких пластинах.
// null — по расчёту: strutW — по щели, edge (линия заточки) — под угол 35°, bars (полоски боковин) — 2 на каждый нож с галочкой bar
const ORDER_DEFAULT={t:5,k:10,sheet:'1250x2500',sw:1250,sl:2500,kSheet:'1250x2500',kSW:1250,kSL:2500,gap:5,margin:10,place:'left',platesL:1,platesR:1,play:3,logo:'all',side:'both',
  ears:3,struts:1,strutL:STRUT.len,strutW:null,edge:null,bars:null,handles:[{type:'B',prof:1,len:60,form:'s',bar:false,n:1}]};
const STRUT_W=[3,30],EDGE=[4,24];   // границы своей ширины распорки и своей кромки заточки, мм
// размещение на листе: вверх по левому | по правому краю, вдоль нижнего | верхнего края.
// dir — какую полосу считать ('up' — вдоль левого края, 'low' — вдоль нижнего), half — повернуть готовый лист на 180°, tail — край в имени файла DXF
const PLACE_OF={left:{dir:'up',half:false,tail:''},right:{dir:'up',half:true,tail:'-sprava'},bottom:{dir:'low',half:false,tail:'-snizu'},top:{dir:'low',half:true,tail:'-sverhu'}};
const PLACES=Object.keys(PLACE_OF);
const MIN_SHEET=100;   // сторона своего листа — не меньше, мм
const LOGOS=['all','text','icon','none'],LOGO_SIDES=['both','L','R'];
const cnt=v=>{const n=Math.floor(+v);return Number.isFinite(n)&&n>0?n:0;};   // количество: целое ≥ 0, пустое и отрицательное — 0
const num=(v,prev,min)=>{if(v===''||v==null)return prev;const n=+v;return Number.isFinite(n)&&n>=min?n:prev;};   // размер: пустое или ниже min — прошлое значение
const lim05=(v,prev,min,max)=>{const n=v===''||v==null?NaN:+v;return Number.isFinite(n)?Math.min(max,Math.max(min,Math.round(n*2)/2)):prev;};   // размер в границах, шаг 0,5; пустой — prev
// лого пластины стороны side ('L' | 'R') по заказу
const plateLogo=(o,side)=>o.side==='both'||o.side===side?o.logo:'none';
// привести заказ к правильному виду; prev — прошлый заказ (откуда брать значения на место пустых)
function normOrder(o,prev=ORDER_DEFAULT){const metal=(v,p)=>METALS.includes(+v)?+v:p,sheet=(v,p)=>v==='own'||SHEETS[v]?v:p,side=(v,p)=>num(v,p,MIN_SHEET);
  return {t:metal(o.t,prev.t),k:metal(o.k,prev.k),sheet:sheet(o.sheet,prev.sheet),sw:side(o.sw,prev.sw),sl:side(o.sl,prev.sl),kSheet:sheet(o.kSheet,prev.kSheet),kSW:side(o.kSW,prev.kSW),kSL:side(o.kSL,prev.kSL),
    gap:num(o.gap,prev.gap,1),margin:num(o.margin,prev.margin,0),place:PLACES.includes(o.place)?o.place:prev.place,platesL:cnt(o.platesL),platesR:cnt(o.platesR),play:lim05(o.play,prev.play,1,6),
    logo:LOGOS.includes(o.logo)?o.logo:prev.logo,side:LOGO_SIDES.includes(o.side)?o.side:prev.side,
    ears:cnt(o.ears),struts:cnt(o.struts),strutL:lim05(o.strutL,STRUT.len,STRUT.min,STRUT.len),strutW:lim05(o.strutW,null,...STRUT_W),edge:lim05(o.edge,null,...EDGE),
    bars:o.bars===''||o.bars==null?null:cnt(o.bars),handles:normHandles(o.handles||[])};}
const strutWOf=o=>o.strutW??gapOf(o.k,o.play);   // ширина распорки: своя или по щели
const edgeOf=o=>o.edge??edgeAuto(o.k);           // линия заточки от кромки: своя или по расчёту
const barsAuto=o=>2*o.handles.reduce((a,h)=>a+(h.bar?h.n:0),0);   // полосок по ножам: с двух сторон каждого ножа с боковинами
const barsOf=o=>o.bars??barsAuto(o);
const wideOf=o=>o.k+2*o.t;   // нож с боковинами, общая ширина
// строки ручек: одинаковые варианты складываются, порядок — как в панели; form 't' — с сужением (и если не задана), 's' — без; bar — с боковинами
function normHandles(L){const out=[];L.forEach(h=>{if(!(h.type==='A'||h.type==='B')||!HANDLE_PROFILES[+h.prof]||!HANDLE_LENS.includes(+h.len))return;const n=cnt(h.n),form=h.form==='s'?'s':'t',bar=!!h.bar,q=out.find(x=>x.type===h.type&&x.prof===+h.prof&&x.len===+h.len&&x.form===form&&x.bar===bar);
  if(q)q.n+=n;else out.push({type:h.type,prof:+h.prof,len:+h.len,form,bar,n});});return out;}
// группы заказа по толщине: у каждой свой расчёт и свой DXF; толщины равны — одна группа 'all' на листе пластин
function orderGroups(o){const g=(id,t,what)=>({id,t,title:`${what}, ${t} мм`});return o.t===o.k?[g('all',o.t,'Все детали')]:[g('plates',o.t,'Пластины'),g('knife',o.k,'Нож')];}
// размеры листа группы id [длинная, короткая], мм
function sheetWH(o,id){const [sh,w,l]=id==='knife'?[o.kSheet,o.kSW,o.kSL]:[o.sheet,o.sw,o.sl],s=sh==='own'?[w,l]:SHEETS[sh]||SHEETS['1250x2500'];return [Math.max(...s),Math.min(...s)];}
// ключ задания для «Рассчитать»: всё, от чего раскладка и DXF были бы другими. Выбор миниатюры и вкладка в него не входят.
// Лист ножа — только при разных толщинах, размеры распорки — только когда распорки есть
function orderKey(o){return JSON.stringify([o.t,o.k,orderGroups(o).map(g=>sheetWH(o,g.id)),o.gap,o.margin,o.place,o.platesL,o.platesR,o.play,o.logo,o.side,o.ears,o.struts,o.struts>0?[o.strutL,strutWOf(o)]:0,
  edgeOf(o),barsOf(o),o.handles.filter(h=>h.n>0).map(h=>[h.type,h.prof,h.len,h.form,h.bar,h.n])]);}
// детали группы id (без id — всего заказа): [{part, n, flip}] — flip: можно ли раскладке класть деталь зеркально. Пластины, уши, распорки и полоски — можно;
// ручки — только поворот: зеркальная A стала бы B (лезвие не у той кромки)
function orderParts(o,id){const out=[],add=(n,part,flip=true)=>{if(n>0)out.push({part:part(),n,flip});};
  add(o.platesL,()=>platePart('L',plateLogo(o,'L'),o.t));add(o.platesR,()=>platePart('R',plateLogo(o,'R'),o.t));
  o.handles.forEach(h=>add(h.n,()=>handlePart(h.type,h.prof,h.len,h.form,{k:o.k,edge:o.edge,bar:h.bar}),false));
  add(o.ears,()=>earPart(o.t,o.k,o.play));add(o.struts,()=>strutPart(o.strutL,strutWOf(o)));add(barsOf(o),barPart);
  return id==='plates'||id==='knife'?out.filter(x=>(x.part.kind==='handle')===(id==='knife')):out;}
const partT=(o,part)=>part.kind==='handle'?o.k:o.t;   // толщина детали

/* ---------- «Что купить»: покупное по заказу, в DXF его нет ----------
   Ось ручки M12: пакет 2 × пластина + нож + ход + 18, вверх до 5 мм; болтов M6 — по числу отверстий на хвостовике;
   тонкая шайба — не толще половины хода ножа. Труба — только ручкам с сужением, накладки — только без. Строки с нулём не показываются */
const axleLen=(t,k,play)=>Math.ceil((2*t+k+play+18)/5)*5;
const TANG_BOLTS=2;
const mmText=v=>String(v).replace('.',',');
function buyList(o){const out=[],tubes=new Map(),pads=new Map(),add=(name,size,n)=>{if(n>0)out.push({name,size,n});};
  o.handles.forEach(h=>{if(h.n>0){const m=h.form==='s'?pads:tubes,L=tangLen(h.prof,h.len);m.set(L,(m.get(L)||0)+h.n);}});
  const byLen=m=>[...m].sort((a,b)=>a[0]-b[0]),hn=o.handles.reduce((a,h)=>a+h.n,0);
  add('Болт M12 — ось ручки',`M12 × ${axleLen(o.t,o.k,o.play)}`,hn);
  add('Гайка M12 самоконтрящаяся','M12',hn);
  add('Шайба M12 наружная','M12',2*hn);
  add('Шайба M12 тонкая — между ножом и пластинами',`до ${mmText(o.play/2)} мм`,2*hn);
  byLen(tubes).forEach(([L,n])=>add('Труба рукояти Ø28 × 2',`${L} мм`,n));
  byLen(pads).forEach(([L,n])=>add('Накладка на ручку',`${L} мм`,2*n));
  add('Болт M6 с гайкой или заклёпка','M6 / Ø6',TANG_BOLTS*hn);
  add('Анкер M8 — ухо к стене','под Ø10',2*o.ears);
  add('Саморез — ухо к стене','до 5,5 мм, под Ø6',2*o.ears);
  return out;}
