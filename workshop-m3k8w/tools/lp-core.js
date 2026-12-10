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

/* Контур из узлов (по кругу): повторы подряд — один узел; «шип» a, b, a (два стыка короткой цепочки легли на один узел) — только a:
   ребро a–b у этого куска туда и обратно, у соседа так же. */
function unspike(q0){let q=q0.filter((v,i)=>v!==q0[(i+1)%q0.length]);for(let ch=true;ch&&q.length>2;){ch=false;
    for(let i=0;i<q.length&&q.length>2;i++){const n=q.length;if(q[(i-1+n)%n]===q[(i+1)%n]){q.splice(i,1);q.splice(i%q.length,1);ch=true;break;}}
    q=q.filter((v,i)=>v!==q[(i+1)%q.length]);}
  return q.length===1?q:q.filter((v,i)=>q.length<2||v!==q[(i+1)%q.length]);}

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
   6. Итоговые контуры (замкнутость, #194 шаг 4) — по общим границам кусков: граница двух кусков — цепочка рёбер треугольников между стыками
      (вершина модели, где граница ветвится); узлы сети на цепочке — одни на оба куска (у соседа — в обратном порядке; узел — на одну, ближайшую
      цепочку в tol), узел стыка — ближайший к нему узел сети, один на все куски стыка (дальше tol — far). Так у каждого ребра контура ровно
      два куска, и обходят его они в разные стороны. Повторы подряд и «шипы» a, b, a — убраны (unspike).
   → {lab: Int32Array (кусок треугольника, −1 — нет), R: [{tris, area, loops}], merged, inner, miss: точек линий мимо модели,
      open: контуров границы, которые не удалось обойти, side: [кусок слева, кусок справа] у каждого ребра сети (−1 — нет), far: стыков без узла в tol}. */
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
  R.forEach(x=>delete x.root);
  // 6. итоговые контуры — по общим границам (замкнутость: соседние плиты сходятся по общей линии). Граница двух кусков — цепочка рёбер треугольников
  //    между стыками (вершина, где граница ветвится: сходятся ≥ 3 куска); узлы сети на цепочке — одни на оба куска (у соседа — в обратном порядке),
  //    узел стыка — ближайший к нему узел сети, один на все куски стыка. Так у каждого ребра контура ровно два куска, и обходят его они в разные стороны.
  const side=sides.map(([l,r])=>[l>=0&&idx.has(fl(l))?idx.get(fl(l)):-1,r>=0&&idx.has(fl(r))?idx.get(fl(r)):-1]);
  const walk=ri=>{const inR=t=>t>=0&&out[t]===ri,used=new Set(),res=[];
    R[ri].tris.forEach(t=>{for(let e=0;e<3;e++){if(inR(nbE[t*3+e])||used.has(t*3+e))continue;const H=[];let ct=t,ce=e,ok=false;
      for(let g=0;g<4*nT;g++){used.add(ct*3+ce);const u=nbE[ct*3+ce],b=W[F[ct*3+(ce+1)%3]];H.push({w:W[F[ct*3+ce]],w2:b,p:vp(F[ct*3+ce]),nb:u>=0?out[u]:-1});
        let x=ct,xe=(ce+1)%3,guard=0;while(inR(nbE[x*3+xe])&&guard++<64){const u2=nbE[x*3+xe];let k=0;for(;k<3;k++)if(W[F[u2*3+k]]===b)break;x=u2;xe=k;}
        if(guard>=64)break;ct=x;ce=xe;if(ct===t&&ce===e){ok=true;break;}if(used.has(ct*3+ce))break;}
      if(ok&&H.length>=3)res.push(H);else open++;}});return res;};
  const WL=R.map((_,ri)=>walk(ri)),ek2=(a,b)=>a<b?a*nW+b:b*nW+a,bdeg=new Map(),bseen=new Set(),wpos=new Map();
  WL.forEach(Ls=>Ls.forEach(H=>H.forEach(h=>{wpos.set(h.w,h.p);const k=ek2(h.w,h.w2);if(bseen.has(k))return;bseen.add(k);[h.w,h.w2].forEach(w=>bdeg.set(w,(bdeg.get(w)||0)+1));})));
  const junc=w=>bdeg.get(w)!==2;
  // кандидаты куска — узлы рёбер сети, у которых этот кусок с одной из сторон
  const candR=R.map(()=>new Set());E.forEach((e,ei)=>side[ei].forEach(r=>{if(r>=0){candR[r].add(e.a);candR[r].add(e.b);}}));
  // прогоны контура: от стыка до стыка (контур без стыков — один замкнутый прогон); цепочка — общая для двух кусков, ключ — наименьшее её ребро
  const CH=new Map(),runs=WL.map((Ls,ri)=>Ls.map(H=>{const n=H.length,st=[];for(let i=0;i<n;i++)if(junc(H[i].w))st.push(i);
    const parts=st.length?st.map((s0,q)=>{const s1=q+1<st.length?st[q+1]:st[0]+n,hs=[];for(let i=s0;i<s1;i++)hs.push(H[i%n]);return hs;}):[H];
    return parts.map(hs=>{let km=1/0,im=0;hs.forEach((h,i)=>{const k=ek2(h.w,h.w2);if(k<km){km=k;im=i;}});let c=CH.get(km);
      if(!c){const seq=st.length?hs:hs.slice(im).concat(hs.slice(0,im));c={regs:[ri,hs[0].nb],P:seq.map(h=>h.p).concat([wpos.get(seq[seq.length-1].w2)]),nodes:[]};
        c.first=seq[st.length?im:0];CH.set(km,c);return {c,fwd:true,j:st.length?hs[0].w:-1};}
      const h=hs[im];return {c,fwd:h.w===c.first.w&&h.w2===c.first.w2,j:st.length?hs[0].w:-1};});}));
  const dSeg=(v,P)=>{let bd=1/0,bs=0,acc=0;for(let i=0;i+1<P.length;i++){const r2=segNear(N[v],P[i],P[i+1]),l=dist(P[i],P[i+1]);if(r2.d<bd){bd=r2.d;bs=acc+r2.t*l;}acc+=l;}return {d:bd,s:bs};};
  // узлы стыков: ближайший к вершине стыка узел из кандидатов его кусков (нет в tol — ближайший вообще, far++)
  let far=0;const JN=new Map(),jregs=new Map();runs.forEach((Ls,ri)=>Ls.forEach(rs=>rs.forEach(x=>{if(x.j<0)return;let s=jregs.get(x.j);if(!s)jregs.set(x.j,s=new Set());s.add(ri);x.c.regs.forEach(r=>{if(r>=0)s.add(r);});})));
  [...jregs.keys()].sort((a,b)=>a-b).forEach(w=>{const P0=wpos.get(w),cs=new Set();[...jregs.get(w)].forEach(r=>candR[r].forEach(v=>cs.add(v)));let bv=-1,bd=1/0;
    [...cs].sort((a,b)=>a-b).forEach(v=>{const d=dist(N[v],P0);if(d<bd){bd=d;bv=v;}});if(bv<0)for(let v=0;v<nN;v++){const d=dist(N[v],P0);if(d<bd){bd=d;bv=v;}}
    if(bv>=0&&bd>tolOf(bv))far++;JN.set(w,bv);});
  const used=new Set(JN.values());
  // узел — на одну цепочку (ближайшую из тех, где он кандидат, в tol), по длине цепочки
  const chains=[...CH.values()],best=new Map();
  chains.forEach((c,ci)=>{const cs=new Set();c.regs.forEach(r=>{if(r>=0)candR[r].forEach(v=>cs.add(v));});
    [...cs].sort((a,b)=>a-b).forEach(v=>{if(used.has(v))return;const q=dSeg(v,c.P);if(q.d>tolOf(v))return;const b=best.get(v);if(!b||q.d<b.d-1e-12)best.set(v,{d:q.d,ci,s:q.s});});});
  [...best.keys()].sort((a,b)=>a-b).forEach(v=>{const b=best.get(v);chains[b.ci].nodes.push([b.s,v]);});
  chains.forEach(c=>{c.nodes=c.nodes.sort((x,y)=>x[0]-y[0]||x[1]-y[1]).map(x=>x[1]);});
  const per=P=>P.reduce((a,p,i)=>a+dist(p,P[(i+1)%P.length]),0);
  R.forEach((x,ri)=>{x.loops=WL[ri].map((H,li)=>{const q=[];runs[ri][li].forEach(rn=>{if(rn.j>=0)q.push(JN.get(rn.j));(rn.fwd?rn.c.nodes:rn.c.nodes.slice().reverse()).forEach(v=>q.push(v));});
      return [per(H.map(h=>h.p)),unspike(q)];})
    .sort((a,b)=>b[0]-a[0]).map(a=>a[1]).filter((lp,i)=>i===0||lp.length);});
  const inner=E.reduce((a,e,ei)=>{const l=fl(sides[ei][0]),r=fl(sides[ei][1]);return a+(l>=0&&l===r?1:0);},0);
  return {lab:out,R,merged,inner,miss,open,side,far};}

