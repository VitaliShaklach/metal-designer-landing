/* ---------- чертежи с размерами: вкладка «Чертежи» (#254) ----------
   Виды перенесены из черновика drawing.html. Детали — те же, что идут в DXF (geom.js, logo.js): подпись размера считается по координатам.
   Словами вписаны только названия, R и Ø — из констант geom.js. Каждый вид — SVG-строка со своими пикселями: широкий крутится в своей рамке */
const n1=v=>String(Math.round(v*10)/10).replace('.',',');
const bounds=P=>{const xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];};
const uniq=L=>[...new Set(L.map(v=>Math.round(v*1000)/1000))].sort((a,b)=>a-b);
// холст: мм, y вверх; k — пикселей на мм, шрифт 13 px
function dwgSheet(x0,y0,x1,y1,k,label){const fs=13/k,lw=1/k,X=x=>f2(x-x0),Y=y=>f2(y1-y),o=[];const S={
  poly:(P,c='m')=>o.push(`<polygon class="${c}" stroke-width="${f2(1.3*lw)}" points="${P.map(p=>X(p[0])+','+Y(p[1])).join(' ')}"/>`),
  hole:h=>{o.push(`<circle class="h" stroke-width="${f2(1.3*lw)}" cx="${X(h[0])}" cy="${Y(h[1])}" r="${f2(h[2]/2)}"/>`);const r=h[2]/2+3;S.line([h[0]-r,h[1]],[h[0]+r,h[1]],'x');S.line([h[0],h[1]-r],[h[0],h[1]+r],'x');},
  line:(a,b,c='d',e='')=>o.push(`<line class="${c}" stroke-width="${f2(lw)}" ${e} x1="${X(a[0])}" y1="${Y(a[1])}" x2="${X(b[0])}" y2="${Y(b[1])}"/>`),
  text:(p,t,a=0,e='')=>o.push(`<text class="t" font-size="${f2(fs)}" ${e} transform="translate(${X(p[0])} ${Y(p[1])}) rotate(${f2(-a)})">${t}</text>`),
  // размер между p и q, линия отнесена на off влево от направления p→q; без t подпись — длина
  dim:(p,q,off,t)=>{const L=Math.hypot(q[0]-p[0],q[1]-p[1]),u=[(q[0]-p[0])/L,(q[1]-p[1])/L],n=[-u[1],u[0]],m=(b,s)=>[b[0]+n[0]*s,b[1]+n[1]*s],g=Math.sign(off)||1,A=m(p,off),B=m(q,off),r=7/k;
    if(off){S.line(m(p,g*1.5),m(p,off+g*4/k));S.line(m(q,g*1.5),m(q,off+g*4/k));}
    S.line(A,B);const ar=(E,s)=>[.3,-.3].forEach(w=>S.line(E,[E[0]+s*u[0]*r+n[0]*r*w,E[1]+s*u[1]*r+n[1]*r*w]));ar(A,1);ar(B,-1);
    let a=Math.atan2(u[1],u[0])*180/Math.PI;if(a>90.01||a<=-89.99)a+=180;const w=[-Math.sin(a*Math.PI/180),Math.cos(a*Math.PI/180)];
    S.text([(A[0]+B[0])/2+w[0]*4/k,(A[1]+B[1])/2+w[1]*4/k],t??n1(L),a);},
  lead:(p,q,t,s='start')=>{S.line(p,q);S.text([q[0]+(s==='start'?4:-4)/k,q[1]-4/k],t,0,`style="text-anchor:${s}"`);},
  path:(P,c)=>o.push(`<polygon class="${c}" stroke-width="${f2(lw)}" points="${P.map(p=>X(p[0])+','+Y(p[1])).join(' ')}"/>`),
  svg:()=>`<svg class="drw" xmlns="http://www.w3.org/2000/svg" width="${Math.round((x1-x0)*k)}" height="${Math.round((y1-y0)*k)}" viewBox="0 0 ${f2(x1-x0)} ${f2(y1-y0)}" role="img" aria-label="${label}">${o.join('')}</svg>`};return S;}

