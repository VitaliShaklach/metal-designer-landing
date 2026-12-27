/* ---------- нож с боковинами в 3/4: целиком и крупно в разрезе — как свести металл ----------
   Без three.js: деталей мало, все грани плоские, порядок рисования известен заранее, поэтому хватает SVG. Размеры — те же, что у вида с торца (barSizes, sharp.js) и в DXF (handlePart).
   Точка — [x, y, z]: x, y — как в geom.js (ось в (0, 0), кромка y = 20), z — толщина, 0 посередине ножа, плюс — сторона с гравировкой.
   На картинке лезвие вниз, ось справа, смотрим со стороны гравировки, чуть снизу: так видно снятый угол */
const B3_RGB={knife:[240,176,156],strip:[140,199,156],weld:[255,138,60],pad:[166,112,66],tube:[120,128,136],
  off:[255,208,64],steel:[158,168,178],rod:[190,183,168],grip:[194,47,31],disc:[86,92,100],tool:[60,122,150],bevel:[214,224,234]};   // только в шагах: что снять; струбцина; электрод; болгарка; наточенное
const PAD_T=8;   // толщина накладки на рисунке, мм: на резку не влияет
// камера: yaw — поворот к оси ручки, pitch — насколько снизу, градусы; dist — от середины at, мм. on — точка на экране, sees — смотрит ли на камеру грань с нормалью n
function view3(yaw,pitch,dist,at){const [a,p]=[deg(yaw),deg(pitch)],W=([x,y,z])=>[at[0]-x,at[1]-y,z-at[2]],dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
  const c=[Math.sin(a)*Math.cos(p),-Math.sin(p),Math.cos(a)*Math.cos(p)],r=[Math.cos(a),0,-Math.sin(a)],u=[c[1]*r[2]-c[2]*r[1],c[2]*r[0]-c[0]*r[2],c[0]*r[1]-c[1]*r[0]];
  return {on:q=>{const w=W(q),s=dist/(dist-dot(w,c));return [dot(w,r)*s,dot(w,u)*s];},
    sees:(n,q)=>{const w=W(q);return dot([-n[0],-n[1],n[2]],[c[0]*dist-w[0],c[1]*dist-w[1],c[2]*dist-w[2]])>0;}};}
const LIGHT3=[-.35,-.45,.82];   // свет: сверху, справа, спереди
// нормаль плоского многоугольника: обход против часовой, если смотреть с её конца
function normal3(P){const n=[0,0,0];P.forEach((a,i)=>{const b=P[(i+1)%P.length];n[0]+=(a[1]-b[1])*(a[2]+b[2]);n[1]+=(a[2]-b[2])*(a[0]+b[0]);n[2]+=(a[0]-b[0])*(a[1]+b[1]);});
  const L=Math.hypot(...n)||1;return n.map(v=>v/L);}
// грань на картинке: [{P — точки экрана, fill, line — тёмный контур}]; не видна — пусто. Без контура — обводка цветом грани, чтобы между кусками не было щелей
function face3(V,P,kind,n,line=true){if(!V.sees(n,P[0]))return [];const k=.66+.34*Math.max(0,n[0]*LIGHT3[0]+n[1]*LIGHT3[1]+n[2]*LIGHT3[2]),fill=`rgb(${B3_RGB[kind].map(v=>Math.round(v*k)).join()})`;return [{P:P.map(V.on),fill,line,cls:'f3'}];}
// тело между одинаковыми сечениями A и B, почти выпуклое: видимые грани друг друга не закрывают. smooth(i) — сторона i сечения (от точки i к следующей) рисуется без рёбер: труба, снятый угол
function prism3(V,A,B,kind,smooth=()=>false){const n=normal3(A),out=n.reduce((s,v,i)=>s+v*(A[0][i]-B[0][i]),0)>0?1:-1,neg=n.map(v=>-v);
  const side=(a,q)=>{const e=[0,1,2].map(i=>q[i]-a[i]),m=[e[1]*n[2]-e[2]*n[1],e[2]*n[0]-e[0]*n[2],e[0]*n[1]-e[1]*n[0]],L=Math.hypot(...m)||1;return m.map(v=>v/L);};
  return [...A.flatMap((a,i)=>{const j=(i+1)%A.length;return face3(V,[a,A[j],B[j],B[i]],kind,side(a,A[j]),!smooth(i));}),...face3(V,A,kind,out>0?n:neg),...face3(V,B,kind,out>0?neg:n)];}
