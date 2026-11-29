/* ---------- сборщик плит по линиям обводки: чистые функции (#194, спека docs/superpowers/specs/2026-11-29-shepherd7-line-plates-design.md,
   план docs/superpowers/plans/2026-11-29-shepherd7-line-plates.md). Только для Node (CommonJS), на сайт не попадает.
   Плита = ровно кусок между линиями Виталия: по кривизне сборщик сам не режет (Р1).
   Все точки — кадр фигуры, мм. ---------- */
const {tvSimplify}=require('./trace-variants.js');

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);

/* Штрихи разметки → линии сборщика.
   mk — штрихи мастерской {k:'line'|'pen'|'cross', pts:[[x,y,z]…], closed?}; cross — пропуск; меньше 2 точек — пропуск.
   «Карандаш» (pen) упрощён до углов Дугласом — Пекером (simp мм), «Линия» — точки кликов как есть.
   Плюс зеркальные (x → −x) для штрихов, не лежащих целиком в axis мм от x = 0 (как mkMirror в js/markup.js): линии с обоих боков складываются (Г3).
   → [{pts, closed, src: индекс в mk, mir}] — сначала все исходные по порядку, затем их зеркала по порядку. */
function lpStrokes(mk,o={}){const simp=o.simp??3,axis=o.axis??1,S=[];
  (mk||[]).forEach((s,src)=>{if(!s||s.k==='cross'||!Array.isArray(s.pts)||s.pts.length<2)return;
    const pts=s.k==='pen'?tvSimplify(s.pts.map(p=>p.slice(0,3)),simp):s.pts.map(p=>p.slice(0,3));
    S.push({pts,closed:!!s.closed,src,mir:false});});
  const M=S.filter(s=>!s.pts.every(p=>Math.abs(p[0])<=axis)).map(s=>({pts:s.pts.map(p=>[-p[0],p[1],p[2]]),closed:s.closed,src:s.src,mir:true}));
  return S.concat(M);}

// отрезки штриха (замкнутый — с замыкающим)
const segsOf=s=>{const p=s.pts,out=[];for(let i=1;i<p.length;i++)out.push([p[i-1],p[i]]);if(s.closed&&p.length>2)out.push([p[p.length-1],p[0]]);return out;};
const sLen=s=>segsOf(s).reduce((a,[A,B])=>a+dist(A,B),0);
// ближайшая точка отрезка AB к P: {t, q, d}
function segNear(P,A,B){const ab=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],L2=ab[0]*ab[0]+ab[1]*ab[1]+ab[2]*ab[2];
  let t=L2?((P[0]-A[0])*ab[0]+(P[1]-A[1])*ab[1]+(P[2]-A[2])*ab[2])/L2:0;t=t<0?0:t>1?1:t;
  const q=[A[0]+ab[0]*t,A[1]+ab[1]*t,A[2]+ab[2]*t];return {t,q,d:dist(P,q)};}
// точки штриха через step мм (концы на месте)
function sampleOf(s,step){const out=[s.pts[0]];segsOf(s).forEach(([A,B])=>{const m=Math.max(1,Math.ceil(dist(A,B)/step));
  for(let k=1;k<=m;k++)out.push([A[0]+(B[0]-A[0])*k/m,A[1]+(B[1]-A[1])*k/m,A[2]+(B[2]-A[2])*k/m]);});return out;}
const bbox=(s,pad)=>{const lo=[1/0,1/0,1/0],hi=[-1/0,-1/0,-1/0];s.pts.forEach(p=>{for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p[k]-pad);hi[k]=Math.max(hi[k],p[k]+pad);}});return {lo,hi};};
const bbIn=(a,b)=>a.lo[0]<=b.hi[0]&&a.hi[0]>=b.lo[0]&&a.lo[1]<=b.hi[1]&&a.hi[1]>=b.lo[1]&&a.lo[2]<=b.hi[2]&&a.hi[2]>=b.lo[2];

/* Почти совпадающие линии (≤ tol мм на всей длине, проверка с шагом 1 мм) — одна линия: штрих, который весь лежит у одного другого, выброшен,
   остаётся более длинный (при равной длине — тот, что раньше в списке). Нужен, когда левый штрих после зеркала ложится поверх своего правого:
   иначе между ними выйдет полоска-обрезок. Штрих и его зеркало (тот же src, другой mir) решаются парой — итог остаётся строго симметричным.
   → {S: оставшиеся в исходном порядке, merged: сколько выброшено}. */
