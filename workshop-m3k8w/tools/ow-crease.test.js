// #193 «Изломы»: углы рёбер и цепочки (план docs/superpowers/plans/2026-12-03-ws-creases.md, Task 1–2): node --test workshop-m3k8w/tools/ow-crease.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const c={console,Math,Float32Array,Float64Array,Uint32Array,Int32Array,Uint8Array,Map,Set};vm.createContext(c);['tlines','markup','ow-miss','ow-crease'].forEach(f=>vm.runInContext(fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8'),c));   // owLineGrid / owNearLine (#207) — для «Только без линии»
const run=s=>vm.runInContext(s,c);
const edges=(V,F)=>{c.V=Float32Array.from(V);c.F=Uint32Array.from(F);return run('E=owCreaseEdges(V,F)');};
const seg=(ang,len)=>run(`owCreaseSeg(E,${ang},${len})`);

// куб a мм: 6 граней по 2 треугольника, у каждой грани свои 4 вершины (как у Meshy: UV-швы делят вершины), обход — наружу
function cube(a){const V=[],F=[],Q=[[[0,0,0],[0,a,0],[a,a,0],[a,0,0]],[[0,0,a],[a,0,a],[a,a,a],[0,a,a]],[[0,0,0],[a,0,0],[a,0,a],[0,0,a]],[[0,a,0],[0,a,a],[a,a,a],[a,a,0]],[[0,0,0],[0,0,a],[0,a,a],[0,a,0]],[[a,0,0],[a,a,0],[a,a,a],[a,0,a]]];
  Q.forEach(q=>{const o=V.length/3;q.forEach(p=>V.push(...p));F.push(o,o+1,o+2,o,o+2,o+3);});return {V,F};}
// две плиты L × 100 мм с общим ребром по оси Y (от 0 до L), вторая повёрнута на deg вокруг него; у каждой плиты свои вершины
function fold(deg,L=100){const r=deg*Math.PI/180,V=[0,0,0, 0,L,0, -100,L,0, -100,0,0,  0,0,0, 100*Math.cos(r),0,100*Math.sin(r), 100*Math.cos(r),L,100*Math.sin(r), 0,L,0];
  return {V,F:[0,1,2,0,2,3, 4,5,6,4,6,7]};}

test('куб 100 мм → 12 рёбер по 90°, 12 отрезков изломов',()=>{const {V,F}=cube(100),E=edges(V,F);
  assert.strictEqual(E.P.length/3,8,'вершины сварены по положению: 24 → 8');
  const n90=[...E.ang].filter(a=>Math.abs(a-90)<1e-3).length;assert.strictEqual(n90,12,'рёбер куба под 90°: '+n90);
  const S=seg(10,15);assert.ok(S instanceof c.Float32Array);assert.strictEqual(S.length/6,12);
  assert.strictEqual(S.nrm.length,S.length,'нормали — у каждой точки отрезка (лента поднимается по ним)');});

test('плоскость → изломов нет',()=>{edges([0,0,0, 100,0,0, 100,100,0, 0,100,0],[0,1,2,0,2,3]);
  assert.strictEqual(seg(3,5).length,0);assert.ok([...c.E.ang].every(a=>a<1e-3));});

test('излом 5°: при «Угол от» 10 пусто, при 3 — один отрезок',()=>{const {V,F}=fold(5);edges(V,F);
  assert.strictEqual(seg(10,15).length,0);assert.strictEqual(seg(3,15).length/6,1);});

test('короткая цепочка отброшена: излом 10 мм при minLen 15 — пусто, при 5 — есть',()=>{const {V,F}=fold(30,10);edges(V,F);
  assert.strictEqual(seg(10,15).length,0);assert.strictEqual(seg(10,5).length/6,1);});

test('цепочка — рёбра через общие вершины: три ребра по 6 мм вдоль одной линии вместе 18 мм ≥ 15 — остаются',()=>{
  // гармошка: полоса из трёх пар плит по 6 мм вдоль Y, общий излом 30° — три ребра одной цепочки
  const V=[],F=[],r=30*Math.PI/180;for(let i=0;i<3;i++){const y0=i*6,y1=y0+6,o=V.length/3;V.push(0,y0,0, 0,y1,0, -50,y1,0, -50,y0,0, 50*Math.cos(r),y0,50*Math.sin(r), 50*Math.cos(r),y1,50*Math.sin(r));F.push(o,o+1,o+2,o,o+2,o+3, o,o+4,o+5,o,o+5,o+1);}
  edges(V,F);assert.strictEqual(seg(10,15).length/6,3);assert.strictEqual(seg(10,19).length,0,'18 мм < 19 — вся цепочка уходит');});