// сечение [от кромки, z], протянутое вдоль лезвия от x0 до x1; первые flow точек — плавная поверхность (у полоски вместе с боком: ребра между ними нет)
const along3=(V,S,x0,x1,kind,flow=0)=>{const at=x=>S.map(([u,z])=>[x,HANDLE.W/2-u,z]);return prism3(V,at(x0),at(x1),kind,i=>i<flow-1);};
// полоска и оба шва стороны s (1 — ближняя, −1 — дальняя) от x0 до x1. Швы сзади и спереди сплошные
function bar3(V,o,s,x0,x1){const {u0,u1:top,h,t,q,skinW,skinS}=barSizes(o),z=S=>S.map(([u,v])=>[u,v*s]),up=Math.min(q,HANDLE.W-top);
  return [...along3(V,z([[top,h],[top,h+q],[top+up,h]]),x0,x1,'weld'),
    ...along3(V,z([...skinS,[top,h+t],[top,h],[u0,h]]),x0,x1,'strip',skinS.length+1),...along3(V,z([...skinW,[u0,h]]),x0,x1,'weld',skinW.length)];}
// нож: боковые стенки, сведённое лезвие, плоская сторона с отверстиями и гравировкой; b = 0 — ещё не заточен, каким вышел из-под лазера
function knife3(V,p,k,b){const h=k/2,e=HANDLE.W/2,F=HANDLE.BLADE_FROM,N=p.pts.length,at=(P,z)=>P.map(([x,y])=>[x,y,z]),i0=p.pts.findIndex(([x,y],i)=>{const q=p.pts[(i+1)%N];return Math.abs(y-e)<1e-6&&Math.abs(q[1]-e)<1e-6&&x>F&&q[0]<F;}),T=p.pts[i0][0];
  const walls=p.pts.flatMap((a0,i)=>{const a=b&&i===i0?[F,e]:a0,q=p.pts[(i+1)%N],L=Math.hypot(q[0]-a[0],q[1]-a[1]);return face3(V,[[...a,h],[...q,h],[...q,-h],[...a,-h]],'knife',[(q[1]-a[1])/L,(a[0]-q[0])/L,0],false);});
  const face=b?[...p.pts.slice(0,i0+1),[T,e-b],[F,e-b],[F,e],...p.pts.slice(i0+1)]:p.pts,L=Math.hypot(h,b);
  const bevel=b?[...[[F,1],[T,-1]].flatMap(([x,s])=>face3(V,[[x,e-b,h],[x,e,h],[x,e,0]],'knife',[s,0,0])),...face3(V,[[F,e-b,h],[T,e-b,h],[T,e,0],[F,e,0]],'knife',[0,h/L,b/L])]:[];
  return [...walls,...bevel,...face3(V,at(face,h),'knife',[0,0,1]),
    ...p.holes.map(([x,y,d])=>({P:at(arcPts(x,y,d/2,0,360).slice(1),h).map(V.on),cls:'hole'})),...p.engr.map(z=>({P:[[z[0],z[1],h],[z[2],z[3],h]].map(V.on),cls:'engr'}))];}
