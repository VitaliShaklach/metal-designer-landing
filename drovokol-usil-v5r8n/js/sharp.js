/* ---------- нож в разрезе: заточка (варианты заточки в блоке ножа, вкладка «Заточка») и боковины ----------
   Угол считает та же edgeAngle, что и линия заточки на ноже (geom.js). Все разрезы вкладки в одном масштабе. Вкладка только показывает */
// линия от кромки, мм, чтобы у ножа k вышел угол a: шаг 0,5, в границах EDGE; EDGE_ANGLE — расчётная линия, целые мм
const edgeRaw=(k,a)=>k/2/Math.tan(deg(a/2));
const edgeFor=(k,a)=>a===EDGE_ANGLE?edgeAuto(k):lim05(edgeRaw(k,a),null,...EDGE);
// оценка по углу, целые градусы: [до какого угла, вид (style.css), слово]. Границы — предложение, на деле не проверены
const EDGE_GRADES=[[26,'bad','слишком тонко, быстро сомнётся'],[32,'mid','острее, но слабее'],[41,'good','хорошо'],[54,'mid','туповато'],[Infinity,'bad','тупо, мнёт дерево']];
function edgeGrade(a){const [,cls,text]=EDGE_GRADES.find(g=>a<=g[0]);return {cls,text};}
const gradeHtml=(a,tag)=>{const g=edgeGrade(a);return `<${tag} class="grade ${g.cls}">${g.text}</${tag}>`;};
// варианты для ножа k; у которых линия выходит за границы — не показываются
const EDGE_PICKS=[25,30,35,45,60];
function edgePicksHtml(k){return EDGE_PICKS.map(a=>{const r=Math.round(edgeRaw(k,a)*2)/2,b=edgeFor(k,a),q=Math.round(edgeAngle(k,b));
  return r<EDGE[0]||r>EDGE[1]?'':`<button type="button" class="epick" data-angle="${a}" data-mm="${b}" aria-pressed="false">${sharpSVG(k,b,true)}<b>${mmText(b)} мм</b><span>${q}°</span>${gradeHtml(q,'small')}</button>`;}).join('');}
function edgeSumHtml(o){const b=edgeOf(o),a=Math.round(edgeAngle(o.k,b));
  return `<p>Нож <b>${o.k} мм</b> · точить на <b>${mmText(b)} мм</b> от кромки · угол <b>${a}°</b>${gradeHtml(a,'span')}</p>`;}
const SHARP=[[5,7,'подходит'],[10,7,'тупо, мнёт дерево'],[10,14,'крепкая, как у колуна'],[10,16,'выбрано',true],[10,19,'острее, но слабее']];   // [нож, кромка, что выйдет, выделить]
// нож k в разрезе, лезвие вниз; b — ширина кромки (от острия до линии заточки). plain — без чисел, для маленьких вариантов
function sharpSVG(k,b,plain=false){const X=x=>x+20,Y=y=>44-y,a=Math.round(edgeAngle(k,b));
  return `<svg class="sharp" xmlns="http://www.w3.org/2000/svg" viewBox="${plain?'8 13 24 33':'0 0 40 52'}" role="img" aria-label="Нож ${k} мм, кромка ${mmText(b)} мм, угол ${a}°">`
    +`<polygon points="${svgPts([[0,0],[k/2,b],[k/2,40],[-k/2,40],[-k/2,b]],X,Y)}" class="knife"/><line x1="${f1(X(-k/2))}" y1="${f1(Y(b))}" x2="${f1(X(k/2))}" y2="${f1(Y(b))}" class="edgel"/>`
    +(plain?'':dimMark(X,Y,[k/2,0],[k/2,b],-5,mmText(b),'cout',3.6,{turn:false})+`<g class="dm cin"><text x="${X(-11)}" y="${Y(4)}" font-size="5.4" text-anchor="middle">${a}°</text></g>`)+'</svg>';}

/* ---------- боковины «под колун» в разрезе: подсказка в четыре шага (tips.js) и рисунок с торца в «Заказе» ----------
   Передний край полосок — в BAR_UP мм над линией заточки. Швы сплошные: сзади — катет почти во всю полоску, спереди — весь промежуток до линии;
   угол снимают от линии до SKEW[1] выше края полоски, на её боку */
const SKEW=[BAR_UP,6];
// размеры разреза: b — линия заточки, u0 и u1 — передний и задний край полоски, h — половина ножа, t — полоска, q — катет шва сзади; угол снимают от линии (на боку ножа, h) через xe (у края полоски) до бока полоски.
// skin — готовая поверхность после зачистки, точки [от кромки, от середины ножа]: ребро у бока скруглено, лезвие, шов и полоска переходят друг в друга плавно (кривая Безье,
// по краям идёт вдоль лезвия и вдоль бока). skinW — её часть на шве, skinS — на полоске, общая точка — на краю полоски
const SKIN={n:24,low:2,high:4,round:3};   // кусков; насколько тянется вдоль лезвия и вдоль бока; на сколько выше SKEW[1] кончается скругление, мм
function barSizes(o){const b=edgeOf(o),u0=b+SKEW[0],h=o.k/2,t=o.t,L=Math.hypot(h,b),end=u0+SKEW[1]+SKIN.round,B=[[b,h],[b+SKIN.low*b/L,h+SKIN.low*h/L],[end-SKIN.high,h+t],[end,h+t]];
  const skin=Array.from({length:SKIN.n+1},(_,i)=>{const v=i/SKIN.n,w=1-v,K=[w*w*w,3*w*w*v,3*w*v*v,v*v*v];return [0,1].map(j=>K.reduce((s,q,m)=>s+q*B[m][j],0));}),i=skin.findIndex(p=>p[0]>u0),[p,r]=[skin[i-1],skin[i]],cut=[u0,p[1]+(r[1]-p[1])*(u0-p[0])/(r[0]-p[0])];
  return {b,u0,u1:u0+BAR_W,h,t,q:.9*t,xe:h+t*SKEW[0]/(SKEW[0]+SKEW[1]),skin,skinW:[...skin.slice(0,i).filter(p=>u0-p[0]>1e-6),cut],skinS:[cut,...skin.slice(i)]};}