/* ---------- пластина: контур (правая, стена справа) ---------- */
function drawPlate(o){const p=platePart('R','none',o.t),P=p.pts,S=dwgSheet(-40,-32,172,PLATE.H+42,2.6,'Пластина: контур'),wx=plateX(0),h=p.holes[0],[x0,,x1,H]=bounds(P),at=y=>P.filter(q=>Math.abs(q[1]-y)<1e-6&&q[0]<wx-1e-6).map(q=>q[0]);
  S.poly(P);S.hole(h);
  S.dim([x0,H],[wx,H],28);S.dim([h[0],H],[wx,H],13);S.dim([h[0],h[1]],[h[0],H],30);
  const shelves=PLATE.TEETH.map(([y])=>y),ys=uniq([0,...shelves,PLATE.BRACE_Y,H]);for(let i=0;i+1<ys.length;i++)S.dim([wx,ys[i+1]],[wx,ys[i]],14);
  S.dim([wx,H],[wx,0],56);
  const ten=P.filter(q=>q[0]>wx+1e-6),ty=uniq(ten.map(q=>q[1])),t=uniq([0,...ty,H]);for(let i=0;i+1<t.length;i++)S.dim([wx,t[i+1]],[wx,t[i]],36);
  S.line([plateX(PLATE.NECK),PLATE.BRACE_Y],[wx,PLATE.BRACE_Y],'x','stroke-dasharray="2 2"');
  shelves.forEach(y=>{const x=at(y),tip=Math.min(...x),notch=Math.max(...x);S.dim([notch,y],[wx,y],0);S.dim([tip,y],[wx,y],-11);});
  // низ: угол скруглён, размер — до точки пересечения кромок
  const C=plateX(PLATE.BOTTOM),low=PLATE.TEETH[PLATE.TEETH.length-1],ui=P.findIndex(q=>Math.abs(q[0]-plateX(low[1]))<1e-6&&Math.abs(q[1]-low[0])<1e-6),a=P[ui+1],b=P.filter(q=>Math.abs(q[1])<1e-6).sort((m,n)=>m[0]-n[0])[0];
  S.dim([C,0],[wx,0],-16);S.line([C,0],a,'x','stroke-dasharray="2 2"');S.line([C,0],b,'x','stroke-dasharray="2 2"');
  S.lead([h[0]+4.6,h[1]-4.6],[h[0]+16,h[1]-14],'Ø'+n1(h[2]));
  S.lead([x1-2,TENON.y[1]+6],[96,TENON.y[1]+62],`${TENON.y.length} шипа ${n1(x1-wx)} × ${n1(ty[1]-ty[0])}`,'end');
  let toePt;{const [ty0,tt]=PLATE.TEETH[PLATE.TEETH.length-1],sl=Math.atan2(ty0,plateX(tt)-plateX(PLATE.BOTTOM)),R=PLATE.TOE_R,cx=plateX(PLATE.BOTTOM)+R/Math.tan(sl/2),a=Math.PI*1.2;toePt=[cx+R*Math.cos(a),R+R*Math.sin(a)];}   /* точка на дуге низа: считается из TOE_R */
  S.lead([1.5,H-29],[-8,H-42],'R'+PLATE.HEAD_H/2,'end');S.lead([55.5,PLATE.BRACE_Y-7],[40,PLATE.BRACE_Y-22],'R'+PLATE.BRACE_R,'end');S.lead(toePt,[16,-6],'R'+PLATE.TOE_R,'end');
  return S.svg();}

/* ---------- лого на пластине: места и размеры выбранного в заказе ---------- */
// слова и значок: контуры ближе LOGO_GAP мм по высоте — одна группа (буквы стоят столбиком); снизу вверх
const LOGO_GAP=10;
function logoRows(C){const out=[];C.map(c=>({c,b:bounds(c)})).sort((a,b)=>a.b[1]-b.b[1]).forEach(({c,b})=>{const r=out[out.length-1];
  if(r&&b[1]<r.b[3]+LOGO_GAP){r.c.push(c);r.b=[Math.min(r.b[0],b[0]),r.b[1],Math.max(r.b[2],b[2]),Math.max(r.b[3],b[3])];}else out.push({c:[c],b:[...b]});});return out;}
