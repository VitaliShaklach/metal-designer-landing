/* ---------- подсказки «?» у параметров заказа (#258) ----------
   TIPS: поле → {name, text}, TIP_FIG: рисунок, если его нет в самом блоке. Кнопка — одна на блок заказа: <button class="qm" data-tip="ПОЛЕ ПОЛЕ …">?</button>,
   в подсказке — тексты всех его полей по порядку (#303). У «Размещения» — своя, с одним полем.
   Рисунки строятся теми же функциями деталей (earPart, platePart, handlePart), что и раскладка; файлов-картинок нет. Ухо с размерами — ear.js, разрезы ножа и боковин — sharp.js */
// рисунок из деталей: items — [{pts, holes, cuts, cls, cutCls(i), dx, dy}], мм, Y вверх; o.sx — растяжение поперёк (для узких видов), o.pad — поля в долях шрифта [л, в, п, н]
function tipSVG(items,o={}){const sx=o.sx||1,mv=(p,it)=>[p[0]*sx+(it.dx||0),p[1]+(it.dy||0)],S=items.map(it=>({...it,pts:it.pts.map(p=>mv(p,it)),cuts:(it.cuts||[]).map(c=>c.map(p=>mv(p,it))),holes:(it.holes||[]).map(q=>[...mv(q,it),q[2]])}));
  const [a,b,c,d]=bounds(S.flatMap(it=>it.pts)),fs=Math.max(c-a,d-b)/16,pd=(o.pad||[1,1,1,1]).map(k=>k*fs),x0=a-pd[0],x1=c+pd[2],y0=b-pd[3],y1=d+pd[1],X=x=>x-x0,Y=y=>y1-y;
  return `<svg class="tipsvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f1(x1-x0)} ${f1(y1-y0)}" font-size="${f1(fs)}" role="img" aria-label="${escH(o.title||'Рисунок')}">`
    +S.map(it=>`<polygon points="${svgPts(it.pts,X,Y)}" class="${it.cls||'metal'}"/>`+it.holes.map(q=>`<circle cx="${f1(X(q[0]))}" cy="${f1(Y(q[1]))}" r="${f1(q[2]/2)}" class="hole"/>`).join('')
      +it.cuts.map((q,i)=>`<polygon points="${svgPts(q,X,Y)}" class="${it.cutCls?it.cutCls(i):'hole'}"/>`).join('')).join('')+(o.extra?o.extra(X,Y,fs):'')+`</svg>`;}
const tTxt=(X,Y,x,y,s,a='middle')=>`<text x="${f1(X(x))}" y="${f1(Y(y))}" class="tt" text-anchor="${a}">${escH(s)}</text>`;
const tLine=(X,Y,x1,y1,x2,y2,c)=>`<line x1="${f1(X(x1))}" y1="${f1(Y(y1))}" x2="${f1(X(x2))}" y2="${f1(Y(y2))}" class="${c}"/>`;
const rectOf=(x0,y0,x1,y1,cls)=>({pts:rectPts(x0,y0,x1,y1),cls});
const slotMid=e=>e.cuts.map(c=>{const [x0,,x1]=bounds(c);return (x0+x1)/2;});
/* ---------- рисунки подсказок ---------- */
// боковины «под колун» в четыре шага: полоска, потом разрезы ножа лезвием вниз в одном масштабе (barParts, sharp.js)
function barSteps(o){const L=HANDLE.BLADE_TO-HANDLE.BLADE_FROM,W=112,H=100,fs=6.6,z=66/(edgeOf(o)+BAR_UP+BAR_W+Math.max(10,.9*o.t+7)),X=x=>44+x*z,Y=y=>H-8-y*z,p=barParts(o,X,Y),{b,u0,u1,h,t,q}=p;
  const cell=(i,name,body)=>`<g transform="translate(${i%2*W} ${(i>>1)*H})"><text x="4" y="10" font-size="7.4" class="tt">${i+1}. ${name}</text>${body}</g>`;
  const note=(x,y,s,c)=>`<text x="${f1(X(h+t)+5)}" y="${f1(Y(y)+2)}" font-size="${fs}" class="tn ${c}">${s}</text><line x1="${f1(X(x))}" y1="${f1(Y(y))}" x2="${f1(X(h+t)+4)}" y2="${f1(Y(y))}" class="tn ${c}"/>`;
  const sw=W-34,sy=H/2,strip=`<rect x="8" y="${sy-2}" width="${sw}" height="${f1(sw*BAR_W/L)}" class="strip"/><text x="${8+sw/2}" y="${sy-6}" font-size="${fs}" class="tn cout" text-anchor="middle">${L}</text><text x="${sw+11}" y="${sy+2.5}" font-size="${fs}" class="tn cout">${BAR_W}</text><text x="8" y="${sy+14}" font-size="${fs}" class="tn">лист ${t} мм, 2 шт</text>`;
  const grind=[1,-1].map(s=>{const d=[t,SKEW[0]+SKEW[1]],e=.12;return `<line x1="${f1(X(s*(h-d[0]*e)))}" y1="${f1(Y(b-d[1]*e))}" x2="${f1(X(s*(h+t+d[0]*e)))}" y2="${f1(Y(u0+SKEW[1]+d[1]*e))}" class="edgel"/>`;}).join('');
  return `<svg class="tipsvg steps" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${2*W} ${2*H}" role="img" aria-label="Боковины: вырезать, приварить, снять угол, наточить">`
    +cell(0,'Вырезать',strip)
    +cell(1,'Приварить',p.knife+p.strips+p.back+p.front+p.red+note(h+t*.3,u1+q*.4,'сзади','cweld')+note(h+t*.2,u0-1,'спереди','cweld'))
    +cell(2,'Снять угол',p.knife+p.strips+p.back+p.front+p.off+grind+note(h+t*.85,u0+1.5,'снять','cgasket'))
    +cell(3,'Наточить',p.knife+p.ground+p.back+p.red+dimMark(X,Y,[-h-t,u1],[h+t,u1],8/z*1.1+q,String(wideOf(o)),'cout',fs,{from:1})+note(h*.4,b*.5,mmText(b)+' мм','cknife'))+`</svg>`;}