// грани на листе; part — что это за деталь, для проверки (tools/smoke.js)
const polys3=(F,X,Y)=>F.map(f=>`<${f.tag||'polygon'} points="${f.P.map(p=>f2(X(p[0]))+','+f2(Y(p[1]))).join(' ')}" class="${f.cls}"${f.part?` data-part="${f.part}"`:''}${f.fill?` style="fill:${f.fill}${f.line?'':`;stroke:${f.fill}`}"`:''}/>`).join('');
// SVG из граней; notes — [точка детали, сдвиг подписи от неё в кеглях [вправо, вверх], текст, цвет], вверх null — над всей деталью; fs0 — кегль в долях ширины
function svg3(V,F,notes,fs0,cls,label){const Q=F.flatMap(f=>f.P),[a,b,c,d]=bounds(Q),fs=(c-a)*fs0,N=notes.map(([p,[dx,dy],s,col])=>{const q=V.on(p),e=[q[0]+dx*fs,dy===null?d+fs*.5:q[1]+dy*fs],w=s.length*fs*.6,mid=Math.abs(dx)<2;return {q,e,s,col,mid,x0:mid?e[0]-w/2:dx<0?e[0]-w:e[0],x1:mid?e[0]+w/2:dx<0?e[0]:e[0]+w,y:e[1]+(mid?(dy===null||dy>0?fs*.35:-fs*1.05):-fs*.35),end:dx<0};});
  const x0=Math.min(a,...N.map(n=>n.x0))-fs*.6,x1=Math.max(c,...N.map(n=>n.x1))+fs*.6,y0=Math.min(b,...N.map(n=>n.y-fs*.4))-fs*.4,y1=Math.max(d,...N.map(n=>n.y+fs))+fs*.4,X=x=>x-x0,Y=y=>y1-y,z=v=>f2(v);
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${z(x1-x0)} ${z(y1-y0)}" role="img" aria-label="${escH(label)}">`+polys3(F,X,Y)
    +N.map(n=>`<g class="dm ${n.col}"><line x1="${z(X(n.q[0]))}" y1="${z(Y(n.q[1]))}" x2="${z(X(n.e[0]))}" y2="${z(Y(n.e[1]))}"/><text x="${z(X(n.mid?n.e[0]:n.e[0]+(n.end?-1:1)*fs*.25))}" y="${z(Y(n.y))}" font-size="${z(fs)}" text-anchor="${n.mid?'middle':n.end?'end':'start'}">${escH(n.s)}</text></g>`).join('')+'</svg>';}
// рукоять ножа p из металла k: накладки или труба — [дальняя половина, ближняя]
function grip3(V,p,k){const h=k/2,e=HANDLE.W/2,[,P1,P2]=p.axis,L=Math.hypot(P2[0]-P1[0],P2[1]-P1[1]),d=[(P2[0]-P1[0])/L,(P2[1]-P1[1])/L],n=[-d[1],d[0]],stub=HANDLE_PROFILES[p.prof].stub,at=(s,v,z)=>[P1[0]+d[0]*s+n[0]*v,P1[1]+d[1]*s+n[1]*v,z];
  const pad=s=>{const q=x=>[[-e,h],[e,h],[e,h+PAD_T],[-e,h+PAD_T]].map(([v,z])=>at(x,v,z*s));return prism3(V,q(stub),q(L),'pad');},ring=x=>Array.from({length:24},(_,i)=>at(x,TUBE_D/2*Math.cos(i*Math.PI/12),TUBE_D/2*Math.sin(i*Math.PI/12)));
  return p.form==='s'?[pad(-1),pad(1)]:[[],prism3(V,ring(stub),ring(L),'tube',()=>true)];}
const firstKnife=o=>{const {type,prof,len,form}=firstHandle(o);return handlePart(type,prof,len,form,{k:o.k,edge:o.edge});};
// весь нож: первая ручка заказа, полоски приварены, угол снят, на ручке накладки или труба
function barWholeSVG(o){const p=firstKnife(o),{u0,h,t}=barSizes(o),V=view3(38,24,1500,[p.len*4,0,0]),F=HANDLE.BLADE_FROM,T=HANDLE.BLADE_TO,e=HANDLE.W/2,grip=grip3(V,p,o.k);
  return svg3(V,[...bar3(V,o,-1,F,T),...grip[0],...knife3(V,p,o.k,edgeOf(o)),...bar3(V,o,1,F,T),...grip[1]],
    [[[120,e,0],[0,-2.4],'лезвие','cknife'],[[170,e-u0-BAR_W*.7,h+t],[0,null],`полоска ${T-F} × ${BAR_W}, такая же с другой стороны`,'cstrip'],[[STOP[1].p[0],STOP[1].p[1],h],[0,-2.4],'ограничитель','cplate']],.028,'bar3d',`Нож с боковинами в 3/4, ручка ${p.name}`);}
