// сборщик плит по линиям обводки (#194, план docs/superpowers/plans/2026-11-29-shepherd7-line-plates.md): node --test workshop-m3k8w/tools/lp-core.test.js
const test=require('node:test'),assert=require('node:assert'),L=require('./lp-core.js');
const {lpStrokes}=L;

// --- Task 1: штрихи ---
test('lpStrokes: cross выброшен, зеркало добавлено, на оси не двоится',()=>{
  const S=lpStrokes([{k:'line',pts:[[10,0,0],[10,10,0]]},{k:'cross',pts:[[0,0,0],[1,1,1]]},{k:'line',pts:[[0.5,0,0],[0.5,9,0]]}]);
  assert.equal(S.length,3); assert.deepEqual(S.find(s=>s.mir).pts[0],[-10,0,0]); });
test('lpStrokes: pen упрощён до углов (3 мм)',()=>{ const pts=[];for(let i=0;i<=100;i++)pts.push([i,i<50?0:i-50+0.5*Math.sin(i),0]);
  const s=lpStrokes([{k:'pen',pts}]).find(x=>!x.mir); assert.ok(s.pts.length<=4); });
test('lpMergeDup: параллельная в 3 мм сливается, в 6 мм — нет',()=>{
  assert.equal(L.lpMergeDup([{pts:[[0,0,0],[100,0,0]]},{pts:[[0,3,0],[100,3,0]]}]).merged,1);
  assert.equal(L.lpMergeDup([{pts:[[0,0,0],[100,0,0]]},{pts:[[0,6,0],[100,6,0]]}]).merged,0); });
test('lpMergeDup: остаётся более длинный; частично совпадающий — не дубль',()=>{
  const r=L.lpMergeDup([{pts:[[10,2,0],[60,2,0]]},{pts:[[0,0,0],[100,0,0]]},{pts:[[50,1,0],[150,1,0]]}]);
  assert.equal(r.merged,1); assert.equal(r.S.length,2); assert.deepEqual(r.S[0].pts,[[0,0,0],[100,0,0]]); });
test('lpMergeDup: штрих с левого бока поверх зеркала правого — слит парой, итог строго симметричен',()=>{
  const r=L.lpMergeDup(lpStrokes([{k:'line',pts:[[20,0,0],[20,100,0]]},{k:'line',pts:[[-21,0,0],[-21,100,0]]}]));
  assert.equal(r.merged,2); assert.equal(r.S.length,2); assert.deepEqual(r.S.map(s=>s.pts[0][0]).sort((a,b)=>a-b),[-20,20]); });

// --- Task 2: сеть ---
test('lpNetwork: крест из двух отрезков — 5 узлов, 4 ребра',()=>{ const n=L.lpNetwork([{pts:[[0,0,0],[100,0,0]]},{pts:[[50,-50,0],[50,50,0]]}]);
  assert.equal(n.N.length,5); assert.equal(n.E.length,4); });
test('lpNetwork: недотянут на 4 мм — притянут (узел на чужом отрезке), без ext/hang',()=>{
  const n=L.lpNetwork([{pts:[[0,0,0],[100,0,0]]},{pts:[[50,4,0],[50,60,0]]}]); assert.equal(n.ext.length+n.hang.length,0); assert.equal(n.E.length,3);
  assert.ok(n.N.some(p=>Math.hypot(p[0]-50,p[1],p[2])<1e-9)); assert.equal(n.N.length,4); });
test('lpNetwork: недотянут на 20 мм — продлён (ext), на 40 — висячий (hang)',()=>{
  const a=L.lpNetwork([{pts:[[0,0,0],[100,0,0]]},{pts:[[50,20,0],[50,60,0]]}]); assert.equal(a.ext.length,1); assert.ok(Math.abs(a.ext[0].len-20)<1e-6);
  assert.equal(a.E.length,4); assert.deepEqual(a.ext[0].at,[50,20,0]);
  const b=L.lpNetwork([{pts:[[0,0,0],[100,0,0]]},{pts:[[50,40,0],[50,90,0]]}]); assert.equal(b.hang.length,1); assert.ok(Math.abs(b.hang[0].gap-40)<1e-6); assert.equal(b.ext.length,0); });
test('lpNetwork: перелёт 15 мм за пересечением не продлевается к соседней линии',()=>{
  const n=L.lpNetwork([{pts:[[0,0,0],[100,0,0]]},{pts:[[50,-15,0],[50,60,0]]},{pts:[[0,-30,0],[100,-30,0]]}]); assert.equal(n.ext.length+n.hang.length,0); });
test('lpNetwork: замкнутый квадрат — 4 узла, 4 ребра; концы двух штрихов в 3 мм — один узел',()=>{
  const q=L.lpNetwork([{pts:[[0,0,0],[40,0,0],[40,40,0],[0,40,0]],closed:true}]); assert.equal(q.N.length,4); assert.equal(q.E.length,4);
  const j=L.lpNetwork([{pts:[[0,0,0],[50,0,0]]},{pts:[[50,3,0],[50,50,0]]}]); assert.equal(j.N.length,3); assert.equal(j.E.length,2); });
test('lpNetwork: пересечение на изгибе поверхности (отрезки в 3D разошлись на 2 мм) — узел',()=>{
  const n=L.lpNetwork([{pts:[[0,0,0],[100,0,0]]},{pts:[[50,-50,2],[50,50,2]]}]); assert.equal(n.N.length,5); assert.equal(n.E.length,4); });
