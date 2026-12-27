/* ---------- Дровокол усиленный: геометрия деталей под лазер, мм ----------
   Числа — из спеки docs/superpowers/specs/2026-12-27-shchepokol-2-design.md; что там не названо — как в Дровоколе (drovokol-q7m4z/js/geom.js).
   Деталь — {name, pts, holes}: pts — замкнутый контур против часовой (последняя точка не повторяет первую), holes — [[x, y, d]] отверстия.
   Дуги — ломаной с шагом ARC_STEP градусов. */
const ARC_STEP=5;
const deg=a=>a*Math.PI/180;
// точки дуги окружности (cx, cy, r) от a0 до a1 градусов включительно с шагом ARC_STEP (a1 < a0 — по часовой)
function arcPts(cx,cy,r,a0,a1){const n=Math.max(1,Math.round(Math.abs(a1-a0)/ARC_STEP)),out=[];
  for(let i=0;i<=n;i++){const a=deg(a0+(a1-a0)*i/n);out.push([cx+r*Math.cos(a),cy+r*Math.sin(a)]);}return out;}

/* ---------- пластина: 2 на комплект, левая и правая ----------
   Дровокол с шейкой длиннее на 60: зубья и низ на прежних местах, всё выше косынки поднято.
   Плоская, стеновой край прямой, на нём 3 шипа. Правая (R): стена при X = 100, левая (L) — зеркало правой, стена при X = 0.
   Координаты — вид снаружи, Y — от низа. Контур под ухом — по черновику plateOutline: косынка к шейке с R10, нижний передний угол R40 */
const PLATE={H:480,W:100,HEAD_H:42,NECK:42,PIVOT_D:13,NOTCH:20,BOTTOM:70,BRACE_Y:404,BRACE_R:10,TOE_R:40,
  TEETH:[[285,62],[225,65],[175,68],[125,71],[75,74]]};   // [высота полки от низа, кончик от стены]
const plateX=r=>PLATE.W-r;   // «от стены» → X правой пластины
const PLATE_PIVOT=[plateX(PLATE.W-PLATE.HEAD_H/2),PLATE.H-PLATE.HEAD_H/2];   // ось ручки: центр скругления головы
// шипы стенового края: высота h, середины на y от низа, длина t − weld: конец шипа утоплен в паз на 1 мм и на стену не выходит; паз в ухе шире шипа на clear
const TENON={h:24,y:[20,240,460],clear:0.4,weld:1};
const gapOf=(k=10,play=3)=>k+play;   // щель под нож: толщина ножа + ход
// контур правой пластины при металле t: стеновой край с шипами вверх, голова R21 (точка на 180° — край габарита), косынка, зубья, низ R40
function plateOutline(t=5){const P=PLATE,R=P.HEAD_H/2,[cx,cy]=PLATE_PIVOT,nx=plateX(P.NECK),wx=plateX(0),tx=wx+t-TENON.weld,dx=nx-cx,dy=P.BRACE_Y-cy;
  const wall=[[wx,0]];TENON.y.forEach(y=>{const a=y-TENON.h/2,b=y+TENON.h/2;wall.push([wx,a],[tx,a],[tx,b],[wx,b]);});wall.push([wx,P.H]);
  const a=Math.atan2(dy,dx)-Math.acos(R/Math.hypot(dx,dy)),T=[cx+R*Math.cos(a),cy+R*Math.sin(a)],s=Math.atan2(P.BRACE_Y-T[1],nx-T[0]),bt=P.BRACE_R*Math.tan((s+Math.PI/2)/2);
  const teeth=[[nx,P.TEETH[0][0]]];P.TEETH.forEach(([y,tip],i)=>{teeth.push([plateX(tip),y]);if(i+1<P.TEETH.length)teeth.push([plateX(tip-P.NOTCH),P.TEETH[i+1][0]]);});
  const C=[plateX(P.BOTTOM),0],U=teeth[teeth.length-1],slope=Math.atan2(U[1]-C[1],U[0]-C[0]),k=P.TOE_R/Math.tan(slope/2);
  return dedupe([...wall,...arcPts(cx,cy,R,90,180),...arcPts(cx,cy,R,180,a*180/Math.PI+360),...arcPts(nx-P.BRACE_R,P.BRACE_Y-bt,P.BRACE_R,90+s*180/Math.PI,0),...teeth,...arcPts(C[0]+k,P.TOE_R,P.TOE_R,slope*180/Math.PI+90,270)]);}