// ширина прорези по контурам: у длинной узкой прорези 2 × площадь / периметр ≈ ширина; берём самый широкий, шаг 0,5
const slotW=C=>Math.round(Math.max(...C.map(c=>2*Math.abs(areaS(c))/perim(c)))*2)/2;
function drawLogoSide(o,side){const logo=plateLogo(o,side),p=platePart(side,'none',o.t),wx=side==='L'?0:PLATE.W,q=side==='L'?1:-1,H=PLATE.H,name=side==='L'?'Левая пластина, стена слева':'Правая пластина, стена справа';
  const S=side==='L'?dwgSheet(-62,-32,132,H+42,2.6,name):dwgSheet(-32,-32,162,H+42,2.6,name);
  S.poly(p.pts);p.holes.forEach(S.hole);
  const kinds=['text','icon'].filter(k=>logo==='all'||logo===k),sel=kinds.map(k=>({k,C:logoCuts(side,k)}));
  sel.forEach(g=>g.C.forEach(c=>S.path(c,'h')));
  const rows=sel.flatMap(g=>logoRows(g.C)).sort((a,b)=>a.b[1]-b.b[1]),ys=uniq([0,...rows.flatMap(r=>[r.b[1],r.b[3]]),H]);
  for(let i=0;i+1<ys.length;i++)S.dim([wx,ys[i]],[wx,ys[i+1]],16*q);
  rows.forEach(r=>[r.b[1],r.b[3]].forEach(y=>S.line([wx,y],[side==='L'?r.b[0]:r.b[2],y],'x')));
  S.dim([wx,0],[wx,H],36*q);
  rows.forEach(({b})=>{const y=b[3];if(side==='L'){S.dim([wx,y],[b[0],y],5);S.dim([b[0],y],[b[2],y],5);}else{S.dim([b[2],y],[wx,y],5);S.dim([b[0],y],[b[2],y],5);}});
  // выноска — от кромки прорези со стороны кончиков зубьев, чтобы подпись не легла на лого
  sel.forEach(({k,C})=>{const far=p=>p[0]*q,to=logoRows(C)[0].c.flat().reduce((a,b)=>far(b)>far(a)?b:a),y=k==='text'?212+LOGO_UP.text:44;
    S.lead(to,[side==='L'?66:PLATE.W-66,y],`прорезь ${n1(slotW(C))}`,side==='L'?'start':'end');});
  return S.svg();}
// на всех пластинах — оба вида: у правой лого сдвинуто, а не зеркально, места другие
const drawLogo=o=>['L','R'].filter(s=>plateLogo(o,s)!=='none').map(s=>drawLogoSide(o,s)).join('');

/* ---------- ухо к стене и распорка ---------- */
function drawEar(o){const e=earPart(o.t,o.k,o.play),S=dwgSheet(-40,-52,e.len+25,70,2.6,'Ухо к стене'),[x0,y0,x1,y1]=bounds(e.pts),H=e.holes,cy=H[0][1],slots=e.cuts.map(bounds),mid=slots.map(b=>(b[0]+b[2])/2);
  S.poly(e.pts);H.forEach(S.hole);e.cuts.forEach(c=>S.poly(c,'h'));
  S.dim([x0,y1],[x1,y1],23);S.dim([mid[0],slots[0][3]],[mid[1],slots[1][3]],14);
  S.text([(mid[0]+mid[1])/2,slots[1][3]+23],'между серединами пазов');S.lead([mid[1]+2,29],[mid[1]+5,34],`${slots.length} паза ${n1(slots[0][2]-slots[0][0])} × ${n1(slots[0][3]-slots[0][1])}`);
  const x=[x0,...H.map(h=>h[0]),x1];for(let i=0;i+1<x.length;i++)S.dim([x[i],cy],[x[i+1],cy],-32);S.dim([H[0][0],cy],[H[H.length-1][0],cy],-46);S.dim([x1,y0],[x1,y1],-14);
  [...new Set(H.map(h=>h[2]))].forEach((d,i)=>{const L=H.filter(h=>h[2]===d),h=L[0],r=h[2]/2;
    S.lead([h[0]-r*.6,h[1]+(i?-r*.6:r*.9)],i?[33,6]:[6,46],`${L.length} отв. Ø${n1(d)}`,'end');});
  S.lead([3,9],[-6,-4],'R'+EAR.W/2,'end');return S.svg();}
