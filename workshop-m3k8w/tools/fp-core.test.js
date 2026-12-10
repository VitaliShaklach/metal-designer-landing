// слияние граней модели в плиты (#233, план docs/superpowers/plans/2026-12-10-shepherd-plus.md, задача 1): node --test workshop-m3k8w/tools/fp-core.test.js
const test=require('node:test'),assert=require('node:assert'),{fpMerge,fpPolys,fpZig,fpOff}=require('./fp-core.js');

const mesh=(P,T)=>({V:Float32Array.from(P.flat()),F:Uint32Array.from(T.flat())});
const count=R=>new Set(R).size;
// сколько плит у каждого ребра: → список «не две» (и ребро туда-обратно)
function badEdges(P){const E=new Map();P.forEach(Q=>Q.forEach((a,k)=>{const b=Q[(k+1)%Q.length],key=a<b?a+'_'+b:b+'_'+a;let e=E.get(key);if(!e)E.set(key,e=[]);e.push(a<b?1:-1);}));
  return [...E].filter(([,e])=>e.length!==2||e[0]+e[1]!==0);}
const simple=P=>P.forEach(Q=>{assert.ok(Q.length>=3);assert.equal(new Set(Q).size,Q.length,'вершина в контуре повторяется');});

const cube=()=>mesh([[0,0,0],[100,0,0],[100,100,0],[0,100,0],[0,0,100],[100,0,100],[100,100,100],[0,100,100]],
  [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]]);

test('куб из 12 треугольников: deg=0 → 12 кусков; deg=5,tol=2 → 6 кусков, у каждой плиты 4 вершины',()=>{
  const {V,F}=cube(),a=fpMerge(V,F,{deg:0,tol:0});assert.equal(a.n,12);assert.equal(count(a.R),12);assert.equal(a.rings,0);
  const b=fpMerge(V,F,{deg:5,tol:2});assert.equal(b.n,6);assert.equal(count(b.R),6);assert.equal(b.rings,0);
  const {P,src}=fpPolys(V,F,b.R);assert.equal(P.length,6);assert.deepEqual(src,[0,1,2,3,4,5]);P.forEach(Q=>assert.equal(Q.length,4));simple(P);assert.deepEqual(badEdges(P),[]);});

test('deg=0: плиты — треугольники модели в том же порядке и с тем же порядком вершин (круг 1 байт в байт), даже в одной плоскости',()=>{
  const {V,F}=cube(),m=fpMerge(V,F,{deg:0,tol:0}),{P,src}=fpPolys(V,F,m.R);
  assert.deepEqual([...m.R],[0,1,2,3,4,5,6,7,8,9,10,11]);assert.deepEqual(P.flat(),[...F]);assert.deepEqual(src,[...m.R]);});

// полоса из 5 квадратов 100×100 (по два треугольника); грани квадратов наклонены 0° и 3° по очереди — на каждом стыке излом 3°
function strip(){const P=[[0,0,0],[0,100,0]],T=[];let x=0,z=0;
  for(let i=0;i<5;i++){const t=(i%2?3:0)*Math.PI/180;x+=100*Math.cos(t);z+=100*Math.sin(t);P.push([x,0,z],[x,100,z]);const q=2*i;T.push([q,q+2,q+3],[q,q+3,q+1]);}
  return mesh(P,T);}

test('полоса 10 треугольников, изломы по 3°: deg=5,tol=50 → 1 кусок; deg=5,tol=0.5 → больше 1',()=>{
  const {V,F}=strip(),a=fpMerge(V,F,{deg:5,tol:50});assert.equal(F.length/3,10);assert.equal(a.n,1);assert.equal(a.rings,0);
  const {P}=fpPolys(V,F,a.R);assert.equal(P.length,1);assert.equal(P[0].length,12);simple(P);
  assert.ok(fpMerge(V,F,{deg:5,tol:0.5}).n>1);});

// плоская квадратная шайба (z=0) вокруг выпуклой пирамиды; снизу замкнута второй пирамидой
const washer=()=>mesh([[0,0,0],[300,0,0],[300,300,0],[0,300,0],[100,100,0],[200,100,0],[200,200,0],[100,200,0],[150,150,80],[150,150,-200]],
  [[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7],
   [4,5,8],[5,6,8],[6,7,8],[7,4,8],
   [1,0,9],[2,1,9],[3,2,9],[0,3,9]]);

