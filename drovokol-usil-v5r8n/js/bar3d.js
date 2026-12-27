/* ---------- нож с боковинами в 3/4: целиком и крупно в разрезе — как свести металл ----------
   Без three.js: деталей мало, все грани плоские, порядок рисования известен заранее, поэтому хватает SVG. Размеры — те же, что у вида с торца (barSizes, sharp.js) и в DXF (handlePart).
   Точка — [x, y, z]: x, y — как в geom.js (ось в (0, 0), кромка y = 20), z — толщина, 0 посередине ножа, плюс — сторона с гравировкой.
   На картинке лезвие вниз, ось справа, смотрим со стороны гравировки, чуть снизу: так видно снятый угол */
const B3_RGB={knife:[240,176,156],strip:[140,199,156],weld:[255,138,60],pad:[166,112,66],tube:[120,128,136]};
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
// полоска и оба шва стороны s (1 — ближняя, −1 — дальняя) от x0 до x1. Швы сзади — 5 кусков по 30 мм; шов спереди после зачистки сплошной
const BACK_WELD={n:5,len:30};
function bar3(V,o,s,x0,x1){const {b,h,t,q,skinW,skinS}=barSizes(o),z=S=>S.map(([u,v])=>[u,v*s]),top=b+BAR_W,up=Math.min(q,HANDLE.W-top),F=HANDLE.BLADE_FROM,T=HANDLE.BLADE_TO,step=(T-F-BACK_WELD.len)/(BACK_WELD.n-1);
  const back=Array.from({length:BACK_WELD.n},(_,i)=>[Math.max(x0,F+i*step),Math.min(x1,F+i*step+BACK_WELD.len)]).filter(([a,c])=>c-a>1e-6).reverse();
  return [...back.flatMap(([a,c])=>along3(V,z([[top,h],[top,h+q],[top+up,h]]),a,c,'weld')),
    ...along3(V,z([...skinS,[top,h+t],[top,h],[b,h]]),x0,x1,'strip',skinS.length+1),...along3(V,z([...skinW,[b,h]]),x0,x1,'weld',skinW.length)];}
// нож: боковые стенки, сведённое лезвие, плоская сторона с отверстиями и гравировкой
function knife3(V,p,k,b){const h=k/2,e=HANDLE.W/2,F=HANDLE.BLADE_FROM,N=p.pts.length,at=(P,z)=>P.map(([x,y])=>[x,y,z]),i0=p.pts.findIndex(([x,y],i)=>{const q=p.pts[(i+1)%N];return Math.abs(y-e)<1e-6&&Math.abs(q[1]-e)<1e-6&&x>F&&q[0]<F;}),T=p.pts[i0][0];
  const walls=p.pts.flatMap((a0,i)=>{const a=i===i0?[F,e]:a0,q=p.pts[(i+1)%N],L=Math.hypot(q[0]-a[0],q[1]-a[1]);return face3(V,[[...a,h],[...q,h],[...q,-h],[...a,-h]],'knife',[(q[1]-a[1])/L,(a[0]-q[0])/L,0],false);});
  const face=[...p.pts.slice(0,i0+1),[T,e-b],[F,e-b],[F,e],...p.pts.slice(i0+1)],L=Math.hypot(h,b);
  return [...walls,...[[F,1],[T,-1]].flatMap(([x,s])=>face3(V,[[x,e-b,h],[x,e,h],[x,e,0]],'knife',[s,0,0])),...face3(V,[[F,e-b,h],[T,e-b,h],[T,e,0],[F,e,0]],'knife',[0,h/L,b/L]),...face3(V,at(face,h),'knife',[0,0,1]),
    ...p.holes.map(([x,y,d])=>({P:at(arcPts(x,y,d/2,0,360).slice(1),h).map(V.on),cls:'hole'})),...p.engr.map(z=>({P:[[z[0],z[1],h],[z[2],z[3],h]].map(V.on),cls:'engr'}))];}