function lpMergeDup(S,tol=4){const n=S.length,len=S.map(sLen),seg=S.map(segsOf),bb=S.map(s=>bbox(s,tol)),gone=new Uint8Array(n),done=new Uint8Array(n);
  const mate=S.map((s,i)=>s.src===undefined?-1:S.findIndex((t,j)=>j!==i&&t.src===s.src&&!!t.mir!==!!s.mir));
  const ord=S.map((_,i)=>i).sort((a,b)=>len[b]-len[a]||a-b),kept=[];
  const near=(i,j)=>bbIn(bbox(S[i],0),bb[j])&&sampleOf(S[i],1).every(P=>seg[j].some(([A,B])=>segNear(P,A,B).d<=tol));
  for(const i of ord){if(done[i])continue;const m=mate[i]>=0&&!done[mate[i]]?mate[i]:-1,dup=kept.some(j=>near(i,j));done[i]=1;
    if(dup){gone[i]=1;if(m>=0){done[m]=1;gone[m]=1;}continue;}
    kept.push(i);if(m<0)continue;done[m]=1;
    // штрих вдоль середины: его зеркало легло на него самого — одна линия (почти симметричная сама; на оси её выровняет сборка)
    if(near(m,i))gone[m]=1;else kept.push(m);}
  return {S:S.filter((_,i)=>!gone[i]),merged:gone.reduce((a,x)=>a+x,0)};}

// ближайшие точки отрезков P1Q1 и P2Q2 (Ericson, Real-Time Collision Detection 5.1.9): {s, t — параметры 0..1, p, q — точки, d}
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cl01=x=>x<0?0:x>1?1:x;
function segSeg(P1,Q1,P2,Q2){const d1=sub(Q1,P1),d2=sub(Q2,P2),r=sub(P1,P2),a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,r),EPS=1e-12;let s,t;
  if(a<=EPS&&e<=EPS){s=t=0;}else if(a<=EPS){s=0;t=cl01(f/e);}
  else{const c=dot(d1,r);if(e<=EPS){t=0;s=cl01(-c/a);}
    else{const b=dot(d1,d2),den=a*e-b*b;s=den>1e-9*a*e?cl01((b*f-c*e)/den):0;t=(b*s+f)/e;
      if(t<0){t=0;s=cl01(-c/a);}else if(t>1){t=1;s=cl01((b-c)/a);}}}
  const p=[P1[0]+d1[0]*s,P1[1]+d1[1]*s,P1[2]+d1[2]*s],q=[P2[0]+d2[0]*t,P2[1]+d2[1]*t,P2[2]+d2[2]*t];return {s,t,p,q,d:dist(p,q)};}
// узлы ближе tol мм — один (по сетке, в порядке добавления: детерминированно)
function nodeSet(tol){const N=[],G=new Map(),cell=p=>p.map(x=>Math.floor(x/tol));
  return {N,add(p){const c=cell(p);for(let x=c[0]-1;x<=c[0]+1;x++)for(let y=c[1]-1;y<=c[1]+1;y++)for(let z=c[2]-1;z<=c[2]+1;z++)
      for(const j of G.get(x+','+y+','+z)||[])if(dist(N[j],p)<=tol)return j;
    const key=c.join(',');let l=G.get(key);if(!l)G.set(key,l=[]);l.push(N.length);N.push(p.slice());return N.length-1;}};}

/* Сеть линий: штрихи → узлы и рёбра.
   Узлы — вершины штрихов (концы и углы) и пересечения отрезков (в 3D: ближайшие точки двух отрезков ≤ snap мм — узел в середине); узлы ближе 1 мм — один.
   Вершина штриха в ≤ snap мм от чужого отрезка — притянута: узел на том отрезке, отрезок делится (щель сведена).
   Свободный конец (узел с одним ребром) — продлить по направлению последнего отрезка до первой встреченной линии (встреча — ≤ snap):
   встреча в ≤ ext мм — новое ребро, в ext[] (Г1, в отчёте жёлтым); дальше (луч до 4·ext мм) — в hang[] (линия там не делит, в отчёте красным);
   впереди ничего — просто свободный конец, не в отчёте. Свой штрих в пределах 3·snap мм по длине — не «чужой» (соседние отрезки, мелкие изгибы).
   Перелёт: конец, у которого в ≤ ext мм по штриху позади — пересечение с линией, идущей насквозь, — хвост за пересечением; не продлевается (Р1, Р5).
   Рёбра — куски отрезков между соседними узлами. → {N:[x,y,z][], E:[{a,b}], ext:[{at,len}], hang:[{at,gap}]}. */
