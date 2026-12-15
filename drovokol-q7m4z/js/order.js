/* ---------- заказ: что режем, на чём и с каким зазором ----------
   Заказ задаётся в панели «Заказ», в браузере не запоминается (решение грилинга 4), кроме края листа (#260, ui.js). Металл один на весь заказ, геометрию не меняет (решение 1). */
const METALS=[3,4,5,6];
// листы — как у коня: длинная сторона по X раскладки
const SHEETS={'1000x2000':[1000,2000],'1250x2500':[1250,2500],'1500x3000':[1500,3000],'1500x6000':[1500,6000]};
// зазор и отступ — как у коня (лазер: 5 мм между деталями, 10 мм от края листа)
// при открытии — один комплект: 2 пластины, 3 уха, ручка A1-60 без сужения, распорок нет; лого одно на весь заказ: logo — что резать, side — на каких пластинах
const ORDER_DEFAULT={t:5,sheet:'1250x2500',sw:1250,sl:2500,gap:5,margin:10,place:'left',platesL:1,platesR:1,play:3,logo:'all',side:'both',ears:3,struts:0,
  handles:[{type:'A',prof:1,len:60,form:'s',n:1}]};
// размещение на листе: вверх по левому | по правому краю, вдоль нижнего | верхнего края.
// dir — какую полосу считать ('up' — вдоль левого края, 'low' — вдоль нижнего), half — повернуть готовый лист на 180°, tail — край в имени файла DXF
const PLACE_OF={left:{dir:'up',half:false,tail:''},right:{dir:'up',half:true,tail:'-sprava'},bottom:{dir:'low',half:false,tail:'-snizu'},top:{dir:'low',half:true,tail:'-sverhu'}};
const PLACES=Object.keys(PLACE_OF);
const MIN_SHEET=100;   // сторона своего листа — не меньше, мм
const LOGOS=['all','text','icon','none'],LOGO_SIDES=['both','L','R'];
const cnt=v=>{const n=Math.floor(+v);return Number.isFinite(n)&&n>0?n:0;};   // количество: целое ≥ 0, пустое и отрицательное — 0
const num=(v,prev,min)=>{if(v===''||v==null)return prev;const n=+v;return Number.isFinite(n)&&n>=min?n:prev;};   // размер: пустое или ниже min — прошлое значение
const playOf=(v,prev)=>{const n=v===''||v==null?NaN:+v;return Number.isFinite(n)?Math.min(6,Math.max(1,Math.round(n*2)/2)):prev;};   // ход ножа: 1…6 мм, шаг 0,5
// лого пластины стороны side ('L' | 'R') по заказу
const plateLogo=(o,side)=>o.side==='both'||o.side===side?o.logo:'none';
// привести заказ к правильному виду; prev — прошлый заказ (откуда брать значения на место пустых)
function normOrder(o,prev=ORDER_DEFAULT){const t=METALS.includes(+o.t)?+o.t:prev.t,sheet=o.sheet==='own'||SHEETS[o.sheet]?o.sheet:prev.sheet;
  const sw=num(o.sw,prev.sw,MIN_SHEET),sl=num(o.sl,prev.sl,MIN_SHEET),gap=num(o.gap,prev.gap,1),margin=num(o.margin,prev.margin,0);
  return {t,sheet,sw,sl,gap,margin,place:PLACES.includes(o.place)?o.place:prev.place,platesL:cnt(o.platesL),platesR:cnt(o.platesR),play:playOf(o.play,prev.play),
    logo:LOGOS.includes(o.logo)?o.logo:prev.logo,side:LOGO_SIDES.includes(o.side)?o.side:prev.side,
    ears:cnt(o.ears),struts:cnt(o.struts),handles:normHandles(o.handles||[])};}