// собственный вектор симметричной 3×3 при наименьшем собственном числе (Якоби)
function eigMin3(A){const a=A.map(r=>r.slice()),v=[[1,0,0],[0,1,0],[0,0,1]];
  for(let sw=0;sw<50;sw++){let off=0;for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)off+=a[i][j]*a[i][j];if(off<1e-30)break;
    for(let p=0;p<3;p++)for(let q=p+1;q<3;q++){if(Math.abs(a[p][q])<1e-300)continue;const th=(a[q][q]-a[p][p])/(2*a[p][q]),t=Math.sign(th||1)/(Math.abs(th)+Math.sqrt(th*th+1)),c=1/Math.sqrt(t*t+1),s=t*c;
      for(let k=0;k<3;k++){const x=a[k][p],y=a[k][q];a[k][p]=c*x-s*y;a[k][q]=s*x+c*y;}
      for(let k=0;k<3;k++){const x=a[p][k],y=a[q][k];a[p][k]=c*x-s*y;a[q][k]=s*x+c*y;}
      for(let k=0;k<3;k++){const x=v[k][p],y=v[k][q];v[k][p]=c*x-s*y;v[k][q]=s*x+c*y;}}}
  let m=0;for(let i=1;i<3;i++)if(a[i][i]<a[m][m])m=i;return [v[0][m],v[1][m],v[2][m]];}
// решение 3×3 (Крамер); вырожденная — null
function solve3(A,b){const d=m=>m[0][0]*(m[1][1]*m[2][2]-m[1][2]*m[2][1])-m[0][1]*(m[1][0]*m[2][2]-m[1][2]*m[2][0])+m[0][2]*(m[1][0]*m[2][1]-m[1][1]*m[2][0]);
  const D=d(A);if(!(Math.abs(D)>1e-300))return null;return [0,1,2].map(k=>d(A.map((r,i)=>r.map((x,j)=>j===k?b[i]:x)))/D);}

/* Плоскость куска — МНК по его треугольникам (вес — площадь): точные вторые моменты треугольников, нормаль — собственный вектор при наименьшем
   собственном числе, смотрит туда же, куда треугольники (наружу). → {n, d}: n·p = d. */
function planeOf(M,tris){const V=M.V,F=M.F,S=[[0,0,0],[0,0,0],[0,0,0]],m=[0,0,0],ns=[0,0,0];let A=0;
  for(const t of tris){const a=F[t*3]*3,b=F[t*3+1]*3,c=F[t*3+2]*3,P=[[V[a],V[a+1],V[a+2]],[V[b],V[b+1],V[b+2]],[V[c],V[c+1],V[c+2]]],
    u=sub(P[1],P[0]),w=sub(P[2],P[0]),nn=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],ar=Math.hypot(nn[0],nn[1],nn[2])/2;if(!(ar>0))continue;
    const s=[P[0][0]+P[1][0]+P[2][0],P[0][1]+P[1][1]+P[2][1],P[0][2]+P[1][2]+P[2][2]];A+=ar;
    for(let i=0;i<3;i++){m[i]+=ar*s[i]/3;ns[i]+=nn[i]/2;for(let j=0;j<3;j++)S[i][j]+=ar/12*(P[0][i]*P[0][j]+P[1][i]*P[1][j]+P[2][i]*P[2][j]+s[i]*s[j]);}}
  if(!(A>0))return {n:[0,0,1],d:0};const c=m.map(x=>x/A),C=S.map((r,i)=>r.map((x,j)=>x-A*c[i]*c[j]));let n=eigMin3(C);
  if(dot(n,ns)<0)n=n.map(x=>-x);const l=Math.hypot(...n);n=n.map(x=>x/l);return {n,d:dot(n,c)};}

