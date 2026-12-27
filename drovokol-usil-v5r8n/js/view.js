/* ---------- картинки: плоские SVG (без 3D, решение спеки) ----------
   Координаты деталей — мм, Y вверх; в SVG Y вниз, поэтому y → (верх − y). */
const f1=v=>(Math.round(v*10)/10).toString(),f2=v=>(Math.round(v*100)/100).toString();
const svgPts=(P,X,Y)=>P.map(p=>f1(X(p[0]))+','+f1(Y(p[1]))).join(' ');
// прорези детали — многоугольники цвета отверстий
const cutsSVG=(C,X,Y)=>(C||[]).map(c=>`<polygon points="${svgPts(c,X,Y)}" class="hole"/>`).join('');
const escH=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
// деталь отдельно, с габаритом: картинка во вкладке «Заказ»
function partSVG(p,o={}){const xs=p.pts.map(q=>q[0]),ys=p.pts.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),m=o.m??30;
  const X=x=>x-x0+m,Y=y=>y1-y+m,w=x1-x0+2*m,h=y1-y0+2*m;
  return `<svg class="part" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f1(w)} ${f1(h)}" role="img" aria-label="${escH(o.title||p.name)}">`
    +`<polygon points="${svgPts(p.pts,X,Y)}" class="metal"/>`+p.holes.map(q=>`<circle cx="${f1(X(q[0]))}" cy="${f1(Y(q[1]))}" r="${f1(q[2]/2)}" class="hole"/>`).join('')+cutsSVG(p.cuts,X,Y)
    +(p.engr||[]).map(z=>`<line x1="${f1(X(z[0]))}" y1="${f1(Y(z[1]))}" x2="${f1(X(z[2]))}" y2="${f1(Y(z[3]))}" class="engr"/>`).join('')
    +(o.dims?`<text x="${f1(X((x0+x1)/2))}" y="${f1(Y(y0)+18)}" class="dim" text-anchor="middle">${f1(x1-x0)}</text><text x="${f1(X(x1)+6)}" y="${f1(Y((y0+y1)/2))}" class="dim">${f1(y1-y0)}</text>`:'')
    +`</svg>`;}