// левая — зеркало правой по X (x → 100 − x); для контура обход разворачивает platePart, чтобы остался против часовой
const sideMir=(side,P)=>side==='L'?P.map(([x,y,...r])=>[PLATE.W-x,y,...r]):P;
function plateHoles(side='R'){return sideMir(side,[[...PLATE_PIVOT,PLATE.PIVOT_D]]);}
// прорези лого: готовые контуры LOGO из js/logo.js (тот же файл, что у Дровокола); logo — 'all' | 'text' | 'icon' | 'none'.
// Шейка выросла на 60, надпись поднята на половину — пустого места над ней и под ней прибавилось поровну; значок на месте
const LOGO_UP={text:30,icon:0};
function logoCuts(side,logo){const sel=logo==='all'?['text','icon']:logo==='text'||logo==='icon'?[logo]:[];return sel.flatMap(k=>LOGO[side][k].map(c=>c.map(([x,y])=>[x,y+LOGO_UP[k]])));}
function platePart(side='R',logo='none',t=5){const pts=sideMir(side,plateOutline(t));
  return {name:side==='L'?'Пл':'Пп',kind:'plate',side,pts:side==='L'?[pts[0],...pts.slice(1).reverse()]:pts,holes:plateHoles(side),cuts:logoCuts(side,logo),logo,flip:true};}

// соседние совпадающие точки (стык дуг и отрезков) — убрать: в DXF и в проверке самопересечений нулевые стороны не нужны
function dedupe(P){const out=[];P.forEach(p=>{const q=out[out.length-1];if(!q||Math.hypot(p[0]-q[0],p[1]-q[1])>1e-6)out.push(p);});
  while(out.length>1&&Math.hypot(out[0][0]-out[out.length-1][0],out[0][1]-out[out.length-1][1])<1e-6)out.pop();return out;}
// площадь со знаком (против часовой — плюс)
function areaS(P){let a=0;P.forEach((p,i)=>{const q=P[(i+1)%P.length];a+=p[0]*q[1]-q[0]*p[1];});return a/2;}
// площадь металла детали: контур минус отверстия и прорези, мм²
const partArea=p=>Math.abs(areaS(p.pts))-p.holes.reduce((s,h)=>s+Math.PI*h[2]*h[2]/4,0)-(p.cuts||[]).reduce((s,c)=>s+Math.abs(areaS(c)),0);
const perim=P=>P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+Math.hypot(q[0]-p[0],q[1]-p[1]);},0);
// длина реза детали: контур + окружности отверстий + контуры прорезей, мм
const partCut=p=>perim(p.pts)+p.holes.reduce((s,h)=>s+Math.PI*h[2],0)+(p.cuts||[]).reduce((s,c)=>s+perim(c),0);

/* ---------- ручка: 10 профилей (A/B × 1–5) × 3 длины = 30 вариантов ----------
   Построение — как handle_local в plate.py: ось в (0, 0), участок с лезвием вдоль +X, кромка лезвия со стороны +Y.
   A — излом к лезвию, B — от лезвия: контур B — зеркало A по оси участка с лезвием (y → −y), лезвие у обеих со стороны +Y.
   Миттер на изломе, фаска 45° на плече хвостовика, вокруг оси — полукруг R20.
   form: 't' — с сужением (хвостовик 22 под трубу), 's' — без сужения: полоса 40 до самого конца под накладки, отверстия на тех же местах.
   На всех ручках ограничитель (STOP) и линия заточки; лезвие — от BLADE_FROM до BLADE_TO от оси */