// SVG из граней; notes — [точка детали, сдвиг подписи от неё в кеглях [вправо, вверх], текст, цвет], вверх null — над всей деталью; fs0 — кегль в долях ширины
function svg3(V,F,notes,fs0,cls,label){const Q=F.flatMap(f=>f.P),[a,b,c,d]=bounds(Q),fs=(c-a)*fs0,N=notes.map(([p,[dx,dy],s,col])=>{const q=V.on(p),e=[q[0]+dx*fs,dy===null?d+fs*.5:q[1]+dy*fs],w=s.length*fs*.6,mid=Math.abs(dx)<2;return {q,e,s,col,mid,x0:mid?e[0]-w/2:dx<0?e[0]-w:e[0],x1:mid?e[0]+w/2:dx<0?e[0]:e[0]+w,y:e[1]+(mid?(dy===null||dy>0?fs*.35:-fs*1.05):-fs*.35),end:dx<0};});
  const x0=Math.min(a,...N.map(n=>n.x0))-fs*.6,x1=Math.max(c,...N.map(n=>n.x1))+fs*.6,y0=Math.min(b,...N.map(n=>n.y-fs*.4))-fs*.4,y1=Math.max(d,...N.map(n=>n.y+fs))+fs*.4,X=x=>x-x0,Y=y=>y1-y,z=v=>f2(v);
  return `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${z(x1-x0)} ${z(y1-y0)}" role="img" aria-label="${escH(label)}">`+F.map(f=>`<polygon points="${f.P.map(p=>z(X(p[0]))+','+z(Y(p[1]))).join(' ')}" class="${f.cls}"${f.fill?` style="fill:${f.fill}${f.line?'':`;stroke:${f.fill}`}"`:''}/>`).join('')
    +N.map(n=>`<g class="dm ${n.col}"><line x1="${z(X(n.q[0]))}" y1="${z(Y(n.q[1]))}" x2="${z(X(n.e[0]))}" y2="${z(Y(n.e[1]))}"/><text x="${z(X(n.mid?n.e[0]:n.e[0]+(n.end?-1:1)*fs*.25))}" y="${z(Y(n.y))}" font-size="${z(fs)}" text-anchor="${n.mid?'middle':n.end?'end':'start'}">${escH(n.s)}</text></g>`).join('')+'</svg>';}
// весь нож: первая ручка заказа, полоски приварены, угол снят, на ручке накладки или труба
function barWholeSVG(o){const hd=firstHandle(o),p=handlePart(hd.type,hd.prof,hd.len,hd.form,{k:o.k,edge:o.edge}),h=o.k/2,{b,t}=barSizes(o),V=view3(38,24,1500,[hd.len*4,0,0]),F=HANDLE.BLADE_FROM,T=HANDLE.BLADE_TO,e=HANDLE.W/2;
  const [,P1,P2]=p.axis,L=Math.hypot(P2[0]-P1[0],P2[1]-P1[1]),d=[(P2[0]-P1[0])/L,(P2[1]-P1[1])/L],n=[-d[1],d[0]],stub=HANDLE_PROFILES[hd.prof].stub,at=(s,v,z)=>[P1[0]+d[0]*s+n[0]*v,P1[1]+d[1]*s+n[1]*v,z];
  const pad=s=>{const q=x=>[[-e,h],[e,h],[e,h+PAD_T],[-e,h+PAD_T]].map(([v,z])=>at(x,v,z*s));return prism3(V,q(stub),q(L),'pad');},ring=x=>Array.from({length:24},(_,i)=>at(x,TUBE_D/2*Math.cos(i*Math.PI/12),TUBE_D/2*Math.sin(i*Math.PI/12)));
  const grip=hd.form==='s'?[pad(-1),pad(1)]:[[],prism3(V,ring(stub),ring(L),'tube',()=>true)];
  return svg3(V,[...bar3(V,o,-1,F,T),...grip[0],...knife3(V,p,o.k,b),...bar3(V,o,1,F,T),...grip[1]],
    [[[120,e,0],[0,-2.4],'лезвие','cknife'],[[170,e-b-BAR_W*.7,h+t],[0,null],`полоска ${T-F} × ${BAR_W}, такая же с другой стороны`,'cstrip'],[[STOP[1].p[0],STOP[1].p[1],h],[0,-2.4],'ограничитель','cplate']],.028,'bar3d',`Нож с боковинами в 3/4, ручка ${p.name}`);}
// крупно: кусок лезвия, разрезанный посередине
const CUT3=[170,238];
function barCutSVG(o){const {b,h,t,xs}=barSizes(o),[x0,x1]=CUT3,W=HANDLE.W,V=view3(52,16,420,[(x0+x1)/2,0,0]),y=u=>W/2-u,mid=(x0+x1)/2;
  return svg3(V,[...bar3(V,o,-1,x0,x1),...along3(V,[[0,0],[b,h],[W,h],[W,-h],[b,-h]],x0,x1,'knife'),...bar3(V,o,1,x0,x1)],
    [[[x1-12,y(b+BAR_W*.75),h+t],[-3,2.2],'полоска','cstrip'],[[x1-18,y(b+SKEW[1]*.4),h+t*.45],[-2.6,-.4],'снятый угол','cgasket'],[[mid,y(0),0],[0,-1.6],'лезвие','cknife'],[[x0,y(b-1),-(xs+.5)],[3,-1.6],'шов','cweld']],.058,'barcut','Кусок лезвия в разрезе: шов и полоска сведены плавно');}
// оба рисунка с подписью: в «Заказе» под ухом и во вкладке «Заточка»
function bar3dHtml(o){return `<div class="b3grid"><div>${barWholeSVG(o)}</div><div>${barCutSVG(o)}</div></div>`
  +`<p class="note">Болгаркой снять угол: от лезвия на ${SKEW[0]} мм ниже линии заточки, через шов, до бока полоски на ${SKEW[1]} мм выше линии. Ребро у бока скруглить: лезвие, шов и полоска переходят друг в друга плавно. С двух сторон одинаково, потом наточить лезвие.</p>`;}