// крупно: кусок лезвия, разрезанный посередине
const CUT3=[170,238];
function barCutSVG(o){const {b,u0,h,t}=barSizes(o),[x0,x1]=CUT3,W=HANDLE.W,V=view3(52,16,420,[(x0+x1)/2,0,0]),y=u=>W/2-u,mid=(x0+x1)/2;
  return svg3(V,[...bar3(V,o,-1,x0,x1),...along3(V,[[0,0],[b,h],[W,h],[W,-h],[b,-h]],x0,x1,'knife'),...bar3(V,o,1,x0,x1)],
    [[[x1-12,y(u0+BAR_W*.75),h+t],[-3,2.2],'полоска','cstrip'],[[x1-18,y(u0+SKEW[1]*.4),h+t*.45],[-2.6,-.4],'снятый угол','cgasket'],[[mid,y(0),0],[0,-1.6],'лезвие','cknife'],[[x0,y(b+1.6),-(h+t*.12)],[3,-1.6],'шов','cweld']],.058,'barcut','Кусок лезвия в разрезе: шов и полоска сведены плавно');}
// оба рисунка с подписью: в «Заказе» под ухом и во вкладке «Заточка»
function bar3dHtml(o){return `<div class="b3grid"><div>${barWholeSVG(o)}</div><div>${barCutSVG(o)}</div></div>`
  +`<p class="note">Болгаркой снять угол: от линии заточки, через шов, до бока полоски на ${SKEW[1]} мм выше её края. Ребро у бока скруглить: лезвие, шов и полоска переходят друг в друга плавно. С двух сторон одинаково, потом наточить лезвие.</p>`;}

/* ---------- «Нож с боковинами» по шагам (#302): семь рисунков для «Вариантов сборки» ----------
   Как приварить полоски и сделать из ножа колун: что класть, где варить, что срезать. Способ сварки один (Виталий, 27.12).
   Лезвие всегда вниз. До последнего шага нож не заточен: так его вырезал лазер. Внизу справа — то же крупно, в разрезе.
   Кадр у всех рисунков один, 4 : 3; подписи стоят на своих местах в кадре, к детали от них идёт линия: при любой толщине и заточке не налезают */
const STEP={W:400,H:300,FS:12.5,ZOOM:[182,152,210,140],LEFT:8},Z_CUT=[150,196];   // кадр, кегль, рамка «крупно» [x, y, ширина, высота], LEFT — её x, когда она слева; какой кусок лезвия в ней, мм от оси
const tag3=(part,F)=>F.map(f=>({...f,part}));
// круглая деталь радиусом r вдоль d (единичный) от точки p: с l0 по l1
function cyl3(V,p,d,r,l0,l1,kind){const u=Math.abs(d[2])<.9?[-d[1],d[0],0]:[0,-d[2],d[1]],L=Math.hypot(...u),a=u.map(v=>v/L),b=[d[1]*a[2]-d[2]*a[1],d[2]*a[0]-d[0]*a[2],d[0]*a[1]-d[1]*a[0]];
  const ring=l=>Array.from({length:28},(_,i)=>{const c=r*Math.cos(i*Math.PI/14),s=r*Math.sin(i*Math.PI/14);return [0,1,2].map(j=>p[j]+d[j]*l+a[j]*c+b[j]*s);});return prism3(V,ring(l0),ring(l1),kind,()=>true);}