// где стоит распорка: рисунки в её блоке заказа (blocks.js), в подсказке их нет
const STRUT_FIG={
  back:o=>{const t=o.t,g=gapOf(o.k,o.play),q=strutAt(o.strutL,t),H=PLATE.H;
    return tipSVG([rectOf(0,0,t,H,'metal'),rectOf(t+g,0,2*t+g,H,'metal'),rectOf(t,q.y0,t+g,q.y1,'hl')],{sx:5,pad:[2,2,2,1],title:'Вид сзади: между пластинами распорка',
      extra:(X,Y,fs)=>tTxt(X,Y,(2*t+g)*5/2,H+fs*.6,'вид сзади')});},
  side:o=>{const q=strutAt(o.strutL,o.t),y=(q.y0+q.y1)/2;
    return tipSVG([platePart('R','none',o.t),rectOf(plateX(q.r1),q.y0,plateX(q.r0),q.y1,'hl')],{pad:[7,1,1,1],title:'Пластина сбоку, распорка вдоль шейки выделена',
      extra:(X,Y,fs)=>tLine(X,Y,-fs,q.y0,-fs,q.y1,'dl')+tLine(X,Y,-fs,q.y0,plateX(q.r1),q.y0,'dl')+tLine(X,Y,-fs,q.y1,plateX(q.r1),q.y1,'dl')+tTxt(X,Y,-fs*1.4,y,mmText(o.strutL)+' мм','end')});}};
/* листы подсказки «Размещение» в порядке PLACES: [[{pts, cls}…] × 4], cls: sheetbox — лист, hl — занятая полоса, metal — ручка, три уха и две пластины.
   Каждый край начинается в своём углу: правый — снизу справа, верхний — сверху слева. Правый и верхний — отражение левого и нижнего, поэтому туда кладутся
   заранее отражённые контуры: на листе все детали лежат обычной стороной вверх. Ручка A, отражённая — B: излом у обеих в одну сторону листа */
