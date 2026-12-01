// резы гнутых плит (#206, план docs/superpowers/plans/2026-12-01-horse-cuts.md): node --test shepherd-v6j3w/tools/lp-cuts.test.js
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
