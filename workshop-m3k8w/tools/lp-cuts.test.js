// резы гнутых плит (#206, план docs/superpowers/plans/2026-12-01-horse-cuts.md): node --test workshop-m3k8w/tools/lp-cuts.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const ctx={console,Math};vm.createContext(ctx);
vm.runInContext(['mesh','edit'].map(f=>fs.readFileSync(path.join(__dirname,'../js',f+'.js'),'utf8')).join('\n;\n'),ctx);
const polyDev=vm.runInContext('polyDev',ctx),{lpCutPlan}=require('./lp-cuts.js');
const plan=(pl,o={})=>lpCutPlan(pl,Object.assign({polyDev},o));
const mx=p=>[-p[0],p[1],p[2]];

// четырёхугольник 100×100 справа от оси, угол 1 поднят на 20 мм — сложен по диагонали 0–2
const bentQuad=()=>({V:[[10,0,0],[110,0,20],[110,100,0],[10,100,0]],P:[[0,1,2,3]]});

test('planar polygon → no cuts',()=>{ const V=[0,1,2,3,4,5].map(k=>[60+40*Math.cos(k*Math.PI/3),40*Math.sin(k*Math.PI/3),0]);
  const r=plan({V,P:[[0,1,2,3,4,5]]}); assert.equal(r.cuts.length,0); assert.equal(r.left.length,0); });

test('bent quad → one cut, pieces flat',()=>{ const pl=bentQuad(),V0=JSON.stringify(pl.V);assert.ok(polyDev(pl.V,pl.P[0])>3);
  const r=plan(pl); assert.equal(r.cuts.length,1); const {a,b}=r.cuts[0],Q=pl.P[0];assert.ok(a<b); assert.equal(r.cuts[0].plate,0);
  const i=Q.indexOf(a),j=Q.indexOf(b),A=Q.slice(i,j+1),B=Q.slice(j).concat(Q.slice(0,i+1));
  assert.ok(polyDev(pl.V,A)<=3&&polyDev(pl.V,B)<=3); assert.equal(JSON.stringify(pl.V),V0); assert.equal(r.left.length,0); });

test('diagonal equal to existing edge is not used',()=>{ const pl=bentQuad();pl.V.push([200,0,0],[200,100,0]);pl.P.push([0,2,4],[1,3,5]);
  const r=plan(pl); assert.equal(r.cuts.length,0); assert.ok(r.left.includes(0)); });

test('ban: forbidden diagonal is not used, the other one is',()=>{ const r=plan(bentQuad(),{ban:new Set(['0_2'])});
  assert.equal(r.cuts.length,1); assert.deepEqual([r.cuts[0].a,r.cuts[0].b],[1,3]); });

test('thin piece is rejected',()=>{ // полоса 200×10, угол поднят на 30 мм: любая диагональ даёт треугольник шириной ~5 мм
  const r=plan({V:[[10,0,0],[210,0,0],[210,10,30],[10,10,0]],P:[[0,1,2,3]]}); assert.equal(r.cuts.length,0); assert.ok(r.left.includes(0)); });

test('mirror pair cut once on the right',()=>{ const R=bentQuad().V,V=[...R,...R.map(mx)];
  const r=plan({V,P:[[7,6,5,4],[0,1,2,3]]}); assert.equal(r.cuts.length,1); const c=r.cuts[0];
  assert.ok(V[c.a][0]>=0&&V[c.b][0]>=0); assert.equal(c.plate,1); assert.equal(r.left.length,0); });

test('axis plate cut symmetric',()=>{ // шестиугольник на оси, сложен по оси (z = 0,4·|x|)
  const V=[[0,0,0],[50,30,20],[50,100,20],[0,130,0],[-50,100,20],[-50,30,20]],r=plan({V,P:[[0,1,2,3,4,5]]});
  assert.ok(r.cuts.length>=1); const k=p=>p.map(x=>Math.round(x*1000)+0).join();
  r.cuts.forEach(({a,b})=>assert.deepEqual([k(V[a]),k(V[b])].sort(),[k(mx(V[a])),k(mx(V[b]))].sort())); assert.equal(r.stat.axis,r.cuts.length); });

test('bridge plate untouched',()=>{ // гнутый квадрат с островком, мостик 0–4: вершины 0 и 4 повторяются
  const V=[...bentQuad().V,[40,40,0],[70,40,0],[55,60,0]],Q=[0,1,2,3,0,4,6,5,4];assert.ok(polyDev(V,Q)>3);
  const r=plan({V,P:[Q]}); assert.equal(r.cuts.length,0); assert.ok(r.left.includes(0)); });

test('keep plate untouched',()=>{ const r=plan(bentQuad(),{keep:new Set([0])}); assert.equal(r.cuts.length,0); assert.deepEqual(r.left,[0]); });

test('deterministic',()=>{ const R=bentQuad().V,V=[...R,...R.map(mx),[0,0,0],[50,30,20],[50,100,20],[0,130,0],[-50,100,20],[-50,30,20]],
  pl={V,P:[[7,6,5,4],[0,1,2,3],[8,9,10,11,12,13]]};
  assert.equal(JSON.stringify(plan(pl)),JSON.stringify(plan(JSON.parse(JSON.stringify(pl))))); });

// ---------- Task 2: резы на модели — lpCutStrokes ----------
const {lpCutStrokes}=require('./lp-cuts.js'),LC=require('./lp-core.js');
const sphere=p=>{const l=Math.hypot(...p);return {p:p.map(x=>x*100/l)};};   // подставная поверхность: сфера R = 100