const PLACE_SHEET=[760,1250];
function placeSheets(o){const [W,H]=PLACE_SHEET,m=10,g=5,pw=PLATE.W+o.t-1;
  const sheet=(low,mir)=>{const C=p=>mir?p.pts.map(([x,y])=>[-x,y]):p.pts,at=(P,x,y,c=1,s=0,cls='metal')=>({pts:orientAt(P,false,c,s,x,y).pts,cls}),{len}=earPart(o.t,o.k,o.play),ear=C(earPart(o.t,o.k,o.play)),h=at(C(handlePart(mir?'B':'A',1,60,'s')),m,m,0,mir?-1:1),
      [,,hx,hy]=bbOf(h.pts),[px,py]=low?[hx+g,m]:[m,hy+g],[sw,sh]=low?[px+2*pw+g+m,hy+m]:[2*m+2*pw+g,py+PLATE.H+m];
    return [at(rectPts(0,0,W,H),0,0,1,0,'sheetbox'),at(rectPts(0,0,sw,sh),0,0,1,0,'hl'),h,...[0,1,2].map(i=>at(ear,m,m+i*(len+g),0,1)),...['L','R'].map((s,i)=>at(C(platePart(s,'none',o.t)),px+i*(pw+g),py))];};
  const flip=(A,f)=>A.map(q=>({...q,pts:q.pts.map(f)}));
  return [sheet(false,false),flip(sheet(false,true),([x,y])=>[W-x,y]),sheet(true,false),flip(sheet(true,true),([x,y])=>[x,H-y])];}
