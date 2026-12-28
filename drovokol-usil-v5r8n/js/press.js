/* ---------- дырки и прижим (#307) — всё в рабочей рамке края (corner.js): угол нижний левый, полоса растёт вправо ----------
   Мелочь — уши, распорки, полоски боковин — ставится по одной в самое низкое свободное место, при равной высоте в самое левое:
   стоя, лёжа или вдоль прямых кромок ручек. Сетка HOLE_CELL хранит расстояние от узла до ближайшего металла; деталь узкая и длинная, поэтому
   место занято, если хоть в одной точке её оси до металла меньше половины ширины с зазором. Что сетка не отсеяла, проверяется по контурам (groupOK) */
const HOLE_CELL=2.5;     // шаг мест и сетки расстояний, мм
const HOLE_EDGE=100;     // кромка длиннее — направление, вдоль которого ложится мелочь, мм
const PRESS_ROUNDS=40,PRESS_LOOPS=40;   // проходов сдвига подряд; кругов «сдвинуть, переложить, сузить»
const isSmall=i=>i.kind==='ear'||i.kind==='strut';
// направления мелочи: 0, 90° и прямые кромки лежащих крупных деталей, целые градусы 0…180
function holeAngles(L,byId){const S=new Set([0,90]);L.forEach(it=>{if(!isSmall(byId.get(it.id)))it.pts.forEach((a,i)=>{const b=it.pts[(i+1)%it.pts.length],x=b[0]-a[0],y=b[1]-a[1];if(Math.hypot(x,y)>HOLE_EDGE)S.add(Math.round(Math.atan2(y,x)*180/Math.PI+360)%180);});});return [...S];}
const moveItem=(it,dx,dy)=>({...it,tr:{...it.tr,x:it.tr.x+dx,y:it.tr.y+dy},pts:it.pts.map(p=>[p[0]+dx,p[1]+dy]),bb:[it.bb[0]+dx,it.bb[1]+dy,it.bb[2]+dx,it.bb[3]+dy]});
const layItem=(o,q)=>({id:o.id,no:o.no,flip:q.tr.f,tr:q.tr,area:Math.abs(areaS(o.pts)),pts:q.pts,bb:q.bb});
const rightOf=L=>L.reduce((m,i)=>Math.max(m,i.bb[2]),0);

/* сетка расстояний листа w × h: d — до ближайшего металла, не дальше R (дальше — R); внутри детали 0 */
function holeField(L,w,h,R){const C=HOLE_CELL,F={R,nx:Math.ceil(w/C)+2,ny:Math.ceil(h/C)+2};F.d=new Float32Array(F.nx*F.ny).fill(R);L.forEach(it=>holeMark(F,it));return F;}
// отметить деталь; box — только узлы внутри [x0, y0, x1, y1]
function holeMark(F,it,box=[0,0,Infinity,Infinity]){const C=HOLE_CELL,{d,nx,ny,R}=F,P=it.pts,lim=(a,b,k,n)=>[Math.max(0,Math.ceil(Math.max(a,box[k])/C)),Math.min(n-1,Math.floor(Math.min(b,box[k+2])/C))];
  const [Y0,Y1]=lim(it.bb[1],it.bb[3],1,ny);for(let j=Y0;j<=Y1;j++){const y=j*C,xs=[];for(let i=0;i<P.length;i++){const a=P[i],e=P[i+1<P.length?i+1:0];if((a[1]>y)!==(e[1]>y))xs.push(a[0]+(y-a[1])*(e[0]-a[0])/(e[1]-a[1]));}xs.sort((p,q)=>p-q);
    for(let k=0;k+1<xs.length;k+=2){const [a,b]=lim(xs[k],xs[k+1],0,nx);if(b>=a)d.fill(0,j*nx+a,j*nx+b+1);}}
  for(let i=0;i<P.length;i++){const a=P[i],e=P[i+1<P.length?i+1:0],dx=e[0]-a[0],dy=e[1]-a[1],l=dx*dx+dy*dy||1,[x0,x1]=lim(Math.min(a[0],e[0])-R,Math.max(a[0],e[0])+R,0,nx),[y0,y1]=lim(Math.min(a[1],e[1])-R,Math.max(a[1],e[1])+R,1,ny);
    for(let j=y0;j<=y1;j++){const v=j*C-a[1];for(let q=x0;q<=x1;q++){const k=j*nx+q;if(!d[k])continue;const u=q*C-a[0],t=Math.max(0,Math.min(1,(u*dx+v*dy)/l)),f=u-t*dx,g=v-t*dy,m=f*f+g*g;if(m<d[k]*d[k])d[k]=Math.sqrt(m);}}}}