test('lpNetwork: детерминированно — тот же вход, тот же выход',()=>{ const S=[{pts:[[0,0,0],[100,0,0],[100,80,0]]},{pts:[[50,-50,0],[50,50,0],[120,50,0]]},{pts:[[20,15,0],[20,60,0]]}];
  assert.deepEqual(L.lpNetwork(S),L.lpNetwork(JSON.parse(JSON.stringify(S)))); });
test('lpDrape: точка мимо модели — miss, не падает',()=>{ const r=L.lpDrape([[0,0,0],[9,9,9]],p=>p[0]?null:{p,n:[0,0,1],tri:0}); assert.equal(r.miss,1);
  assert.deepEqual(r.N2,[[0,0,0],[9,9,9]]); });
test('lpDrape: узел ложится на ближайшую точку модели',()=>{ const r=L.lpDrape([[1,2,7]],p=>({p:[p[0],p[1],5],n:[0,0,1],tri:3})); assert.equal(r.miss,0); assert.deepEqual(r.N2,[[1,2,5]]); });
test('lpMergeDup: штрих вдоль середины (x ≈ 0, но не весь в 1 мм) и его зеркало — одна линия',()=>{
  const r=L.lpMergeDup(lpStrokes([{k:'line',pts:[[1.5,0,0],[-0.5,100,0]]}])); assert.equal(r.merged,1); assert.equal(r.S.length,1); });
test('lpNetwork: конец уже на линии (сеть после слияния рёбер) — не «продлён на 0 мм»',()=>{
  const n=L.lpNetwork([{pts:[[0.13,624.84,322.55],[-0.22,591.31,247.98],[69.67,561.15,264.67]]},{pts:[[-0.13,624.84,322.55],[0.22,591.31,247.98],[-69.67,561.15,264.67]]}]);
  assert.equal(n.ext.length,0); assert.equal(n.hang.length,0); });

// --- Task 3: куски поверхности ---
// куб 100 мм, каждая грань — сетка 10×10 (2 треугольника на клетку), у каждой грани свои вершины (как UV-швы: сварка по положению), нормали наружу
const CUBE=(()=>{const V=[],F=[],n=10,s=100,faces=[[[0,0,s],[1,0,0],[0,1,0]],[[0,0,0],[0,1,0],[1,0,0]],[[s,0,0],[0,1,0],[0,0,1]],[[0,0,0],[0,0,1],[0,1,0]],[[0,s,0],[0,0,1],[1,0,0]],[[0,0,0],[1,0,0],[0,0,1]]];
  faces.forEach(([o,u,v])=>{const b=V.length/3;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)for(let k=0;k<3;k++)V.push(o[k]+(u[k]*i+v[k]*j)*s/n);
    const id=(i,j)=>b+j*(n+1)+i;for(let j=0;j<n;j++)for(let i=0;i<n;i++)F.push(id(i,j),id(i+1,j),id(i+1,j+1),id(i,j),id(i+1,j+1),id(i,j+1));});
  return {V:new Float32Array(V),F:new Uint32Array(F)};})();
// ближайшая точка треугольника (Ericson 5.1.5)
function cpTri(p,a,b,c){const sb=(x,y)=>[x[0]-y[0],x[1]-y[1],x[2]-y[2]],dt=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2],ad=(x,y,t)=>[x[0]+y[0]*t,x[1]+y[1]*t,x[2]+y[2]*t];
  const ab=sb(b,a),ac=sb(c,a),ap=sb(p,a),d1=dt(ab,ap),d2=dt(ac,ap);if(d1<=0&&d2<=0)return a;
  const bp=sb(p,b),d3=dt(ab,bp),d4=dt(ac,bp);if(d3>=0&&d4<=d3)return b;const vc=d1*d4-d3*d2;if(vc<=0&&d1>=0&&d3<=0)return ad(a,ab,d1/(d1-d3));
  const cp=sb(p,c),d5=dt(ab,cp),d6=dt(ac,cp);if(d6>=0&&d5<=d6)return c;const vb=d5*d2-d1*d6;if(vb<=0&&d2>=0&&d6<=0)return ad(a,ac,d2/(d2-d6));
  const va=d3*d6-d5*d4;if(va<=0&&d4-d3>=0&&d5-d6>=0)return ad(b,sb(c,b),(d4-d3)/((d4-d3)+(d5-d6)));const den=1/(va+vb+vc);return ad(ad(a,ab,vb*den),ac,vc*den);}
// ближайшая точка модели перебором (как owNear, но без сетки): {p, n, tri}
const nearOf=M=>p=>{const {V,F}=M,v=i=>[V[i*3],V[i*3+1],V[i*3+2]];let best=null,bt=-1,bd=1/0;
  for(let t=0;t<F.length/3;t++){const q=cpTri(p,v(F[t*3]),v(F[t*3+1]),v(F[t*3+2])),d=(q[0]-p[0])**2+(q[1]-p[1])**2+(q[2]-p[2])**2;if(d<bd){bd=d;best=q;bt=t;}}
  const a=v(F[bt*3]),b=v(F[bt*3+1]),c=v(F[bt*3+2]),u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],nn=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...nn);
  return {p:best,n:nn.map(x=>x/l),tri:bt};};
const nearCube=nearOf(CUBE);
const cubeEdges=()=>{const c=[[0,0,0],[100,0,0],[100,100,0],[0,100,0],[0,0,100],[100,0,100],[100,100,100],[0,100,100]];
  return [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].map(([a,b])=>({pts:[c[a],c[b]]}));};
