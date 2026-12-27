/* ---------- «Заказ» блоками (#303): строка-итог, предупреждения и рисунок каждого блока ----------
   Пять блоков формы закрыты при открытии страницы: весь заказ виден строками-итогами. Каждое поле блока меняет его строку. Раскрывает блоки ui.js */
const plural=(n,one,few,many)=>{const d=n%10,h=n%100;return `${n} ${d===1&&h!==11?one:d>1&&d<5&&(h<11||h>14)?few:many}`;};
const LOGO_WHAT={all:'лого',text:'надпись',icon:'значок'},LOGO_WHERE={both:'на всех',L:'на левых',R:'на правых'};
function orderBrief(o){const sheet=id=>sheetWH(o,id).reverse().join(' × '),S=sheet('plates'),K=o.t===o.k?S:sheet('knife'),H=o.handles.filter(h=>h.n>0),n=H.reduce((a,h)=>a+h.n,0);
  const hand=h=>`${h.type}${h.prof}, ${h.len} см${h.form==='t'?' с сужением':''}${H.length>1?` × ${h.n}`:''}`;
  return {
    sheet:`${S===K?S:`пластины ${S}, нож ${K}`} · между ${mmText(o.gap)}, от края ${mmText(o.margin)} мм`,
    plates:`${plural(o.platesL,'левая','левые','левых')} + ${plural(o.platesR,'правая','правые','правых')} · ${o.t} мм · ${o.platesL+o.platesR?(o.logo==='none'?'без лого':`${LOGO_WHAT[o.logo]} ${LOGO_WHERE[o.side]}`)+' · ':''}распорка ${o.struts} шт${o.struts?`, ${mmText(o.strutL)} × ${mmText(strutWOf(o))}`:''}`,
    knife:[`${n} шт`,`${o.k} мм`,...H.map(hand),`заточка ${Math.round(edgeAngle(o.k,edgeOf(o)))}°`,`ход ${mmText(o.play)}`].join(' · '),
    bars:`${o.bars} шт · ${o.bars>1?`нож станет ${wideOf(o)} мм`:`нож обычный, ${o.k} мм`}`,
    ears:`${o.ears} шт · ${earPart(o.t,o.k,o.play).len} × ${EAR.W} · внутри ${mmText(gapOf(o.k,o.play))}, снаружи ${mmText(gapOf(o.k,o.play)+2*o.t)}`};}
// размеры полоски в её блоке (#306): длина и ширина — из детали, толщина — металл пластин
const barSizeText=o=>{const [x0,y0,x1,y1]=bounds(barPart().pts);return `Полоска: длина ${n1(x1-x0)}, ширина ${n1(y1-y0)}, толщина ${o.t} мм`;};
// предупреждения заказа: [{id — строка у поля, block — где оно, text — у поля, brief — в строке-итоге}]. Считать ни одно не мешает
function orderWarns(o){const gap=gapOf(o.k,o.play),w=strutWOf(o),out=[],add=(on,id,block,text,brief)=>{if(on)out.push({id,block,text,brief});};
  add(o.t>6&&['L','R'].some(s=>o['plates'+s]&&plateLogo(o,s)!=='none'),'logoWarn','plates','Пластины толще 6 мм: прорези 2 мм могут оплавиться, спросите у лазерщика','лого может оплавиться');
  add(o.struts>0&&w!==gap,'strutWarn','plates',`Ширина распорки ${mmText(w)}, а щель ${mmText(gap)}: распорка ${w>gap?'раздвинет пластины':'не достанет до пластин'}`,`распорка ${mmText(w)}, а щель ${mmText(gap)}`);
  add(o.handles.some(h=>h.n>0&&h.type==='A'),'handWarn','knife','Ручка A: рукоять приходит к пластинам, берегите пальцы','ручка A: берегите пальцы');
  add(o.bars%2>0,'barsWarn','bars','На один нож идут две полоски, с двух сторон: одна останется лишней','на нож идут две');
  return out;}
/* рисунки в заголовках: детали заказа без чисел, вписаны в квадрат */
const BLOCK_PIC={
  sheet:o=>{const [H,W]=sheetWH(o),m=W/18,k=W/480;return tipSVG([{pts:rectPts(0,0,W,H),cls:'sheetbox'},...['L','R'].map((s,i)=>{const p=platePart(s,'none',o.t);return {pts:p.pts.map(q=>[q[0]*k,q[1]*k]),holes:[],dx:m+(i?W/2-m/2:0),dy:m};})],{pad:[.2,.2,.2,.2]});},
  plates:o=>{const q=strutAt(o.strutL,o.t),x=PLATE.W+45,w=strutWOf(o);return tipSVG([platePart('L',plateLogo(o,'L'),o.t),...(o.struts?[rectOf(x,q.y0,x+w,q.y1,'strip')]:[]),{...platePart('R',plateLogo(o,'R'),o.t),dx:x+w+45}],{pad:[.2,.2,.2,.2]});},
  knife:o=>{const h=firstHandle(o),p=handlePart(h.type,h.prof,h.len,h.form,{k:o.k,edge:o.edge}),R=q=>[...rotPt(q,h.type==='A'?-52:-38,0,0),...q.slice(2)],[a,b]=p.edgeLine.map(R);
    return tipSVG([{pts:p.pts.map(R),holes:p.holes.map(R)}],{pad:[.2,.2,.2,.2],extra:(X,Y)=>tLine(X,Y,...a,...b,'edgel')});},
  bars:o=>{const s=barSizes(o),m=1.5,x=s.h+s.t+m,top=s.u1+10,p=barParts(o,v=>v+x,v=>top+m-v);
    return `<svg class="tipsvg" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f1(2*x)} ${f1(top+2*m)}">${p.knife+p.ground+p.back+p.red}</svg>`;},
  ears:o=>tipSVG([earPart(o.t,o.k,o.play)],{pad:[.2,.2,.2,.2]})};
// распорка в своём блоке: где стоит вдоль пластины и между пластинами
const strutPics=o=>`<figure><div class="platebox">${STRUT_FIG.side(o)}</div><figcaption>Сбоку: вдоль пластины</figcaption></figure><figure><div class="platebox">${STRUT_FIG.back(o)}</div><figcaption>Сзади: между пластинами</figcaption></figure>`;