// строка хода расчёта рядом со звёздочкой (#261): секунды, а как только раскладка найдена — её полоса; листов несколько — полоса последнего
const waitText=({ms,sheets,strip})=>`· ${Math.floor(ms/1000)} с`+(!sheets||strip==null?'':sheets>1?` · листов ${sheets}, на последнем полоса ${strip} мм`:` · полоса ${strip} мм`);
// ход расчёта нескольких групп: [{title, step, done}] — «Пластины, 5 мм · 12 с · полоса 136 мм; Нож, 10 мм · готово»; шага ещё не было — 0 секунд
const waitAll=L=>L.map(g=>`${g.title} ${g.done?'· готово':waitText(g.step||{ms:0,sheets:0,strip:null})}`).join('; ');
// лист раскладки: контур листа, детали с отверстиями и гравировкой, подписи деталей (только на странице, в DXF их нет)
function sheetSVG(s,W,H){const X=x=>x,Y=y=>H-y,fs0=Math.max(18,Math.min(40,H/40)),put=[];
  // подпись — внутри картинки (лист и поле 10 мм вокруг): буква шрифта — 0,6 кегля; шире узкого листа — мельче
  // узкая деталь — подпись вдоль неё и целиком на ней (прописные — 0,73 кегля). Мельче половины обычной не бывает: у совсем узкой
  // она выходит за края, поэтому рядом с чужой такой же сдвигается вдоль детали
  const label=it=>{const n=it.name.length*.6;if(it.along){const {dir,w,len}=it.along,fs=Math.min(fs0,Math.max(w*1.25,fs0/2),len/n),D=Math.hypot(...dir),far=q=>put.every(p=>Math.hypot(p[0]-q[0],p[1]-q[1])>Math.max(g,p[2])),g=Math.max(n*fs,fs*1.1),room=(len-n*fs)/2;
      const spots=[0,.3,-.3,.6,-.6,.9,-.9].map(k=>[0,1].map(i=>it.along.at[i]+dir[i]/D*room*k)),at=fs>w*1.25&&spots.find(far)||spots[0];put.push([...at,g]);let a=-Math.atan2(dir[1],dir[0])*180/Math.PI;if(a>90.01)a-=180;else if(a<-89.99)a+=180;
      return `<text transform="translate(${f1(X(at[0]))} ${f1(Y(at[1]))}) rotate(${f1(a)})" y="${f1(fs*.365)}" class="lab along" font-size="${f1(fs)}" text-anchor="middle">${escH(it.name)}</text>`;}
    const fs=Math.min(fs0,(W+20)/n),w=n*fs/2,h=fs/2,x=Math.max(w-10,Math.min(W+10-w,it.lab[0])),y=Math.max(h-10,Math.min(H+10-h,Y(it.lab[1])));
    return `<text x="${f1(x)}" y="${f1(y)}" class="lab" font-size="${f1(fs)}" text-anchor="middle" dominant-baseline="middle">${escH(it.name)}</text>`;};
  return `<svg class="nestsvg${W<H?` tall" width="${2*(W+20)}" height="${2*(H+20)}`:''}" xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 ${W+20} ${H+20}" role="img" aria-label="Лист ${W} × ${H}">`
    +`<rect x="0" y="0" width="${W}" height="${H}" class="sheetbox"/>`
    +s.items.map(it=>`<polygon points="${svgPts(it.pts,X,Y)}" class="metal"/>`
      +it.holes.map(q=>`<circle cx="${f1(q[0])}" cy="${f1(Y(q[1]))}" r="${f1(q[2]/2)}" class="hole"/>`).join('')+cutsSVG(it.cuts,X,Y)
      +(it.engr.length?`<path class="engr" d="${it.engr.map(z=>`M${f1(z[0])} ${f1(Y(z[1]))}L${f1(z[2])} ${f1(Y(z[3]))}`).join('')}"/>`:'')
      +label(it)).join('')
    +`</svg>`;}

/* ---------- размер на картинке: ear.js, sharp.js, tips.js и сборки ----------
   a, b — точки, мм; линия отнесена на off влево от направления a → b, выноски начинаются в from от точек. Подпись — снаружи от линии, вдоль неё
   (turn: false — сбоку, не повёрнута). Короткий размер — стрелки снаружи. cls — цвет (style.css), fs — кегль */
function dimMark(X,Y,a,b,off,t,cls,fs,{from=1,turn=true}={}){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/L,(b[1]-a[1])/L],n=[-u[1],u[0]],g=Math.sign(off),at=(p,s,d=0)=>[p[0]+n[0]*s+u[0]*d,p[1]+n[1]*s+u[1]*d],r=fs*.4,out=L<r*3;
  const line=(p,q)=>`<line x1="${f2(X(p[0]))}" y1="${f2(Y(p[1]))}" x2="${f2(X(q[0]))}" y2="${f2(Y(q[1]))}"/>`,arrow=(p,s)=>[.45,-.45].map(w=>line(at(p,off),at(p,off+r*w,s*r))).join('');
  let ang=Math.atan2(u[1],u[0])*180/Math.PI;if(ang>90.01||ang<=-89.99)ang+=180;const w=[-Math.sin(deg(ang)),Math.cos(deg(ang))],up=(w[0]*n[0]+w[1]*n[1])*g>0,m=at(a,off,L/2);
  const T=turn?[m[0]+w[0]*fs*(up?.35:-1.05),m[1]+w[1]*fs*(up?.35:-1.05)]:[m[0]+n[0]*g*fs*.5,m[1]-fs*.35];
  return `<g class="dm ${cls}">`+line(at(a,g*from),at(a,off+g*r*.6))+line(at(b,g*from),at(b,off+g*r*.6))+line(at(a,off,out?-r*2:0),at(b,off,out?r*2:0))+(out?arrow(a,-1)+arrow(b,1):arrow(a,1)+arrow(b,-1))
    +`<text font-size="${f1(fs)}" text-anchor="${turn?'middle':'start'}" transform="translate(${f2(X(T[0]))} ${f2(Y(T[1]))})${turn?` rotate(${f2(-ang)})`:''}">${escH(t)}</text></g>`;}

