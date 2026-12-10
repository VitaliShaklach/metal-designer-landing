/* ---------- плиты из граней модели: чистые функции (#233, спека docs/superpowers/specs/2026-12-10-shepherd-plus-design.md,
   план docs/superpowers/plans/2026-12-10-shepherd-plus.md, задача 1). Только для Node (CommonJS), на сайт не попадает.
   Соседние почти плоские треугольники модели сливаются в куски, кусок = плита. Вершины границ не выкидываются и не спрямляются.
   V, F — плоские массивы (xyz по вершинам, номера вершин по треугольникам), сетка уже сваренная. Все размеры — мм.
   Треугольник с повторной вершиной (a,a,b) — не грань: в соседстве не участвует, плиты из него нет (сетка без него так же замкнута). ---------- */

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.hypot(a[0],a[1],a[2]),
  cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const ek=(a,b)=>a<b?a+'_'+b:b+'_'+a;
// вершины: плоский массив или [[x,y,z]…]
const points=V=>V.length&&typeof V[0]!=='number'?{n:V.length,at:i=>V[i]}:{n:V.length/3,at:i=>[V[i*3],V[i*3+1],V[i*3+2]]};
const triangles=F=>Array.from({length:F.length/3},(_,t)=>[F[t*3],F[t*3+1],F[t*3+2]]);
const real=T=>T[0]!==T[1]&&T[1]!==T[2]&&T[2]!==T[0];

/* Контур куска (ts — номера его треугольников): рёбра без пары внутри куска, сшитые в петлю по направлению обхода.
   → номера вершин (с наименьшей) или null, если кусок — не диск с одним простым контуром: нет контура (замкнутая поверхность), петель несколько (дырка),
   вершина в контуре дважды («восьмёрка»), ребро внутри куска пройдено не навстречу или трижды, V−E+F ≠ 1 (ручка, склейка в точке).
   Кусок из одного треугольника — сам треугольник, порядок вершин как в F. */
function contour(T,ts){if(ts.length===1)return T[ts[0]].slice();
  const E=new Map(),vs=new Set();
  for(const t of ts)for(let k=0;k<3;k++){const a=T[t][k],b=T[t][(k+1)%3],key=ek(a,b);vs.add(a);let e=E.get(key);if(!e)E.set(key,e=[]);e.push([a,b]);}
  const next=new Map();
  for(const e of E.values()){if(e.length>2||(e.length===2&&e[0][0]===e[1][0]))return null;
    if(e.length===1){const [a,b]=e[0];if(next.has(a))return null;next.set(a,b);}}
  if(next.size<3||vs.size-E.size+ts.length!==1)return null;
  const start=Math.min(...next.keys()),Q=[start];
  for(let v=next.get(start);v!==start;v=next.get(v)){if(v===undefined||Q.length>=next.size)return null;Q.push(v);}
  return Q.length===next.size?Q:null;}

/* Слияние. Затравки — треугольники по убыванию площади (равные — по номеру); кусок растёт в ширину через общие рёбра, соседи — по возрастанию номера.
   Сосед входит, если угол его нормали со средней нормалью куска (по площади) ≤ deg и все три его вершины не дальше tol от плоскости куска
   (средняя нормаль через центроид куска по площади) — проверяется только входящий треугольник, в момент входа.
   Через ребро не двух треугольников (или двух с несогласованным обходом) и через вырожденный (нулевой площади) треугольник слияния нет. deg ≤ 0 — слияния нет совсем.
   Кусок, чей контур не один простой (см. contour), разбирается на треугольники.
   → {R: номер куска на треугольник (по порядку первого треугольника), n: кусков, rings: разобрано кусков}. */