// строки ручек: одинаковые варианты складываются, порядок — как в панели; form 't' — с сужением (и если не задана), 's' — без
function normHandles(L){const out=[];L.forEach(h=>{if(!(h.type==='A'||h.type==='B')||!HANDLE_PROFILES[+h.prof]||!HANDLE_LENS.includes(+h.len))return;const n=cnt(h.n),form=h.form==='s'?'s':'t',q=out.find(x=>x.type===h.type&&x.prof===+h.prof&&x.len===+h.len&&x.form===form);
  if(q)q.n+=n;else out.push({type:h.type,prof:+h.prof,len:+h.len,form,n});});return out;}
// размеры листа [длинная, короткая], мм
function sheetWH(o){const s=o.sheet==='own'?[o.sw,o.sl]:SHEETS[o.sheet]||SHEETS['1250x2500'];return [Math.max(...s),Math.min(...s)];}
// ключ задания для «Рассчитать»: всё, от чего раскладка и DXF были бы другими. Выбор миниатюры и вкладка в него не входят
function orderKey(o){const [W,H]=sheetWH(o);return JSON.stringify([o.t,W,H,o.gap,o.margin,o.place,o.platesL,o.platesR,o.play,o.logo,o.side,o.ears,o.struts,o.handles.filter(h=>h.n>0).map(h=>[h.type,h.prof,h.len,h.form,h.n])]);}
// детали заказа: [{part, n, flip}] — flip: можно ли раскладке класть деталь зеркально. Пластины, уши и распорки прорезаны насквозь — можно;
// ручки — только поворот: зеркальная A стала бы B (лезвие не у той кромки)
function orderParts(o){const out=[],add=(n,part,flip=true)=>{if(n>0)out.push({part:part(),n,flip});};
  add(o.platesL,()=>platePart('L',plateLogo(o,'L'),o.t));add(o.platesR,()=>platePart('R',plateLogo(o,'R'),o.t));
  o.handles.forEach(h=>add(h.n,()=>handlePart(h.type,h.prof,h.len,h.form),false));
  add(o.ears,()=>earPart(o.t,o.play));add(o.struts,()=>strutPart(o.t,o.play));return out;}

/* ---------- «Что купить»: покупное по заказу, в DXF его нет ----------
   Таблица — из спеки docs/superpowers/specs/2026-12-13-drovokol-v2-design.md. Ось ручки M12: пакет 3 × металл + ход + 18, вверх до 5 мм;
   тонкая шайба — не толще половины хода ножа. Труба — только ручкам с сужением, накладки — только без. Строки с нулём не показываются */
const axleLen=(t,play)=>Math.ceil((3*t+play+18)/5)*5;
const mmText=v=>String(v).replace('.',',');
function buyList(o){const out=[],tubes=new Map(),pads=new Map(),add=(name,size,n)=>{if(n>0)out.push({name,size,n});};
  o.handles.forEach(h=>{if(h.n>0){const m=h.form==='s'?pads:tubes,L=tangLen(h.prof,h.len);m.set(L,(m.get(L)||0)+h.n);}});
  const byLen=m=>[...m].sort((a,b)=>a[0]-b[0]),hn=o.handles.reduce((a,h)=>a+h.n,0);
  add('Болт M12 — ось ручки',`M12 × ${axleLen(o.t,o.play)}`,hn);
  add('Гайка M12 самоконтрящаяся','M12',hn);
  add('Шайба M12 наружная','M12',2*hn);
  add('Шайба M12 тонкая — между ножом и пластинами',`до ${mmText(o.play/2)} мм`,2*hn);
  byLen(tubes).forEach(([L,n])=>add('Труба рукояти Ø28 × 2',`${L} мм`,n));
  byLen(pads).forEach(([L,n])=>add('Накладка на ручку',`${L} мм`,2*n));
  add('Болт M6 с гайкой или заклёпка','M6 / Ø6',3*hn);
  add('Анкер M8 — ухо к стене','под Ø10',2*o.ears);
  add('Саморез — ухо к стене','до 5,5 мм, под Ø6',2*o.ears);
  return out;}