// части разреза ножа k с полосками t лезвием вниз, готовые куски SVG; up — сколько ножа видно над полоской
function barParts(o,X,Y,up=10){const {b,u0,u1,h,t,q,xe,skin,skinW,skinS}=barSizes(o),top=u1+up,flip=P=>P.map(([u,x])=>[x,u]);
  const poly=(P,c)=>`<polygon points="${svgPts(P,X,Y)}" class="${c}"/>`,both=(P,c)=>[1,-1].map(s=>poly(P.map(([x,y])=>[x*s,y]),c)).join('');
  return {b,u0,u1,h,t,q,top,skin,knife:poly([[0,0],[h,b],[h,top],[-h,top],[-h,b]],'knife'),
    red:`<line x1="${f1(X(-h))}" y1="${f1(Y(b))}" x2="${f1(X(h))}" y2="${f1(Y(b))}" class="edgel"/>`,
    strips:both([[h,u0],[h+t,u0],[h+t,u1],[h,u1]],'strip'),back:both([[h,u1],[h+q,u1],[h,u1+q]],'weld'),front:both([[h,u0],[h+t*.6,u0],[h,b]],'weld'),
    off:both([[xe,u0],[h+t,u0],[h+t,u0+SKEW[1]]],'off'),ground:both([[h,u0],...flip(skinS),[h+t,u1],[h,u1]],'strip')+both([[h,u0],...flip(skinW).reverse()],'weld')};}
// нож с боковинами, вид с торца: всё приварено, угол снят и лезвие наточено
function barEndSVG(o){const fs=2.6,H=o.k/2+o.t+28,X=x=>x+H,top=edgeOf(o)+BAR_UP+BAR_W+9,y1=top+13,Y=y=>y1-y,p=barParts(o,X,Y,9),{b,u0,u1,h,t,q}=p,w=wideOf(o),side=u=>p.skin.find(s=>s[0]>=u)[1];   // side — где поверхность на высоте u
  const note=(x,y,s,c)=>`<g class="dm ${c}"><line x1="${f2(X(x))}" y1="${f2(Y(y))}" x2="${f2(X(h+t+3))}" y2="${f2(Y(y))}"/><text x="${f2(X(h+t+3.6))}" y="${f2(Y(y-.9))}" font-size="${fs}">${s}</text></g>`;
  return `<svg class="barend" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f1(2*H)} ${f1(y1+6)}" role="img" aria-label="Нож с боковинами с торца: общая ширина ${w} мм, нож ${o.k}, полоски ${BAR_W} × ${t}">`
    +p.knife+p.ground+p.back+p.red
    +dimMark(X,Y,[-h-t,u1],[h+t,u1],top-u1+8,String(w),'cout',3.6)+dimMark(X,Y,[-h,top],[h,top],3,`НОЖ ${o.k}`,'cknife',fs)
    +dimMark(X,Y,[-h-t,0],[-h-t,b],5,mmText(b),'cout',fs)
    +note(h+q*.3,u1+q*.35,'шов сзади','cweld')+note(h+t*.6,u0+7.5,`полоска ${BAR_W} × ${t}`,'cstrip')+note(side(u0+2.6)-.2,u0+2.6,'угол снят','cgasket')+note(side(u0-1.4)-.2,u0-1.4,'шов спереди','cweld')
    +`<g class="dm cin"><text x="${f1(X(0))}" y="${f1(Y(-4))}" font-size="3.6" text-anchor="middle">${Math.round(edgeAngle(o.k,b))}°</text></g></svg>`;}
// первым — нож из заказа; такой же вариант из списка второй раз не показывается, его слово — у «Вашего ножа»
function sharpHtml(o){const card=(k,b,name,note,cls='')=>`<figure class="sharpc${cls}" data-angle="${Math.round(edgeAngle(k,b))}"><figcaption><b>${name}</b></figcaption>${sharpSVG(k,b)}<p>${note}</p></figure>`,size=(k,b)=>`${k} мм, кромка ${mmText(b)}`,b=edgeOf(o),own=([k,q])=>k===o.k&&q===b,same=SHARP.find(own);
  return card(o.k,b,'Ваш нож',size(o.k,b)+(same?' · '+same[2]:''),' own')+SHARP.filter(v=>!own(v)).map(([k,q,note,pick])=>card(k,q,size(k,q),note,pick?' pick':'')).join('');}