function fpMerge(V,F,o){const P=points(V),T=triangles(F),m=T.length,deg=o.deg,tol=o.tol;
  const N=T.map(([a,b,c])=>cross(sub(P.at(b),P.at(a)),sub(P.at(c),P.at(a)))),A=N.map(len),
    C=T.map(Q=>[0,1,2].map(k=>(P.at(Q[0])[k]+P.at(Q[1])[k]+P.at(Q[2])[k])/3));
  const E=new Map();T.forEach((Q,t)=>{if(real(Q))Q.forEach((a,k)=>{const b=Q[(k+1)%3],key=ek(a,b);let e=E.get(key);if(!e)E.set(key,e=[]);e.push([t,a]);});});
  const NB=T.map(()=>[]);for(const e of E.values())if(e.length===2&&e[0][1]!==e[1][1]){NB[e[0][0]].push(e[1][0]);NB[e[1][0]].push(e[0][0]);}
  NB.forEach(l=>l.sort((a,b)=>a-b));
  const G=new Int32Array(m).fill(-1),regs=[],cos=Math.cos(deg*Math.PI/180);
  const seeds=T.map((_,t)=>t).sort((a,b)=>A[b]-A[a]||a-b);
  for(const s of seeds){if(G[s]>=0)continue;const r=regs.length,ts=[s];G[s]=r;regs.push(ts);
    if(!(deg>0)||!(A[s]>0))continue;
    const S=N[s].slice(),M=C[s].map(x=>x*A[s]);let area=A[s];
    for(let h=0;h<ts.length;h++)for(const u of NB[ts[h]]){if(G[u]>=0||!(A[u]>0))continue;
      const l=len(S)||1,n=S.map(x=>x/l),c=M.map(x=>x/area);
      if(dot(n,N[u])/A[u]<cos-1e-12||T[u].some(v=>Math.abs(dot(n,sub(P.at(v),c)))>tol+1e-9))continue;
      G[u]=r;ts.push(u);area+=A[u];for(let k=0;k<3;k++){S[k]+=N[u][k];M[k]+=C[u][k]*A[u];}}}
  let rings=0;const whole=regs.map(ts=>{const ok=ts.length===1||contour(T,ts)!==null;if(!ok)rings++;return ok;});
  const R=new Int32Array(m),id=new Map();let n=0;
  for(let t=0;t<m;t++){const r=G[t];if(!whole[r])R[t]=n++;else{if(!id.has(r))id.set(r,n++);R[t]=id.get(r);}}
  return {R,n,rings};}

// куски R по возрастанию номера, без треугольников с повторной вершиной → [[кусок, [треугольники]]…]; порядок = порядок плит
function groups(T,R){const G=new Map();T.forEach((Q,t)=>{if(!real(Q))return;let l=G.get(R[t]);if(!l)G.set(R[t],l=[]);l.push(t);});return [...G].sort((a,b)=>a[0]-b[0]);}

/* Контуры плит. → {P: контур плиты — номера вершин модели, обход как у треугольников, src: кусок плиты}.
   R — из fpMerge; кусок без одного простого контура — ошибка. */
function fpPolys(V,F,R){const T=triangles(F),P=[],src=[];
  for(const [r,ts] of groups(T,R)){const Q=contour(T,ts);if(!Q)throw new Error(`fpPolys: у куска ${r} не один простой контур`);P.push(Q);src.push(r);}
  return {P,src};}

/* Зигзаги: общая граница двух плит — связная цепочка из 3+ рёбер, отходящая от хорды (отрезка между её концами; у замкнутой — от начальной точки) больше dev мм.
   Только считает, ничего не спрямляет. V — плоский массив или [[x,y,z]…], номера вершин — те же, что в P.
   → {zig: цепочки номеров вершин, plates: плиты по обе стороны этих цепочек, по возрастанию}. */