test('ребро на краю модели (один треугольник) — не излом, не падает',()=>{const E=edges([0,0,0, 100,0,0, 0,100,0],[0,1,2]);
  assert.strictEqual(E.a.length,0);assert.strictEqual(seg(3,5).length,0);});

test('вырожденный треугольник (три точки на одной прямой) — без NaN, его рёбра пропущены',()=>{
  const E=edges([0,0,0, 100,0,0, 0,100,0, 50,0,0, 100,0,0, 0,0,0],[0,1,2, 3,4,5]);
  assert.ok([...E.ang].every(Number.isFinite),'NaN в углах: '+[...E.ang]);assert.strictEqual(E.a.length,0,'общее ребро с вырожденным — не излом');});

test('три треугольника на одном ребре (не многообразие) — ребро не входит',()=>{
  const E=edges([0,0,0, 0,100,0, -100,50,0, 100,50,0, 0,50,100],[0,1,2, 1,0,3, 0,1,4]);assert.strictEqual(E.a.length,0);});

test('lo: рёбра положе нижней границы не хранятся',()=>{const {V,F}=fold(2);c.V=Float32Array.from(V);c.F=Uint32Array.from(F);
  assert.strictEqual(run('owCreaseEdges(V,F,3)').a.length,0);assert.strictEqual(run('owCreaseEdges(V,F,1)').a.length,1,'при 1° — только излом');assert.strictEqual(run('owCreaseEdges(V,F,0)').a.length,3,'при 0 — и диагонали плит');});

// скорость — обычной функцией (в vm Math.* в 20 раз медленнее), как в браузере: сфера ~200 тыс. треугольников, вершины раздвоены по треугольникам, как у Meshy
test('200 тыс. треугольников: углы рёбер ≤ 1500 мс, отбор ≤ 200 мс',()=>{const M={};
  new Function('M',['tlines','markup','ow-miss','ow-crease'].map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n;\n')+';M.e=owCreaseEdges;M.s=owCreaseSeg;')(M);
  const nu=320,nv=320,R=300,pt=(i,j)=>{const u=i/nu*2*Math.PI,v=(j/nv)*Math.PI;return [R*Math.sin(v)*Math.cos(u),R*Math.cos(v),R*Math.sin(v)*Math.sin(u)];},V=[],F=[];
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=pt(i,j),b=pt(i+1,j),d=pt(i,j+1),e=pt(i+1,j+1);for(const t of [[a,d,b],[b,d,e]]){const o=V.length/3;t.forEach(p=>V.push(...p));F.push(o,o+1,o+2);}}
  const Vf=Float32Array.from(V),Fu=Uint32Array.from(F);let t0=Date.now();const E=M.e(Vf,Fu,3),te=Date.now()-t0;t0=Date.now();const S=M.s(E,10,15),ts=Date.now()-t0;
  assert.ok(Fu.length/3>=200000);assert.ok(te<=1500,'углы '+te+' мс');assert.ok(ts<=200,'отбор '+ts+' мс');assert.strictEqual(S.length,0,'гладкая сфера — без изломов при 10°');});

// Task 2: «Только без линии» — излом, вдоль которого уже проведена линия, прячется
test('owCreaseFree: линия в 2 мм от излома — пусто; без линии и при линии в 5 мм — отрезок остался, с нормалями',()=>{const {V,F}=fold(30);edges(V,F);run('S=owCreaseSeg(E,10,15)');
  c.MK=[{k:'line',pts:[[0,-5,2],[0,105,2]]}];assert.strictEqual(run('owCreaseFree(S,owLineGrid(MK,false),3)').length,0);
  c.MK=[];const R=run('owCreaseFree(S,owLineGrid(MK,false),3)');assert.strictEqual(R.length,6);assert.strictEqual(R.nrm.length,6);assert.deepStrictEqual([...R],[...c.S]);
  c.MK=[{k:'line',pts:[[0,-5,5],[0,105,5]]}];assert.strictEqual(run('owCreaseFree(S,owLineGrid(MK,false),3)').length,6);});