/* ---------- картинка сборки: пластина у стены, ручка прижата (как draw_assembly в plate.py) ----------
   Ручка своей длины len, участок с лезвием на ASM_OPEN° ниже горизонта. Размеры: от оси до излома, от излома до конца, высота пластины.
   Красная линия — досюда точить, чёрная кромка — лезвие; bars больше 0 — над линией полоска боковины; пунктир — распорка за пластиной (strutL — её длина, 0 — распорки нет).
   form 't' — тёмная полоса: труба рукояти; 's' — накладка шириной с полосу. Нарисована правая пластина: при side 'L' лого на ней нет */
const ASM_OPEN=40,TUBE_D=28,PAD_W=HANDLE.W;
// рамка: крайние точки всех профилей A и B длины len — у обеих сборок одна, по длинной ручке: масштаб общий, смена профиля картинку не двигает (#257)
const asmBoxMemo=new Map();
const rotPt=(p,ang,ox,oy)=>{const c=Math.cos(deg(ang)),s=Math.sin(deg(ang));return [ox+p[0]*c-p[1]*s,oy+p[0]*s+p[1]*c];};
function asmBox(len){if(!asmBoxMemo.has(len)){const q=[...platePart('R','none').pts];
    for(const t of ['A','B'])for(const n of Object.keys(HANDLE_PROFILES))q.push(...handlePart(t,+n,len,'s').pts.map(p=>rotPt(p,180+ASM_OPEN,...PLATE_PIVOT)));
    asmBoxMemo.set(len,{x0:Math.min(...q.map(p=>p[0]))-30,y0:Math.min(0,...q.map(p=>p[1]))-40,x1:PLATE.W+75,y1:PLATE.H+45});}
  return asmBoxMemo.get(len);}