function lpNetwork(S,o={}){const snap=o.snap??6,ext=o.ext??25,own=3*snap,hmax=4*ext;
  const ST=[];(S||[]).forEach(s=>{const p=[];(s.pts||[]).forEach(q=>{if(!p.length||dist(p[p.length-1],q)>1e-9)p.push(q.slice(0,3));});
    let closed=!!s.closed;if(closed&&p.length>2&&dist(p[0],p[p.length-1])<=1e-9)p.pop();if(p.length<3)closed=false;if(p.length>=2)ST.push({pts:p,closed});});
  const P=[],VP=[],G=[],T=[],arcV=[];
  ST.forEach((s,i)=>{VP.push(s.pts.map(p=>{P.push(p.slice());return P.length-1;}));const n=s.pts.length,m=s.closed?n:n-1;let c=0;arcV.push([]);
    for(let k=0;k<m;k++){const A=s.pts[k],B=s.pts[(k+1)%n],len=dist(A,B);arcV[i].push(c);
      const lo=[0,1,2].map(j=>Math.min(A[j],B[j])-snap),hi=[0,1,2].map(j=>Math.max(A[j],B[j])+snap);
      G.push({s:i,A,B,len,c0:c,lo,hi,stops:[{t:0,pid:VP[i][k]},{t:1,pid:VP[i][(k+1)%n]}]});c+=len;}
    if(!s.closed)arcV[i].push(c);T.push(c);});
  const gap=(i,a0,a1,b0,b1)=>{const g=(x0,x1)=>Math.max(0,b0-x1,x0-b1);let v=g(a0,a1);if(ST[i].closed)v=Math.min(v,g(a0+T[i],a1+T[i]),g(a0-T[i],a1-T[i]));return v;};
  const ptIn=(p,g)=>p[0]>=g.lo[0]&&p[0]<=g.hi[0]&&p[1]>=g.lo[1]&&p[1]<=g.hi[1]&&p[2]>=g.lo[2]&&p[2]<=g.hi[2];
  // 1. вершины к чужим отрезкам (по исходной геометрии); ближе всего чужая вершина — та же точка (ali: куда сведена), иначе — точка на отрезке
  const ali=[],root=p=>{while(ali[p]!==undefined)p=ali[p];return p;};
  ST.forEach((s,i)=>s.pts.forEach((V,k)=>{let best=null,bh=-1;
    G.forEach((g,h)=>{if(!ptIn(V,g))return;if(g.s===i&&gap(i,arcV[i][k],arcV[i][k],g.c0,g.c0+g.len)<=own)return;
      const r=segNear(V,g.A,g.B);if(r.d<=snap&&(!best||r.d<best.d)){best=r;bh=h;}});
    if(!best)return;const pid=VP[i][k],g=G[bh],w=best.t<=0?g.stops[0].pid:best.t>=1?g.stops[1].pid:-1;
    if(w>=0){if(root(w)!==root(pid))ali[root(pid)]=root(w);}else P[pid]=best.q;g.stops.push({t:best.t,pid});}));
  // 2. пересечения внутри отрезков
  for(let g=0;g<G.length;g++)for(let h=g+1;h<G.length;h++){const A=G[g],B=G[h];
    if(A.lo[0]>B.hi[0]||A.hi[0]<B.lo[0]||A.lo[1]>B.hi[1]||A.hi[1]<B.lo[1]||A.lo[2]>B.hi[2]||A.hi[2]<B.lo[2])continue;
    if(A.s===B.s&&gap(A.s,A.c0,A.c0+A.len,B.c0,B.c0+B.len)<=own)continue;
    const r=segSeg(A.A,A.B,B.A,B.B);if(r.d>snap)continue;
    if(r.s*A.len<=0.01||(1-r.s)*A.len<=0.01||r.t*B.len<=0.01||(1-r.t)*B.len<=0.01)continue;
    P.push([(r.p[0]+r.q[0])/2,(r.p[1]+r.q[1])/2,(r.p[2]+r.q[2])/2]);const pid=P.length-1;A.stops.push({t:r.s,pid});B.stops.push({t:r.t,pid});}
  // сборка узлов и рёбер по остановкам на отрезках (+ рёбра продления)
  const X=[];
  const build=()=>{const ns=nodeSet(1),nodeOf=P.map((_,p)=>ns.add(P[root(p)])),EM=new Map(),E=[],add=(a,b,i)=>{if(a===b)return;const key=a<b?a+','+b:b+','+a;
      let e=EM.get(key);if(!e){e={a:Math.min(a,b),b:Math.max(a,b),own:new Set()};EM.set(key,e);E.push(e);}e.own.add(i);};
    G.forEach(g=>{const st=g.stops.map((x,j)=>[x.t,j,nodeOf[x.pid]]).sort((u,v)=>u[0]-v[0]||u[1]-v[1]);
      for(let j=1;j<st.length;j++)add(st[j-1][2],st[j][2],g.s);});
    X.forEach(([a,b,i])=>add(nodeOf[a],nodeOf[b],i));return {N:ns.N,E,nodeOf};};
  let net=build();
  // 3. свободные концы: продлить / висячий
  const ex=[],hang=[],deg=new Map(),inc=new Map();
  net.E.forEach(e=>[e.a,e.b].forEach(v=>{deg.set(v,(deg.get(v)||0)+1);let l=inc.get(v);if(!l)inc.set(v,l=[]);l.push(e);}));
  ST.forEach((s,i)=>{if(s.closed)return;const n=s.pts.length;
    [[0,1],[n-1,n-2]].forEach(([k,kp])=>{const pid=VP[i][k],v=net.nodeOf[pid];if((deg.get(v)||0)>=2)return;
      const ca=arcV[i][k];let tail=1/0;
      G.forEach(g=>{if(g.s!==i)return;g.stops.forEach(x=>{const u=net.nodeOf[x.pid],through=(inc.get(u)||[]).filter(e=>!e.own.has(i)).length;
        if(through>=2)tail=Math.min(tail,Math.abs(g.c0+x.t*g.len-ca));});});
      if(tail<=ext)return;
      const E0=s.pts[k],dv=sub(E0,s.pts[kp]),dl=Math.hypot(...dv);if(dl<1e-9)return;
      const R1=[E0[0]+dv[0]/dl*hmax,E0[1]+dv[1]/dl*hmax,E0[2]+dv[2]/dl*hmax];let hit=null,hh=-1;
      G.forEach((g,h)=>{if(g.s===i&&gap(i,ca,ca,g.c0,g.c0+g.len)<=own)return;
        if(Math.max(E0[0],R1[0])<g.lo[0]||Math.min(E0[0],R1[0])>g.hi[0]||Math.max(E0[1],R1[1])<g.lo[1]||Math.min(E0[1],R1[1])>g.hi[1]||Math.max(E0[2],R1[2])<g.lo[2]||Math.min(E0[2],R1[2])>g.hi[2])return;
        const r=segSeg(E0,R1,g.A,g.B);if(r.d<=snap&&(!hit||r.s<hit.s)){hit=r;hh=h;}});
      if(!hit)return;const len=dist(E0,hit.q);if(len<=snap)return;   // уже на линии: рёбра слились (линия поверх своего зеркала), конец не свободный
      if(len<=ext){P.push(hit.q);const q=P.length-1;G[hh].stops.push({t:hit.t,pid:q});X.push([pid,q,i]);ex.push({at:E0.slice(),len});}
      else hang.push({at:E0.slice(),gap:len});});});
  if(ex.length)net=build();
  return {N:net.N,E:net.E.map(e=>({a:e.a,b:e.b})),ext:ex,hang};}