const area=r=>r.area;
test('lpRegions: линии по 12 рёбрам куба — 6 кусков, у каждого контур из 4 узлов',()=>{ const r=L.lpRegions(CUBE,L.lpNetwork(cubeEdges()),nearCube);
  assert.equal(r.R.length,6); r.R.forEach(x=>{assert.equal(x.loops.length,1); assert.equal(x.loops[0].length,4); assert.ok(Math.abs(area(x)-10000)<1e-6);});
  assert.equal(r.lab.length,CUBE.F.length/3); assert.ok(r.lab.every(l=>l>=0)); assert.equal(r.merged,0); assert.equal(r.inner,0); });
test('lpRegions: + диагональ одной грани — 7 кусков, верх — два треугольника по 5000 мм²',()=>{ const r=L.lpRegions(CUBE,L.lpNetwork([...cubeEdges(),{pts:[[0,0,100],[100,100,100]]}]),nearCube);
  assert.equal(r.R.length,7); const top=r.R.filter(x=>x.loops[0].length===3); assert.equal(top.length,2); top.forEach(x=>assert.ok(Math.abs(area(x)-5000)<=500)); assert.equal(r.inner,0); });
test('lpRegions: замкнутый квадрат 40 мм внутри грани — островок (у внешней loops.length 2), линия не потеряна',()=>{
  const r=L.lpRegions(CUBE,L.lpNetwork([...cubeEdges(),{pts:[[30,30,100],[70,30,100],[70,70,100],[30,70,100]],closed:true}]),nearCube);
  assert.equal(r.R.length,7); const out=r.R.filter(x=>x.loops.length===2); assert.equal(out.length,1); assert.equal(out[0].loops[0].length,4); assert.equal(out[0].loops[1].length,4);
  const isl=r.R.filter(x=>x.loops.length===1&&Math.abs(area(x)-1600)<=400); assert.equal(isl.length,1); assert.ok(Math.abs(area(out[0])+area(isl[0])-10000)<1e-6); assert.equal(r.merged,0); });
// «линза» — две линии с общими концами (Review Focus 2)
const LENS=[...cubeEdges(),{pts:[[0,50,100],[100,50,100]]},{pts:[[10,50,100],[50,80,100],[90,50,100]]}];
test('lpRegions: «линза» крупнее порога — свой кусок, углы из всех узлов границы (вместе с углом ломаной)',()=>{ const n=L.lpNetwork(LENS),r=L.lpRegions(CUBE,n,nearCube);
  assert.equal(r.R.length,8); const lens=r.R.filter(x=>x.loops[0].length===3); assert.equal(lens.length,1);
  assert.deepEqual(lens[0].loops[0].map(v=>n.N[v].map(Math.round)).sort(),[[10,50,100],[50,80,100],[90,50,100]].sort()); });
test('lpRegions: «линза» меньше порога (sliver) — приклеена к соседу с самой длинной общей границей',()=>{ const r=L.lpRegions(CUBE,L.lpNetwork(LENS),nearCube,{sliver:1500});
  assert.equal(r.R.length,7); assert.equal(r.merged,1); const top=r.R.filter(x=>Math.abs(area(x)-5000)<=500); assert.equal(top.length,2);
  assert.ok(top.some(x=>x.loops.length===1&&x.loops[0].length>=4)); });
test('lpRegions: «линза» в 2 мм (угол притянут к линии) — не вырожденный кусок: 7 кусков',()=>{
  const r=L.lpRegions(CUBE,L.lpNetwork([...cubeEdges(),{pts:[[0,50,100],[100,50,100]]},{pts:[[0,50,100],[50,52,100],[100,50,100]]}]),nearCube);
  assert.equal(r.R.length,7); r.R.forEach(x=>assert.ok(x.loops[0].length>=3)); });
test('lpRegions: перелёт линии на 10 мм через ребро куба — кусков не добавил, ребро внутри куска (inner)',()=>{
  const r=L.lpRegions(CUBE,L.lpNetwork([...cubeEdges(),{pts:[[0,50,100],[100,50,100],[100,50,90]]}]),nearCube);
  assert.equal(r.R.length,7); assert.ok(r.inner>=1); assert.equal(r.merged,0); });
test('lpRegions: обрезок 1 см² (треугольник у ребра) — не отдельный кусок',()=>{
  const r=L.lpRegions(CUBE,L.lpNetwork([...cubeEdges(),{pts:[[0,50,100],[100,50,100]]},{pts:[[86,50,100],[100,64,100]]}]),nearCube);
  assert.equal(r.R.length,7); r.R.forEach(x=>assert.ok(x.area>=300)); });
test('lpRegions: точки линии мимо модели — пропуск (miss), сборка не падает',()=>{ let k=0;
  const r=L.lpRegions(CUBE,L.lpNetwork(cubeEdges()),p=>(++k%7===0?null:nearCube(p))); assert.ok(r.miss>0); assert.equal(r.R.length,6); });
test('lpRegions: детерминированно — тот же вход, тот же выход',()=>{ const S=[...cubeEdges(),{pts:[[30,30,100],[70,30,100],[70,70,100],[30,70,100]],closed:true},{pts:[[0,0,100],[100,100,100]]}];
  const a=L.lpRegions(CUBE,L.lpNetwork(S),nearCube),b=L.lpRegions(CUBE,L.lpNetwork(JSON.parse(JSON.stringify(S))),nearCube);
  assert.deepEqual(a.R,b.R); assert.deepEqual([...a.lab],[...b.lab]); assert.equal(a.merged,b.merged); });