// деталь it убрали: пересчитать узлы вокруг неё по оставшимся S
function holeClear(F,it,S){const C=HOLE_CELL,{d,nx,ny,R}=F,b=[it.bb[0]-R,it.bb[1]-R,it.bb[2]+R,it.bb[3]+R],x0=Math.max(0,Math.ceil(b[0]/C)),x1=Math.min(nx-1,Math.floor(b[2]/C));
  for(let j=Math.max(0,Math.ceil(b[1]/C));j<=Math.min(ny-1,Math.floor(b[3]/C));j++)d.fill(R,j*nx+x0,j*nx+x1+1);
  S.forEach(k=>{if(k.bb[0]<b[2]+R&&k.bb[2]>b[0]-R&&k.bb[1]<b[3]+R&&k.bb[3]>b[1]-R)holeMark(F,k,b);});}
// положения мелкой детали o под углами angs: контур от (0, 0), габарит и точки оси; r — половина ширины
function holePoses(o,angs){const b=bbOf(o.pts),W=b[2]-b[0],H=b[3]-b[1],r=Math.min(W,H)/2,u=Math.max(W,H)/2-r,n=Math.max(1,Math.ceil(2*u/(2*r+10))),along=W>=H?0:90;
  return angs.map(g=>{const q=orientAt(o.pts,false,Math.cos(deg(g)),Math.sin(deg(g))),a=deg(g+along),I=[];for(let i=0;i<=n;i++){const t=u?u*(2*i/n-1):0;I.push([q.bb[2]/2+t*Math.cos(a),q.bb[3]/2+t*Math.sin(a)]);}
    // концы оси первыми: они чаще заняты
    I.sort((p,z)=>Math.hypot(z[0]-q.bb[2]/2,z[1]-q.bb[3]/2)-Math.hypot(p[0]-q.bb[2]/2,p[1]-q.bb[3]/2));
    return {g,r,I,G:[{Q:q.pts,w:q.bb[2],h:q.bb[3],dx:0,dy:0}],w:q.bb[2],h:q.bb[3],c:Math.cos(deg(g)),s:Math.sin(deg(g))};});}
/* самое низкое место (потом самое левое) для положений A среди лежащих S: правый край не дальше xe (число или функция от низа места, с высотой не растёт),
   низ ниже ye, верх не выше top → {a, p} или null.
   Места — через HOLE_CELL от отступа и вплотную к правому и верхнему пределу. ptr — Map положение → строка, с которой продолжать:
   лист только заполняется, ниже свободного уже не появится */
function holeSpot(F,S,A,xe,ye,top,gap,margin,ptr){const C=HOLE_CELL,{d,nx}=F,e=1e-6,lim=typeof xe==='function'?xe:()=>xe;let best=null;
  for(const a of A){const Y=top-a.h;if(lim(margin)-a.w<margin-e||Y<margin-e)continue;const need=a.r+gap;
    // точки оси от угла габарита: ближайший узел и порог в нём (расстояние между точками меняется не больше, чем на сдвиг)
    const O=(x0,y0)=>a.I.map(([u,v])=>{const p=(x0+u)/C,q=(y0+v)/C,i=Math.round(p),j=Math.round(q);return [j*nx+i,Math.min(F.R,need)-Math.hypot(p-i,q-j)*C-1e-3];});
    const free=(x,y,T,k,X)=>{for(const [o,t] of T)if(d[o+k]<t)return null;for(const z of [0,.8,-.8]){const v=x+z;if(v>=margin-e&&v<=X+e&&groupOK(a.G,[v,y],gap,S))return [v,y];}return null;};
    const row=(y,T,k0)=>{const X=lim(y)-a.w,nc=Math.floor((X-margin+e)/C)+1;if(X<margin-e)return null;for(let i=0;i<nc;i++){const q=free(margin+i*C,y,T,k0+i,X);if(q)return q;}return free(X,y,O(X,y),0,X);};
    const T=O(margin,margin);let j=ptr&&ptr.get(a)||0,hit=null;
    for(;;j++){const y=margin+j*C;if(y>Y+e||y>=ye||best&&y>best.p[1]+e)break;hit=row(y,T,j*nx);if(hit)break;}
    if(ptr)ptr.set(a,j);
    if(!hit&&Y<ye&&(!best||Y<best.p[1]))hit=row(Y,O(margin,Y),0);
    if(hit&&(!best||hit[1]<best.p[1]-e||hit[1]<=best.p[1]+e&&hit[0]<best.p[0]-e))best={a,p:hit};}
  return best;}
