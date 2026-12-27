/* ---------- подсказки «?» у параметров заказа (#258) ----------
   Таблица TIPS: ключ → {name, text, fig}. Кнопка в разметке: <button class="qm" data-tip="КЛЮЧ">?</button> внутри подписи поля.
   Рисунки строятся теми же функциями деталей (earPart, platePart, handlePart, strutPart), что и раскладка; файлов-картинок нет. */
/* поля рисунка уха и его низ — в единицах рисунка */
const EAR_MX=14,EAR_Y0=66;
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
// ухо с пазами: паз — многоугольник с классом slot; сдвиг от положения при ходе 0 задаётся transform, поэтому паз плавно едет при смене хода
function earDyn(o){const L=earPart(o.t,o.k,o.play).len,d=o.t+gapOf(o.k,o.play),m=d/2,xl=EAR_MX+L/2-m,xr=EAR_MX+L/2+m,y=EAR_Y0-EAR.W-9,f=f1;
  return {len:L,gap:f(d),sh:f(o.play/2),xl:f(xl),xr:f(xr),y:f(y),awl:`${f(xl-12)},${f(y)} ${f(xl-5)},${f(y-3.5)} ${f(xl-5)},${f(y+3.5)}`,awr:`${f(xr+12)},${f(y)} ${f(xr+5)},${f(y-3.5)} ${f(xr+5)},${f(y+3.5)}`,tx:f(EAR_MX+L/2),ty:f(y-5),label:mmText(f(d))+' мм'};}
function earMark(o,hl=false){const d=earDyn(o),e=earPart(o.t,o.k,o.play),L=d.len,X=x=>f1(x+EAR_MX),Y=y=>f1(EAR_Y0-y),r=EAR.W/2,sk=EAR_Y0-r-(TENON.h+TENON.clear)/2;
  return `<svg class="tipsvg ear${hl?' hl':''}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L+2*EAR_MX} 80" font-size="9" role="img" aria-label="Ухо к стене ${L} × ${EAR.W}: пазы под шипы" data-t="${o.t}/${o.k}/${L}" data-gap="${d.gap}">`
    +`<polygon points="${e.pts.map(p=>X(p[0])+','+Y(p[1])).join(' ')}" class="metal"/>`+e.holes.map(q=>`<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="${f1(q[2]/2)}" class="hole"/>`).join('')
    +e.cuts.map((c,i)=>`<polygon points="${c.map(p=>X(p[0]+(i?-1:1)*o.play/2)+','+Y(p[1])).join(' ')}" class="hole slot" style="transform:translateX(${i?d.sh:'-'+d.sh}px)"/>`).join('')
    +`<line class="tk tkl" x1="${d.xl}" y1="${d.y}" x2="${d.xl}" y2="${f1(sk)}"/><line class="tk tkr" x1="${d.xr}" y1="${d.y}" x2="${d.xr}" y2="${f1(sk)}"/>`
    +`<line class="dl" x1="${d.xl}" y1="${d.y}" x2="${d.xr}" y2="${d.y}"/><polygon class="aw awl" points="${d.awl}"/><polygon class="aw awr" points="${d.awr}"/>`
    +`<text class="tt dt" x="${d.tx}" y="${d.ty}" text-anchor="middle">${d.label}</text>`
    +`<text class="dim" x="${f1(EAR_MX+L/2)}" y="${EAR_Y0+12}" text-anchor="middle">${L}</text><text class="dim" x="${f1(EAR_MX+L+3)}" y="${f1(EAR_Y0-r+3)}">${EAR.W}</text></svg>`;}
// обновить готовый рисунок уха на месте (пазы едут плавно); hl — подсветка
function earSet(s,o,hl){const d=earDyn(o),S=(q,k,v)=>s.querySelector(q).setAttribute(k,v);s.dataset.gap=d.gap;s.classList.toggle('hl',!!hl);
  s.querySelectorAll('.slot').forEach((p,i)=>{p.style.transform=`translateX(${i?d.sh:'-'+d.sh}px)`;});
  for(const [q,x] of [['.tkl',d.xl],['.tkr',d.xr]]){S(q,'x1',x);S(q,'x2',x);}
  S('.dl','x1',d.xl);S('.dl','x2',d.xr);S('.awl','points',d.awl);S('.awr','points',d.awr);const t=s.querySelector('.dt');t.textContent=d.label;t.setAttribute('x',d.tx);}
function earPaint(box,o,hl){const s=box.querySelector('svg.ear');if(s&&s.dataset.t===`${o.t}/${o.k}/${earPart(o.t,o.k,o.play).len}`)earSet(s,o,hl);else box.innerHTML=earMark(o,hl);}

