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

module.exports={lpStrokes,lpMergeDup,lpNetwork,lpDrape};