const TIP_FIG={
  metal:o=>{const e=earPart(o.t,o.k,o.play),c=slotMid(e)[0],r=EAR.W/2,t=o.t;
    return tipSVG([{...e},rectOf(c-t/2,r-TENON.h/2,c+t/2,r+TENON.h/2,'hl')],{pad:[1,3,1,1],title:'Шип пластины в пазу уха, толщина металла выделена',
      extra:(X,Y)=>tLine(X,Y,c-t/2,EAR.W+3,c+t/2,EAR.W+3,'dl')+tTxt(X,Y,c,EAR.W+6,'металл '+mmText(t)+' мм')});},
  sheet:o=>{const [W,H]=sheetWH(o),g=o.margin;
    return tipSVG([{pts:rectPts(0,0,W,H),cls:'sheetbox'},{...platePart('R','none',o.t),dx:g,dy:g},{...earPart(o.t,o.k,o.play),dx:g+110,dy:g}],{pad:[1,1.4,4.8,1.6],title:`Лист ${W} × ${H} с деталями`,
      extra:(X,Y,fs)=>tTxt(X,Y,W/2,-fs*1.1,mmText(W)+' мм')+tTxt(X,Y,W+fs*.3,H/2,mmText(H)+' мм','start')});},
  ksheet:o=>{const [W,H]=sheetWH(o,o.t===o.k?'all':'knife'),g=o.margin,h=firstHandle(o),p=handlePart(h.type,h.prof,h.len,h.form),[x0,y0]=bounds(p.pts);
    return tipSVG([{pts:rectPts(0,0,W,H),cls:'sheetbox'},{...p,dx:g-x0,dy:g-y0}],{pad:[1,1.4,4.8,1.6],title:`Лист ${W} × ${H} с ножом`,
      extra:(X,Y,fs)=>tTxt(X,Y,W/2,-fs*1.1,mmText(W)+' мм')+tTxt(X,Y,W+fs*.3,H/2,mmText(H)+' мм','start')});},
  knife:o=>{const e=earPart(o.t,o.k,o.play),c=e.len/2,k=o.k;
    return tipSVG([{...e},rectOf(c-k/2,4,c+k/2,EAR.W-4,'hl')],{pad:[1,3,1,1],title:'Нож между пазами уха, толщина ножа выделена',
      extra:(X,Y)=>tLine(X,Y,c-k/2,EAR.W+3,c+k/2,EAR.W+3,'dl')+tTxt(X,Y,c,EAR.W+6,'нож '+k+' мм')});},
  gap:o=>{const g=o.gap,e=earPart(o.t,o.k,o.play);
    return tipSVG([{...e},{...e,dy:EAR.W+g},rectOf(0,EAR.W,e.len,EAR.W+g,'hl')],{pad:[1,1,4.5,1],title:'Две детали, зазор между ними выделен',
      extra:(X,Y)=>tTxt(X,Y,e.len+4,EAR.W+g/2-2,mmText(g)+' мм','start')});},
  margin:o=>{const g=o.margin,e=earPart(o.t,o.k,o.play),sw=e.len+g+40,sh=EAR.W+g+30;
    return tipSVG([{pts:rectPts(0,0,sw,sh),cls:'sheetbox'},rectOf(0,0,g,sh,'hl'),rectOf(0,0,sw,g,'hl'),{...e,dx:g,dy:g}],{pad:[1,1,1,1],title:'Угол листа, поле по краю выделено',
      extra:(X,Y,fs)=>tTxt(X,Y,sw/2,sh-fs*.6,'поле '+mmText(g)+' мм')});},
  ears:o=>{const e=earPart(o.t,o.k,o.play),r=EAR.W/2,t=o.t;
    return tipSVG([{...e},...slotMid(e).map(c=>rectOf(c-t/2,r-TENON.h/2,c+t/2,r+TENON.h/2,'hl'))],{pad:[1,1,1,1],title:'Ухо, в пазах два шипа пластин'});},
  strutW:o=>{const t=o.t,g=gapOf(o.k,o.play),w=strutWOf(o),c=t+g/2,h=26;
    return tipSVG([rectOf(0,0,t,h,'metal'),rectOf(t+g,0,2*t+g,h,'metal'),rectOf(c-w/2,h/2-t/2,c+w/2,h/2+t/2,'hl')],{pad:[5,2.6,5,2.2],title:'Вид сверху: распорка между пластинами',
      extra:(X,Y,fs)=>tTxt(X,Y,c,h+fs,`распорка ${mmText(w)} мм`)+tTxt(X,Y,c,-fs*1.4,`щель ${mmText(g)} мм`)});},
  edge:o=>sharpSVG(o.k,edgeOf(o)),
  bars:o=>barSteps(o),
  play:o=>earSVG(o,false),
  handles:o=>{const h=firstHandle(o),p=h.prof,A=handlePart('A',p,60,h.form),B=handlePart('B',p,60,h.form),[,ay0,,ay1]=bounds(A.pts),[,by0,,by1]=bounds(B.pts),dy=ay0-by1-30,ang=HANDLE_PROFILES[p].angle+'°';
    return tipSVG([{...A},{...B,dy}],{pad:[3,1,1,1],title:`Ручки A и B, профиль ${p}, излом выделен`,
      extra:(X,Y,fs)=>[[A,0],[B,dy]].map(([q,k])=>tLine(X,Y,q.bladeEdge[0][0],q.bladeEdge[0][1]+k,q.bladeEdge[1][0],q.bladeEdge[1][1]+k,'blade')+`<circle cx="${f1(X(q.axis[1][0]))}" cy="${f1(Y(q.axis[1][1]+k))}" r="${f1(fs*.55)}" class="hl"/>`+tTxt(X,Y,q.axis[1][0],q.axis[1][1]+k+(q.type==='A'?1:-1)*(fs*2.4),ang)).join('')
        +tTxt(X,Y,-fs*1.2,(ay0+ay1)/2,'A','end')+tTxt(X,Y,-fs*1.2,(by0+by1)/2+dy,'B','end')});},
  // четыре листа рядом, по краям из списка (placeSheets): занятая полоса выделена
  placement:o=>{const W=PLACE_SHEET[0],step=W+160;
    return tipSVG(placeSheets(o).flatMap((A,i)=>A.map(q=>({...q,dx:i*step}))),{pad:[.3,.3,.3,1.5],title:'Четыре листа: полоса вверх по левому краю, вверх по правому, вдоль нижнего и вдоль верхнего',
      extra:(X,Y,fs)=>['слева','справа','снизу','сверху'].map((s,i)=>tTxt(X,Y,i*step+W/2,-fs*1.1,s)).join('')});}};