/* Плиты: кусок поверхности (lpRegions) → плоская плита {V,P}. Плита = ровно кусок: сборщик не дорезает (Р1).
   M — модель (мм), net = {N, E} — сеть с узлами на модели (lpDrape), reg — lpRegions(M, net, …).
   1. Плоскость куска — МНК по его треугольникам (planeOf).
   2. Пары зеркала (Г3, Г8). Узлы — по net.N0 (узлы до lpDrape, симметричны по построению; o.N0 — то же) или по net.N: узел v и узел u,
      у которого |зеркало(v) − u| ≤ pair мм (1), жадно по расстоянию; оставшиеся — вторым проходом до pair2 мм (3, без «сам себе»); сам себе пара —
      узел на оси (x = 0, stat.axis); узлы у хребта (|x| ≤ pair2/2) ближе pair2 мм друг к другу — один узел на оси (п. 5).
      Куски — по треугольникам: зеркала центров треугольников куска r (до центра треугольника модели ≤ mirR мм, 15: модель Meshy несимметрична
      до 10–12 мм) — ≥ 50 % площади в куске s, и взаимно. Кусок сам себе пара или заходит за ось
      (через x = 0 без линии по середине) — одна симметричная плита (Г8).
   3. Плоскости пары усреднены зеркально; у симметричной плиты нормаль с x = 0 (плита в самой плоскости x = 0 — плоскость x = 0).
   4. Узел общий для k плит (его плоскости — плиты, в чьих контурах он есть): k ≥ 3 — точка, ближайшая ко всем плоскостям и к исходному узлу
      (МНК, вес исходной точки w = 1e-3); k = 2 — на линии пересечения, ближайшая к исходному; k = 1 — проекция; плоскости совпадают (островок
      в плите той же плоскости) — среднее проекций. Дальше fly мм от исходного (плоскости почти параллельны, МНК плохо обусловлен —
      Review Focus 3) — среднее проекций на его плоскости, stat.fly++. Пары узлов — среднее зеркально, узлы на оси — x = 0.
   5. Правая половина + зеркало (спека, «Как устроено» п. 7; #194 шаг 4 — замкнутость): у симметричной модели (у ≥ половины площади кусков есть
      зеркальная поверхность) берётся правая половина сети кусков (контуры шага 6 lpRegions согласованы: у ребра ровно два куска) и отражается.
      Сторона узла — по net.N0: |x| ≤ axis — на оси. Контур, который за ось не заходит, — плита + зеркальная (узел без пары — зеркальная вершина,
      stat.virt); контур только из узлов на оси — плита в плоскости x = 0. Контур, который заходит за ось, режется по ней: ребро через ось
      получает точку на оси (одну на ребро — общую для соседей, stat.cross; ребро между зеркальной парой — без точки), каждый правый кусок
      между заходами — одна симметричная плита (Г8): кусок + его зеркало, концы — на оси. Кусок только с левой стороны — не берётся (stat.left).
      Узлы у хребта (|x| ≤ pair2/2) ближе pair2 мм друг к другу (среди них узел на оси или зеркальная пара) — один узел на оси.
      Кусок касается себя в узле — две плиты (stat.pinch). Плоскость: у куска, который сам себе пара, — по всему куску; иначе — по правой половине,
      у пары кусков — среднее с зеркалом пары. Несимметричная модель (куб x ∈ [0, 100]) — куски как есть.
      Вершины в одной точке (≤ 0,01 мм) — одна (lpWeld, stat.weld).
   6. Островок (Г2) — своя плита; формат P отверстий не держит: внешняя плита с вырезом — контур идёт мостиком от ближайшего к островку своего узла
      к ближайшему узлу островка, обходит островок и возвращается тем же мостиком (stat.bridges, по всем плитам).
   → {V: вершины плит, P: контуры плит (индексы V), plane: [{n,d}] плиты, dev: мм, макс. отход вершин треугольников куска от плоскости плиты,
      src: кусок reg.R плиты, mir: плита — зеркало куска src, edgeOff: мм, макс. отход вершины от исходной точки линии, lineP: исходная точка линии
      каждой вершины (net.N; у левой вершины — зеркало точки правой, у точки на оси — точка на ребре), node: номер узла сети для каждой вершины V
      (точка на оси — ≥ N.length, зеркальная вершина — < 0), stat: {fly, bridges, axis, virt, asym, left, unpaired: узлов без пары,
      unpairedR: кусков без пары, flat: мм, макс. отход вершины плиты от её плоскости, asym: островков на оси (без мостика), lost: плит без положения
      вершины (выброшены), pinch, cross, weld, dropped}}. */