/* Узлы сети — на модель: near(p) → {p,n,tri} | null (в CLI — owNear(G,p,8)||owNear(G,p,40)). Мимо модели — узел как был, miss++. */
function lpDrape(N,near){let miss=0;const N2=N.map(p=>{const r=near(p);if(!r||!r.p){miss++;return p.slice();}return [r.p[0],r.p[1],r.p[2]];});return {N2,miss};}

/* Куски поверхности: модель режется сетью линий (узлы уже на модели, lpDrape). Плита = ровно кусок между линиями: по кривизне куски не режутся (Р1).
   M = {V, F} — модель (мм, кадр фигуры, грани наружу), near(p) → {p, n, tri} | null — ближайшая точка модели (в CLI — owNear(G,p,8)||owNear(G,p,40)).
   Правда о кусках — сама поверхность после разреза (заливка), а не порядок рёбер в узлах: так контур всегда замкнут и совпадает с треугольниками куска.
   1. Вершины модели свариваются по положению (0,02 мм): UV-швы делят вершины, иначе заливка остановится на шве текстуры.
   2. Стена: рёбра сети — на модель с шагом 1 мм (near), треугольники под путём — стена; два соседних шага на треугольниках без общей вершины —
      между ними дорожка по рёбрам (стена без щелей). Соседей не берём: на крупной сетке стена съела бы мелкий кусок. Заливка по рёбрам треугольников
      среди не-стены → клочки.
   3. Стороны ребра сети: от треугольников стены в середине ребра (BFS сквозь стену, ≤ depth шагов) — ближайшие клочки; сторона — знак
      (центр − ребро)·(нормаль × направление), своя нормаль треугольника (на ребре куба грани по обе стороны). Клочок без голосов (одинокий треугольник
      у острого стыка) — след разреза, раздаётся как стена. Стена — соседям по слоям: треугольник — соседу с ближайшей нормалью, сначала через гладкие
      стыки (≤ 30°): на сгибе — своей грани.
   4. Обрезки (Р5): кусок площадью < sliver мм² — к соседу с самой длинной общей границей (по рёбрам треугольников). merged++ — только если их делит линия
      (у какого-то ребра сети они по разные стороны); иначе это один кусок, расколотый стеной у острого стыка линий, — не в счёт.
   5. Контуры куска — его граница по рёбрам треугольников (кусок слева, снаружи — против часовой), на ней — узлы сети по порядку: узел, у ребра которого
      этот кусок с одной из сторон, и не дальше tol мм от границы (tol — не меньше 1,5 стороны треугольника у узла). Так в контуре все углы границы,
      вместе с углами ломаных (Review Focus 2). Между соседними узлами нет ребра сети — вставить узлы с пути сети между ними (≤ 4 ребра, у границы) и
      переставить близкие узлы, которые проекция поменяла местами. [0] — самый длинный (внешний), остальные — островки внутри (Г2). Внешний контур с < 3 узлами — к соседу,
      как обрезок. Ребро сети с одним куском по обе стороны — линия там не делит (inner).
   → {lab: Int32Array (кусок треугольника, −1 — нет), R: [{tris, area, loops}], merged, inner, miss: точек линий мимо модели,
      open: контуров границы, которые не удалось обойти}. */