/* ---------- рисунки подсказок ---------- */
const TIP_FIG={
  metal:o=>{const e=earPart(o.t,o.k,o.play),c=slotMid(e)[0],r=EAR.W/2,t=o.t;
    return tipSVG([{...e},rectOf(c-t/2,r-TENON.h/2,c+t/2,r+TENON.h/2,'hl')],{pad:[1,3,1,1],title:'Шип пластины в пазу уха, толщина металла выделена',
      extra:(X,Y)=>tLine(X,Y,c-t/2,EAR.W+3,c+t/2,EAR.W+3,'dl')+tTxt(X,Y,c,EAR.W+6,'металл '+mmText(t)+' мм')});},
  sheet:o=>{const [W,H]=sheetWH(o),g=o.margin;
    return tipSVG([{pts:rectPts(0,0,W,H),cls:'sheetbox'},{...platePart('R','none',o.t),dx:g,dy:g},{...earPart(o.t,o.k,o.play),dx:g+110,dy:g}],{pad:[1,1.4,4.8,1.6],title:`Лист ${W} × ${H} с деталями`,
      extra:(X,Y,fs)=>tTxt(X,Y,W/2,-fs*1.1,mmText(W)+' мм')+tTxt(X,Y,W+fs*.3,H/2,mmText(H)+' мм','start')});},
  gap:o=>{const g=o.gap,e=earPart(o.t,o.k,o.play);
    return tipSVG([{...e},{...e,dy:EAR.W+g},rectOf(0,EAR.W,e.len,EAR.W+g,'hl')],{pad:[1,1,4.5,1],title:'Две детали, зазор между ними выделен',
      extra:(X,Y)=>tTxt(X,Y,e.len+4,EAR.W+g/2-2,mmText(g)+' мм','start')});},
  margin:o=>{const g=o.margin,e=earPart(o.t,o.k,o.play),sw=e.len+g+40,sh=EAR.W+g+30;
    return tipSVG([{pts:rectPts(0,0,sw,sh),cls:'sheetbox'},rectOf(0,0,g,sh,'hl'),rectOf(0,0,sw,g,'hl'),{...e,dx:g,dy:g}],{pad:[1,1,1,1],title:'Угол листа, поле по краю выделено',
      extra:(X,Y,fs)=>tTxt(X,Y,sw/2,sh-fs*.6,'поле '+mmText(g)+' мм')});},
  plate:s=>o=>{const t=o.t,wx=s==='R'?PLATE.W+t:-t;
    return tipSVG([platePart(s,'none',t)],{pad:[2,1,2,1],title:s==='L'?'Левая пластина у стены слева':'Правая пластина у стены справа',
      extra:(X,Y,fs)=>tLine(X,Y,wx,-10,wx,PLATE.H+10,'wall')+tTxt(X,Y,wx+(s==='R'?fs*.4:-fs*.4),PLATE.H/2,'стена',s==='R'?'start':'end')});},
  logo:o=>{const lg=o.logo==='none'?'all':o.logo;return tipSVG([{...platePart('R',lg,o.t),cutCls:()=>'hl'}],{pad:[1,1,1,1],title:'Пластина, прорези лого выделены'});},
  side:o=>{const o2={...o,logo:o.logo==='none'?'all':o.logo};
    return tipSVG([{...platePart('L',plateLogo(o2,'L'),o.t),cutCls:()=>'hl'},{...platePart('R',plateLogo(o2,'R'),o.t),dx:PLATE.W+40,cutCls:()=>'hl'}],{pad:[1,1,1,1],title:'Левая и правая пластины, лого на выбранных'});},
  ears:o=>{const e=earPart(o.t,o.k,o.play),r=EAR.W/2,t=o.t;
    return tipSVG([{...e},...slotMid(e).map(c=>rectOf(c-t/2,r-TENON.h/2,c+t/2,r+TENON.h/2,'hl'))],{pad:[1,1,1,1],title:'Ухо, в пазах два шипа пластин'});},
  struts:o=>{const t=o.t,g=gapOf(o.k,o.play),q=strutAt(o.strutL,t),H=PLATE.H;
    return tipSVG([rectOf(0,0,t,H,'metal'),rectOf(t+g,0,2*t+g,H,'metal'),rectOf(t,q.y0,t+g,q.y1,'hl')],{sx:5,pad:[2,2,2,1],title:'Вид сзади: между пластинами распорка',
      extra:(X,Y,fs)=>tTxt(X,Y,(2*t+g)*5/2,H+fs*.6,'вид сзади')});},
  play:o=>earMark(o,false),
  handles:o=>{const h=firstHandle(o),p=h.prof,A=handlePart('A',p,60,h.form),B=handlePart('B',p,60,h.form),[,ay0,,ay1]=bounds(A.pts),[,by0,,by1]=bounds(B.pts),dy=ay0-by1-30,ang=HANDLE_PROFILES[p].angle+'°';
    return tipSVG([{...A},{...B,dy}],{pad:[3,1,1,1],title:`Ручки A и B, профиль ${p}, излом выделен`,
      extra:(X,Y,fs)=>[[A,0],[B,dy]].map(([q,k])=>tLine(X,Y,q.bladeEdge[0][0],q.bladeEdge[0][1]+k,q.bladeEdge[1][0],q.bladeEdge[1][1]+k,'blade')+`<circle cx="${f1(X(q.axis[1][0]))}" cy="${f1(Y(q.axis[1][1]+k))}" r="${f1(fs*.55)}" class="hl"/>`+tTxt(X,Y,q.axis[1][0],q.axis[1][1]+k+(q.type==='A'?1:-1)*(fs*2.4),ang)).join('')
        +tTxt(X,Y,-fs*1.2,(ay0+ay1)/2,'A','end')+tTxt(X,Y,-fs*1.2,(by0+by1)/2+dy,'B','end')});},
  // четыре листа рядом, по краям из списка: занятая полоса выделена, в ней ручка, уши и две пластины; правый и верхний — левый и нижний, повёрнутые на 180°
  placement:o=>{const W=760,H=1250,m=10,g=5,step=W+160,at=(P,x,y,c=1,s=0,cls='metal')=>({...orientAt(P,false,c,s,x,y),cls}),h=at(handlePart('A',1,60,'s').pts,m,m,0,1),{pts:ear,len}=earPart(o.t,o.k,o.play),L=platePart('L','none',o.t).pts,R=platePart('R','none',o.t).pts,pw=PLATE.W+o.t-1,up=h.bb[3]+g,rt=h.bb[2]+g;
    const one=(sw,sh,px,py)=>[at(rectPts(0,0,W,H),0,0,1,0,'sheetbox'),at(rectPts(0,0,sw,sh),0,0,1,0,'hl'),h,...[0,1,2].map(i=>at(ear,m,m+i*(len+g),0,1)),at(L,px,py),at(R,px+pw+g,py)],half=A=>A.map(i=>turnItem(i,2,W,H));
    const left=one(2*m+2*pw+g,up+PLATE.H+m,m,up),low=one(rt+2*pw+g+m,h.bb[3]+m,rt,m);
    return tipSVG([left,half(left),low,half(low)].flatMap((A,i)=>A.map(q=>({...q,dx:i*step}))),{pad:[.3,.3,.3,1.5],title:'Четыре листа: полоса вверх по левому краю, вверх по правому, вдоль нижнего и вдоль верхнего',
      extra:(X,Y,fs)=>['слева','справа','снизу','сверху'].map((s,i)=>tTxt(X,Y,i*step+W/2,-fs*1.1,s)).join('')});}};