function drawStrut(o){const P=strutPart(o.strutL,strutWOf(o)).pts,[x0,y0,x1,y1]=bounds(P),S=dwgSheet(-30,-20,x1+30,y1+30,1.75,'Распорка');S.poly(P,'r');S.dim([x0,y1],[x1,y1],12);S.dim([x1,y0],[x1,y1],-14);return S.svg();}

/* ---------- сборка: вид спереди и вид сверху ---------- */
// ручка вида сборки и выбора во вкладке — первая строка заказа, где не 0 штук; нет таких — B1-60п
const firstHandle=o=>o.handles.find(h=>h.n>0)||ORDER_DEFAULT.handles[0];
// ось M12 на высоте y при пластинах t, ноже k и полущели g: шайбы между ножом и пластинами и снаружи, головка и гайка
function drawAxle(S,y,t,g,k){const w=g+t;[[-w-2.5,-w],[w,w+2.5],[-g,-k/2],[k/2,g]].forEach(([a,b])=>S.poly(rectPts(a,y-12,b,y+12),'b'));S.poly(rectPts(-w-10,y-9.5,-w-2.5,y+9.5),'b');S.poly(rectPts(w+2.5,y-9.5,w+13,y+9.5),'b');}
function drawFront(o){const t=o.t,k=o.k,g=gapOf(k,o.play)/2,w=g+t,sw=strutWOf(o)/2,sa=strutAt(o.strutL,t),[px,py]=PLATE_PIVOT,H=PLATE.H,ear=earPart(t,k,o.play),[ex0,,ex1]=bounds(ear.pts),cx=(ex0+ex1)/2,half=(ex1-ex0)/2,
    ears=TENON.y.map(y=>y-EAR.W/2),hd=firstHandle(o),kn=handlePart(hd.type,hd.prof,hd.len,hd.form).pts.map(p=>rotPt(p,180+ASM_OPEN,px,py)),[,lo,,hi]=bounds(kn);
  const S=dwgSheet(-128,Math.min(lo,0)-45,128,Math.max(hi,H)+50,2.6,'Вид спереди');
  ears.forEach(y=>{S.poly(ear.pts.map(p=>[p[0]-cx,p[1]+y]));ear.holes.forEach(h=>S.hole([h[0]-cx,h[1]+y,h[2]]));});if(o.struts>0)S.poly(rectPts(-sw,sa.y0,sw,sa.y1),'r');
  // спереди пластина — полоса по толщине; поперечные линии — полки зубьев
  [[-w,-g],[g,w]].forEach(([a,b])=>{S.poly(rectPts(a,0,b,H),'p');PLATE.TEETH.forEach(([y])=>S.line([a,y],[b,y],'x'));});
  drawAxle(S,py,t,g,k);S.poly(rectPts(w+13,py-6,w+17,py+6),'b');
  S.poly(rectPts(-k/2,lo,k/2,hi),'k');
  S.dim([-half,H],[half,H],28);S.dim([-w,H],[w,H],10);
  S.dim([half,0],[half,H],-38);const ys=uniq([0,H,...ears.flatMap(y=>[y,y+EAR.W])]);for(let i=0;i+1<ys.length;i++)S.dim([half,ys[i]],[half,ys[i+1]],-16);
  const my=TENON.y[1];S.lead([-g-2,my+90],[-40,my+102],`пластина левая, ${t}`,'end');S.lead([g+2,my+90],[w+9,my+102],`пластина правая, ${t}`);S.lead([0,my+52],[-40,my+52],`нож, ${k}`,'end');
  S.lead([-50,EAR.W/2+ears[1]+10],[-70,my+35],`ухо × ${ears.length}`,'end');S.lead([-w-9,py],[-66,py+41],'ось M12','end');S.lead([0,lo+25],[14,lo+5],'ручка');if(o.struts>0){const y=sa.y0+Math.min(45,(sa.y1-sa.y0)/2);S.lead([-sw+.8,y],[-40,Math.min(y+12,my-28)],'распорка','end');}   // короткая распорка — выноска ниже среднего уха, чтобы не лечь на соседние подписи
 ;
  return S.svg();}
