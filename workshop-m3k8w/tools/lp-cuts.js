// Резы гнутых плит (#206, план docs/superpowers/plans/2026-12-01-horse-cuts.md). Только чистые функции, сборщик (lp-core.js) не меняется.
// lpCutPlan(pl,o): плиты сборщика до выравнивания {V,P} → диагонали между углами гнутых плит, после которых части плоские.
//   o = {t=3 (порог «гнутая», мм), w=8 (уже — часть недопустима, 2·площадь/периметр), area=0 (меньше, мм², — часть недопустима: sliver сборщика), polyDev (из js/edit.js), ban: Set<'a_b'>, keep: Set<плита>}
//   → {cuts:[{a,b,plate}], left:[плита], stat:{plates,cut,cuts,left,axis,rest}}
//   cuts — только правая сторона (x ≥ 0) и резы на оси: левые зеркалит lpStrokes. left — гнутые плиты без единого реза.
// lpCutStrokes(cuts,lineP,near,o): резы → штрихи разметки {k:'pen',pts}, по одному на рез.
//   Концы — ровно lineP[a], lineP[b] (исходные точки линий углов: сеть берёт их как те же узлы), середина — хорда через o.step мм (3), перенесённая на модель near(p) → {p}|null.
// lpCutClear(pl,net,o): диагонали плит, которые сеть сборщика не возьмёт одним ребром (чужой узел ближе o.gap мм к хорде lineP[a]–lineP[b] — штрих притянется к нему;
//   чужое ребро сети ближе o.gap — пересечение, узел) → Set<'a_b'> для o.ban в lpCutPlan. net = {N, E:[{a,b}]} — сеть линий Виталия (lpNetwork, до lpDrape);
//   узел ближе o.same мм (1) к концу хорды — сам этот конец.
// lpWidth(V,Q): ширина части, 2·площадь/периметр (мм) — порог w здесь и проверка выхода в line-cuts.js.
'use strict';
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],
  cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
const ekey=(a,b)=>a<b?a+'_'+b:b+'_'+a;

// вектор площади Ньюэлла: направление — нормаль, длина — удвоенная площадь (для плоского контура точно)
function newell(V,Q){const m=[0,0,0];Q.forEach((i,k)=>{const a=V[i],b=V[Q[(k+1)%Q.length]];m[0]+=(a[1]-b[1])*(a[2]+b[2]);m[1]+=(a[2]-b[2])*(a[0]+b[0]);m[2]+=(a[0]-b[0])*(a[1]+b[1]);});return m;}
// ширина части: 2·площадь/периметр
function width(V,Q){if(Q.length<3)return 0;let per=0;Q.forEach((i,k)=>{per+=Math.hypot(...sub(V[Q[(k+1)%Q.length]],V[i]));});return per?Math.hypot(...newell(V,Q))/per:0;}
// проекция контура на плоскость плиты
function project(V,Q){const n=unit(newell(V,Q)),c=Q.reduce((s,i)=>s.map((x,t)=>x+V[i][t]/Q.length),[0,0,0]),
  u=unit(cross(n,Math.abs(n[0])<.9?[1,0,0]:[0,1,0])),w=cross(n,u);return Q.map(i=>{const d=sub(V[i],c);return [dot(d,u),dot(d,w)];});}
function inside(p,P2){let r=false;for(let i=0,j=P2.length-1;i<P2.length;j=i++){const a=P2[i],b=P2[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])r=!r;}return r;}
const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function crosses(a,b,c,d){const d1=orient(a,b,c),d2=orient(a,b,d),d3=orient(c,d,a),d4=orient(c,d,b);return d1*d2<0&&d3*d4<0;}
function segDist(q,a,b){const ab=[b[0]-a[0],b[1]-a[1]],L=ab[0]*ab[0]+ab[1]*ab[1],t=L?Math.max(0,Math.min(1,((q[0]-a[0])*ab[0]+(q[1]-a[1])*ab[1])/L)):0;
  return Math.hypot(q[0]-a[0]-t*ab[0],q[1]-a[1]-t*ab[1]);}