function fpZig(V,P,o={}){const dev=o.dev??3,X=points(V),E=new Map();
  P.forEach((Q,f)=>Q.forEach((a,k)=>{const b=Q[(k+1)%Q.length],key=ek(a,b);let e=E.get(key);if(!e)E.set(key,e={a:Math.min(a,b),b:Math.max(a,b),f:[]});e.f.push(f);}));
  const pairs=new Map();for(const e of E.values()){if(e.f.length!==2||e.f[0]===e.f[1])continue;const key=ek(e.f[0],e.f[1]);let g=pairs.get(key);if(!g)pairs.set(key,g={f:e.f,E:[]});g.E.push(e);}
  const off=(p,a,b)=>{const d=sub(b,a),l=dot(d,d),t=l?Math.max(0,Math.min(1,dot(sub(p,a),d)/l)):0;return len(sub(p,[a[0]+d[0]*t,a[1]+d[1]*t,a[2]+d[2]*t]));};
  const zig=[],plates=new Set();
  for(const g of pairs.values()){const adj=new Map();g.E.forEach(e=>{for(const [x,y] of [[e.a,e.b],[e.b,e.a]]){let l=adj.get(x);if(!l)adj.set(x,l=[]);l.push(y);}});
    adj.forEach(l=>l.sort((a,b)=>a-b));
    const used=new Set(),vs=[...adj.keys()].sort((a,b)=>a-b),free=v=>adj.get(v).find(w=>!used.has(ek(v,w)));
    // сначала цепочки от концов, потом замкнутые
    for(const s of [...vs.filter(v=>adj.get(v).length!==2),...vs])while(free(s)!==undefined){const c=[s];
      for(let v=s,w=free(v);w!==undefined;w=free(v)){used.add(ek(v,w));c.push(w);v=w;if(adj.get(v).length!==2)break;}
      if(c.length<4)continue;const a=X.at(c[0]),b=X.at(c[c.length-1]);
      if(c.some(v=>off(X.at(v),a,b)>dev)){zig.push(c);g.f.forEach(f=>plates.add(f));}}}
  return {zig,plates:[...plates].sort((a,b)=>a-b)};}

/* Отход фигуры от модели, мм, по всем вершинам модели: вершина на контуре плиты — сдвиг |V − V0|;
   внутренняя (ни в одном контуре) — расстояние от исходной точки V0 до плоскости её плиты после выравнивания (нормаль Ньюэлла и центр вершин контура по V).
   V0, F — модель; R — из fpMerge; P — из fpPolys (или после lpLevel): плиты в том же порядке. V — выровненные вершины, плоский массив или [[x,y,z]…],
   в нумерации модели, то есть ДО lpWeld (он перенумеровывает вершины и выбрасывает внутренние). → {max, mean, plate: наибольший отход у каждой плиты (углы и внутренние)}. */
function fpOff(V0,F,R,V,P){const A=points(V0),B=points(V),T=triangles(F),G=groups(T,R);
  if(B.n!==A.n||G.length!==P.length)throw new Error(`fpOff: нужна нумерация модели (до lpWeld): вершин ${B.n} из ${A.n}, плит ${P.length} из ${G.length}`);
  const on=new Set(P.flat()),D=new Map();
  for(const i of on)D.set(i,len(sub(B.at(i),A.at(i))));
  G.forEach(([,ts],f)=>{const Q=P[f],c=[0,0,0],n=[0,0,0];
    Q.forEach((i,k)=>{const a=B.at(i),b=B.at(Q[(k+1)%Q.length]);n[0]+=(a[1]-b[1])*(a[2]+b[2]);n[1]+=(a[2]-b[2])*(a[0]+b[0]);n[2]+=(a[0]-b[0])*(a[1]+b[1]);
      for(let j=0;j<3;j++)c[j]+=a[j]/Q.length;});
    const l=len(n)||1;
    for(const t of ts)for(const i of T[t])if(!on.has(i))D.set(i,Math.abs(dot(n,sub(A.at(i),c)))/l);});
  let max=0,sum=0;for(const d of D.values()){max=Math.max(max,d);sum+=d;}
  const plate=G.map(([,ts],f)=>[...P[f],...ts.flatMap(t=>T[t])].reduce((m,i)=>Math.max(m,D.get(i)),0));
  return {max,mean:D.size?sum/D.size:0,plate};}

module.exports={fpMerge,fpPolys,fpZig,fpOff};