test('кольцо: плоская шайба вокруг выпуклой пирамиды → rings === 1, у каждой плиты один контур без повторов вершин',()=>{
  const {V,F}=washer(),m=fpMerge(V,F,{deg:5,tol:2});assert.equal(m.rings,1);
  assert.equal(new Set(m.R.slice(0,8)).size,8,'шайба разобрана на свои треугольники');
  const {P}=fpPolys(V,F,m.R);assert.equal(P.length,m.n);simple(P);assert.deepEqual(badEdges(P),[]);});

// сетка 4×4 клетки в плоскости; в клетках bumps — крутая пирамидка вместо двух треугольников
function grid(bumps){const P=[],T=[],id=(x,y)=>y*5+x;for(let y=0;y<=4;y++)for(let x=0;x<=4;x++)P.push([x*100,y*100,0]);
  let flat=0;const B=[];
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){const q=[id(x,y),id(x+1,y),id(x+1,y+1),id(x,y+1)];
    if(bumps.some(b=>b[0]===x&&b[1]===y)){const t=P.length;P.push([x*100+50,y*100+50,90]);for(let k=0;k<4;k++)B.push([q[k],q[(k+1)%4],t]);}
    else{T.push([q[0],q[1],q[2]],[q[0],q[2],q[3]]);flat+=2;}}
  return {...mesh(P,T.concat(B)),flat};}

test('«восьмёрка»: контур плоского куска касается себя в вершине → кусок разобран на треугольники',()=>{
  // клетка (1,0) — вырез от края, клетка (2,1) — дырка, касаются в вершине (2,1): контур один обход, но вершина в нём дважды
  const {V,F,flat}=grid([[1,0],[2,1]]),m=fpMerge(V,F,{deg:5,tol:2});
  assert.equal(m.rings,1);assert.equal(new Set(m.R.slice(0,flat)).size,flat);simple(fpPolys(V,F,m.R).P);});

test('вырез от края без касания — кусок остаётся целым',()=>{
  const {V,F,flat}=grid([[1,0]]),m=fpMerge(V,F,{deg:5,tol:2});
  assert.equal(m.rings,0);assert.equal(new Set(m.R.slice(0,flat)).size,1);simple(fpPolys(V,F,m.R).P);});

test('замкнутая поверхность целиком в одном куске (контура нет) → разобрана на треугольники',()=>{
  const {V,F}=mesh([[0,0,0],[100,0,0],[0,100,0],[0,0,100]],[[0,2,1],[0,1,3],[1,2,3],[2,0,3]]),m=fpMerge(V,F,{deg:180,tol:1e6});
  assert.equal(m.rings,1);assert.equal(m.n,4);assert.deepEqual(badEdges(fpPolys(V,F,m.R).P),[]);});

test('не диск с одним контуром (тор с одной дыркой) → разобран на треугольники',()=>{
  const N=6,P=[],T=[],id=(i,j)=>(i%N)*N+(j%N);
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){const a=2*Math.PI*i/N,b=2*Math.PI*j/N,r=300+100*Math.cos(b);P.push([r*Math.cos(a),r*Math.sin(a),100*Math.sin(b)]);}
  P.push([5000,0,0]);   // далёкая вершина: четыре треугольника к ней не проходят по допуску
  for(let i=0;i<N;i++)for(let j=0;j<N;j++){const q=[id(i,j),id(i+1,j),id(i+1,j+1),id(i,j+1)];
    if(!i&&!j){for(let k=0;k<4;k++)T.push([q[k],q[(k+1)%4],N*N]);}else T.push([q[0],q[1],q[2]],[q[0],q[2],q[3]]);}
  const {V,F}=mesh(P,T),m=fpMerge(V,F,{deg:180,tol:600});
  assert.equal(m.rings,1);assert.equal(new Set(m.R.slice(4)).size,T.length-4,'все 70 треугольников тора — по одному');const {P:Q}=fpPolys(V,F,m.R);simple(Q);assert.deepEqual(badEdges(Q),[]);});