function lpPlates(M,net,reg,o={}){const fly=o.fly??10,ptol=o.pair??1,ptol2=o.pair2??3,atol=o.axis??1,w=o.w??1e-3,N=net.N,Q=o.N0||net.N0||N,R=reg.R,nR=R.length,MV=M.V,MF=M.F;
  const plane=R.map(r=>planeOf(M,r.tris));
  // узлы в контурах
  const U0=[...new Set(R.flatMap(r=>(r.loops||[]).flat()))].sort((a,b)=>a-b),mate=new Map();
  // пары узлов зеркала: сетка по Q, жадно по расстоянию; второй проход — шире, без «сам себе»
  const pass=(tol,self)=>{const free=U0.filter(v=>!mate.has(v)),cell=p=>p.map(x=>Math.floor(x/tol)),G=new Map();
    free.forEach(v=>{const k=cell(Q[v]).join(',');let l=G.get(k);if(!l)G.set(k,l=[]);l.push(v);});
    const cand=[];free.forEach(v=>{const m=[-Q[v][0],Q[v][1],Q[v][2]],c=cell(m);
      for(let x=c[0]-1;x<=c[0]+1;x++)for(let y=c[1]-1;y<=c[1]+1;y++)for(let z=c[2]-1;z<=c[2]+1;z++)for(const u of G.get(x+','+y+','+z)||[]){
        if(u<v||(u===v&&!self))continue;const d=dist(m,Q[u]);if(d<=tol)cand.push([d,v,u]);}});
    cand.sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);cand.forEach(([,v,u])=>{if(mate.has(v)||mate.has(u))return;mate.set(v,u);mate.set(u,v);});};
  pass(ptol,true);if(ptol2>ptol)pass(ptol2,false);
  // пара у оси (оба узла в axis мм от x = 0, штрих и его зеркало у хребта) — один узел на оси; контуры — без повторов подряд
  // узлы у хребта (|x| ≤ pair2/2) ближе pair2 мм друг к другу, если среди них есть узел на оси или зеркальная пара (штрих и его зеркало сходятся
  // у середины), — один узел на оси; так контур не ходит зигзагом через ось на 1–3 мм. Пара, у которой оба в axis мм от оси, — тоже сюда
  const alias=new Map();{const C=U0.filter(v=>Math.abs(Q[v][0])<=ptol2/2),par=new Map(C.map(v=>[v,v])),fd=v=>{while(par.get(v)!==v)v=par.get(v);return v;};
    for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++)if(dist(Q[C[i]],Q[C[j]])<=ptol2){const a=fd(C[i]),b=fd(C[j]);if(a!==b)par.set(Math.max(a,b),Math.min(a,b));}
    const G=new Map();C.forEach(v=>{const r=fd(v);let l=G.get(r);if(!l)G.set(r,l=[]);l.push(v);});
    G.forEach(l=>{if(l.length<2)return;const s=new Set(l);if(!l.some(v=>Math.abs(Q[v][0])<=atol||(mate.has(v)&&mate.get(v)!==v&&s.has(mate.get(v)))))return;
      const r=Math.min(...l);l.forEach(v=>{if(v!==r){alias.set(v,r);if(mate.has(v)&&!s.has(mate.get(v)))mate.delete(mate.get(v));mate.delete(v);}});mate.set(r,r);});}
  const LP=R.map(r=>(r.loops||[]).map(lp=>unspike(lp.map(v=>alias.has(v)?alias.get(v):v))).filter((lp,i)=>i===0||lp.length>=3));
  // плиты узла
  const regsOf=new Map();LP.forEach((L,ri)=>L.forEach(lp=>lp.forEach(v=>{let s=regsOf.get(v);if(!s)regsOf.set(v,s=new Set());s.add(ri);})));
  const U=[...regsOf.keys()].sort((a,b)=>a-b);
  // пары кусков — по треугольникам: зеркало центра треугольника → ближайший центр треугольника модели (≤ mirR мм) → его кусок
  const nT=Math.floor(MF.length/3),lab=reg.lab||(()=>{const l=new Int32Array(nT).fill(-1);R.forEach((r,ri)=>r.tris.forEach(t=>l[t]=ri));return l;})();
  const TC=new Float64Array(nT*3),TA=new Float64Array(nT),CS=o.mirR??15,H=new Map(),ck=(x,y,z)=>x+','+y+','+z;
  for(let t=0;t<nT;t++){const a=MF[t*3]*3,b=MF[t*3+1]*3,c=MF[t*3+2]*3;for(let k=0;k<3;k++)TC[t*3+k]=(MV[a+k]+MV[b+k]+MV[c+k])/3;
    const u=[MV[b]-MV[a],MV[b+1]-MV[a+1],MV[b+2]-MV[a+2]],q=[MV[c]-MV[a],MV[c+1]-MV[a+1],MV[c+2]-MV[a+2]];TA[t]=Math.hypot(u[1]*q[2]-u[2]*q[1],u[2]*q[0]-u[0]*q[2],u[0]*q[1]-u[1]*q[0])/2;
    if(lab[t]<0)continue;const k=ck(Math.floor(TC[t*3]/CS),Math.floor(TC[t*3+1]/CS),Math.floor(TC[t*3+2]/CS));let l=H.get(k);if(!l)H.set(k,l=[]);l.push(t);}
  const mirTri=t=>{const p=[-TC[t*3],TC[t*3+1],TC[t*3+2]],c=p.map(x=>Math.floor(x/CS));let b=-1,bd=CS*CS;
    for(let x=c[0]-1;x<=c[0]+1;x++)for(let y=c[1]-1;y<=c[1]+1;y++)for(let z=c[2]-1;z<=c[2]+1;z++)for(const s of H.get(ck(x,y,z))||[]){
      const d=(TC[s*3]-p[0])**2+(TC[s*3+1]-p[1])**2+(TC[s*3+2]-p[2])**2;if(d<bd||(d===bd&&s<b)){bd=d;b=s;}}return b;};
  const area=R.map(r=>r.tris.reduce((a,t)=>a+TA[t],0));
  const mirA=new Float64Array(nR),best=R.map((r,ri)=>{const cnt=new Map();r.tris.forEach(t=>{const q=mirTri(t);if(q<0)return;mirA[ri]+=TA[t];const l=lab[q];if(l>=0)cnt.set(l,(cnt.get(l)||0)+TA[t]);});
    let b=-1,bc=0;[...cnt.keys()].sort((x,y)=>x-y).forEach(q=>{if(cnt.get(q)>bc){bc=cnt.get(q);b=q;}});return b>=0&&bc>=0.5*area[ri]?b:-1;});
  const rmate=best.map((b,ri)=>b>=0&&best[b]===ri?b:-1);
  // режим: модель симметрична (у ≥ половины площади кусков есть зеркальная поверхность) — правая половина + зеркало; иначе (куб x ∈ [0, 100]) — куски как есть
  const aT=area.reduce((x,y)=>x+y,0),aM=area.reduce((x,y,ri)=>x+(mirA[ri]>=0.5*y?y:0),0),symMode=o.sym??(aT>0&&aM>=0.5*aT);
  const mirP=({n,d})=>({n:[-n[0],n[1],n[2]],d}),avgP=(a,b)=>{const n=[(a.n[0]+b.n[0])/2,(a.n[1]+b.n[1])/2,(a.n[2]+b.n[2])/2],l=Math.hypot(...n);return l>1e-9?{n:n.map(x=>x/l),d:(a.d+b.d)/2/l}:a;};
  const symP=q=>Math.abs(q.n[0])>0.7?{n:[Math.sign(q.n[0]),0,0],d:0}:avgP(q,mirP(q));
  const stat={fly:0,bridges:0,axis:0,virt:0,asym:0,lost:0,unpaired:U.filter(v=>!mate.has(v)).length,unpairedR:rmate.filter(x=>x<0).length,left:0,flat:0,pinch:0,cross:0};
  // точки пересечения оси ребром контура (узлы по разные стороны x = 0): одна на ребро — общая для обоих кусков у ребра; номера — после узлов сети
  const nN=N.length,XN=[],XQ=[],xk=new Map(),np=v=>v<nN?N[v]:XN[v-nN];
  const sgn=v=>{if(v>=nN)return 0;const x=Q[v][0];return Math.abs(x)<=atol?0:x>0?1:-1;};
  const cross=(a,b)=>{const k=a<b?a+','+b:b+','+a;let id=xk.get(k);if(id!==undefined)return id;const t=Q[a][0]/(Q[a][0]-Q[b][0]),lerp=(A,B)=>[0,1,2].map(i=>A[i]+(B[i]-A[i])*t);
    const pp=lerp(N[a],N[b]),qq=lerp(Q[a],Q[b]);pp[0]=0;qq[0]=0;id=nN+XN.length;XN.push(pp);XQ.push(qq);xk.set(k,id);stat.cross++;return id;};
  // зеркальный узел: на оси — сам; пара — её узел сети; без пары — зеркальная вершина (отрицательный номер, в V — в конце)
  const virt=new Map(),vsrc=new Map(),mirId=v=>{if(v>=nN||sgn(v)===0)return v;const u=mate.get(v);if(u!==undefined&&u!==v)return u;let z=virt.get(v);
    if(z===undefined){z=-1-virt.size;virt.set(v,z);vsrc.set(z,v);stat.virt++;}return z;};
  // правая половина контура, который заходит за ось: куски между заходами, каждый — от точки на оси до точки на оси (ребро между зеркальной парой узлов
  // точку не получает: оно и так своё зеркало); null — контур за ось не заходит
  const clip=lp=>{const n=lp.length,s=lp.map(sgn);if(!s.some(x=>x<0))return null;let i0=-1;for(let i=0;i<n;i++)if(s[i]>=0&&s[(i-1+n)%n]<0){i0=i;break;}if(i0<0)return [];
    const pcs=[];let cur=null;for(let k=0;k<n;k++){const i=(i0+k)%n,pv=(i-1+n)%n,j=(i+1)%n;if(s[i]<0)continue;
      if(s[pv]<0){cur=[];if(s[i]>0&&mirId(lp[i])!==lp[pv])cur.push(cross(lp[pv],lp[i]));}cur.push(lp[i]);
      if(s[j]<0){if(s[i]>0&&mirId(lp[i])!==lp[j])cur.push(cross(lp[i],lp[j]));pcs.push(cur);cur=null;}}
    return pcs.filter(pc=>pc.some(v=>sgn(v)>0));};
  // островок — мостиком: от ближайшего узла контура (у куска с осью — не с концов) к ближайшему узлу островка, обход и обратно тем же путём
  const bridgeIn=(poly,isl,lock)=>{let bi=-1,bj=0,bd=1/0;poly.forEach((a,i)=>{if(lock&&(i===0||i===poly.length-1))return;isl.forEach((b,j)=>{const d=dist(np(a),np(b));if(d<bd-1e-12){bd=d;bi=i;bj=j;}});});
    if(bi<0)return null;stat.bridges++;return [...poly.slice(0,bi+1),...isl.slice(bj),...isl.slice(0,bj+1),...poly.slice(bi)];};
  // плиты: [контур (номера узлов), кусок, зеркало?, плоскость]. Плоскость у симметричной модели — по треугольникам правой половины куска
  // (кусок сам себе пара — по всему куску; у пары кусков — среднее с зеркалом пары, как шаг 3: модель Meshy чуть несимметрична)
  const half=symMode?R.map((r,ri)=>rmate[ri]===ri?r.tris:r.tris.filter(t=>TC[t*3]>=0)):null;
  const planeH=symMode?R.map((r,ri)=>{const q=half[ri].length?planeOf(M,half[ri]):plane[ri],s=rmate[ri];return s>=0&&s!==ri&&half[ri].length===r.tris.length?avgP(q,mirP(plane[s])):q;}):plane;
  const out=[];
  R.forEach((r,ri)=>{const L=LP[ri];if(!L.length||L[0].length<3)return;
    if(!symMode){let poly=L[0].slice();for(let h=1;h<L.length;h++)if(L[h].length>=3)poly=bridgeIn(poly,L[h],false)||poly;out.push([poly,ri,false,plane[ri]]);return;}
    const isl=L.slice(1).filter(lp=>lp.length>=3),side=lp=>lp.every(v=>sgn(v)>0)?1:lp.some(v=>sgn(v)>0)?0:-1,pcs=clip(L[0]);
    if(pcs===null){if(L[0].every(v=>sgn(v)===0)){out.push([L[0].slice(),ri,false,symP(planeH[ri])]);return;}   // кусок в самой плоскости x = 0
      let poly=L[0].slice();isl.forEach(lp=>{const sd=side(lp);if(sd>0)poly=bridgeIn(poly,lp,false)||poly;else if(sd===0)stat.asym++;});
      out.push([poly,ri,false,planeH[ri]]);out.push([poly.map(mirId).reverse(),ri,true,mirP(planeH[ri])]);return;}
    if(!pcs.length){stat.left++;return;}
    // через ось без линии по середине — одна симметричная плита (Г8): правая половина + её зеркало, концы — на оси
    pcs.forEach((pc,k)=>{let q=pc;if(k===0)isl.forEach(lp=>{const sd=side(lp);if(sd>0)q=bridgeIn(q,lp,true)||q;else if(sd===0)stat.asym++;});
      // кусок начинается и кончается в одном узле на оси — касается оси, а не переходит её: плита + зеркальная
      if(q.length>3&&q[0]===q[q.length-1]){const z=q.slice(0,-1);out.push([z,ri,false,planeH[ri]]);out.push([z.map(mirId).reverse(),ri,true,mirP(planeH[ri])]);return;}
      const ax=v=>v>=nN||sgn(v)===0,h=ax(q[0])?[q[0]]:[],t=q.length>1&&ax(q[q.length-1])&&q[q.length-1]!==q[0]?[q[q.length-1]]:[],mid=q.slice(h.length,q.length-(ax(q[q.length-1])?1:0));
      out.push([[...h,...mid,...t,...mid.slice().reverse().map(mirId)],ri,false,symP(planeH[ri])]);});});
  // кусок касается себя в узле (не мостик островка) — две плиты в одной плоскости, иначе плита вырожденная
  const outS=[];out.forEach(x=>{const isl=LP[x[1]].length>1,st=[isl?x[0]:unspike(x[0])];while(st.length){const q=st.pop(),seen=new Map();let cut=null;if(q.length<3)continue;
      if(!isl)for(let i=0;i<q.length;i++){const v=q[i];if(seen.has(v)){cut=[seen.get(v),i];break;}seen.set(v,i);}
      if(!cut){outS.push([q,x[1],x[2],x[3]]);continue;}stat.pinch++;const [i,j]=cut,A=q.slice(i,j),B=[...q.slice(j),...q.slice(0,i)];[B,A].forEach(z=>{z=unspike(z);if(z.length>=3)st.push(z);});}});
  // узлы в 3D: правая половина и ось — из плоскостей своих плит; на оси — x = 0; левые — зеркало правых
  const proj=(p,{n,d})=>{const e=dot(n,p)-d;return [p[0]-e*n[0],p[1]-e*n[1],p[2]-e*n[2]];};
  const plOf=new Map();outS.forEach(x=>x[0].forEach(v=>{let l=plOf.get(v);if(!l)plOf.set(v,l=new Map());l.set(x[1]+(x[2]?'m':''),x[3]);}));
  const pos=new Map(),isLeft=v=>v<0||(symMode&&v<nN&&sgn(v)<0);
  [...plOf.keys()].sort((a,b)=>a-b).forEach(v=>{if(isLeft(v))return;const p0=np(v),m=plOf.get(v),pl=[...m.keys()].sort().map(k=>m.get(k)),k=pl.length;let p=null;
    if(k===1)p=proj(p0,pl[0]);
    else if(k===2){const [a,b]=pl,c=dot(a.n,b.n),det=1-c*c;if(det>1e-9){const ea=a.d-dot(a.n,p0),eb=b.d-dot(b.n,p0),x=(ea-c*eb)/det,y=(eb-c*ea)/det;
        p=[p0[0]+x*a.n[0]+y*b.n[0],p0[1]+x*a.n[1]+y*b.n[1],p0[2]+x*a.n[2]+y*b.n[2]];}}
    else{const A=[[w,0,0],[0,w,0],[0,0,w]],b=[w*p0[0],w*p0[1],w*p0[2]];pl.forEach(({n,d})=>{for(let i=0;i<3;i++){b[i]+=n[i]*d;for(let j=0;j<3;j++)A[i][j]+=n[i]*n[j];}});p=solve3(A,b);}
    if(!p||!(dist(p,p0)<=fly)){if(p)stat.fly++;const s=[0,0,0];pl.forEach(q=>{const r=proj(p0,q);for(let i=0;i<3;i++)s[i]+=r[i]/k;});p=s;}
    if(symMode&&sgn(v)===0){p[0]=0;stat.axis++;}pos.set(v,p);});
  if(symMode)plOf.forEach((_,v)=>{if(pos.has(v))return;const p=pos.get(v<0?vsrc.get(v):mate.get(v));if(p)pos.set(v,[-p[0],p[1],p[2]]);});
  // вершины: узлы сети по номеру, точки на оси за ними, зеркальные вершины — в конце
  const used=[...plOf.keys()].filter(v=>pos.has(v)).sort((a,b)=>(a<0)-(b<0)||(a<0?b-a:a-b)),vi=new Map(used.map((v,i)=>[v,i])),V=used.map(v=>pos.get(v));
  const keep=outS.filter(x=>x[0].every(v=>vi.has(v))),P=keep.map(x=>x[0].map(v=>vi.get(v)));stat.lost=outS.length-keep.length;
  // отход формы от плиты (по треугольникам, по которым считана её плоскость), неплоскость, отход вершины от исходной точки линии
  const devOf=(ri,{n,d})=>{let m=0;for(const t of (symMode&&half[ri].length?half[ri]:R[ri].tris))for(let k=0;k<3;k++){const i=MF[t*3+k]*3;m=Math.max(m,Math.abs(n[0]*MV[i]+n[1]*MV[i+1]+n[2]*MV[i+2]-d));}return m;};
  const pl=keep.map(x=>x[3]),dev=keep.map(x=>devOf(x[1],x[2]?mirP(x[3]):x[3]));
  P.forEach((poly,i)=>poly.forEach(j=>{stat.flat=Math.max(stat.flat,Math.abs(dot(pl[i].n,V[j])-pl[i].d));}));
  const lineP0=used.map(v=>{const p=np(v<0?vsrc.get(v):isLeft(v)?mate.get(v):v);return isLeft(v)?[-p[0],p[1],p[2]]:p.slice();});
  // вершины в одной точке (два узла легли на пересечение тех же трёх плоскостей) — одна
  const Wd=lpWeld(V,P);stat.weld=Wd.merged;stat.dropped=Wd.dropped;const lineP=Wd.old.map(i=>lineP0[i]);
  const edgeOff=Wd.V.reduce((m,p,i)=>Math.max(m,dist(p,lineP[i])),0);
  return {V:Wd.V,P:Wd.P,plane:Wd.pk.map(i=>pl[i]),dev:Wd.pk.map(i=>dev[i]),edgeOff,src:Wd.pk.map(i=>keep[i][1]),mir:Wd.pk.map(i=>keep[i][2]),node:Wd.old.map(i=>used[i]),lineP,stat};}