TIP_FIG.platesL=TIP_FIG.plate('L');TIP_FIG.platesR=TIP_FIG.plate('R');TIP_FIG.own=TIP_FIG.sheet;
const TIPS={
  metal:{name:'Толщина пластин',text:'Из этого листа режутся пластины, уши, распорка и полоски боковин. От толщины зависят длина шипов и ширина пазов в ухе'},
  sheet:{name:'Лист',text:'Размер листа, на который раскладываем. Есть обрезок — выберите «Свой размер» и впишите его'},
  own:{name:'Свой лист',text:'Размеры вашего обрезка. Порядок неважен: длинная сторона определится сама'},
  gap:{name:'Между деталями',text:'Расстояние между соседними деталями на листе. Обычно 5 мм; меньше — только если разрешил резчик'},
  margin:{name:'От края листа',text:'Отступ от края листа, туда детали не заходят'},
  platesL:{name:'Пластин левых',text:'Левая: стена слева, если смотреть снаружи. На один дровокол — одна левая и одна правая'},
  platesR:{name:'Пластин правых',text:'Правая: стена справа. Зеркало левой, лого читается одинаково'},
  logo:{name:'Лого, что резать',text:'Прорезается насквозь: надпись LOFT KAVERLAND, значок или оба'},
  side:{name:'Лого, где',text:'На каких пластинах резать лого. Одно на весь заказ'},
  ears:{name:'Уши к стене',text:'Держат дровокол на стене, пластины входят в них шипами. На один дровокол — три'},
  struts:{name:'Распорки',text:'Полоса между пластинами вдоль шейки: держит щель, чтобы пластины не гнулись. На один дровокол — одна'},
  play:{name:'Ход ножа',text:'Зазор, с которым нож ходит между пластинами. Щель = нож + ход. <b>Двигает пазы в ухе:</b> больше ход — пазы дальше друг от друга. Вместе с ними меняется ширина распорки'},
  handles:{name:'Ручки',text:'Тип: A — излом к лезвию, B — от лезвия. Профиль 1–5: угол излома, от 160° до 178°. Длина 60, 70 или 80 см: прибавка уходит в рукоять. С сужением — конец под трубу, без сужения — под накладки'},
  placement:{name:'Размещение',text:'С какого края занимать лист: узкой полосой вверх или низкой полосой вдоль. Правый и верхний край — если лист лежит к вам другой стороной'}};