const HANDLE={W:40,BLADE:340,CAP:20,TANG_W:22,PIVOT_D:13,TANG_HOLE_D:6.5,TANG_HOLE_IN:25,BLADE_FROM:40,BLADE_TO:300};
const HANDLE_PROFILES={1:{angle:160,stub:40},2:{angle:165,stub:30},3:{angle:170,stub:20},4:{angle:175,stub:10},5:{angle:178,stub:10}};
const HANDLE_LENS=[60,70,80];
const handleName=(type,prof,len,form='t')=>`${type}${prof}-${len}${form==='s'?'п':''}`;
// хвостовик: длина ручки по оси (len см) минус полукруг за осью, участок с лезвием и переход
const tangLen=(prof,len)=>len*10-HANDLE.CAP-HANDLE.BLADE-HANDLE_PROFILES[prof].stub;
// ограничитель: клык 25 мм, наклонён к полену, — оно съезжает к руке и упирается. Точки от рукояти к оси; at — скругление угла
const STOP=[{p:[335,20]},{p:[326,38]},{p:[289,45],r:2},{p:[300,20],r:3}],STOP_STEP=15;
// скругление угла v между точками a и b радиусом r: дуга от стороны a к стороне b, шаг STOP_STEP градусов
function cornerArc(a,v,b,r){const dir=q=>{const L=Math.hypot(q[0]-v[0],q[1]-v[1]);return [(q[0]-v[0])/L,(q[1]-v[1])/L];},u=dir(a),w=dir(b),half=Math.acos(u[0]*w[0]+u[1]*w[1])/2;
  const m=[u[0]+w[0],u[1]+w[1]],mL=Math.hypot(...m),d=r/Math.sin(half),o=[v[0]+m[0]/mL*d,v[1]+m[1]/mL*d],k=r/Math.tan(half),A=[v[0]+u[0]*k,v[1]+u[1]*k],turn=Math.PI-2*half,sg=Math.sign(u[1]*w[0]-u[0]*w[1]);
  const a0=Math.atan2(A[1]-o[1],A[0]-o[0]),n=Math.max(1,Math.ceil(turn*180/Math.PI/STOP_STEP));
  return Array.from({length:n+1},(_,i)=>{const t=a0+sg*turn*i/n;return [o[0]+r*Math.cos(t),o[1]+r*Math.sin(t)];});}
function stopPts(){return STOP.flatMap(({p,r},i)=>r?cornerArc(STOP[i-1].p,p,i+1<STOP.length?STOP[i+1].p:[0,HANDLE.W/2],r):[p.slice()]);}
// линия заточки: на сколько отступить от кромки, чтобы при заточке ножа k с двух сторон вышел угол EDGE_ANGLE; и обратно — угол по отступу b
const EDGE_ANGLE=35;
const edgeAuto=k=>Math.round(k/2/Math.tan(deg(EDGE_ANGLE/2)));
const edgeAngle=(k,b)=>2*Math.atan(k/2/b)*180/Math.PI;
// k — толщина ножа, edge — отступ линии заточки (null — по расчёту). Контур от них не меняется, только гравировка
function handlePart(type,prof,len,form='t',{k=10,edge=null}={}){const H=HANDLE,pf=HANDLE_PROFILES[prof],s=type==='A'?1:-1,b=deg(180-pf.angle)*s,stub=pf.stub,tang=tangLen(prof,len),L2=stub+tang;
  const d2=[Math.cos(b),Math.sin(b)],n1=[0,1],n2=[-Math.sin(b),Math.cos(b)],add=(p,v,k)=>[p[0]+v[0]*k,p[1]+v[1]*k];
  const P1=[H.BLADE,0],P2=add(P1,d2,L2),Q=add(P1,d2,stub),h=H.W/2,ht=H.TANG_W/2,dot=n1[0]*n2[0]+n1[1]*n2[1];
  const side=[1,-1].map(sg=>{const m=[(n1[0]+n2[0])*sg*h/(1+dot),(n1[1]+n2[1])*sg*h/(1+dot)];
    const end=form==='s'?[add(P2,n2,sg*h)]:[add(Q,n2,sg*h),add(add(Q,d2,h-ht),n2,sg*ht),add(P2,n2,sg*ht)];   // без сужения плеча нет
    return [add([0,0],n1,sg*h),[P1[0]+m[0],P1[1]+m[1]],...end];});
  const [left,right]=side,cap=arcPts(0,0,H.CAP,90,270);
  const pts=dedupe([...right,...left.slice(1).reverse(),...stopPts(),left[0],...cap.slice(1,-1)]);
  // отверстия хвостовика Ø6.5: 25 от конца и посередине; без сужения — на тех же местах
  const holes=[[0,0,H.PIVOT_D],...[H.TANG_HOLE_IN,tang/2].map(k=>[...add(P2,d2,-k),H.TANG_HOLE_D])];
  const eg=edge??edgeAuto(k),part={name:handleName(type,prof,len,form),kind:'handle',type,prof,len,form,k,edge:eg,pts,holes,cuts:[],flip:false,tangLen:tang,
    bladeEdge:[[H.BLADE_FROM,h],[H.BLADE_TO,h]],edgeLine:[[H.BLADE_FROM,h-eg],[H.BLADE_TO,h-eg]],axis:[[-H.CAP,0],P1,P2]};
  part.engr=bladeMark(part);return part;}