test('lpCutStrokes: endpoints are line points',()=>{ const lineP=[[10.123456789,20,30],[40,50.987654321,60],[-1,2,3]];
  const S=lpCutStrokes([{a:0,b:1,plate:0}],lineP,()=>({p:[0,0,0]}));
  assert.equal(S.length,1); assert.equal(S[0].k,'pen'); assert.deepEqual(S[0].pts[0],lineP[0]); assert.deepEqual(S[0].pts.at(-1),lineP[1]);
  assert.notStrictEqual(S[0].pts[0],lineP[0]); });   // копия: штрих не держит ссылку на lineP

test('lpCutStrokes: middle points on surface, step',()=>{ const a=[100,0,0],b=[0,100,0],S=lpCutStrokes([{a:0,b:1}],[a,b],sphere,{step:3});
  const pts=S[0].pts,mid=pts.slice(1,-1); assert.ok(mid.length>=Math.ceil(Math.hypot(100,100)/3)-1);
  mid.forEach(p=>assert.ok(Math.abs(Math.hypot(...p)-100)<1e-6)); });

test('lpCutStrokes: near → null keeps chord point',()=>{ const S=lpCutStrokes([{a:0,b:1}],[[0,0,0],[9,0,0]],()=>null,{step:3});
  assert.deepEqual(S[0].pts,[[0,0,0],[3,0,0],[6,0,0],[9,0,0]]); });

test('lpCutStrokes: one stroke per cut, in order',()=>{ const lineP=[[0,0,0],[10,0,0],[0,10,0]];
  const S=lpCutStrokes([{a:0,b:1},{a:0,b:2}],lineP,()=>null); assert.equal(S.length,2); assert.deepEqual(S[1].pts.at(-1),[0,10,0]); });

test('lpCutStrokes: axis cut survives mirror once',()=>{ const S=lpCutStrokes([{a:0,b:1}],[[10,0,50],[-10,0,50]],()=>null);
  const D=LC.lpMergeDup(LC.lpStrokes(S),4); assert.equal(D.S.length,1); });

test('lpCutStrokes: cut joins existing nodes',()=>{ // квадрат из двух линий (углы в его вершинах) + рез по диагонали
  const sq=[{k:'line',pts:[[10,0,0],[110,0,0],[110,100,0]]},{k:'line',pts:[[110,100,0],[10,100,0],[10,0,0]]}];
  const net=mk=>{const D=LC.lpMergeDup(LC.lpStrokes(mk),4);return LC.lpNetwork(D.S,{snap:6,ext:25});};
  const n0=net(sq),cut=lpCutStrokes([{a:0,b:1}],[[10,0,0],[110,100,0]],p=>({p:[p[0],p[1],0]})),n1=net(sq.concat(cut));
  assert.equal(n1.N.length,n0.N.length);
  [[10,0,0],[110,100,0]].forEach(q=>assert.ok(n1.N.some(p=>Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])<1e-9)));
  assert.equal(n1.E.length,n0.E.length+2); });   // рез и его зеркало — по ребру

// ---------- Task 3: ширина части для проверки выхода — lpWidth ----------
test('lpWidth: 2·area/perimeter',()=>{ const {lpWidth}=require('./lp-cuts.js');
  assert.ok(Math.abs(lpWidth([[0,0,0],[100,0,0],[100,100,0],[0,100,0]],[0,1,2,3])-50)<1e-9); assert.equal(lpWidth([[0,0,0],[1,0,0]],[0,1]),0); });

// ---------- Task 3: рез не должен задеть чужую линию — lpCutClear ----------
// сеть сборщика делит штрих реза у чужого узла ближе snap и на пересечении с чужим ребром: такой рез лёг бы не ребром плиты, а ломаной
const sqNet=()=>{const V=[[0,0,0],[100,0,0],[100,100,0],[0,100,0]];return {pl:{V,P:[[0,1,2,3]],lineP:V.map(p=>p.slice())},net:{N:V.map(p=>p.slice()),E:[{a:0,b:1},{a:1,b:2},{a:2,b:3},{a:3,b:0}]}};};
test('lpCutClear: clean diagonals are not banned',()=>{ const {lpCutClear}=require('./lp-cuts.js'),{pl,net}=sqNet();
  assert.equal(lpCutClear(pl,net,{gap:6}).size,0); });
test('lpCutClear: foreign node near the chord bans it',()=>{ const {lpCutClear}=require('./lp-cuts.js'),{pl,net}=sqNet();
  net.N.push([52,50,3]);assert.deepEqual([...lpCutClear(pl,net,{gap:6})].sort(),['0_2','1_3']);
  net.N[4]=[60,50,0];assert.deepEqual([...lpCutClear(pl,net,{gap:6})],[]); });   // 7 мм от обеих — не мешает
test('lpCutClear: foreign edge crossing the chord bans it',()=>{ const {lpCutClear}=require('./lp-cuts.js'),{pl,net}=sqNet();
  net.N.push([20,30,0],[30,20,0]);net.E.push({a:4,b:5});assert.deepEqual([...lpCutClear(pl,net,{gap:6})],['0_2']); });
test('lpCutClear: node at a chord end is the end itself',()=>{ const {lpCutClear}=require('./lp-cuts.js'),{pl,net}=sqNet();
  net.N.push([0.3,0,0]);assert.equal(lpCutClear(pl,net,{gap:6,same:.5}).size,0); });

// часть меньше sliver сборщик приклеит к соседу (lpRegions, 300 мм²) — рез пропал бы
test('area: piece smaller than o.area is rejected',()=>{ const r=plan(bentQuad(),{area:6000}); assert.equal(r.cuts.length,0); assert.ok(r.left.includes(0));
  assert.equal(plan(bentQuad(),{area:300}).cuts.length,1); });