// --- Task 4: плоскости, узлы в 3D, симметрия → плиты {V,P} ---
// ящик lo..hi, грани сеткой n×n (свои вершины у каждой грани), нормали наружу; f — сдвиг вершин (несимметричная модель)
const boxMesh=(lo,hi,f=p=>p,n=10)=>{const V=[],F=[],d=[0,1,2].map(k=>hi[k]-lo[k]);
  const faces=[[[lo[0],lo[1],hi[2]],[1,0,0],[0,1,0]],[[lo[0],lo[1],lo[2]],[0,1,0],[1,0,0]],[[hi[0],lo[1],lo[2]],[0,1,0],[0,0,1]],[[lo[0],lo[1],lo[2]],[0,0,1],[0,1,0]],[[lo[0],hi[1],lo[2]],[0,0,1],[1,0,0]],[[lo[0],lo[1],lo[2]],[1,0,0],[0,0,1]]];
  faces.forEach(([o,u,v])=>{const b=V.length/3;for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){const p=[0,1,2].map(k=>o[k]+(u[k]*i+v[k]*j)*d[k]/n);V.push(...f(p));}
    const id=(i,j)=>b+j*(n+1)+i;for(let j=0;j<n;j++)for(let i=0;i<n;i++)F.push(id(i,j),id(i+1,j),id(i+1,j+1),id(i,j),id(i+1,j+1),id(i,j+1));});
  return {V:new Float32Array(V),F:new Uint32Array(F)};};
const boxEdges=(lo,hi,f=p=>p)=>{const c=[[lo[0],lo[1],lo[2]],[hi[0],lo[1],lo[2]],[hi[0],hi[1],lo[2]],[lo[0],hi[1],lo[2]],[lo[0],lo[1],hi[2]],[hi[0],lo[1],hi[2]],[hi[0],hi[1],hi[2]],[lo[0],hi[1],hi[2]]].map(f);
  return [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].map(([a,b])=>({pts:[c[a],c[b]]}));};
const plates=(M,S,near,o)=>{const n=L.lpNetwork(S);return {n,p:L.lpPlates(M,n,L.lpRegions(M,n,near),o)};};
const CLO=[-50,0,0],CHI=[50,100,100],CUBEC=boxMesh(CLO,CHI),nearCubeC=nearOf(CUBEC),cubeEdgesC=()=>boxEdges(CLO,CHI);
// пологая открытая пирамида: основание 100 × 100, вершина на 0,5 мм; у каждой грани свой бугорок (внутренние точки, до 0,3 мм) —
// плоскости граней почти параллельны и не сходятся в вершине (Review Focus 3)
const FLATPYR=(()=>{const V=[],F=[],n=10,A=[50,50,0.5],C=[[0,0,0],[100,0,0],[100,100,0],[0,100,0]];
  C.forEach((P,f)=>{const Q=C[(f+1)%4],b=V.length/3,id=new Map();
    for(let i=0;i<=n;i++)for(let j=0;i+j<=n;j++){const k=n-i-j,p=[0,1,2].map(c=>(P[c]*k+Q[c]*i+A[c]*j)/n);
      if(i>0&&j>0&&k>0)p[2]+=0.3*(f%2?1:-1)*Math.sin(Math.PI*i/n)*Math.sin(Math.PI*j/(n-i||1))*(i/n);id.set(i+','+j,V.length/3);V.push(...p);}
    for(let i=0;i<n;i++)for(let j=0;i+j<n;j++){F.push(id.get(i+','+j),id.get((i+1)+','+j),id.get(i+','+(j+1)));
      if(i+j+2<=n)F.push(id.get((i+1)+','+j),id.get((i+1)+','+(j+1)),id.get(i+','+(j+1)));}});
  return {V:new Float32Array(V),F:new Uint32Array(F)};})();
const nearPyr=nearOf(FLATPYR),pyrEdges=()=>{const A=[50,50,0.5],C=[[0,0,0],[100,0,0],[100,100,0],[0,100,0]];return [...C.map((p,i)=>({pts:[p,C[(i+1)%4]]})),...C.map(p=>({pts:[p,A]}))];};
test('lpPlates: куб по рёбрам — 6 плит, углы в углах куба (≤ 0,5 мм), dev ≈ 0',()=>{ const {p}=plates(CUBE,cubeEdges(),nearCube);
  assert.equal(p.P.length,6); assert.equal(p.V.length,8); p.P.forEach(x=>assert.equal(x.length,4)); assert.ok(p.edgeOff<=0.5); assert.ok(Math.max(...p.dev)<0.01);
  assert.equal(p.plane.length,6); assert.equal(p.stat.fly,0); assert.equal(p.stat.bridges,0); });
test('lpPlates: кусок через x = 0 без линии по середине — одна симметричная плита (Г8)',()=>{ const {p}=plates(CUBEC,cubeEdgesC(),nearCubeC);
  assert.equal(p.P.length,6); assert.ok(L.lpSym(p.V,p.P)); assert.equal(p.plane.filter(q=>Math.abs(q.n[0])<1e-12).length,4); });