const split=(Q,i,j)=>[Q.slice(i,j+1),Q.slice(j).concat(Q.slice(0,i+1))];
const sameSet=(A,B)=>A.length===B.length&&new Set(A).size===new Set([...A,...B]).size;

function lpCutPlan(pl,o={}){
  const V=pl.V,P=pl.P,t=o.t??3,w=o.w??8,area=o.area??0,polyDev=o.polyDev,ban=o.ban||new Set(),keep=o.keep||new Set();
  if(typeof polyDev!=='function')throw new Error('lpCutPlan: нужен o.polyDev');
  // зеркало: вершина ↔ вершина (−x, y, z), ключ ×1000
  const key=p=>p.map(x=>Math.round(x*1000)+0).join(','),idx=new Map();V.forEach((p,i)=>{if(!idx.has(key(p)))idx.set(key(p),i);});
  const mv=V.map(p=>idx.get(key([-p[0],p[1],p[2]])));
  const edges=new Set(ban);P.forEach(Q=>Q.forEach((a,k)=>edges.add(ekey(a,Q[(k+1)%Q.length]))));
  const cuts=[],left=[],stat={plates:P.length,cut:0,cuts:0,left:0,axis:0,rest:0};
  const bent=Q=>Q.length>=4&&polyDev(V,Q)>t;
  // годные диагонали контура Q (ok — доп. условие на концы), от лучшей к худшей
  const cands=(Q,ok)=>{const P2=project(V,Q),n=Q.length,R=[];
    for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;const a=Q[i],b=Q[j];
      if(a===b||edges.has(ekey(a,b))||(ok&&!ok(a,b)))continue;
      const pa=P2[i],pb=P2[j];if(!inside([(pa[0]+pb[0])/2,(pa[1]+pb[1])/2],P2))continue;let bad=false;
      for(let k=0;k<n&&!bad;k++){const k2=(k+1)%n;if(k!==i&&k!==j&&k2!==i&&k2!==j&&crosses(pa,pb,P2[k],P2[k2]))bad=true;if(k!==i&&k!==j&&segDist(P2[k],pa,pb)<.5)bad=true;}
      if(bad)continue;const [A,B]=split(Q,i,j);if(width(V,A)<w||width(V,B)<w)continue;
      if(area&&(Math.hypot(...newell(V,A))/2<area||Math.hypot(...newell(V,B))/2<area))continue;
      R.push({i,j,a,b,A,B,cost:Math.max(polyDev(V,A),polyDev(V,B))});}
    return R.sort((x,y)=>x.cost-y.cost||x.i-y.i||x.j-y.j);};
  const take=(a,b,plate)=>{const [x,y]=a<b?[a,b]:[b,a];cuts.push({a:x,b:y,plate});edges.add(ekey(x,y));
    if(mv[x]!==undefined&&mv[y]!==undefined)edges.add(ekey(mv[x],mv[y]));};
  // свободная плита (правая сторона): режем лучшей диагональью, пока части не плоские
  const free=(Q,plate)=>{if(!bent(Q))return 0;const c=cands(Q)[0];if(!c){stat.rest++;return 0;}take(c.a,c.b,plate);return 1+free(c.A,plate)+free(c.B,plate);};
  // плита на оси: только диагонали, переходящие в себя
  const axis=(Q,plate)=>{if(!bent(Q))return 0;const c=cands(Q,(a,b)=>mv[a]===b||(mv[a]===a&&mv[b]===b))[0];if(!c){stat.rest++;return 0;}
    take(c.a,c.b,plate);stat.axis++;
    if(sameSet(c.A,c.A.map(i=>mv[i])))return 1+axis(c.A,plate)+axis(c.B,plate);
    const cx=Q=>Q.reduce((s,i)=>s+V[i][0],0);return 1+free(cx(c.A)>0?c.A:c.B,plate);};
  const done=new Uint8Array(P.length),cx=Q=>Q.reduce((s,i)=>s+V[i][0],0)/Q.length;
  P.forEach((Q,k)=>{if(done[k])return;done[k]=1;
    const MQ=Q.map(i=>mv[i]),self=MQ.every(i=>i!==undefined)&&sameSet(Q,MQ);
    let mate=-1;if(!self&&MQ.every(i=>i!==undefined))mate=P.findIndex((R,s)=>!done[s]&&sameSet(R,MQ));if(mate>=0)done[mate]=1;
    const group=mate>=0?[k,mate].sort((x,y)=>x-y):[k];if(!bent(Q))return;
    const noCut=()=>{group.forEach(g=>left.push(g));};
    if(new Set(Q).size<Q.length||group.some(g=>keep.has(g)))return noCut();
    let n;if(self)n=axis(Q,k);
    else{const R=mate>=0?(cx(Q)>0?k:mate):k;if(cx(P[R])<0)return noCut();n=free(P[R],R);}   // без пары и слева — резать нечем (зеркало легло бы не туда)
    if(n){stat.cut+=group.length;}else noCut();});
  left.sort((x,y)=>x-y);stat.cuts=cuts.length;stat.left=left.length;
  return {cuts,left,stat};}

