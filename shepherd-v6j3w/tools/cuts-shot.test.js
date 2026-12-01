// cuts-shot.js — снимок резов с номерами (#206, Task 4): чистые функции проекции, видимости и узких деталей
const test=require('node:test'),assert=require('node:assert');
const {camera,visible,narrowItems}=require('./cuts-shot.js');

// куб 100 мм, грани наружу (против часовой, если смотреть снаружи)
const CV=[[0,0,0],[100,0,0],[100,100,0],[0,100,0],[0,0,100],[100,0,100],[100,100,100],[0,100,100]];
const CP=[[0,3,2,1],[4,5,6,7],[0,1,5,4],[2,3,7,6],[1,2,6,5],[0,4,7,3]];

test('camera: yaw 0 looks from +z (depth grows to the viewer), y up on screen goes down',()=>{
  const c=camera({yaw:0,el:0});
  assert.ok(c.pr([0,0,10])[2]>c.pr([0,0,0])[2]);
  assert.ok(c.pr([0,10,0])[1]<c.pr([0,0,0])[1]);
});

test('camera: only faces turned to the viewer are front',()=>{
  const c=camera({yaw:0,el:0}),f=c.front(CV,CP);
  assert.deepStrictEqual(CP.map((_,i)=>f[i]),[false,true,false,false,false,false]);   // спереди видна только грань z = 100
});

test('visible: point on the front face is seen, point on the back face is hidden',()=>{
  const c=camera({yaw:0,el:0}),vis=visible(CV,CP,c);
  assert.strictEqual(vis([50,50,100]),true);
  assert.strictEqual(vis([50,50,0]),false);
  assert.strictEqual(vis([300,50,0]),true);   // вне фигуры — ничем не закрыта
});

test('narrowItems: narrow plate at a cut end is from the cut, others from lines; only x >= 0',()=>{
  // две узкие полосы (ширина 4 мм) справа и их зеркала, широкая плита
  const V=[[10,0,0],[60,0,0],[60,4,0],[10,4,0],[-10,0,0],[-60,0,0],[-60,4,0],[-10,4,0],
           [10,50,0],[60,50,0],[60,54,0],[10,54,0],[0,100,0],[100,100,0],[100,200,0],[0,200,0]];
  const P=[[0,1,2,3],[4,7,6,5],[8,9,10,11],[12,13,14,15]];
  const cuts=[{no:5,a:[60,4,1],b:[80,30,0]}];
  const r=narrowItems({V,P},cuts,{w:8,tol:3});
  assert.strictEqual(r.length,2);
  assert.deepStrictEqual(r.map(x=>[x.plate,x.cut]),[[0,5],[2,null]]);
  assert.ok(Math.abs(r[0].w-2*200/108)<1e-9);
});

test('narrowItems: banned cut is not in the markup, so it is not blamed',()=>{
  const V=[[10,0,0],[60,0,0],[60,4,0],[10,4,0]],P=[[0,1,2,3]];
  const r=narrowItems({V,P},[{no:7,a:[60,4,0],b:[90,30,0],ban:true}],{w:8,tol:3});
  assert.strictEqual(r[0].cut,null);
});
