// #199: node --test workshop-m3k8w/tools/horse/lines.test.js
const test=require('node:test'),assert=require('node:assert');
const {creaseStrokes}=require('./lines.js');

// квадрат из n × n клеток: углы a, b, c, d по обходу (нормаль — по правилу правой руки)
function quad(T,a,b,c,d,n){const L=(p,q,t)=>p.map((x,k)=>x+(q[k]-x)*t),P=(i,j)=>L(L(a,b,i/n),L(d,c,i/n),j/n);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){const A=P(i,j),B=P(i+1,j),C=P(i+1,j+1),D=P(i,j+1);T.push([A,B,C],[A,C,D]);}}
function mesh(T,weld){const V=[],F=[],map=new Map();for(const t of T)for(const p of t){const k=p.map(x=>x.toFixed(4)).join();let i=weld?map.get(k):undefined;if(i===undefined){i=V.length/3;V.push(...p);map.set(k,i);}F.push(i);}
  return {V:new Float32Array(V),F:new Uint32Array(F)};}
// куб 100 мм: центр по x и z в нуле, низ 0
function cube(){const T=[],v=[[-50,0,-50],[50,0,-50],[50,100,-50],[-50,100,-50],[-50,0,50],[50,0,50],[50,100,50],[-50,100,50]];
  [[3,7,6,2],[0,1,5,4],[4,5,6,7],[0,3,2,1],[1,2,6,5],[0,4,7,3]].forEach(f=>quad(T,...f.map(i=>v[i]),4));return T;}
const onEdge=p=>[Math.abs(Math.abs(p[0])-50)<.01,Math.abs(p[1])<.01||Math.abs(p[1]-100)<.01,Math.abs(Math.abs(p[2])-50)<.01].filter(Boolean).length>=2;
const mid=(a,b)=>a.map((x,k)=>(x+b[k])/2);
const length=S=>S.reduce((s,q)=>{const P=q.closed?[...q.pts,q.pts[0]]:q.pts;for(let i=1;i<P.length;i++)s+=Math.hypot(...P[i].map((x,k)=>x-P[i-1][k]));return s;},0);
const OPT={ang:10,minArea:0,tol:3,minLen:0};

test('куб 100 мм, половина x ≥ 0: все штрихи на рёбрах куба, ни одного по диагонали грани',()=>{const {V,F}=mesh(cube(),true),S=creaseStrokes(V,F,OPT);
  assert.ok(S.length>0);
  for(const s of S){assert.strictEqual(s.k,s.pts.length>2?'pen':'line');const P=s.closed?[...s.pts,s.pts[0]]:s.pts;
    for(let i=0;i<P.length;i++){assert.ok(P[i][0]>=-.01,'x ≥ 0: '+P[i]);assert.ok(onEdge(P[i]),'точка на ребре: '+P[i]);if(i)assert.ok(onEdge(mid(P[i-1],P[i])),'сторона по ребру: '+P[i-1]+' → '+P[i]);}}
  // правая половина: 4 ребра грани x = 50 целиком и 4 половинки рёбер вдоль x
  assert.ok(Math.abs(length(S)-600)<.1,'длина '+length(S));});
test('вершины раздвоены по треугольникам (как UV-стыки): результат тот же, что у сваренного',()=>{const a=mesh(cube(),true),b=mesh(cube(),false);
  assert.deepStrictEqual(creaseStrokes(b.V,b.F,OPT),creaseStrokes(a.V,a.F,OPT));});
test('две плоскости: под 5° при ang:10 штрихов излома нет, под 20° — один',()=>{
  const roof=deg=>{const T=[],h=100*Math.tan(deg*Math.PI/180);quad(T,[0,0,100],[100,0,100],[100,0,0],[0,0,0],5);quad(T,[100,0,100],[200,h,100],[200,h,0],[100,0,0],5);return mesh(T,true);};
  const crease=m=>creaseStrokes(m.V,m.F,OPT).filter(s=>s.pts.every(p=>Math.abs(p[0]-100)<.01));
  assert.strictEqual(crease(roof(5)).length,0);assert.strictEqual(crease(roof(20)).length,1);});
test('ломаная из нескольких сторон — цельный штрих (pen), «Зачеркнуть» убирает его весь; прямая — line',()=>{const T=[];
  // две плоскости под 40°, стык — дуга из четырёх звеньев
  const x=[100,104,106,104,100],h=100*Math.tan(40*Math.PI/180);for(let i=0;i<4;i++){const z0=100-25*i,z1=75-25*i;
    quad(T,[0,0,z0],[x[i],0,z0],[x[i+1],0,z1],[0,0,z1],1);quad(T,[x[i],0,z0],[x[i]+100,h,z0],[x[i+1]+100,h,z1],[x[i+1],0,z1],1);}
  const m=mesh(T,true),S=creaseStrokes(m.V,m.F,{minArea:0,tol:1}),seam=S.filter(s=>s.pts.every(p=>Math.abs(p[1])<.01&&p[0]>99));
  assert.strictEqual(seam.length,1);assert.ok(seam[0].pts.length>2);assert.strictEqual(seam[0].k,'pen');
  assert.ok(S.filter(s=>s.pts.length===2&&!s.closed).every(s=>s.k==='line'));assert.ok(S.filter(s=>s.pts.length>2).every(s=>s.k==='pen'));});
test('повторный вызов даёт то же самое',()=>{const {V,F}=mesh(cube(),true);assert.deepStrictEqual(creaseStrokes(V,F,OPT),creaseStrokes(V,F,OPT));});
test('короткие обрывки по умолчанию не выбрасываются',()=>{const T=[];quad(T,[0,0,2],[100,0,2],[100,0,0],[0,0,0],1);quad(T,[100,0,2],[200,40,2],[200,40,0],[100,0,0],1);const m=mesh(T,true);
  assert.strictEqual(creaseStrokes(m.V,m.F,{minArea:0}).filter(s=>s.pts.every(p=>Math.abs(p[0]-100)<.01)).length,1);});

test('lines.json проходит mkLoad без потерь, всё в половине x ≥ 0',()=>{const fs=require('fs'),vm=require('vm'),j=JSON.parse(fs.readFileSync(__dirname+'/../../models/horse/lines.json','utf8'));
  const c={console,Math};vm.createContext(c);['mesh','tlines','markup'].forEach(f=>vm.runInContext(fs.readFileSync(__dirname+'/../../js/'+f+'.js','utf8'),c));
  c.raw=JSON.stringify(j.mk);assert.strictEqual(j.type,'md-art');assert.strictEqual(j.ow.id,'Конь на стену.glb');assert.ok(j.mk.length>0);
  assert.strictEqual(vm.runInContext('mkLoad(raw).length',c),j.mk.length);assert.ok(j.mk.every(s=>s.pts.every(p=>p[0]>=-.01)));});

test('кривых, которые Виталий велел удалить (removed.json), в lines.json нет',()=>{const mk=require('../../models/horse/lines.json').mk,rem=require('../../models/horse/removed.json'),have=new Set(mk.map(s=>JSON.stringify(s.pts)));
  assert.ok(rem.length>0);for(const r of rem)assert.ok(!have.has(JSON.stringify(r.pts)),r.n);});
