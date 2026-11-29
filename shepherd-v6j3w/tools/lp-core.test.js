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