function drawTop(o){const t=o.t,k=o.k,gap=gapOf(k,o.play),g=gap/2,w=g+t,sw=strutWOf(o)/2,sa=strutAt(o.strutL,t),W=PLATE.W,e=earPart(t,k,o.play),[ex0,,ex1]=bounds(e.pts),half=(ex1-ex0)/2,y=t+W-PLATE_PIVOT[0],S=dwgSheet(-95,-32,110,135,3.6,'Вид сверху');
  S.poly(rectPts(-half-15,-8,half+15,0),'w');S.poly(rectPts(-half,0,half,t));
  [[-w,-g],[g,w]].forEach(([a,b])=>S.poly(rectPts(a,t,b,t+W),'p'));if(o.struts>0)S.poly(rectPts(-sw,t+sa.r0,sw,t+sa.r1),'r');S.poly(rectPts(-k/2,y-HANDLE.CAP,k/2,t+W+25),'k');
  // шип в пазу и шов спереди, в наружном углу пластины и уха
  [[-w,-g],[g,w]].forEach(([a,b])=>S.poly(rectPts(a,TENON.weld,b,t),'p'));[-1,1].forEach(q=>S.poly([[q*w,t],[q*(w+3),t],[q*w,t+3]],'s'));
  drawAxle(S,y,t,g,k);
  e.holes.forEach(([x,,d])=>[-d/2,d/2].forEach(q=>S.line([x-half+q,0],[x-half+q,t],'x','stroke-dasharray="1.5 1"')));
  // толщина — щель — толщина: подписи в стороне, чтобы не слиплись
  S.dim([-w,40],[-g,40],0,'');S.text([-w-5,39],n1(t));S.dim([-g,40],[g,40],0,'');S.text([0,43],n1(gap));S.dim([g,40],[w,40],0,'');S.text([w+5,39],n1(t));
  S.dim([half,t],[half,t+W],-14);S.dim([half,0],[half,t],-14,'');S.text([half+22,1],n1(t));S.dim([-half,0],[half,0],-18);
  S.lead([w-2,3],[30,-14],'шип в пазу');S.lead([w+1,t+1],[26,20],'шов спереди');S.lead([-w-9,y],[-34,y+14],'ось M12','end');if(o.struts>0)S.lead([-sw+1,t+sa.r0+1.5],[-w-9,t+sa.r0-8],'распорка','end');S.lead([1,t+W+17],[16,t+W+21],`нож, ${k}`);S.text([-half-2,-6],'стена');
  return S.svg();}

/* ---------- ручка на выбор: вся и ограничитель крупно; таблица профилей ---------- */
// ограничитель и конец линии заточки крупно. Размеры клыка — по точкам STOP, до скруглений
function drawStop(h){const [[bx,by],[fx,fy],[tx,ty],[cx,cy]]=STOP.map(q=>q.p),[tip,root]=STOP.slice(2).map(q=>q.r),ly=h.edgeLine[0][1],S=dwgSheet(tx-32,Math.min(ly,0)-12,bx+22,ty+22,4.5,'Ограничитель крупно');
  S.poly(h.pts);S.line(...h.edgeLine,'edgel');S.line([HANDLE.BLADE_FROM,by],[cx,cy],'blade');
  S.dim([tx,ty],[cx,ty],7);S.dim([cx,ty],[fx,ty],7);S.dim([tx,cy],[tx,ty],8);S.dim([fx,fy],[fx,by],17);S.dim([cx,cy],[bx,by],-8);S.dim([tx-16,ly],[tx-16,by],0);
  const near=q=>h.pts.reduce((a,b)=>Math.hypot(b[0]-q[0],b[1]-q[1])<Math.hypot(a[0]-q[0],a[1]-q[1])?b:a);
  S.lead(near([tx,ty]),[tx-7,ty+9],'R'+tip,'end');S.lead(near([cx-2,cy]),[cx-10,cy+9],'R'+root,'end');S.text([tx-30,ty+17],'ограничитель, крупно',0,'style="text-anchor:start"');
  return S.svg();}