const TIPS={
  metal:{name:'Толщина пластин',text:'Из этого листа режутся пластины, уши, распорка и полоски боковин. От толщины зависят длина шипов и ширина пазов в ухе'},
  knife:{name:'Толщина ножа',text:'Нож режется из своего листа; толщина та же, что у пластин, — из общего. От толщины зависят щель между пластинами, пазы в ухе и линия заточки'},
  sheet:{name:'Лист для пластин',text:'Размер листа, на который ложатся пластины, уши, распорка и полоски, а при одинаковой толщине — и нож. Есть обрезок — выберите «Свой размер» и впишите его'},
  own:{name:'Свой лист',text:'Размеры вашего обрезка. Порядок неважен: длинная сторона определится сама'},
  ksheet:{name:'Лист для ножа',text:'У ножа своя толщина, поэтому свой лист и свой DXF. Толщины одинаковые — нож ложится на лист пластин, это поле не работает'},
  kown:{name:'Свой лист для ножа',text:'Размеры обрезка под нож. Порядок неважен: длинная сторона определится сама'},
  gap:{name:'Между деталями',text:'Расстояние между соседними деталями на листе. Обычно 5 мм; меньше — только если разрешил резчик'},
  margin:{name:'От края листа',text:'Отступ от края листа, туда детали не заходят'},
  platesL:{name:'Пластин левых',text:'Левая: стена слева, если смотреть снаружи. На один дровокол — одна левая и одна правая'},
  platesR:{name:'Пластин правых',text:'Правая: стена справа. Зеркало левой, лого читается одинаково'},
  logo:{name:'Лого, что резать',text:'Прорезается насквозь: надпись LOFT KAVERLAND, значок или оба'},
  side:{name:'Лого, где',text:'На каких пластинах резать лого. Одно на весь заказ'},
  ears:{name:'Уши к стене',text:'Держат дровокол на стене, пластины входят в них шипами. На один дровокол — три'},
  struts:{name:'Распорки',text:'Полоса между пластинами вдоль шейки: держит щель, чтобы пластины не гнулись. На один дровокол — одна'},
  strutL:{name:'Длина распорки',text:'От 50 до 405 мм. Целая доходит до самого верха пластины, короткая встаёт по середине того же места'},
  strutW:{name:'Ширина распорки',text:'Пусто — ровно по щели, так и надо. Уже — не достанет до пластин, шире — раздвинет их. Сменили толщину ножа — снова по щели'},
  play:{name:'Ход ножа',text:'Зазор, с которым нож ходит между пластинами. Щель = нож + ход, прокладка с каждой стороны — половина хода. <b>Двигает пазы в ухе:</b> больше ход — пазы дальше друг от друга. Вместе с ними меняется ширина распорки'},
  edge:{name:'Заточка ножа',text:'Сколько снимать от кромки и какой угол выйдет. Обычно 35°; острее или тупее — нажмите вариант. Другой нож — угол держится, миллиметры новые, с шагом 0,5. На ноже гравируется линия, досюда точить; на картинках она красная. Линия только с одной стороны: вторую лазер не видит, разметьте её сами. Оценка словом примерная, на деле не проверена'},
  bars:{name:'Боковины «под колун»',text:'По полоске с каждой стороны ножа: полено раскалывает шире. Передний край — на 3 мм выше линии заточки: туда ляжет шов. Варить кругом сплошным швом: сзади, спереди и с торцов. Сначала прихватить обе полоски, потом варить стороны по очереди: так нож меньше поведёт. Потом болгаркой снять угол: от линии, через шов, до бока полоски на 6 мм выше её края, ребро скруглить'},
  handles:{name:'Ручки',text:'Тип: A — излом к лезвию, B — от лезвия. Профиль 1–5: угол излома, от 160° до 178°. Длина 60, 70 или 80 см: прибавка уходит в рукоять. С сужением — конец под трубу, без сужения — под накладки'},
  placement:{name:'Размещение',text:'С какого края занимать лист: узкой полосой вверх или низкой полосой вдоль. Правый и верхний край — если лист лежит к вам другой стороной'}};
const tipFig=(k,o)=>TIP_FIG[k]?TIP_FIG[k](o):'';

/* ---------- поведение: одна подсказка на странице, подсветка пазов ---------- */
let TIP={btn:null,pinned:false,off:0},HL={focus:false,until:0,tm:0},TIP_O=()=>ORDER;
const tipHL=()=>HL.focus||Date.now()<HL.until;
const tipKeys=b=>b.dataset.tip.split(' '),tipHost=e=>e.closest('.ob')||e.closest('label');
function tipRender(){if(!TIP.btn)return;const o=TIP_O();document.querySelectorAll('#tip .tipfig').forEach(d=>{const k=d.dataset.fig;if(k==='play')earPaint(d,o,tipHL());else d.innerHTML=tipFig(k,o);});}
// подсказка блока — слева от него, если там есть место: поля блока видны, пока читаешь; иначе под заголовком, как у обычного поля
function tipPlace(){const t=$('tip'),b=TIP.btn;if(!b||t.hidden)return;const ob=b.closest('.ob'),a=(ob?ob.querySelector('summary'):b.closest('label')||b).getBoundingClientRect(),vw=document.documentElement.clientWidth,vh=innerHeight,w=Math.min(ob?400:340,vw-16),side=ob&&a.left-w-16>=0;
  if(!side&&(a.bottom<0||a.top>vh)){tipClose();return;}   // заголовок ушёл с экрана: на телефоне подсказка осталась бы без своего «?»
  // под заголовком или над ним — где больше места: сам «?» остаётся виден, повторное нажатие закрывает. Длинная подсказка прокручивается внутри
  const below=vh-14-a.bottom,above=a.top-14;t.style.width=w+'px';t.style.maxHeight=(vh-16)+'px';let h=t.offsetHeight;const up=!side&&h>below&&above>below;
  if(!side){h=Math.min(h,Math.max(160,up?above:below));t.style.maxHeight=h+'px';}
  const y=Math.max(8,Math.min(side?a.top:up?a.top-6-h:a.bottom+6,vh-8-h));
  t.style.left=(side?a.left-w-8:Math.min(Math.max(8,a.left),vw-w-8))+'px';t.style.top=y+'px';}