test('lpPlates: модель чуть несимметрична (бок на 0,5 мм, верх с наклоном по x) — итог всё равно строго симметричен',()=>{
  const f=p=>[p[0]<0?p[0]*1.01:p[0],p[1],p[2]+(p[2]>=100?0.002*p[0]:0)],M=boxMesh(CLO,CHI,f),{p}=plates(M,boxEdges(CLO,CHI,f),nearOf(M));
  assert.equal(p.P.length,6); assert.ok(L.lpSym(p.V,p.P)); assert.ok(p.V.every(v=>Math.abs(Math.abs(v[0])-50.25)<0.01)); });
test('lpPlates: 4 почти параллельные плоскости в узле — узел не дальше 10 мм, stat.fly учтён',()=>{ const {p}=plates(FLATPYR,pyrEdges(),nearPyr);
  assert.equal(p.P.length,4); assert.ok(p.edgeOff<=10,'edgeOff '+p.edgeOff); assert.ok(p.stat.fly>=1,'fly '+p.stat.fly); });
test('lpPlates: угол ломаной на линии между двумя плитами — на линии пересечения их плоскостей',()=>{
  const S=cubeEdges();S[4]={pts:[[0,0,100],[50,0,101],[100,0,100]]};const {n,p}=plates(CUBE,S,nearCube);
  assert.equal(p.P.length,6); assert.ok(p.V.some(v=>Math.hypot(v[0]-50,v[1],v[2]-100)<1e-6)); assert.ok(Math.abs(p.edgeOff-1)<1e-6,'edgeOff '+p.edgeOff); });
test('lpPlates: островок — своя плита, внешняя с вырезом-мостиком (одна плита, без отверстия)',()=>{
  const {n,p}=plates(CUBE,[...cubeEdges(),{pts:[[30,30,100],[70,30,100],[70,70,100],[30,70,100]],closed:true}],nearCube);
  assert.equal(p.P.length,7); assert.equal(p.stat.bridges,1); const k=p.P.find(x=>x.length===10); assert.ok(k,'плита с мостиком 4+1+4+1');
  assert.equal(new Set(k).size,8); assert.equal(p.stat.fly,0); assert.ok(p.P.some(x=>x.length===4&&x.every(i=>Math.abs(p.V[i][2]-100)<1e-6&&p.V[i][0]>=30-1e-6&&p.V[i][0]<=70+1e-6))); });
test('lpPlates: детерминированно — тот же вход, тот же выход',()=>{ const a=plates(CUBEC,cubeEdgesC(),nearCubeC).p,b=plates(CUBEC,JSON.parse(JSON.stringify(cubeEdgesC())),nearCubeC).p;
  assert.deepEqual(a,b); });
test('lpSym: зеркальная пара и симметричная плита — да; сдвиг на 0,1 мм — нет',()=>{
  const V=[[10,0,0],[20,0,0],[20,10,0],[-10,0,0],[-20,0,0],[-20,10,0],[-5,0,5],[5,0,5],[0,9,5]],P=[[0,1,2],[3,5,4],[6,7,8]];
  assert.ok(L.lpSym(V,P)); const W=V.map(v=>v.slice());W[2][1]+=0.1; assert.ok(!L.lpSym(W,P)); });
test('lpPlates: левый бок разбит иначе (линия только справа) — левый бок = зеркало правого, итог симметричен',()=>{
  const {p}=plates(CUBEC,[...cubeEdgesC(),{pts:[[50,0,0],[50,100,100]]}],nearCubeC);
  assert.equal(p.P.length,8); assert.ok(L.lpSym(p.V,p.P)); assert.equal(p.stat.left,1); assert.equal(p.mir.filter(Boolean).length,2);
  assert.ok(p.P.every(x=>x.length>=3)); });

// --- Task 5: вход CLI (Review Focus 5) ---
// #203: модель — по входному файлу: разметка Овчарки 7 → shepherd, «Конь на стену.glb» (открыт из файла) → horse; другое — {error} с понятным текстом
test('lpCheckInput: разметка Овчарки 7 — {key:shepherd}, коня — {key:horse}; не тот файл — {error}',()=>{
  assert.deepEqual(L.lpCheckInput({type:'md-art',ow:{src:'fig',id:'shepherd7_orig'},mk:[]}),{key:'shepherd'});
  assert.deepEqual(L.lpCheckInput({type:'md-art',ow:{src:'file',id:'Конь на стену.glb',name:'Конь на стену'},mk:[]}),{key:'horse'});
  const e=L.lpCheckInput({type:'md-art',ow:{src:'file',id:'Бык.glb',name:'Бык'},mk:[]}); assert.equal(typeof e.error,'string'); assert.match(e.error,/«Бык»/); assert.match(e.error,/Овчарка 7 — оригинал/); assert.match(e.error,/Конь на стену/);
  assert.match(L.lpCheckInput({type:'md-art',ow:{src:'file'},mk:[]}).error,/своей модели/);
  assert.match(L.lpCheckInput({type:'md-art',ow:{src:'fig',id:'shepherd6r'},mk:[]},{shepherd6r:'Овчарка 6 — оригинал'}).error,/«Овчарка 6 — оригинал»/);
  assert.match(L.lpCheckInput({type:'md-art',ow:{src:'fig',id:'shepherd6r'},mk:[]}).error,/«shepherd6r»/);
  assert.match(L.lpCheckInput({type:'other',ow:{src:'fig',id:'shepherd7_orig'},mk:[]}).error,/md-art/);
  assert.match(L.lpCheckInput({type:'md-art',ow:{src:'file',id:'Конь на стену.glb'}}).error,/нет линий/);
  assert.equal(typeof L.lpCheckInput(null).error,'string'); });