function lpRegions(M,net,near,o={}){const sliver=o.sliver??300,step=o.step??1,DEP=o.depth??6,TOL=o.tol??6;
  const V=M.V,F=M.F,nT=Math.floor(F.length/3),nV=Math.floor(V.length/3),N=net.N,E=net.E,nN=N.length;
  // 1. сварка; сосед по каждому ребру треугольника
  const W=new Int32Array(nV),key=new Map();
  for(let i=0;i<nV;i++){const k=Math.round(V[i*3]*50)+','+Math.round(V[i*3+1]*50)+','+Math.round(V[i*3+2]*50);let id=key.get(k);if(id===undefined){id=key.size;key.set(k,id);}W[i]=id;}
  const nW=key.size,em=new Map(),nbE=new Int32Array(nT*3).fill(-1),nb=Array.from({length:nT},()=>[]),eL=new Float64Array(nT*3);
  for(let t=0;t<nT;t++)for(let e=0;e<3;e++){const ia=F[t*3+e],ib=F[t*3+(e+1)%3];eL[t*3+e]=Math.hypot(V[ia*3]-V[ib*3],V[ia*3+1]-V[ib*3+1],V[ia*3+2]-V[ib*3+2]);
    let a=W[ia],c=W[ib];if(a===c)continue;if(a>c)[a,c]=[c,a];const k=a*nW+c,l=em.get(k);if(l===undefined){em.set(k,t*3+e);continue;}
    if(l<0)continue;const u=Math.floor(l/3);nbE[t*3+e]=u;nbE[l]=t;nb[t].push(u);nb[u].push(t);em.set(k,-1);}
  // площадь, центр, нормаль треугольника
  const TA=new Float64Array(nT),TC=new Float64Array(nT*3),TN=new Float64Array(nT*3);
  for(let t=0;t<nT;t++){const a=F[t*3]*3,b=F[t*3+1]*3,c=F[t*3+2]*3,u=[V[b]-V[a],V[b+1]-V[a+1],V[b+2]-V[a+2]],w=[V[c]-V[a],V[c+1]-V[a+1],V[c+2]-V[a+2]],
    nn=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(nn[0],nn[1],nn[2]);TA[t]=l/2;
    for(let k=0;k<3;k++){TC[t*3+k]=(V[a+k]+V[b+k]+V[c+k])/3;TN[t*3+k]=l?nn[k]/l:0;}}
  const shareV=(s,t)=>{for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(W[F[s*3+i]]===W[F[t*3+j]])return true;return false;};
  // 2. стена и клочки
  const wall=new Uint8Array(nT),hits=E.map(()=>[]);let miss=0;
  const bridge=(s,t)=>{const prev=new Map([[s,-1]]);let fr=[s];for(let d=0;d<12&&fr.length;d++){const nx=[];for(const x of fr)for(const y of nb[x]){if(prev.has(y))continue;prev.set(y,x);
      if(y===t){for(let z=prev.get(t);z>=0&&z!==s;z=prev.get(z))wall[z]=1;return;}nx.push(y);}fr=nx;}};
  E.forEach((e,ei)=>{const A=N[e.a],B=N[e.b],m=Math.max(1,Math.ceil(dist(A,B)/step));let pt=-1;
    for(let k=0;k<=m;k++){const q=[A[0]+(B[0]-A[0])*k/m,A[1]+(B[1]-A[1])*k/m,A[2]+(B[2]-A[2])*k/m],h=near(q);if(!h||h.tri===undefined||h.tri<0){miss++;continue;}
      const t=h.tri;wall[t]=1;hits[ei].push([k/m,t]);if(pt>=0&&pt!==t&&!shareV(pt,t))bridge(pt,t);pt=t;}});
  const lab0=new Int32Array(nT).fill(-1);let K=0;
  for(let t=0;t<nT;t++){if(wall[t]||lab0[t]>=0)continue;const st=[t];lab0[t]=K;while(st.length){const x=st.pop();for(const y of nb[x])if(!wall[y]&&lab0[y]<0){lab0[y]=K;st.push(y);}}K++;}
  // 3. стороны рёбер сети: [клочок слева, клочок справа] (−1 — нет)
  const sides=E.map((e,ei)=>{const A=N[e.a],B=N[e.b],d=sub(B,A),dl=Math.hypot(d[0],d[1],d[2])||1,H=hits[ei];if(!H.length)return [-1,-1];
    let seeds=H.filter(([f])=>f>=0.25&&f<=0.75).map(h=>h[1]);if(!seeds.length)seeds=[H.reduce((a,h)=>Math.abs(h[0]-0.5)<Math.abs(a[0]-0.5)?h:a)[1]];
    const seen=new Set(),cand=[];let fr=[];seeds.forEach(t=>{if(seen.has(t))return;seen.add(t);if(wall[t])fr.push(t);else cand.push([t,1]);});
    for(let dp=1;dp<=DEP&&fr.length;dp++){const nx=[];for(const x of fr)for(const y of nb[x]){if(seen.has(y))continue;seen.add(y);if(wall[y])nx.push(y);else cand.push([y,dp]);}fr=nx;}
    const vote=strict=>{const L=new Map(),R=new Map();for(const [t,dp] of cand){const c=[TC[t*3],TC[t*3+1],TC[t*3+2]],tt=((c[0]-A[0])*d[0]+(c[1]-A[1])*d[1]+(c[2]-A[2])*d[2])/(dl*dl);
        if(strict&&(tt<0||tt>1))continue;const f=Math.min(1,Math.max(0,tt)),q=[A[0]+d[0]*f,A[1]+d[1]*f,A[2]+d[2]*f],n=[TN[t*3],TN[t*3+1],TN[t*3+2]];
        const s=[n[1]*d[2]-n[2]*d[1],n[2]*d[0]-n[0]*d[2],n[0]*d[1]-n[1]*d[0]],sg=(c[0]-q[0])*s[0]+(c[1]-q[1])*s[1]+(c[2]-q[2])*s[2];if(Math.abs(sg)<1e-9)continue;
        const m=sg>0?L:R;m.set(lab0[t],(m.get(lab0[t])||0)+1/dp);}
      const best=m=>{let b=-1,bw=0;[...m.keys()].sort((x,y)=>x-y).forEach(l=>{if(m.get(l)>bw+1e-12){bw=m.get(l);b=l;}});return b;};return [best(L),best(R)];};
    const s1=vote(true),s0=s1[0]<0||s1[1]<0?vote(false):s1;return [s1[0]>=0?s1[0]:s0[0],s1[1]>=0?s1[1]:s0[1]];});
  // клочок без голосов и меньше sliver — след разреза: раздаётся как стена
  const ar0=new Float64Array(K),voted=new Uint8Array(K);for(let t=0;t<nT;t++)if(lab0[t]>=0)ar0[lab0[t]]+=TA[t];sides.forEach(s=>s.forEach(l=>{if(l>=0)voted[l]=1;}));
  const lab=Int32Array.from(lab0,l=>l>=0&&!voted[l]&&ar0[l]<sliver?-1:l);
  const nd=(y,u)=>TN[y*3]*TN[u*3]+TN[y*3+1]*TN[u*3+1]+TN[y*3+2]*TN[u*3+2];
  for(const cmin of [Math.cos(Math.PI/6),-2]){const ok=(y,u)=>lab[u]>=0&&nd(y,u)>=cmin;
    let fr=[];for(let t=0;t<nT;t++)if(lab[t]<0&&nb[t].some(u=>ok(t,u)))fr.push(t);
    while(fr.length){const set=fr.map(y=>{let b=-1,bd=-1/0;for(const u of nb[y]){if(!ok(y,u))continue;const d=nd(y,u);if(d>bd+1e-12||(Math.abs(d-bd)<=1e-12&&lab[u]<b)){bd=d;b=lab[u];}}return b;});
      fr.forEach((y,i)=>lab[y]=set[i]);const nx=new Set();for(const y of fr)for(const u of nb[y])if(lab[u]<0&&ok(u,y))nx.add(u);fr=[...nx].sort((a,b)=>a-b);}}
  // общая граница клочков (длина рёбер треугольников), площади
  const bord=new Map(),ar=new Float64Array(K);
  for(let t=0;t<nT;t++){if(lab[t]<0)continue;ar[lab[t]]+=TA[t];for(let e=0;e<3;e++){const u=nbE[t*3+e];if(u<=t||lab[u]<0||lab[u]===lab[t])continue;
    const a=Math.min(lab[t],lab[u]),b=Math.max(lab[t],lab[u]),k=a*K+b;bord.set(k,(bord.get(k)||0)+eL[t*3+e]);}}
  const par=Int32Array.from({length:K},(_,i)=>i),find=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x;},fl=l=>l<0?-1:find(l);
  const members=new Map();for(let t=0;t<nT;t++)if(lab[t]>=0){const l=lab[t];let m=members.get(l);if(!m)members.set(l,m=[]);m.push(t);}
  // 5. контуры куска r: граница по рёбрам треугольников + узлы сети на ней
  const vp=i=>[V[i*3],V[i*3+1],V[i*3+2]],nodeTol=new Map(),tolOf=v=>{if(!nodeTol.has(v)){const h=near(N[v]);const t=h&&h.tri>=0?h.tri:-1;
      nodeTol.set(v,Math.max(TOL,t>=0?1.5*Math.max(eL[t*3],eL[t*3+1],eL[t*3+2]):0));}return nodeTol.get(v);};
  const adj=Array.from({length:nN},()=>new Set());E.forEach(e=>{if(e.a!==e.b){adj[e.a].add(e.b);adj[e.b].add(e.a);}});
  let open=0;
  const loopsOf=(r,count)=>{const tris=[];members.forEach((m,l)=>{if(find(l)===r)tris.push(...m);});const inR=t=>t>=0&&lab[t]>=0&&find(lab[t])===r;
    const used=new Set(),loops=[];
    tris.sort((a,b)=>a-b).forEach(t=>{for(let e=0;e<3;e++){if(inR(nbE[t*3+e])||used.has(t*3+e))continue;
      const P=[];let ct=t,ce=e,ok=false;
      for(let g=0;g<4*nT;g++){used.add(ct*3+ce);P.push(vp(F[ct*3+ce]));const b=W[F[ct*3+(ce+1)%3]];
        // следующее граничное ребро из b: поворот вокруг b по треугольникам куска
        let x=ct,xe=(ce+1)%3,guard=0;while(inR(nbE[x*3+xe])&&guard++<64){const u=nbE[x*3+xe];let k=0;for(;k<3;k++)if(W[F[u*3+k]]===b)break;x=u;xe=k;}
        if(guard>=64)break;ct=x;ce=xe;if(ct===t&&ce===e){ok=true;break;}if(used.has(ct*3+ce))break;}
      if(ok&&P.length>=3)loops.push(P);else if(count)open++;}});
    // узлы-кандидаты: у ребра узла этот кусок с одной из сторон
    const cand=new Set();E.forEach((e,ei)=>{const [a,b]=sides[ei];if(fl(a)===r||fl(b)===r){cand.add(e.a);cand.add(e.b);}});
    const per=P=>P.reduce((a,p,i)=>a+dist(p,P[(i+1)%P.length]),0),pos=loops.map(()=>[]);
    [...cand].sort((a,b)=>a-b).forEach(v=>{let bl=-1,bs=0,bd=1/0;loops.forEach((P,li)=>{for(let i=0;i<P.length;i++){const r2=segNear(N[v],P[i],P[(i+1)%P.length]);if(r2.d<bd){bd=r2.d;bl=li;bs=i+r2.t;}}});
      if(bl>=0&&bd<=tolOf(v))pos[bl].push([bs,v]);});
    // соседние узлы контура, которые не соединены ребром сети, — вставить пропущенные узлы с пути сети между ними (≤ 4 ребра, каждый узел — у этой границы, ≤ 3·tol)
    const dP=(v,P)=>{let bd=1/0;for(let i=0;i<P.length;i++){const r2=segNear(N[v],P[i],P[(i+1)%P.length]);if(r2.d<bd)bd=r2.d;}return bd;};
    const fill=(lp,P)=>{if(lp.length<2)return lp;const inL=new Set(lp),out=[];
      lp.forEach((v,i)=>{out.push(v);const w=lp[(i+1)%lp.length];if(adj[v].has(w))return;
        const prev=new Map([[v,-1]]),dd=new Map([[v,0]]);let fr=[v],got=false;
        for(let h=0;h<4&&fr.length&&!got;h++){const nx=[];for(const x of fr)for(const y of [...adj[x]].sort((p,q)=>p-q)){if(prev.has(y))continue;
          if(y===w){prev.set(y,x);got=true;break;}if(inL.has(y)||dP(y,P)>3*tolOf(y))continue;prev.set(y,x);nx.push(y);}fr=got?[]:nx;}
        if(!got)return;const path=[];for(let z=prev.get(w);z!==v;z=prev.get(z))path.unshift(z);path.forEach(z=>{out.push(z);inL.add(z);});});
      return out;};
    // близкие узлы проекция на границу может переставить: узел в ≤ 3 местах от пары, соединённый ребром с обоими, — переставить между ними,
    // если от этого в контуре больше пар, соединённых ребром сети
    const good=lp=>lp.reduce((a,v,i)=>a+(adj[v].has(lp[(i+1)%lp.length])?1:0),0);
    const fix=lp=>{const m=lp.length;if(m<4)return lp;let cur=lp.slice(),gc=good(cur);
      for(let pass=0;pass<3;pass++){let moved=false;
        for(let i=0;i<cur.length;i++){const v=cur[i],w=cur[(i+1)%cur.length];if(adj[v].has(w))continue;
          for(let dj=-3;dj<=4;dj++){if(dj===0||dj===1)continue;const j=(i+dj+cur.length)%cur.length,x=cur[j];if(x===v||x===w||!adj[v].has(x)||!adj[x].has(w))continue;
            const t=cur.filter((_,k)=>k!==j),iv=t.indexOf(v);t.splice(iv+1,0,x);const gt=good(t);if(gt>gc){cur=t;gc=gt;moved=true;break;}}}
        if(!moved)break;}
      return cur;};
    return loops.map((P,li)=>[per(P),fix(fill(pos[li].sort((x,y)=>x[0]-y[0]||x[1]-y[1]).map(x=>x[1]),P))]).sort((x,y)=>y[0]-x[0]).map(x=>x[1]).filter((lp,i)=>i===0||lp.length);};
  // 4. обрезки — к соседу; потом внешний контур с < 3 узлами
  let merged=0;const keep=new Uint8Array(K);
  const glue=c=>{const nbL=new Map();bord.forEach((len,k)=>{const a=find(Math.floor(k/K)),b=find(k%K);if(a===b)return;if(a===c)nbL.set(b,(nbL.get(b)||0)+len);else if(b===c)nbL.set(a,(nbL.get(a)||0)+len);});
    let to=-1,tl=0;[...nbL.keys()].sort((a,b)=>a-b).forEach(r=>{if(nbL.get(r)>tl+1e-12){tl=nbL.get(r);to=r;}});if(to<0){keep[c]=1;return false;}
    const cut=sides.some(([l,r])=>{const a=fl(l),b=fl(r);return (a===c&&b===to)||(a===to&&b===c);});par[c]=to;if(cut)merged++;return true;};
  const areaOf=()=>{const m=new Map();for(let l=0;l<K;l++){const r=find(l);m.set(r,(m.get(r)||0)+ar[l]);}return m;};
  for(;;){const A=areaOf(),s=[...A.keys()].filter(r=>!keep[r]&&A.get(r)>0&&A.get(r)<sliver).sort((a,b)=>A.get(a)-A.get(b)||a-b);if(!s.length)break;glue(s[0]);}
  const LC=new Map();
  for(;;){const A=areaOf(),roots=[...A.keys()].filter(r=>A.get(r)>0&&!keep[r]).sort((a,b)=>A.get(a)-A.get(b)||a-b);let c=-1;
    for(const r of roots){if(!LC.has(r))LC.set(r,loopsOf(r,false));const lp=LC.get(r);if(!lp.length||lp[0].length<3){c=r;break;}}
    if(c<0)break;if(glue(c))LC.delete(find(c));}
  // итог: куски по порядку первого треугольника
  const idx=new Map(),R=[],out=new Int32Array(nT).fill(-1);
  for(let t=0;t<nT;t++){if(lab[t]<0)continue;const r=find(lab[t]);let i=idx.get(r);if(i===undefined){i=R.length;idx.set(r,i);R.push({root:r,tris:[],area:0});}out[t]=i;R[i].tris.push(t);R[i].area+=TA[t];}
  R.forEach(x=>{x.loops=loopsOf(x.root,true);delete x.root;});
  const inner=E.reduce((a,e,ei)=>{const l=fl(sides[ei][0]),r=fl(sides[ei][1]);return a+(l>=0&&l===r?1:0);},0);
  return {lab:out,R,merged,inner,miss,open};}

module.exports={lpStrokes,lpMergeDup,lpNetwork,lpDrape,lpRegions};