function tipOpen(b,pin){clearTimeout(TIP.off);if(TIP.btn===b){if(pin)TIP.pinned=true;return;}tipClose();const K=tipKeys(b);TIP.btn=b;TIP.pinned=!!pin;b.setAttribute('aria-expanded','true');
  const t=$('tip');t.setAttribute('aria-label',b.getAttribute('aria-label'));t.innerHTML=K.map(k=>`<section>${K.length>1?`<b class="tipname">${TIPS[k].name}</b>`:''}<p class="tiptext">${TIPS[k].text}</p>${TIP_FIG[k]?`<div class="tipfig" data-fig="${k}"></div>`:''}</section>`).join('');t.hidden=false;t.scrollTop=0;tipRender();tipPlace();}
function tipClose(){if(!TIP.btn)return;TIP.btn.setAttribute('aria-expanded','false');TIP.btn=null;TIP.pinned=false;$('tip').hidden=true;}
// порядок заказа поменялся — открытая подсказка перерисовывается по новым числам
function tipsRefresh(){tipRender();tipPlace();}
// подсветка пазов: пока «Ход ножа» в фокусе и 2 секунды после изменения; рисунок уха — большой и в подсказке
function tipHLSync(){earPaint($('earSvg'),TIP_O(),tipHL());if(TIP.btn&&tipKeys(TIP.btn).includes('play'))tipRender();}
function tipsInit(getO){TIP_O=getO;const t=document.createElement('div');t.id='tip';t.className='tip';t.setAttribute('role','dialog');t.hidden=true;document.body.appendChild(t);
  const hover=matchMedia('(hover:hover)'),qm=e=>e.target.closest&&e.target.closest('.qm'),keep=e=>TIP.btn&&(e.closest('#tip')||TIP.btn.closest('.ob')?.contains(e)),later=()=>{clearTimeout(TIP.off);TIP.off=setTimeout(()=>{if(!TIP.pinned)tipClose();},200);};
  document.addEventListener('mouseover',e=>{const b=qm(e);if(b&&hover.matches&&!TIP.pinned)tipOpen(b,false);else if(keep(e.target))clearTimeout(TIP.off);});
  document.addEventListener('mouseout',e=>{if((qm(e)||keep(e.target))&&!TIP.pinned)later();});
  document.addEventListener('focusin',e=>{const b=qm(e);if(b)tipOpen(b,false);});
  document.addEventListener('focusout',e=>{if(qm(e)&&!TIP.pinned)tipClose();});
  document.addEventListener('click',e=>{const b=qm(e);if(!b)return;e.preventDefault();e.stopPropagation();if(TIP.btn===b&&TIP.pinned)tipClose();else tipOpen(b,true);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')tipClose();});
  document.addEventListener('pointerdown',e=>{if(!TIP.btn||e.target.closest('#tip')||qm(e))return;if(tipHost(e.target)!==tipHost(TIP.btn))tipClose();});
  addEventListener('resize',tipPlace);addEventListener('scroll',tipPlace,{passive:true});
  const pl=$('oPlay');pl.addEventListener('focus',()=>{HL.focus=true;tipHLSync();});pl.addEventListener('blur',()=>{HL.focus=false;tipHLSync();});
  pl.addEventListener('input',()=>{HL.until=Date.now()+2000;clearTimeout(HL.tm);HL.tm=setTimeout(tipHLSync,2050);tipHLSync();});}