// --- замкнутость (#194, шаг 4: на .14 рёбра плит у одной плиты — 456, у трёх и больше — 149): соседние куски сходятся по общей линии ---
// у каждого ребра контура ровно два куска, и обходят его они в разные стороны (кусок слева)
const loopEdges=r=>{const und=new Map(),dir=new Map();r.R.forEach(x=>x.loops.forEach(lp=>lp.forEach((v,i)=>{const w=lp[(i+1)%lp.length],k=Math.min(v,w)+','+Math.max(v,w);
  und.set(k,(und.get(k)||0)+1);dir.set(v+'>'+w,(dir.get(v+'>'+w)||0)+1);})));return {not2:[...und.values()].filter(c=>c!==2).length,same:[...dir.values()].filter(c=>c>1).length,n:und.size};};
const plateEdges=P=>{const m=new Map();P.forEach(Q=>Q.forEach((a,i)=>{const b=Q[(i+1)%Q.length],k=Math.min(a,b)+','+Math.max(a,b);m.set(k,(m.get(k)||0)+1);}));return [...m.values()].filter(c=>c!==2).length;};
const NET3=[[...cubeEdges(),{pts:[[0,30,100],[40,37,100],[100,30,100]]},{pts:[[50,0,100],[50,36,100]]},{pts:[[20,0,0],[20,0,100],[20,32,100]]}],
  [...cubeEdges(),{pts:[[0,0,100],[100,100,100]]},{pts:[[100,0,100],[0,100,100]]},{pts:[[0,50,100],[33,50,100]]},{pts:[[73,0,100],[73,0,40],[100,0,40]]},{pts:[[13,0,100],[13,100,100]]}],
  [...cubeEdges(),{pts:[[0,23,100],[17,41,100],[56,47,100],[100,23,100]]},{pts:[[27,0,100],[31,44,100]]},{pts:[[63,100,100],[61,46,100]]},{pts:[[100,23,100],[100,64,37],[100,100,37]]}]];
// сетка 5 мм: куски между линиями — не меньше трёх клеток в ширину (на сетке 10 мм полоса в две клетки почти вся под стеной)
const CUBE5=boxMesh([0,0,0],[100,100,100],p=>p,20),nearCube5=nearOf(CUBE5);
test('lpRegions: Т-стыки, углы ломаных, линия через ребро куба — у каждого ребра контура ровно два куска, обход в разные стороны',()=>{
  NET3.forEach((S,i)=>{const r=L.lpRegions(CUBE5,L.lpNetwork(S),nearCube5),e=loopEdges(r);assert.ok(e.n>12,'сеть '+i);assert.equal(e.not2,0,'сеть '+i+': рёбер контура не у двух кусков');
    assert.equal(e.same,0,'сеть '+i+': ребро в одну сторону у двух кусков');}); });
test('lpPlates: симметричный куб с линиями на правом боку (зеркало — lpStrokes) — замкнутая: у каждого ребра плит ровно две плиты, симметрична',()=>{
  const S=L.lpStrokes([...cubeEdgesC().map(s=>({k:'line',pts:s.pts})),{k:'line',pts:[[20,0,100],[20,47,100],[50,41,100]]},{k:'line',pts:[[50,30,63],[20,30,100]]},{k:'line',pts:[[35,0,100],[35,0,0]]}]);
  const {p}=plates(CUBEC,L.lpMergeDup(S).S,nearCubeC);assert.equal(plateEdges(p.P),0);assert.ok(L.lpSym(p.V,p.P)); });

// --- выравнивание в плоскость (спека «Как устроено» п. 5: остаточная неплоскость → выровнять): плиты плоские, симметрия та же, точки — недалеко ---
const pdev=(V,Q)=>{const c=[0,1,2].map(k=>Q.reduce((a,i)=>a+V[i][k],0)/Q.length);let n=[0,0,0];Q.forEach((i,k)=>{const a=V[i],b=V[Q[(k+1)%Q.length]];n=[n[0]+(a[1]-b[1])*(a[2]+b[2]),n[1]+(a[2]-b[2])*(a[0]+b[0]),n[2]+(a[0]-b[0])*(a[1]+b[1])];});
  const l=Math.hypot(...n);n=n.map(x=>x/l);return Math.max(...Q.map(i=>Math.abs((V[i][0]-c[0])*n[0]+(V[i][1]-c[1])*n[1]+(V[i][2]-c[2])*n[2])));};
test('lpLevel: куб с углами, сдвинутыми на 2–4 мм (симметрично), — грани плоские (≤ 0,01 мм), симметрия та же, сдвиг меньше 5 мм, детерминированно',()=>{
  const V0=[[-50,0,0],[50,0,0],[50,100,0],[-50,100,0],[-50,0,100],[50,0,100],[50,100,100],[-50,100,100]],sh=[[0,0,0],[4,1,4],[0,3,0],[-3,-2,-3]];
  const V=V0.map((p,i)=>{const s=sh[Math.floor(i/2)];return [p[0]+(p[0]>0?s[0]:-s[0]),p[1]+s[1],p[2]+s[2]];});
  const P=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,4,7,3]];
  assert.ok(P.some(Q=>pdev(V,Q)>0.5));const r=L.lpLevel(V,P);
  P.forEach(Q=>assert.ok(pdev(r.V,Q)<=0.01,'неплоско '+pdev(r.V,Q)));assert.ok(L.lpSym(r.V,P));assert.ok(r.moved<5,'сдвиг '+r.moved);
  assert.deepEqual(L.lpLevel(JSON.parse(JSON.stringify(V)),P),r); });