const box3=(V,[x0,x1],[y0,y1],[z0,z1],kind)=>{const at=x=>[[x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1]];return prism3(V,at(x0),at(x1),kind);};
const unit3=v=>{const L=Math.hypot(...v);return v.map(q=>q/L);};
// изнанка: нож перевернули. Полоски и швы с двух сторон одинаковые, поэтому вид сзади — отражение вида спереди
const turned3=V=>({on:q=>{const [x,y]=V.on(q);return [-x,y];},sees:V.sees});
// полоска стороны s от x0 до x1 и её швы, все сплошные. w: back — задний, ends — торцы, front — передний;
// cut — угол снят, off — ещё не снят, но выделен; spine — смотрим со стороны обуха: порядок рисования обратный
function side3(V,o,s,x0,x1,{back,ends,front,cut,off,spine}={}){const {b,u0,u1:top,h,t,q,skinW,skinS}=barSizes(o),F=HANDLE.BLADE_FROM,T=HANDLE.BLADE_TO,up=Math.min(q,HANDLE.W-top),z=S=>S.map(([u,v])=>[u,v*s]);
  const rim=cut||off?[...skinS,[top,h+t]]:[[u0,h+t],[top,h+t]],flow=cut||off?skinS.length+1:0,name=cut?'cut':'strip';
  // торец: шов клином от полоски до бока ножа, по форме полоски
  const end=(x,d)=>{const P=[[u0,h],...rim,[top,h]],mid=[x,HANDLE.W/2-(u0+top)/2,h*s],pt=([u,v],w)=>w?[x+d*q*.7,HANDLE.W/2-u,h*s]:[x,HANDLE.W/2-u,v*s];
    return P.slice(1).flatMap((a,i)=>{const r=P[i],Q=[pt(r),pt(a),pt(a,1),pt(r,1)].filter((p,j,L)=>!L.slice(0,j).some(k=>Math.hypot(k[0]-p[0],k[1]-p[1],k[2]-p[2])<1e-6));if(Q.length<3)return [];
      const n=normal3(Q),k=n.reduce((m,v,j)=>m+v*(Q[0][j]-mid[j]),0)<0?-1:1;return face3(V,Q,'weld',n.map(v=>v*k),!flow);});};
  const B=back?tag3('back',along3(V,z([[top,h],[top,h+q],[top+up,h]]),x0,x1,'weld')):[];
  const far=ends&&x1>=T?tag3('ends',end(T,1)):[],near=ends&&x0<=F?tag3('ends',end(F,-1)):[];
  const body=tag3(name,along3(V,z([...rim,[top,h],[u0,h]]),x0,x1,'strip',flow));
  const fillet=cut||off?[...skinW,[u0,h]]:[[b,h],[u0,h+t*.6],[u0,h]];
  const W=front?tag3('front',along3(V,z(fillet),x0,x1,'weld',cut||off?skinW.length:0)):[];
  // что снять: от прежней поверхности полоски и шва до готовой
  const O=off?tag3('off',along3(V,z([...skinW,...skinS.slice(1),[u0,h+t],[u0,h+t*.6]]),x0,x1,'off',skinW.length+skinS.length-1)):[];
  return spine?[...far,...W,...body,...near,...B]:s<0?[...far,...B,...O,...body,...near,...W]:[...far,...B,...body,...near,...W,...O];}
// отрезок на детали: линия заточки
const line3=(V,a,b,cls='edgel')=>({P:[V.on(a),V.on(b)],cls,tag:'polyline'});
// линия заточки вдоль лезвия, на боку ножа
const edge3=(V,o,x0,x1,cls)=>{const y=HANDLE.W/2-edgeOf(o);return line3(V,[x0,y,o.k/2],[x1,y,o.k/2],cls);};
// наточенное лезвие, от кромки до линии
const bevel3=(V,o,x0,x1)=>{const y=HANDLE.W/2,b=edgeOf(o),h=o.k/2;return tag3('bevel',face3(V,[[x0,y-b,h],[x1,y-b,h],[x1,y,0],[x0,y,0]],'bevel',unit3([0,h,b])));};
// кусок лезвия в разрезе: near, far — что на ближней и дальней стороне (нет — null), как в side3
function zoom3(V,o,near,far,{sharp,spine}={}){const [x0,x1]=Z_CUT,W=HANDLE.W,h=o.k/2,b=edgeOf(o),w=s=>({...s,spine});
  return [...(far?side3(V,o,-1,x0,x1,w(far)):[]),...tag3('knife',along3(V,sharp?[[0,0],[b,h],[W,h],[W,-h],[b,-h]]:[[0,h],[W,h],[W,-h],[0,-h]],x0,x1,'knife')),...(sharp?bevel3(V,o,x0,x1):[]),...(near?side3(V,o,1,x0,x1,w(near)):[]),...(spine?[]:[edge3(V,o,x0,x1)])];}
// электрод у шва: кончик и направление к держателю, искра
function rod3(V,tip,dir){const d=unit3(dir),[x,y]=V.on(tip),star=Array.from({length:16},(_,i)=>{const r=i%2?4:11,a=i*Math.PI/8;return [x+r*Math.cos(a),y+r*Math.sin(a)];});
  return tag3('rod',[...cyl3(V,tip,d,1.8,2,62,'rod'),...cyl3(V,tip,d,6,62,104,'grip'),{P:star,cls:'spark'}]);}