function lpCutStrokes(cuts,lineP,near,o={}){const step=o.step??3;
  return cuts.map(({a,b})=>{const A=lineP[a],B=lineP[b],m=Math.max(1,Math.ceil(Math.hypot(...sub(B,A))/step)),pts=[A.slice()];
    for(let k=1;k<m;k++){const q=A.map((x,t)=>x+(B[t]-x)*k/m),r=near(q);pts.push(r&&r.p?[r.p[0],r.p[1],r.p[2]]:q);}
    pts.push(B.slice());return {k:'pen',pts};});}

const cl01=x=>x<0?0:x>1?1:x;
// ближайшие точки отрезков P1Q1 и P2Q2 в 3D — расстояние
function segSegD(P1,Q1,P2,Q2){const d1=sub(Q1,P1),d2=sub(Q2,P2),r=sub(P1,P2),a=dot(d1,d1),e=dot(d2,d2),f=dot(d2,r),EPS=1e-12;let s,t;
  if(a<=EPS&&e<=EPS){s=t=0;}else if(a<=EPS){s=0;t=cl01(f/e);}
  else{const c=dot(d1,r);if(e<=EPS){t=0;s=cl01(-c/a);}
    else{const b=dot(d1,d2),den=a*e-b*b;s=den>1e-9*a*e?cl01((b*f-c*e)/den):0;t=(b*s+f)/e;if(t<0){t=0;s=cl01(-c/a);}else if(t>1){t=1;s=cl01((b-c)/a);}}}
  return Math.hypot(...sub(P1.map((x,k)=>x+d1[k]*s),P2.map((x,k)=>x+d2[k]*t)));}
function lpCutClear(pl,net,o={}){const gap=o.gap??6,same=o.same??1,{V,P,lineP}=pl,N=net.N,E=net.E,out=new Set(),seen=new Set();
  const near=(q,p)=>Math.hypot(...sub(q,p))<=same;
  P.forEach(Q=>{const n=Q.length;for(let i=0;i<n;i++)for(let j=i+2;j<n;j++){if(i===0&&j===n-1)continue;const a=Q[i],b=Q[j],k=ekey(a,b);if(a===b||seen.has(k))continue;seen.add(k);
    const A=lineP[a],B=lineP[b],lo=A.map((x,t)=>Math.min(x,B[t])-gap),hi=A.map((x,t)=>Math.max(x,B[t])+gap),box=p=>p.every((x,t)=>x>=lo[t]&&x<=hi[t]);
    const end=N.map(p=>near(p,A)||near(p,B));
    const bad=N.some((p,u)=>!end[u]&&box(p)&&segSegD(A,B,p,p)<=gap)||E.some(e=>{const p=N[e.a],q=N[e.b];
      return !end[e.a]&&!end[e.b]&&p.every((x,t)=>Math.max(x,q[t])>=lo[t]&&Math.min(x,q[t])<=hi[t])&&segSegD(A,B,p,q)<=gap;});
    if(bad)out.add(k);}});
  return out;}

module.exports={lpCutPlan,lpCutStrokes,lpCutClear,lpWidth:width};