/* Симметрия плит: у каждой плиты есть зеркальная (x → −x) или она симметрична сама — тот же набор вершин с точностью tol мм (0,01). */
function lpSym(V,P,tol=0.01){const cen=P.map(p=>{const c=[0,0,0];p.forEach(i=>{for(let k=0;k<3;k++)c[k]+=V[i][k]/p.length;});return c;});
  const same=(A,B)=>A.length===B.length&&A.every(a=>B.some(b=>dist(a,b)<=tol))&&B.every(b=>A.some(a=>dist(a,b)<=tol));
  return P.every((p,i)=>{const m=p.map(j=>[-V[j][0],V[j][1],V[j][2]]),mc=[-cen[i][0],cen[i][1],cen[i][2]];
    return P.some((q,j)=>dist(mc,cen[j])<=tol*2&&same(m,q.map(k=>V[k])));});}

/* Вход сборщика (Review Focus 5; #203 — модель по входному файлу): файл разметки мастерской owJSON — {type:'md-art', ow, mk:[…]}.
   ow {src:'fig', id:'shepherd7_orig'} → {key:'shepherd'}; ow {src:'file', id:'Конь на стену.glb'} (конь открыт из файла, #198) → {key:'horse'}.
   Не тот файл — {error: текст} (CLI печатает его и выходит с кодом 1). names — подписи фигур по id (FIGURES[id].name), для понятного текста. */