// струбцина посередине полоски на расстоянии x от оси: [что за ножом, что перед ним]. Скоба обходит нож со стороны обуха
function clamp3(V,o,x){const {u0,h,t}=barSizes(o),y=HANDLE.W/2-u0-BAR_W/2,X=[x-5,x+5],Y=-HANDLE.W/2-10,z=h+t,Z=z+24,p=[x,y,z],d=[0,0,1];
  return [tag3('clamp',[...box3(V,X,[Y,y+5],[-h-9,-h],'steel'),...box3(V,X,[Y-9,Y],[-h-9,Z+9],'steel')]),
    tag3('clamp',[...cyl3(V,p,d,6,0,3,'steel'),...cyl3(V,p,d,3,3,Z-z,'steel'),...box3(V,X,[Y,y+6],[Z,Z+9],'steel'),...cyl3(V,p,d,3,Z-z+9,Z-z+22,'steel'),...cyl3(V,[x,y,Z+22],[1,0,0],2,-13,13,'steel')])];}
// болгарка: диск лежит на снимаемом углу у точки x, корпус уходит от нас
function grinder3(V,o,x){const {u0,h,t}=barSizes(o),a=Math.min(deg(35),Math.atan2(t,SKEW[0]+SKEW[1])),d=[0,-Math.cos(a),Math.sin(a)],n=[0,Math.sin(a),Math.cos(a)],R=34,c=[x,HANDLE.W/2-u0,h+t*.55].map((v,i)=>v+d[i]*(R-5)+n[i]),m=unit3([.8,d[1]*.6,d[2]*.6]);
  return tag3('grinder',[...cyl3(V,c,n,R,0,3,'disc'),...cyl3(V,c.map((v,i)=>v+n[i]*21),m,12,0,120,'tool'),...cyl3(V,c,n,13,3,32,'steel')]);}
// кадр шага. parts — [{V, F, box: [x, y, ширина, высота], see: точки детали, которые должны поместиться (нет — всё), zoom — x рамки «крупно»}];
// notes — [номер части, точка на детали или null, [x, y] подписи в кадре, текст, цвет, выравнивание start | middle | end]
function frame3(parts,notes,label){const L=parts.map(({V,F,box:[x,y,w,h],see})=>{const [a,b,c,d]=bounds(see?see.map(V.on):F.flatMap(f=>f.P)),k=Math.min(w/(c-a),h/(d-b));return {X:v=>x+w/2+(v-(a+c)/2)*k,Y:v=>y+h/2-(v-(b+d)/2)*k};}),fs=STEP.FS;
  const note=([i,p,[x,y],s,col,an='start'])=>{const q=p&&parts[i].V.on(p),w=s.length*fs*.6,x1=an==='end'?x-w-2:an==='middle'?x:x+w+2,down=q&&L[i].Y(q[1])>y,y1=an==='middle'?(down?y+fs*.35:y-fs*.95):y-fs*.33;
    return `<g class="dm ${col}">${q?`<line x1="${f2(x1)}" y1="${f2(y1)}" x2="${f2(L[i].X(q[0]))}" y2="${f2(L[i].Y(q[1]))}"/>`:''}<text x="${f2(x)}" y="${f2(y)}" font-size="${fs}" text-anchor="${an}">${escH(s)}</text></g>`;};
  return `<svg class="barstep" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${STEP.W} ${STEP.H}" role="img" aria-label="${escH(label)}">`
    +parts.map((p,i)=>(p.zoom?`<rect x="${p.zoom}" y="${STEP.ZOOM[1]}" width="${STEP.ZOOM[2]}" height="${STEP.ZOOM[3]}" class="zoombox"/>`:'')+polys3(p.F,L[i].X,L[i].Y)).join('')+notes.map(note).join('')+'</svg>';}
