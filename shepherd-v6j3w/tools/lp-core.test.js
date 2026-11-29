// сборщик плит по линиям обводки (#194, план docs/superpowers/plans/2026-11-29-shepherd7-line-plates.md): node --test shepherd-v6j3w/tools/lp-core.test.js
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