const LP_INPUT=[{key:'shepherd',src:'fig',id:'shepherd7_orig',name:'Овчарка 7 — оригинал'},{key:'horse',src:'file',id:'Конь на стену.glb',name:'Конь на стену'}];
function lpCheckInput(j,names={}){const want=LP_INPUT.map(x=>'«'+x.name+'»').join(' и '),err=t=>({error:t+`, а сборщик — для ${want}.`});
  if(!j||typeof j!=='object'||j.type!=='md-art')return err('Это не файл разметки мастерской (ждали type «md-art»)');
  if(!Array.isArray(j.mk))return err('В файле разметки нет линий (mk)');
  const ow=j.ow||{},hit=LP_INPUT.find(x=>x.src===ow.src&&x.id===ow.id);if(hit)return {key:hit.key};
  if(ow.src==='file')return err(`Разметка для своей модели${ow.name?' «'+ow.name+'»':''} (открыта из файла)`);
  return err(`Разметка для «${names[ow.id]||ow.id||'неизвестной фигуры'}»`);}

/* Выравнивание в плоскость (спека «Как устроено» п. 5): узел — общий для k плит, их плоскости в одной точке не сходятся — плиты чуть неплоские.
   Попеременно: плоскость плиты — МНК по её вершинам (нормаль в ту же сторону, что была); вершина — точка, ближайшая к плоскостям её плит и к якорю
   (o.anchor, иначе исходное положение; вес lam: от lam0 вниз до lmin, ×dec за шаг). Вершина двух плит держится якорем на своём месте вдоль их общей линии.
   Симметрия: пары (x → −x, 1e-6 мм) — среднее зеркально, на оси — x = 0; o.sym === false (#233, несимметричная модель) — зеркала нет. Стоп — когда у всех плит отход вершин от плоскости ≤ tol мм (0,01) или it шагов.
   → {V, it: шагов, dev: мм, макс. неплоскость после, moved: мм, макс. сдвиг вершины}. */