/* шаги по порядку: title — подпись, draw — рисунок по заказу o */
const BLADE_SEE=o=>[-24,342].flatMap(x=>[[x,-20,-o.k/2],[x,20,-o.k/2],[x,20,o.k/2],[x,-20,o.k/2]]);   // на рисунке — весь участок с лезвием, рукоять уходит за край
const stepMain=(o,V,F)=>({V,F,box:[6,24,388,128],see:BLADE_SEE(o)});
const stepZoom=(V,F,x=STEP.ZOOM[0])=>({V,F,zoom:x,box:[x+62,STEP.ZOOM[1]+22,STEP.ZOOM[2]-124,STEP.ZOOM[3]-28]});
const zoomNote=(x=STEP.ZOOM[0])=>[1,null,[x+7,STEP.ZOOM[1]+15],'крупно, в разрезе','cplate'];
const camBlade=()=>view3(34,28,1100,[160,0,0]),camSpine=()=>view3(34,-30,1100,[160,0,0]),camZoom=(p=16)=>view3(52,p,420,[(Z_CUT[0]+Z_CUT[1])/2,0,0]);
const BLADE=()=>[HANDLE.BLADE_FROM,HANDLE.BLADE_TO];
const WELDED={back:true,ends:true,front:true};
const BAR_STEPS=[
 {title:()=>`Вырезано: нож и две полоски ${HANDLE.BLADE_TO-HANDLE.BLADE_FROM} × ${BAR_W}`,draw(o,label){
   const V=view3(20,34,1700,[200,20,0]),p=firstKnife(o),h=o.k/2,e=HANDLE.W/2,X=BLADE(),bar=y=>tag3('strip',box3(V,X,[y,y+BAR_W],[-h,o.t-h],'strip')),K=knife3(V,p,o.k,0);
   return frame3([{V,F:[...K.filter(f=>f.cls!=='engr').map(f=>({...f,part:'knife'})),...tag3('engr',K.filter(f=>f.cls==='engr')),edge3(V,o,...X),...bar(e+38),...bar(e+76)],box:[10,34,380,226]}],
     [[0,[40,-e+4,h],[392,20],`нож ${o.k} мм`,'cknife','end'],[0,[230,e-edgeOf(o),h],[8,20],'красная линия на ноже','cin'],[0,[170,e+76+BAR_W,o.t-h],[200,288],`две полоски ${X[1]-X[0]} × ${BAR_W}, лист ${o.t} мм`,'cstrip','middle']],label);}},
 {title:()=>`Положить полоску на ${BAR_UP} мм выше красной линии, прижать`,draw(o,label){
   const V=camBlade(),Z=camZoom(),{b,u0,h,t}=barSizes(o),C=[250,95].map(x=>clamp3(V,o,x)),e=HANDLE.W/2,x=Z_CUT[0];
   return frame3([stepMain(o,V,[...C.flatMap(c=>c[0]),...tag3('knife',knife3(V,firstKnife(o),o.k,0)),...side3(V,o,1,...BLADE()),edge3(V,o,...BLADE()),...C.flatMap(c=>c[1])]),stepZoom(Z,[...zoom3(Z,o,{},null),line3(Z,[x+1,e-b,h],[x+1,e-u0,h],'span3')])],
     [[0,[95,e-u0-BAR_W/2,h+t+40],[392,16],'струбцина','cplate','end'],[0,[185,e-b,h],[8,202],'красная линия','cin'],[1,[x+1,e-(b+u0)/2,h],[8,218],`${BAR_UP} мм — место для шва`,'cout'],zoomNote()],label);}},
 {title:()=>'Сзади сплошной шов по всей длине, торцы тоже проварить',draw(o,label){
   const V=camSpine(),Z=camZoom(-24),{u0,u1,h,t,q}=barSizes(o),e=HANDLE.W/2,[F,T]=BLADE(),at=x=>[x,e-u1-q*.4,h+q*.4];
   return frame3([stepMain(o,V,[...tag3('knife',knife3(V,firstKnife(o),o.k,0)),...side3(V,o,1,F,T,{back:true,ends:true,spine:true}),...rod3(V,at(T-8),[-.75,-.6,.5])]),stepZoom(Z,zoom3(Z,o,{back:true},null,{spine:true}))],
     [[0,[F-2,e-u0-BAR_W/2,h+t*.4],[8,186],'торец','cweld'],[0,at(110),[392,20],'сплошной шов','cweld','end'],[1,at(Z_CUT[0]+8),[8,202],'шов со стороны обуха','cweld'],zoomNote()],label);}},
 {title:()=>'Спереди такой же сплошной шов, до красной линии',draw(o,label){
   const V=camBlade(),Z=camZoom(),{b,u0,h,t}=barSizes(o),e=HANDLE.W/2,[F,T]=BLADE(),at=x=>[x,e-(b+u0)/2,h+t*.3];
   return frame3([stepMain(o,V,[...tag3('knife',knife3(V,firstKnife(o),o.k,0)),...side3(V,o,1,F,T,{back:true,ends:true,front:true}),edge3(V,o,F,T),...rod3(V,at(F+8),[-.45,.75,.65])]),stepZoom(Z,zoom3(Z,o,{back:true,front:true},null))],
     [[0,at(215),[8,20],'сплошной шов','cweld'],[1,at(Z_CUT[0]+4),[8,202],'шов над линией','cweld'],[1,[Z_CUT[1]-8,e-b,h],[8,218],'линию не закрывать','cin'],zoomNote()],label);}},
 {title:()=>'То же с другой стороны: линию перенести самому',draw(o,label){
   const V=turned3(camBlade()),Z=turned3(camZoom()),{b,u0,h,t}=barSizes(o),e=HANDLE.W/2,p={...firstKnife(o),engr:[]};
   return frame3([stepMain(o,V,[...side3(V,o,-1,...BLADE(),WELDED),...tag3('knife',knife3(V,p,o.k,0)),...side3(V,o,1,...BLADE(),WELDED),edge3(V,o,...BLADE(),'edgel own')]),stepZoom(Z,zoom3(Z,o,WELDED,WELDED),STEP.LEFT)],
     [[0,null,[8,20],'нож перевёрнут','cknife'],[0,[BLADE()[0]+45,e-b,h],[392,20],'линию разметить самому','cin','end'],[1,null,[392,218],'первая за ножом','cstrip','end'],[1,[Z_CUT[0]+20,e-u0-BAR_W/2,h+t],[392,202],'вторая полоска','cstrip','end'],zoomNote(STEP.LEFT)],label);}},
 {title:()=>'Снять угол: от красной линии через шов до бока полоски, ребро скруглить',draw(o,label){
   const V=camBlade(),Z=camZoom(),[F,T]=BLADE(),m=165,{u0,h,t}=barSizes(o),e=HANDLE.W/2,part=s=>[...side3(V,o,s,m,T,{...WELDED,off:true}),...side3(V,o,s,F,m,{...WELDED,cut:true})];
   return frame3([stepMain(o,V,[...part(-1),...tag3('knife',knife3(V,firstKnife(o),o.k,0)),...part(1),edge3(V,o,F,T),...grinder3(V,o,m)]),stepZoom(Z,zoom3(Z,o,{...WELDED,off:true},{...WELDED,off:true}))],
     [[1,[Z_CUT[0],e-u0-1,h+t*.8],[8,202],'жёлтое — снять','cgasket'],[0,[90,e-u0,h+t*.4],[392,146],'снято','cstrip','end'],[0,[m-16,e-u0-20,h+t+16],[392,20],'болгарка','cplate','end'],zoomNote()],label);}},
 {title:o=>`Наточить лезвие до красной линии. Готово: нож ${wideOf(o)} мм`,draw(o,label){
   const p=firstKnife(o),V=view3(38,24,1500,[p.len*4,0,0]),Z=camZoom(),{b,u1,h,t}=barSizes(o),W={...WELDED,cut:true},grip=grip3(V,p,o.k),e=HANDLE.W/2,D=e-u1+1.5,x=Z_CUT[0],sharp=true;
   return frame3([{V,F:[...side3(V,o,-1,...BLADE(),W),...grip[0],...tag3('knife',knife3(V,p,o.k,b)),...bevel3(V,o,...BLADE()),...side3(V,o,1,...BLADE(),W),...grip[1]],box:[8,8,384,136]},
     stepZoom(Z,[...zoom3(Z,o,W,W,{sharp}),line3(Z,[x,D,h+t],[x,D,-h-t],'span3'),line3(Z,[x,e-b,h],[x,e-b,-h])])],
     [[1,[Z_CUT[1]-14,e-b/2,h/2],[8,218],`точить ${mmText(b)} мм`,'cknife'],[1,[x,D,0],[8,202],`толщина ${wideOf(o)} мм`,'cout'],zoomNote()],label);}}];
const barStepSVG=(o,i)=>BAR_STEPS[i].draw(o,`Шаг ${i+1}. ${BAR_STEPS[i].title(o)}`);