// сдвинуть группу G из p по оси a к углу до упора; маленький выступ не держит: если за ним (в 5 мм) свободно, деталь едет дальше
function slideFar(G,p,a,margin,gap,S){const g=G[0],c=1-a,lo=p[c]-gap,hi=p[c]+[g.w,g.h][c]+gap,N=S.filter(i=>i.bb[c]<hi&&i.bb[c+2]>lo&&i.bb[a]<p[a]+[g.w,g.h][a]+gap);let q=p;
  for(;;){const v=slideAxis(G,q,a,margin,gap,N);q=v[a]<q[a]?v:q;let z=null;for(const k of [5,2.5]){const t=[...q];t[a]-=k;if(t[a]>=margin&&groupOK(G,t,gap,N)){z=t;break;}}if(!z)return q;q=z;}}
// вниз, влево, снова вниз… — пока едет
function settle(G,p,margin,gap,S){let q=p;for(let i=0;i<8;i++){const t=q;q=slideFar(G,q,1,margin,gap,S);q=slideFar(G,q,0,margin,gap,S);if(t[0]-q[0]+t[1]-q[1]<.01)break;}return q;}
const holePlace=(o,h,S,margin,gap)=>{const q=settle(h.a.G,h.p,margin,gap,S);return layItem(o,orientAt(o.pts,false,h.a.c,h.a.s,q[0],q[1]));};
const holeReach=(small,gap)=>Math.max(0,...small.map(o=>{const b=bbOf(o.pts);return Math.min(b[2]-b[0],b[3]-b[1])/2;}))+gap+2;
// мелочь одного вида — вместе: сначала длинная
function smallKinds(small){const M=new Map();small.forEach(o=>{if(!M.has(o.no))M.set(o.no,[]);M.get(o.no).push(o);});const long=o=>{const b=bbOf(o.pts);return Math.max(b[2]-b[0],b[3]-b[1]);};return [...M.values()].sort((a,b)=>long(b[0])-long(a[0]));}
/* мелочь small — в дырки между лежащими L: сначала всё место между ручками и над ними, потом над столбцом пластин и только потом справа.
   w — предел ширины вместе с отступом, h — высота листа, byId — детали заказа. Итог {L — всё вместе, rest — что не вошло} */
function* holesGen(L,small,w,h,gap,margin,byId){const S=[...L],F=holeField(S,w,h,holeReach(small,gap)),angs=holeAngles(L,byId),K=smallKinds(small).map(A=>({A:[...A],P:holePoses(A[0],angs)})),X=w-margin;
  const ends=[rightOf(L.filter(i=>byId.get(i.id).kind==='handle')),rightOf(L),X].map(x=>Math.min(x,X)).filter((x,i,E)=>x>0&&(!i||x>E[i-1]+1e-6));
  for(const xe of ends)for(const k of K){const ptr=new Map();while(k.A.length){yield;const q=holeSpot(F,S,k.P,xe,Infinity,h-margin,gap,margin,ptr);if(!q)break;const it=holePlace(k.A.shift(),q,S,margin,gap);S.push(it);holeMark(F,it);}}
  return {L:S,rest:K.flatMap(k=>k.A)};}

/* прижим: 1) снизу вверх каждая деталь вниз и влево до касания; 2) мелочь, которой есть место левее неё или ниже неё и не правее, — туда;
   3) мелочь, которая задаёт правый край полосы, — внутрь, если влезает вся. Что-то сдвинулось — сначала. Детали и их число прежние */