const tipFig=(k,o)=>TIP_FIG[k]?TIP_FIG[k](o):'';

/* ---------- поведение: одна подсказка на странице, подсветка пазов ---------- */
let TIP={btn:null,pinned:false,off:0},HL={focus:false,until:0,tm:0},TIP_O=()=>ORDER;
const tipHL=()=>HL.focus||Date.now()<HL.until;
function tipRender(){const b=TIP.btn;if(!b)return;const k=b.dataset.tip,o=TIP_O(),box=$('tipfig');
  if(k==='play')earPaint(box,o,tipHL());else box.innerHTML=tipFig(k,o);}
function tipPlace(){const t=$('tip'),b=TIP.btn;if(!b||t.hidden)return;const a=(b.closest('label,.hhead')||b).getBoundingClientRect(),vw=document.documentElement.clientWidth,vh=innerHeight,w=Math.min(340,vw-16);
  t.style.width=w+'px';t.style.maxHeight=(vh-16)+'px';const h=t.offsetHeight;let y=a.bottom+6;if(y+h>vh-8)y=a.top-6-h;y=Math.max(8,Math.min(y,vh-8-h));
  t.style.left=Math.min(Math.max(8,a.left),vw-w-8)+'px';t.style.top=y+'px';}
function tipOpen(b,pin){clearTimeout(TIP.off);if(TIP.btn===b){if(pin)TIP.pinned=true;return;}tipClose();const k=b.dataset.tip,d=TIPS[k];if(!d)return;TIP.btn=b;TIP.pinned=!!pin;b.setAttribute('aria-expanded','true');
  const t=$('tip');t.setAttribute('aria-label',d.name);t.innerHTML=`<p class="tiptext">${d.text}</p><div class="tipfig" id="tipfig"></div>`;t.hidden=false;tipRender();tipPlace();}
function tipClose(){if(!TIP.btn)return;TIP.btn.setAttribute('aria-expanded','false');TIP.btn=null;TIP.pinned=false;$('tip').hidden=true;}
// порядок заказа поменялся — открытая подсказка перерисовывается по новым числам
function tipsRefresh(){tipRender();tipPlace();}
// подсветка пазов: пока «Ход ножа» в фокусе и 2 секунды после изменения; рисунок уха — большой и в подсказке
function tipHLSync(){earPaint($('earSvg'),TIP_O(),tipHL());if(TIP.btn&&TIP.btn.dataset.tip==='play')tipRender();}
function tipsInit(getO){TIP_O=getO;const t=document.createElement('div');t.id='tip';t.className='tip';t.setAttribute('role','dialog');t.hidden=true;document.body.appendChild(t);
  const hover=matchMedia('(hover:hover)'),qm=e=>e.target.closest&&e.target.closest('.qm'),later=()=>{clearTimeout(TIP.off);TIP.off=setTimeout(()=>{if(!TIP.pinned)tipClose();},200);};
  document.addEventListener('mouseover',e=>{const b=qm(e);if(b&&hover.matches&&!TIP.pinned)tipOpen(b,false);else if(e.target.closest('#tip'))clearTimeout(TIP.off);});
  document.addEventListener('mouseout',e=>{if((qm(e)||e.target.closest('#tip'))&&!TIP.pinned)later();});
  document.addEventListener('focusin',e=>{const b=qm(e);if(b)tipOpen(b,false);});
  document.addEventListener('focusout',e=>{if(qm(e)&&!TIP.pinned)tipClose();});
  document.addEventListener('click',e=>{const b=qm(e);if(!b)return;e.preventDefault();e.stopPropagation();if(TIP.btn===b&&TIP.pinned)tipClose();else tipOpen(b,true);});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')tipClose();});
  document.addEventListener('pointerdown',e=>{if(!TIP.btn||e.target.closest('#tip')||qm(e))return;if(e.target.closest('label,.hhead')!==TIP.btn.closest('label,.hhead'))tipClose();});
  addEventListener('resize',tipPlace);addEventListener('scroll',tipPlace,{passive:true});
  const pl=$('oPlay');pl.addEventListener('focus',()=>{HL.focus=true;tipHLSync();});pl.addEventListener('blur',()=>{HL.focus=false;tipHLSync();});
  pl.addEventListener('input',()=>{HL.until=Date.now()+2000;clearTimeout(HL.tm);HL.tm=setTimeout(tipHLSync,2050);tipHLSync();});}