/* ---------- полоска боковины «под колун»: на всю длину лезвия, по одной с каждой стороны ножа ----------
   Треугольник получается уже на ноже: полоску приваривают и снимают угол болгаркой. kind 'strut' — для раскладки это та же простая полоса */
// Полоска стоит в BAR_UP мм над линией заточки: в этот промежуток ложится передний шов, линия и лезвие остаются чистыми (Виталий, 27.12, #302)
const BAR_W=12,BAR_UP=3;
function barPart(){return {name:'Бк',kind:'strut',pts:rectPts(0,0,HANDLE.BLADE_TO-HANDLE.BLADE_FROM,BAR_W),holes:[],cuts:[],flip:true};}

/* ---------- ухо к стене: плоское, 3 на комплект (верх, середина, низ) ----------
   Полоса 120 × 40, концы R20. Отверстия по средней линии: 2 × Ø10 (анкер) в 20 от концов, 2 × Ø6 (саморез) в 38 от концов.
   Два паза под шипы пластин: (t + clear) × (h + clear), между серединами t + щель. Между пазом и Ø6 — не меньше SLOT_GAP:
   толстым пластинам ухо удлиняется поровну в обе стороны, целыми миллиметрами, отверстия отходят вместе с концами */
const EAR={L:120,W:40,HOLES:[[20,10],[38,6]],SLOT_GAP:5};   // отверстия: [от конца, Ø]
// прямоугольник против часовой по углам (x0, y0) – (x1, y1)
const rectPts=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
// t — пластины, k — нож, play — ход; len — длина уха
function earPart(t=5,k=10,play=3){const r=EAR.W/2,g=gapOf(k,play),w=t+TENON.clear,h=TENON.h+TENON.clear,m=(g+t)/2,[hx,hd]=EAR.HOLES[1];
  const len=EAR.L+2*Math.max(0,Math.ceil(g/2+t+TENON.clear/2+EAR.SLOT_GAP-(EAR.L/2-hx-hd/2)));
  return {name:'У',kind:'ear',len,pts:dedupe([...arcPts(len-r,r,r,-90,90),...arcPts(r,r,r,90,270)]),holes:[...EAR.HOLES.map(([x,d])=>[x,r,d]),...EAR.HOLES.map(([x,d])=>[len-x,r,d]).reverse()],
    cuts:[-m,m].map(c=>rectPts(len/2+c-w/2,r-h/2,len/2+c+w/2,r+h/2)),flip:true};}

/* ---------- распорка: одна на комплект, вдоль шейки между пластинами; ширина = щель ----------
   front — передний край от стены: клык до него не достаёт, буквы не закрыты; mid — середина по высоте: целая — от 75 до самого верха пластины (480).
   Толстым пластинам (от 8 мм) front сдвигается вперёд, чтобы задний край не зашёл за буквы: они кончаются в back от стены */
const STRUT={len:405,min:50,front:34,back:27,mid:277.5};
function strutPart(len=STRUT.len,w=gapOf()){return {name:'Р',kind:'strut',pts:rectPts(0,0,len,w),holes:[],cuts:[],flip:true};}
// где стоит распорка длиной len из металла t: r0…r1 — от стены, y0…y1 — от низа пластины
function strutAt(len=STRUT.len,t=5){const r1=Math.max(STRUT.front,STRUT.back+t);return {r0:r1-t,r1,y0:STRUT.mid-len/2,y1:STRUT.mid+len/2};}