function lpLevel(V0,P,o={}){const tol=o.tol??0.01,IT=o.it??20000,lam0=o.lam??1,lmin=o.lmin??1e-6,dec=o.dec??0.995,n=V0.length;
  const key=p=>p.map(x=>Math.round(x*1e6)).join(','),at=new Map(V0.map((p,i)=>[key(p),i])),mir=V0.map((p,i)=>o.sym===false?-1:Math.abs(p[0])<1e-9?i:at.has(key([-p[0],p[1],p[2]]))?at.get(key([-p[0],p[1],p[2]])):-1);
  const VP=V0.map(()=>[]);P.forEach((Q,f)=>Q.forEach(i=>{if(!VP[i].includes(f))VP[i].push(f);}));
  const newell=(V,Q)=>{let m=[0,0,0];Q.forEach((i,k)=>{const a=V[i],b=V[Q[(k+1)%Q.length]];m=[m[0]+(a[1]-b[1])*(a[2]+b[2]),m[1]+(a[2]-b[2])*(a[0]+b[0]),m[2]+(a[0]-b[0])*(a[1]+b[1])];});return m;};
  const fit=(V,Q,prev)=>{const c=[0,0,0];Q.forEach(i=>{for(let k=0;k<3;k++)c[k]+=V[i][k]/Q.length;});const C=[[0,0,0],[0,0,0],[0,0,0]];
    Q.forEach(i=>{const d=sub(V[i],c);for(let a=0;a<3;a++)for(let b=0;b<3;b++)C[a][b]+=d[a]*d[b];});let nn=eigMin3(C);if(dot(nn,prev)<0)nn=nn.map(x=>-x);const l=Math.hypot(...nn)||1;nn=nn.map(x=>x/l);
    return {n:nn,d:dot(nn,c),dev:Math.max(...Q.map(i=>Math.abs(dot(nn,V[i])-dot(nn,c))))};};
  const AN=o.anchor||V0;let V=V0.map(p=>p.slice()),PL=P.map(Q=>fit(V,Q,newell(V,Q))),lam=lam0,it=0;
  const worst=()=>Math.max(0,...PL.map(x=>x.dev));
  for(;it<IT&&worst()>tol;it++){
    V=V.map((p,i)=>{const A=[[lam,0,0],[0,lam,0],[0,0,lam]],b=AN[i].map(x=>x*lam);VP[i].forEach(f=>{const {n:nn,d}=PL[f];for(let a=0;a<3;a++){b[a]+=nn[a]*d;for(let c=0;c<3;c++)A[a][c]+=nn[a]*nn[c];}});return solve3(A,b)||p;});
    V=V.map((p,i)=>{const j=mir[i];if(j<0)return p;if(j===i)return [0,p[1],p[2]];const q=V[j];return [(p[0]-q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2];});
    PL=P.map((Q,f)=>fit(V,Q,PL[f].n));lam=Math.max(lmin,lam*dec);}
  return {V,it,dev:worst(),moved:V.reduce((m,p,i)=>Math.max(m,dist(p,V0[i])),0)};}

/* Вершины в одной точке (≤ tol мм; три плоскости сошлись в одной точке у двух узлов) — одна вершина; контуры без повторов подряд и «шипов»,
   плита, ставшая отрезком или точкой, — вон. → {V, P, map: старый номер → новый (−1 — вершины нет), pk: номера оставшихся плит, old: новый номер → старый,
   merged: сколько вершин слито, dropped: сколько плит ушло}. */
function lpWeld(V,P,tol=0.01){const n=V.length,par=Int32Array.from({length:n},(_,i)=>i),fd=x=>{while(par[x]!==x)x=par[x]=par[par[x]];return x;},G=new Map(),ck=p=>p.map(x=>Math.floor(x/tol));
  for(let i=0;i<n;i++){const c=ck(V[i]);for(let x=c[0]-1;x<=c[0]+1;x++)for(let y=c[1]-1;y<=c[1]+1;y++)for(let z=c[2]-1;z<=c[2]+1;z++)for(const j of G.get(x+','+y+','+z)||[])
      if(dist(V[i],V[j])<=tol){const a=fd(i),b=fd(j);if(a!==b)par[Math.max(a,b)]=Math.min(a,b);}
    const k=c.join(',');let l=G.get(k);if(!l)G.set(k,l=[]);l.push(i);}
  let merged=0;for(let i=0;i<n;i++)if(fd(i)!==i)merged++;
  const PA=P.map(Q=>unspike(Q.map(fd))),pk=PA.map((Q,i)=>Q.length>=3?i:-1).filter(i=>i>=0),P2=pk.map(i=>PA[i]),used=[...new Set(P2.flat())].sort((a,b)=>a-b),nw=new Map(used.map((v,i)=>[v,i]));
  return {V:used.map(i=>V[i].slice()),P:P2.map(Q=>Q.map(v=>nw.get(v))),map:V.map((_,i)=>nw.has(fd(i))?nw.get(fd(i)):-1),pk,old:used,merged,dropped:P.length-P2.length};}

/* #203 модель из GLB (конь): сварка вершин по положению (1 мкм, как weld в horse-h8m2q/tools/lines.js) — на стыках развёртки parseGLB отдаёт их раздвоенными.
   Номера новых вершин — по порядку обхода граней (детерминированно). V, F — плоские массивы. → {V: Float32Array, F: Uint32Array}. */
function lpWeldMesh(V,F){const map=new Map(),P=[],G=new Uint32Array(F.length),id=new Int32Array(Math.floor(V.length/3)).fill(-1);
  for(let i=0;i<F.length;i++){const v=F[i];if(id[v]<0){const k=Math.round(V[v*3]*1000)+','+Math.round(V[v*3+1]*1000)+','+Math.round(V[v*3+2]*1000);let j=map.get(k);
      if(j===undefined){j=P.length/3;P.push(V[v*3],V[v*3+1],V[v*3+2]);map.set(k,j);}id[v]=j;}G[i]=id[v];}
  return {V:Float32Array.from(P),F:G};}

/* #203 Task 2а: срез кончика задней стенки — готовые плиты режутся вертикальной плоскостью z = z0, остаётся z ≥ z0; модель не меняется.
   Точка среза на ребре — одна на ребро (общая для обеих плит у ребра: фигура остаётся замкнутой), считается от вершины за срезом к оставшейся —
   у зеркальной пары рёбер точки строго зеркальны; вершина ровно на z0 — сама точка среза. Плита, которую плоскость режет несколько раз (невыпуклая), — куски по правилу чёт/нечёт вдоль линии
   среза в её плоскости; точка среза, которую плита проходит дважды (мостик к островку Г2 через плоскость), — пара сама себе (щель нулевой ширины), шип мостика
   убирается (unspike). Срез закрывается плитой в самой плоскости z = z0 (обход — обратный кромкам срезанных плит, грань наружу, к стене);
   сечение из нескольких контуров — несколько плит (caps). E = {V:[[x,y,z]], P:[[i…]]} (плиты плоские, грани наружу).
   → {V, P, wall: номер первой плиты среза (−1 — срезать нечего), caps: плит среза, cut: плит срезано, gone: плит ушло целиком, bad: точки среза плиты не сложились в пары (кусок не замкнут — в отчёт),
      old: новый номер вершины → старый (−1 — точка на срезе), pk: новая плита → старая (−1 — плита среза)}. */
function lpWallCut(E,z0){const V0=E.V,P0=E.P,keep=V0.map(p=>p[2]>=z0);
  if(keep.every(Boolean))return {V:V0.map(p=>p.slice()),P:P0.map(Q=>Q.slice()),wall:-1,caps:0,cut:0,gone:0,bad:0,old:V0.map((_,i)=>i),pk:P0.map((_,i)=>i)};
  const NV=V0.map(p=>p.slice()),CK=new Map();
  const cutAt=(a,b)=>{const k=a<b?a+','+b:b+','+a;let id=CK.get(k);if(id!==undefined)return id;const [o,i]=keep[a]?[b,a]:[a,b],A=V0[o],B=V0[i],t=(z0-A[2])/(B[2]-A[2]);
    if(B[2]===z0){CK.set(k,i);return i;}id=NV.length;NV.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t,z0]);CK.set(k,id);return id;};
  const newell=Q=>{let m=[0,0,0];Q.forEach((i,k)=>{const a=V0[i],b=V0[Q[(k+1)%Q.length]];m=[m[0]+(a[1]-b[1])*(a[2]+b[2]),m[1]+(a[2]-b[2])*(a[0]+b[0]),m[2]+(a[0]-b[0])*(a[1]+b[1])];});return m;};
  const P=[],pk=[],capNext=new Map();let cut=0,gone=0,bad=0;
  P0.forEach((Q,qi)=>{const n=Q.length,k=Q.map(i=>keep[i]);if(k.every(Boolean)){P.push(Q.slice());pk.push(qi);return;}if(!k.some(Boolean)){gone++;return;}cut++;
    // цепочки оставшихся вершин: вход (точка среза) → вершины → выход (точка среза)
    const ch=[];for(let i=0;i<n;i++){if(!k[i]||k[(i-1+n)%n])continue;const c=[cutAt(Q[(i-1+n)%n],Q[i])];let j=i;while(k[j]){c.push(Q[j]);j=(j+1)%n;}c.push(cutAt(Q[(j-1+n)%n],Q[j]));ch.push(c);}
    // линия среза в плоскости плиты: d = n × z; точки по ней — чёт/нечёт: [0,1], [2,3]… — отрезки внутри плиты
    const m=newell(Q),d=[m[1],-m[0],0],pr=id=>NV[id][0]*d[0]+NV[id][1]*d[1];
    const mate=new Map(),pair=(a,b)=>{mate.set(a[1]+':'+a[2],b);mate.set(b[1]+':'+b[2],a);},ends=ch.flatMap((c,ci)=>[[pr(c[0]),ci,0,c[0]],[pr(c[c.length-1]),ci,1,c[c.length-1]]]);
    // точка среза, пройденная дважды (выход и вход с тем же номером), — пара сама себе
    const inS=new Map();ends.forEach(e=>{if(e[2]===0&&!inS.has(e[3]))inS.set(e[3],e);});const gone2=new Set();
    ends.forEach(e=>{if(e[2]!==1)return;const s=inS.get(e[3]);if(!s||gone2.has(s))return;pair(e,s);gone2.add(s);gone2.add(e);});
    const pts=ends.filter(e=>!gone2.has(e)).sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2]);for(let s=0;s+1<pts.length;s+=2)pair(pts[s],pts[s+1]);
    const used=new Set();ch.forEach((_,c0)=>{if(used.has(c0))return;const out=[];let c=c0;
      for(let g=0;g<=ch.length;g++){used.add(c);const C=ch[c];out.push(...C);const nx=mate.get(c+':1');if(!nx||nx[2]!==0){bad++;break;}if(ch[nx[1]][0]!==C[C.length-1])capNext.set(ch[nx[1]][0],C[C.length-1]);c=nx[1];if(c===c0)break;}
      const q=unspike(out);if(q.length>=3){P.push(q);pk.push(qi);}});});
  // плиты среза: контуры по кромкам (у плиты кромка выход → вход, у плиты среза — вход → выход)
  const capsAt=P.length,seen=new Set();[...capNext.keys()].sort((a,b)=>a-b).forEach(s=>{if(seen.has(s))return;const L=[];let v=s;
    while(v!==undefined&&!seen.has(v)){seen.add(v);L.push(v);v=capNext.get(v);}if(L.length>=3){P.push(L);pk.push(-1);}});
  const caps=P.length-capsAt;
  // вершины, которые остались в плитах, — по старому порядку, точки среза — за ними
  const used=[...new Set(P.flat())].sort((a,b)=>a-b),nw=new Map(used.map((v,i)=>[v,i]));
  return {V:used.map(i=>NV[i]),P:P.map(Q=>Q.map(v=>nw.get(v))),wall:caps?capsAt:-1,caps,cut,gone,bad,old:used.map(i=>i<V0.length?i:-1),pk};}

module.exports={lpStrokes,lpMergeDup,lpNetwork,lpDrape,lpRegions,lpPlates,lpSym,lpCheckInput,lpLevel,lpWeld,lpWeldMesh,lpWallCut};