function* pressGen(L,w,h,gap,margin,byId){let S=[...L];const small=S.filter(i=>isSmall(byId.get(i.id))),top=h-margin,angs=holeAngles(L,byId),poses=new Map(),R=holeReach(small.map(i=>byId.get(i.id)),gap);
  const posesOf=o=>{if(!poses.has(o.no))poses.set(o.no,holePoses(o,angs));return poses.get(o.no);},name=i=>byId.get(i.id).no;
  const push=function*(){let was=null;for(let k=0;k<PRESS_ROUNDS;k++){let d=0;const now=[];   // was, now — что сдвинулось в прошлом и в этом проходе: остальное пробовать незачем
      S.sort((a,b)=>a.bb[1]-b.bb[1]||a.bb[0]-b.bb[0]);
      for(let i=0;i<S.length;i++){if(i%20===0)yield;const it=S[i],[x,y,x1,y1]=it.bb,near=o=>o.bb[0]<x1+gap&&o.bb[1]<y1+gap;if(was&&!was.some(near)&&!now.some(near))continue;const G=[{Q:it.pts.map(p=>[p[0]-x,p[1]-y]),w:x1-x,h:y1-y,dx:0,dy:0}],O=S.filter(o=>o!==it);let p=slideFar(G,[x,y],1,margin,gap,O);p=slideFar(G,p,0,margin,gap,O);
        const m=x-p[0]+y-p[1];if(m>.01){S[i]=moveItem(it,p[0]-x,p[1]-y);d+=m;now.push(S[i]);}}
      if(d<.2)break;was=now;}};
  // переложить it в место q; F — сетка
  const move=(F,it,q)=>{const O=S.filter(o=>o!==it),n=holePlace(byId.get(it.id),q,O,margin,gap);S=[...O,n];holeClear(F,it,S);};
  const inside=function*(){let moved=0;if(!small.length)return 0;const F=holeField(S,w,h,R),names=[...new Set(small.map(name))],most=4*small.length+20;
    // место, куда просится хоть одна деталь вида: левее неё на любой высоте или ниже неё и не правее. Одним проходом: предел ширины на высоте y — самый большой из пределов
    for(const n of names)while(moved<most){yield;const A=S.filter(i=>isSmall(byId.get(i.id))&&name(i)===n).sort((a,b)=>b.bb[1]-a.bb[1]),left=Math.max(...A.map(i=>i.bb[0])),E=[];let m=left;for(const i of A){m=Math.max(m,i.bb[2]);E.push([i.bb[1]-4.9,m]);}
        const lim=y=>{let v=left;for(const [u,x] of E){if(u<=y)break;v=x;}return v;},q=holeSpot(F,S,posesOf(byId.get(A[0].id)),lim,Infinity,top,gap,margin);if(!q)break;
        const xr=q.p[0]+q.a.w-1e-5,it=A.find(i=>i.bb[1]-4.9>q.p[1]&&i.bb[2]>=xr)||A.reduce((a,b)=>b.bb[0]>a.bb[0]?b:a);move(F,it,q);moved++;}
    return moved;};
  // мелочь с правого края — внутрь: сразу до края остального, до половины, на 1 мм; порядок — сверху вниз, снизу вверх и как лежит в раскладке
  const narrow=function*(){const X=rightOf(S),E=S.filter(i=>i.bb[2]>X-1);if(!E.every(i=>isSmall(byId.get(i.id))))return false;const K=S.filter(i=>!E.includes(i)),k=rightOf(K);
    for(const xe of [k,(k+X)/2,X-1])if(xe<=X-1)for(const o of [(a,b)=>b.bb[1]-a.bb[1],(a,b)=>a.bb[1]-b.bb[1],null]){yield;const Q=o?[...E].sort(o):E,T=[...K],F=holeField(T,w,h,R);let all=true;
      for(const it of Q){const d=byId.get(it.id),q=holeSpot(F,T,posesOf(d),xe,Infinity,top,gap,margin);if(!q){all=false;break;}const n=holePlace(d,q,T,margin,gap);T.push(n);holeMark(F,n);}
      if(all){S=T;return true;}}
    return false;};
  for(let k=0;k<PRESS_LOOPS;k++){yield* push();if((yield* inside())||(yield* narrow()))continue;break;}
  return S;}

/* ровная раскладка: пластина стоит или лежит; мелочь стоит, лежит или идёт вдоль кромки ручки; у ручек одного имени один наклон (по модулю 180°)
   на все стоячие и один на все лежачие */
function layEven(L,byId){const near=(a,b)=>{const d=Math.abs(a-b)%180;return Math.min(d,180-d)<.6;},dir=t=>(Math.atan2(t.s,t.c)*180/Math.PI+360)%180,H=new Map(),angs=[0,90];
  L.forEach(it=>{if(byId.get(it.id).kind==='handle')angs.push(...holeAngles([it],byId));});
  return L.every(it=>{const o=byId.get(it.id),a=dir(it.tr);if(o.kind==='plate')return near(a,0)||near(a,90);if(isSmall(o))return angs.some(g=>near(a,g));
    const k=o.no+(a>45&&a<135?'|':'—');if(!H.has(k))H.set(k,a);return near(H.get(k),a);});}