function drawHandle(type,prof,len,form='t',{k=10,edge=null}={}){const h=handlePart(type,prof,len,form,{k,edge}),[,P1,P2]=h.axis,up=type==='A',q=up?1:-1,tapered=form!=='s',stub=HANDLE_PROFILES[prof].stub;
  const L2=Math.hypot(P2[0]-P1[0],P2[1]-P1[1]),u=[(P2[0]-P1[0])/L2,(P2[1]-P1[1])/L2],n=[-u[1],u[0]],at=s=>[P1[0]+u[0]*s,P1[1]+u[1]*s],along=p=>(p[0]-P1[0])*u[0]+(p[1]-P1[1])*u[1];
  const [bx0,by0,bx1,by1]=bounds(h.pts),S=dwgSheet(bx0-45,by0-62,bx1+45,by1+62,1.75,`Ручка ${h.name}`);
  S.poly(h.pts);h.holes.forEach(S.hole);
  // лезвие: чёрная кромка, красная линия — досюда точить; где начинается и кончается — от оси, над кромкой выше клыка
  const [[e0,ey],[e1]]=h.bladeEdge;S.line(...h.bladeEdge,'blade');S.line(...h.edgeLine,'edgel');S.text([(e0+e1)/2,ey+4],'лезвие: точить эту кромку до красной линии',0,'style="fill:#d11"');
  S.dim([0,ey],[e0,ey],36);S.dim([e0,ey],[e1,ey],36);S.dim([0,ey],[e1,ey],52);
  // вдоль оси: хвостик за осью, участок с лезвием, переход (у ручки с сужением), остальное — с выпуклой стороны излома; у B это сторона лезвия, поэтому выше его размеров
  const o=up?-44:92,o2=-70*q,x0=h.axis[0];S.dim(x0,[0,0],o);S.dim([0,0],P1,o);if(tapered){S.dim(P1,at(stub),o2);S.dim(at(stub),P2,o2);}else S.dim(P1,P2,o2);
  // отверстия хвостовика: от конца до начала хвостовика
  const c=uniq([tapered?stub:0,...h.holes.slice(1).map(along),L2]).reverse();for(let i=0;i+1<c.length;i++)S.dim(at(c[i]),at(c[i+1]),-34*q);
  // ширина конца — по точкам контура на торце, ширина лезвия — по точкам у оси
  const end=h.pts.filter(p=>Math.abs(along(p)-L2)<1e-6).map(p=>(p[0]-P2[0])*n[0]+(p[1]-P2[1])*n[1]),a=Math.min(...end),b=Math.max(...end),side=v=>[P2[0]+n[0]*v,P2[1]+n[1]*v];
  S.dim(side(a),side(b),-14);
  const root=uniq(h.pts.filter(p=>Math.abs(p[0])<1e-6).map(p=>p[1]));S.dim([0,root[0]],[0,root[root.length-1]],40);
  S.lead([4,-5],[22,-12],'Ø'+n1(h.holes[0][2]));const H=h.holes[2];S.lead([H[0]+2,H[1]-2],[H[0]+12,H[1]-34*q],`${h.holes.length-1} отв. Ø${n1(H[2])}`);
  S.text([P1[0]-4,-3],`${HANDLE_PROFILES[prof].angle}°`);
  return S.svg()+drawStop(h);}
function handleTable(){return `<table class="ptable"><thead><tr><th>Профиль</th><th>Угол</th><th>Переход</th>${HANDLE_LENS.map(l=>`<th>Хвостовик, ${l} см</th>`).join('')}</tr></thead><tbody>`
  +Object.keys(HANDLE_PROFILES).map(p=>`<tr><td>A${p} / B${p}</td><td>${HANDLE_PROFILES[p].angle}°</td><td>${HANDLE_PROFILES[p].stub}</td>${HANDLE_LENS.map(l=>`<td>${tangLen(p,l)}</td>`).join('')}</tr>`).join('')+'</tbody></table>';}