test('lpLevel sym:false: пара (±x) и вершина x≈0 не сводятся к зеркалу, плиты плоские до 0,01 мм (#233)',()=>{
  // куб, у которого сдвинут только один угол: с симметрией правка зеркалилась бы на пару
  const V=[[-50,0,0],[50,0,0],[50,100,0],[-50,100,0],[-50,0,100],[50,0,100],[53,104,102],[-50,100,100]],P=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,4,7,3]];
  const r=L.lpLevel(V,P,{anchor:V,sym:false});P.forEach(Q=>assert.ok(pdev(r.V,Q)<=0.01));
  assert.ok(Math.abs(r.V[6][0]+r.V[7][0])>0.5,'пара осталась несимметричной: '+r.V[6][0]+' и '+r.V[7][0]);
  const W=[[1e-12,0,0],[100,0,0],[100,100,0],[0,100,0]],q=L.lpLevel(W,[[0,1,2,3]],{sym:false});assert.strictEqual(q.V[0][0],1e-12); });
test('lpLevel: узел только двух плит не уезжает вдоль их общей линии (якорь — исходная точка)',()=>{
  // две плиты-домиком с общей линией, у линии лишний узел в середине; линия чуть изогнута — выравнивание выпрямляет, но узел остаётся у своей точки по длине
  const V=[[0,0,0],[0,50,1.5],[0,100,0],[60,0,-30],[60,100,-30],[-60,0,-30],[-60,100,-30]],P=[[0,1,2,4,3],[0,5,6,2,1]];
  const r=L.lpLevel(V,P);P.forEach(Q=>assert.ok(pdev(r.V,Q)<=0.01));assert.ok(Math.abs(r.V[1][1]-50)<1,'по длине '+r.V[1][1]); });
test('lpWeld: две вершины в одной точке (три плоскости сошлись) — одна вершина, у плит без повтора; плита, ставшая отрезком, — вон',()=>{
  const V=[[0,0,0],[10,0,0],[10,0,0],[20,0,0],[0,10,0],[20,10,0],[10,-10,0]],P=[[0,1,2,3,5,4],[3,2,1,6],[1,2,6]];
  const r=L.lpWeld(V,P);assert.equal(r.V.length,6);assert.equal(r.P.length,2);assert.ok(r.P.every(Q=>new Set(Q).size===Q.length&&Q.length>=3));assert.equal(r.merged,1); });

// --- #203 конь: сварка модели по положению (на стыках развёртки вершины раздвоены, без сварки заливка кусков встаёт на шве) ---
test('lpWeldMesh: две грани с раздвоенными вершинами общего ребра — 4 вершины, грани по ним; номера по порядку обхода граней',()=>{
  const V=new Float32Array([0,0,0, 10,0,0, 0,10,0, 10,0,0, 10,10,0, 0,10,0.0004]),F=new Uint32Array([0,1,2, 3,4,5]),r=L.lpWeldMesh(V,F);
  assert.equal(r.V.length/3,4); assert.deepEqual([...r.F],[0,1,2,1,3,2]); assert.ok(r.V instanceof Float32Array&&r.F instanceof Uint32Array);
  assert.equal(L.lpWeldMesh(new Float32Array([0,0,0,1,0,0,0,1,0,1,0,0.002]),new Uint32Array([0,1,2,3,1,2])).V.length/3,4,'2 мкм — уже разные'); });

// --- #203 Task 2а: срез кончика задней стенки вертикальной плоскостью z = z0, срез — одна плоская плита ---
// призма вдоль y (0..100), сечение по x, z (против часовой с +y): sec — точки [x, z]; грани наружу
const prism=sec=>{const n=sec.length,V=[];sec.forEach(([x,z])=>V.push([x,0,z]));sec.forEach(([x,z])=>V.push([x,100,z]));
  const P=[sec.map((_,i)=>n-1-i),sec.map((_,i)=>n+i)];for(let i=0;i<n;i++){const j=(i+1)%n;P.push([i,j,n+j,n+i]);}return {V,P};};
const nrm=(V,Q)=>{let m=[0,0,0];Q.forEach((i,k)=>{const a=V[i],b=V[Q[(k+1)%Q.length]];m=[m[0]+(a[1]-b[1])*(a[2]+b[2]),m[1]+(a[2]-b[2])*(a[0]+b[0]),m[2]+(a[0]-b[0])*(a[1]+b[1])];});return m;};
// «домик»: фасад z = 100, бока x = ±50, сзади две наклонные грани с гребнем x = 0, z = −50
const HOUSE=prism([[50,100],[50,0],[0,-50],[-50,0],[-50,100]]);
test('prism: грани наружу (нормаль Ньюэлла от центра)',()=>{ const {V,P}=HOUSE,c=[0,50,30];
  P.forEach(Q=>{const m=nrm(V,Q),p=V[Q[0]];assert.ok(m[0]*(p[0]-c[0])+m[1]*(p[1]-c[1])+m[2]*(p[2]-c[2])>0,JSON.stringify(Q));}); });