test('треугольник с повторной вершиной — не плита, сетка остаётся замкнутой',()=>{
  const {V,F}=cube(),G=Uint32Array.from([...F,0,0,1]),m=fpMerge(V,G,{deg:5,tol:2}),{P,src}=fpPolys(V,G,m.R);
  assert.equal(m.n,7);assert.equal(P.length,6);assert.equal(src.length,6);simple(P);assert.deepEqual(badEdges(P),[]);
  assert.equal(fpOff(V,G,m.R,V,P).max,0);});

test('fpPolys: каждое ребро контуров — ровно у двух плит (замкнутая сетка)',()=>{
  for(const {V,F} of [cube(),washer()])for(const o of [{deg:0,tol:0},{deg:5,tol:2},{deg:40,tol:30},{deg:90,tol:1000}]){
    const {P}=fpPolys(V,F,fpMerge(V,F,o).R);simple(P);assert.deepEqual(badEdges(P),[],JSON.stringify(o));}});

test('fpPolys: кусок с дыркой в чужом R — ошибка, а не тихий неверный контур',()=>{
  const {V,F}=washer(),R=Int32Array.from({length:16},(_,i)=>i<8?0:i-7);assert.throws(()=>fpPolys(V,F,R),/контур/);});

// две плиты с общей границей из 4 рёбер: ступеньки высотой h
const stairs=h=>({V:[[0,0,0],[25,h,0],[50,0,0],[75,h,0],[100,0,0],[50,100,0],[50,-100,0]],P:[[0,1,2,3,4,5],[4,3,2,1,0,6]]});
test('fpZig: ступенчатая граница 4 ребра с отходом 5 мм → 1 зигзаг; прямая граница → 0',()=>{
  const a=stairs(5),z=fpZig(a.V,a.P,{dev:3});assert.deepEqual(z.zig,[[0,1,2,3,4]]);assert.deepEqual(z.plates,[0,1]);
  const b=stairs(0);assert.deepEqual(fpZig(b.V,b.P,{dev:3}),{zig:[],plates:[]});});
test('fpZig: плоский массив вершин и dev по умолчанию 3 мм; 2 ребра — не зигзаг',()=>{
  const a=stairs(5);assert.equal(fpZig(Float32Array.from(a.V.flat()),a.P).zig.length,1);
  assert.equal(fpZig(stairs(2.9).V,a.P).zig.length,0);
  assert.equal(fpZig([[0,0,0],[50,40,0],[100,0,0],[50,100,0],[50,-100,0]],[[0,1,2,3],[2,1,0,4]]).zig.length,0);});

test('fpOff: вершины контура — сдвиг, внутренние — расстояние до плоскости плиты',()=>{
  // квадрат из 4 треугольников с центральной вершиной на 1 мм выше
  const {V,F}=mesh([[0,0,0],[100,0,0],[100,100,0],[0,100,0],[50,50,1]],[[0,1,4],[1,2,4],[2,3,4],[3,0,4]]),m=fpMerge(V,F,{deg:5,tol:2}),{P}=fpPolys(V,F,m.R);
  assert.equal(m.n,1);
  const a=fpOff(V,F,m.R,V,P);assert.equal(a.max,1);assert.equal(a.mean,0.2);
  const W=[[0,0,3],[100,0,3],[100,100,3],[0,100,3],[50,50,1]];   // контур поднят на 3 мм, внутренняя вершина в 2 мм под плоскостью
  const b=fpOff(V,F,m.R,W,P);assert.equal(b.max,3);assert.ok(Math.abs(b.mean-2.8)<1e-9);
  assert.deepEqual(fpOff(V,F,m.R,Float32Array.from(W.flat()),P),b);});
test('fpOff: вершины после перенумерации (lpWeld) — ошибка',()=>{
  const {V,F}=cube(),m=fpMerge(V,F,{deg:5,tol:2}),{P}=fpPolys(V,F,m.R);assert.throws(()=>fpOff(V,F,m.R,V.slice(0,21),P),/нумерац/);});

test('детерминизм: fpMerge дважды → одинаковый R',()=>{
  for(const {V,F} of [cube(),washer(),strip()]){const o={deg:40,tol:30},a=fpMerge(V,F,o),b=fpMerge(V.slice(),F.slice(),o);
    assert.deepEqual(a,b);assert.deepEqual(fpPolys(V,F,a.R),fpPolys(V,F,b.R));}});