function asmSVG(type,prof,{form='s',len=60,boxLen=len,logo='all',side='both',t=5,k=10,edge=null,bars=0,strutL=0}={}){const pl=platePart('R',side==='L'?'none':logo,t),h=handlePart(type,prof,len,form,{k,edge}),ang=180+ASM_OPEN,[px,py]=PLATE_PIVOT,R=p=>rotPt(p,ang,px,py);
  const hp=h.pts.map(R),{x0,y0,x1,y1}=asmBox(boxLen),X=x=>x-x0,Y=y=>y1-y,w=x1-x0,hh=y1-y0,fs=w/34;   // кегль — от ширины картинки: на экране подписи одного размера
  const line=(a,b,cls,extra='')=>`<line x1="${f1(X(a[0]))}" y1="${f1(Y(a[1]))}" x2="${f1(X(b[0]))}" y2="${f1(Y(b[1]))}" class="${cls}"${extra}/>`,text=(x,y,s,cls,z=fs)=>`<text x="${f1(x)}" y="${f1(y)}" class="${cls}" font-size="${f1(z)}">${escH(s)}</text>`;
  const O=h.axis.map(R),P0=R([0,0]),tube=[O[1],O[2]],blade=h.bladeEdge.map(R),red=h.edgeLine.map(R),half=HANDLE.W/2+2,off=half+fs*1.1;
  // труба или накладка — от плеча (переход позади) до конца хвостовика
  const L=Math.hypot(tube[1][0]-tube[0][0],tube[1][1]-tube[0][1]),stub=HANDLE_PROFILES[prof].stub,t0=[0,1].map(i=>tube[0][i]+(tube[1][i]-tube[0][i])/L*stub);
  const name=`${type}${prof}`,sa=strutAt(strutL,t),lab=R([STOP[1].p[0],STOP[2].p[1]+fs*.9]);
  // полоска: передний край — в BAR_UP мм над линией заточки, от края до края лезвия; подпись — под кромкой, вдоль неё
  const [[bx0,by],[bx1]]=h.edgeLine,bt=R([(HANDLE.BLADE_FROM+STOP[2].p[0])/2,HANDLE.W/2+fs*1.05]),strip=bars>0?`<polygon points="${svgPts(rectPts(bx0,by-BAR_UP-BAR_W,bx1,by-BAR_UP).map(R),X,Y)}" class="strip"/>`
    +`<g class="dm cstrip"><text font-size="${f1(fs)}" text-anchor="middle" transform="translate(${f1(X(bt[0]))} ${f1(Y(bt[1]))}) rotate(${-ASM_OPEN})">боковина ${f1(bx1-bx0)} × ${BAR_W}</text></g>`:'';
  return `<svg class="asm" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f1(w)} ${f1(hh)}" role="img" aria-label="Сборка с ручкой ${name}, ${len} см${form==='s'?', без сужения':''}" data-name="${name}" data-form="${form}" data-len="${len}">`
    +line([PLATE.W+5,y0],[PLATE.W+5,y1],'wall')+text(X(PLATE.W)+12,Y(PLATE.H)-fs*.9,'стена','wtxt',fs*.85)
    +line([x0,0],[PLATE.W,0],'floor')+text(6,Y(0)-6,'низ пластины','ftxt',fs*.75)
    +`<polygon points="${svgPts(pl.pts,X,Y)}" class="metal"/>`+pl.holes.map(q=>`<circle cx="${f1(X(q[0]))}" cy="${f1(Y(q[1]))}" r="${f1(q[2]/2)}" class="hole"/>`).join('')+cutsSVG(pl.cuts,X,Y)
    +(strutL>0?`<polygon points="${svgPts(rectPts(plateX(sa.r1),sa.y0,plateX(sa.r0),sa.y1),X,Y)}" class="strutline"/>`:'')
    +`<polygon points="${svgPts(hp,X,Y)}" class="metal hdl"/>`+h.holes.map(q=>{const c=R(q);return `<circle cx="${f1(X(c[0]))}" cy="${f1(Y(c[1]))}" r="${f1(q[2]/2)}" class="hole"/>`;}).join('')
    +line(t0,tube[1],form==='s'?'pad':'tube',` stroke-width="${form==='s'?PAD_W:TUBE_D}"`)+line(blade[0],blade[1],'blade')
    +h.engr.map(z=>line(R([z[0],z[1]]),R([z[2],z[3]]),'engr')).join('')+strip+line(red[0],red[1],'edgel')
    // размеры ручки — с выпуклой стороны излома: у A оба над ней, у B рукоять снизу. Числа — длины осей
    +dimMark(X,Y,P0,O[1],-off,f1(HANDLE.BLADE),'cout',fs,{from:half})+dimMark(X,Y,O[1],O[2],type==='A'?-off:off,f1(L),'cout',fs,{from:half})
    +dimMark(X,Y,[PLATE.W,0],[PLATE.W,PLATE.H],-32,f1(PLATE.H),'cout',fs,{from:9})+text(X(lab[0]),Y(lab[1])+fs*.6,'ограничитель','stxt')
    +text(12,fs*1.4,`${name} · угол ${HANDLE_PROFILES[prof].angle}° · ${len} см`,'ttl',fs*1.15)
    +`</svg>`;}
// миниатюра профиля: плоская ручка 60, красная — линия заточки
function thumbSVG(type,prof){const h=handlePart(type,prof,60),xs=h.pts.map(q=>q[0]),ys=h.pts.map(q=>q[1]),x0=Math.min(...xs)-6,x1=Math.max(...xs)+6,y0=Math.min(...ys)-6,y1=Math.max(...ys)+6;
  const X=x=>x-x0,Y=y=>y1-y,[a,b]=h.edgeLine;
  return `<svg class="thumb" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f1(x1-x0)} ${f1(y1-y0)}" aria-hidden="true">`
    +`<polygon points="${svgPts(h.pts,X,Y)}" class="metal"/><line x1="${f1(X(a[0]))}" y1="${f1(Y(a[1]))}" x2="${f1(X(b[0]))}" y2="${f1(Y(b[1]))}" class="edgel"/></svg>`;}