test('lpWallCut: «домик» с гребнем назад — гребень срезан, срез — ровно одна плоская плита z = z0, замкнута, симметрична',()=>{
  const r=L.lpWallCut(HOUSE,-25);assert.equal(r.caps,1);assert.ok(r.wall>=0);assert.equal(r.P.length,8);
  assert.ok(r.V.every(v=>v[2]>=-25-0.01),'вершин за срезом нет');assert.ok(r.P[r.wall].every(i=>r.V[i][2]===-25),'плита среза в z = z0');
  assert.equal(r.P[r.wall].length,4);assert.ok(nrm(r.V,r.P[r.wall])[2]<0,'плита среза наружу (к стене)');
  assert.equal(plateEdges(r.P),0,'у каждого ребра две плиты');assert.ok(L.lpSym(r.V,r.P));
  assert.ok(r.V.some(v=>Math.abs(v[0]-25)<1e-9&&v[2]===-25)&&r.V.some(v=>Math.abs(v[0]+25)<1e-9&&v[2]===-25));
  assert.equal(r.cut,4);assert.equal(r.gone,0);assert.equal(r.bad,0);assert.deepEqual(r.pk,[0,1,2,3,4,5,6,-1]);assert.equal(r.old.filter(i=>i<0).length,4,'4 новые точки на срезе'); });
test('lpWallCut: z0 за пределами фигуры — плиты не изменились',()=>{
  const r=L.lpWallCut(HOUSE,-100);assert.deepEqual(r.V,HOUSE.V);assert.deepEqual(r.P,HOUSE.P);assert.equal(r.wall,-1);assert.equal(r.caps,0);assert.equal(r.cut,0); });
test('lpWallCut: два зуба назад (невыпуклые верх и низ) — каждая плита одним куском, срезов два, замкнута, симметрична',()=>{
  const T=prism([[50,100],[50,0],[30,-50],[10,0],[-10,0],[-30,-50],[-50,0],[-50,100]]),r=L.lpWallCut(T,-25);
  assert.equal(r.caps,2);assert.equal(plateEdges(r.P),0);assert.ok(L.lpSym(r.V,r.P));assert.ok(r.V.every(v=>v[2]>=-25));
  assert.ok(r.P.every(Q=>new Set(Q).size===Q.length&&Q.length>=3));assert.equal(r.P.length,T.P.length+2); });
test('lpWallCut: зуб целиком за срезом — его плиты ушли (gone), остальное замкнуто',()=>{
  const T=prism([[50,100],[50,0],[30,-50],[10,0],[-10,0],[-30,-50],[-50,0],[-50,100]]),r=L.lpWallCut(T,-5);
  assert.equal(plateEdges(r.P),0);assert.ok(L.lpSym(r.V,r.P));assert.equal(r.caps,2);assert.equal(r.gone,0);
  const r2=L.lpWallCut(prism([[50,100],[50,-20],[30,-20],[30,-60],[10,-60],[10,-20],[-10,-20],[-10,-60],[-30,-60],[-30,-20],[-50,-20],[-50,100]]),-40);
  assert.equal(r2.gone,2,'задние торцы зубов ушли');assert.equal(r2.caps,2);assert.equal(plateEdges(r2.P),0);assert.ok(L.lpSym(r2.V,r2.P)); });
test('lpWallCut: детерминированно',()=>{ assert.deepEqual(L.lpWallCut(HOUSE,-25),L.lpWallCut(JSON.parse(JSON.stringify(HOUSE)),-25)); });
// ревью #203: вершина ровно на z0 (касание) — остаётся (z ≥ z0), плиты как были; мостик островка (Г2) через плоскость среза — пары точек среза сложились
test('lpWallCut: гребень ровно на z0 — ничего не срезано, плиты как были',()=>{
  const r=L.lpWallCut(HOUSE,-50);assert.deepEqual(r.P,HOUSE.P);assert.equal(r.caps,0);assert.equal(r.cut,0); });
test('lpWallCut: вершина ровно на z0, сосед за срезом — точкой среза служит сама вершина (без дубля)',()=>{
  const T=prism([[50,100],[50,0],[0,-50],[-50,0],[-50,100]]);T.V=T.V.map(p=>Math.abs(p[0])===50&&p[2]===0?[p[0],p[1],-25]:p);
  const r=L.lpWallCut(T,-25);assert.equal(r.caps,1);assert.equal(r.bad,0);assert.equal(plateEdges(r.P),0);assert.ok(L.lpSym(r.V,r.P));
  assert.equal(r.old.filter(i=>i<0).length,0,'новых точек нет — режет по вершинам');assert.equal(r.P[r.wall].length,4); });
test('lpWallCut: плита с вырезом-мостиком к островку (Г2), мостик пересекает z0 — пары сложились, мостик ушёл, остался прямоугольник',()=>{
  // плита y = 0, нормаль −y: квадрат x 0..100, z −100..0; островок x 40..60, z −70..−30, мостик (50, 0) ↔ (50, −30)
  const V=[[0,0,0],[50,0,0],[100,0,0],[100,0,-100],[0,0,-100],[50,0,-30],[40,0,-30],[40,0,-70],[60,0,-70],[60,0,-30]];
  for(const Q of [[0,1,5,6,7,8,9,5,1,2,3,4],[4,3,2,1,5,9,8,7,6,5,1,0]]){const r=L.lpWallCut({V,P:[Q]},-20);
    assert.equal(r.bad,0,JSON.stringify(Q));assert.equal(r.P.length-r.caps,1);const K=r.P[0];
    assert.equal(K.length,5,'прямоугольник без шипа (узел мостика на краю остаётся): '+JSON.stringify(K.map(i=>r.V[i])));assert.ok(K.every(i=>r.V[i][2]>=-20));}});
