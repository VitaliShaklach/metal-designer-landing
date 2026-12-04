// #204 «Близкие места»: концы ближе, крошки, ступеньки и правка одного места (план docs/superpowers/plans/2026-12-03-ws-near-spots.md, Task 1–2): node --test workshop-m3k8w/tools/ow-near.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const c={console,Math,Float32Array,Uint32Array,Map,Set,JSON};vm.createContext(c);['tlines','markup','ow-near'].forEach(f=>vm.runInContext(fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8'),c));   // mkMirror, mkMovePoint — markup.js, как на странице
const run=s=>vm.runInContext(s,c);
const spots=(mk,o)=>{c.MK=mk;c.O=o||{end:6,crumb:5,step:6};return JSON.parse(JSON.stringify(run('owNearSpots(MK,O)')));};
const L=(...pts)=>({k:'line',pts});
// разметка коня .20 (копия from-dev/art/tools/plates/src/horse-wall/horse-wall-lines-0212-20.json)
const HORSE=JSON.parse(fs.readFileSync(__dirname+'/fixtures/horse-20.json','utf8')).mk;
const near=(a,b,r)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<=r;

// ---------- Task 1: owNearSpots ----------
test('концы в 2 мм — место «end»; в 0 мм и 7 мм — нет (end 6)',()=>{
  const S=spots([L([0,0,0],[50,0,0]),L([52,0,0],[52,50,0])]);
  assert.strictEqual(S.length,1);assert.strictEqual(S[0].kind,'end');assert.ok(Math.abs(S[0].d-2)<1e-9,'d '+S[0].d);
  assert.deepStrictEqual(spots([L([0,0,0],[50,0,0]),L([50,0,0],[50,50,0])]),[]);
  assert.deepStrictEqual(spots([L([0,0,0],[50,0,0]),L([57,0,0],[57,50,0])]),[]);});

test('крошка 3 мм — место «crumb»; линия 6 мм — нет (crumb 5)',()=>{
  const S=spots([L([0,0,0],[3,0,0])]);assert.strictEqual(S.length,1);assert.strictEqual(S[0].kind,'crumb');assert.strictEqual(S[0].i,0);assert.ok(Math.abs(S[0].d-3)<1e-9);
  assert.deepStrictEqual(spots([{k:'pen',pts:[[0,0,0],[3,0,0],[6,0,0]]}]).filter(s=>s.kind==='crumb'),[]);});

test('ступенька: конец в 4 мм от середины чужой линии — «step»; в 4 мм от её конца — «end», не «step»',()=>{
  const S=spots([L([0,0,0],[100,0,0]),L([50,4,0],[50,60,0])]);
  assert.strictEqual(S.length,1);assert.strictEqual(S[0].kind,'step');assert.deepStrictEqual([S[0].i,S[0].ei,S[0].j],[1,0,0]);assert.ok(Math.abs(S[0].d-4)<1e-9);
  const E=spots([L([0,0,0],[100,0,0]),L([100,4,0],[100,60,0])]);
  assert.deepStrictEqual(E.map(s=>s.kind),['end']);});

test('замкнутая линия концов не имеет: ни «end», ни «step»',()=>{
  const ring={k:'line',closed:true,pts:[[0,0,0],[40,0,0],[40,40,0],[0,40,0]]};
  assert.deepStrictEqual(spots([ring,L([42,20,0],[90,20,0])]).map(s=>s.kind),['step'],'конец чужой линии к стороне кольца — ступенька');
  assert.deepStrictEqual(spots([ring,{k:'line',closed:true,pts:[[43,0,0],[80,0,0],[80,40,0],[43,40,0]]}]),[],'два кольца рядом — не место');});

test('пара «A↔B» и «B↔A» — одно место',()=>{
  const S=spots([L([0,0,0],[50,0,0]),L([52,0,0],[100,0,0])]);assert.strictEqual(S.length,1);});

test('зачёркивание — не линия: ни места, ни цель',()=>{
  assert.deepStrictEqual(spots([L([0,0,0],[50,0,0]),{k:'cross',pts:[[52,0,0],[52,50,0]]},{k:'cross',pts:[[0,0,0],[1,0,0]]}]),[]);});

test('порядок: сверху вниз (по y), потом по x',()=>{
  const S=spots([L([0,0,0],[2,0,0]),L([10,100,0],[12,100,0]),L([-10,100,0],[-8,100,0])]);
  assert.deepStrictEqual(S.map(s=>s.at[0]),[-9,11,1]);});

test('конь .20: место у (32, 885, 125)–(32, 885, 127) и крошка (96, 946, 175)–(96, 947, 176)',()=>{
  const S=spots(HORSE);assert.ok(S.length>0);
  assert.ok(S.some(s=>near(s.at,[32.27,884.75,126.22],2)),'место у (32, 885, 126)');
  const k=S.find(s=>s.kind==='crumb'&&near(s.at,[95.7,946.56,175.9],1.5));assert.ok(k,'крошка у (96, 946, 176)');assert.ok(Math.abs(k.d-1.98)<0.02,'длина '+k.d);});

test('скорость: 2000 линий — быстро (≤ 300 мс)',()=>{const M={};
  new Function('M',['tlines','markup','ow-near'].map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n')+';M.s=owNearSpots;')(M);
  const mk=Array.from({length:2000},(_,i)=>L([i%50*20,Math.floor(i/50)*20,0],[i%50*20+17,Math.floor(i/50)*20+(i%3),0]));
  const t0=Date.now(),S=M.s(mk,{end:6,crumb:5,step:6}),dt=Date.now()-t0;assert.ok(dt<=300,dt+' мс');assert.ok(S.length>0);});

// ---------- Task 2: owFixSpot, owMirrorSpot ----------
const fix=(mk,spot,sym,o)=>{c.MK=mk;c.SP=spot;c.SY=!!sym;c.O=o||{end:6,crumb:5,step:6};return JSON.parse(JSON.stringify(run('owFixSpot(MK,SP,SY,O)')));};
const first=(mk,kind)=>{c.MK=mk;return run(`owNearSpots(MK,{end:6,crumb:5,step:6}).find(s=>s.kind==='${kind}')`);};

test('«Свести» конец: конец короткой линии встаёт ровно на конец длинной, длинная не меняется',()=>{
  const mk=[L([0,0,0],[100,0,0]),L([102,1,0],[102,30,0])],r=fix(mk,first(mk,'end'));
  assert.deepStrictEqual(r.mk[0],mk[0]);assert.deepStrictEqual(r.mk[1].pts,[[100,0,0],[102,30,0]]);assert.strictEqual(r.mirrored,false);
  c.MK=r.mk;assert.strictEqual(run('owNearSpots(MK,{end:6,crumb:5,step:6}).length'),0);});

test('равные длины — двигается линия с бо́льшим номером',()=>{
  const mk=[L([0,0,0],[50,0,0]),L([52,0,0],[102,0,0])],r=fix(mk,first(mk,'end'));
  assert.deepStrictEqual(r.mk[0].pts,[[0,0,0],[50,0,0]]);assert.deepStrictEqual(r.mk[1].pts,[[50,0,0],[102,0,0]]);});

test('узел едет целиком: соединённые в нём концы не рвутся',()=>{
  const mk=[L([0,0,0],[100,0,0]),L([102,0,0],[110,0,0]),L([102,0,0],[102,20,0])],r=fix(mk,first(mk,'end'));
  assert.deepStrictEqual(r.mk[1].pts[0],[100,0,0]);assert.deepStrictEqual(r.mk[2].pts[0],[100,0,0]);assert.deepStrictEqual(r.mk[0],mk[0]);});

test('«Свести» ступеньку: конец встаёт на чужую линию, чужая линия не меняется (не режется)',()=>{
  const mk=[L([0,0,0],[100,0,0]),L([50,4,0],[50,60,0])],r=fix(mk,first(mk,'step'));
  assert.deepStrictEqual(r.mk[0],mk[0]);assert.deepStrictEqual(r.mk[1].pts,[[50,0,0],[50,60,0]]);});

test('«Удалить крошку»: крошки нет, концы соседей — теперь место «end»',()=>{
  const mk=[L([0,0,0],[50,0,0]),L([50,0,0],[52,0,0]),L([52,0,0],[100,0,0])];
  c.MK=mk;assert.deepStrictEqual(JSON.parse(run('JSON.stringify(owNearSpots(MK,{end:6,crumb:5,step:6}).map(s=>s.kind))')),['crumb'],'пока крошка на месте — одно место');
  const r=fix(mk,first(mk,'crumb'));assert.strictEqual(r.mk.length,2);assert.deepStrictEqual(r.mk,[mk[0],mk[2]]);
  c.MK=r.mk;const S=run('owNearSpots(MK,{end:6,crumb:5,step:6})');assert.strictEqual(S.length,1);assert.strictEqual(S[0].kind,'end');assert.ok(Math.abs(S[0].d-2)<1e-9);});

test('симметрия: зеркальное место правится тем же нажатием (mirrored)',()=>{
  const mk=[L([10,0,0],[100,0,0]),L([102,1,0],[102,30,0]),L([-10,0,0],[-100,0,0]),L([-102,1,0],[-102,30,0])],sp=first(mk,'end');
  c.MK=mk;c.SP=sp;const m=run('owMirrorSpot(MK,SP,owNearSpots(MK,{end:6,crumb:5,step:6}))');assert.ok(m&&m.kind==='end'&&Math.abs(m.at[0]+sp.at[0])<0.5);
  const r=fix(mk,sp,true);assert.strictEqual(r.mirrored,true);assert.deepStrictEqual(r.mk[1].pts[0],[100,0,0]);assert.deepStrictEqual(r.mk[3].pts[0],[-100,0,0]);
  const r2=fix(mk,sp,false);assert.strictEqual(r2.mirrored,false);assert.strictEqual(r2.mk.filter((q,k)=>JSON.stringify(q)!==JSON.stringify(mk[k])).length,1,'без симметрии — только своё');});

test('симметрия: зеркальная крошка уходит вместе с крошкой',()=>{
  const mk=[L([20,0,0],[22,0,0]),L([30,40,0],[90,40,0]),L([-20,0,0],[-22,0,0])],r=fix(mk,first(mk,'crumb'),true);
  assert.strictEqual(r.mirrored,true);assert.deepStrictEqual(r.mk,[mk[1]]);});

test('место на оси (x = 0) правится один раз: зеркала нет',()=>{
  const mk=[L([0,0,0],[0,100,0]),L([0,103,0],[0,200,0])],sp=first(mk,'end');
  c.MK=mk;c.SP=sp;assert.strictEqual(run('owMirrorSpot(MK,SP,owNearSpots(MK,{end:6,crumb:5,step:6}))'),null);
  const r=fix(mk,sp,true);assert.strictEqual(r.mirrored,false);assert.deepStrictEqual(r.mk[1].pts,[[0,100,0],[0,200,0]]);});

test('вход не меняется',()=>{
  const mk=[L([0,0,0],[100,0,0]),L([102,1,0],[102,30,0]),L([200,0,0],[202,0,0])],was=JSON.stringify(mk);
  fix(mk,first(mk,'end'));fix(mk,first(mk,'crumb'));c.MK=mk;c.SP=first(mk,'end');run('owFixSpot(MK,SP,true,{end:6,crumb:5,step:6})');assert.strictEqual(JSON.stringify(mk),was);});

test('длинные диагонали «Линии» (400 мм по трём осям) не тормозят: 50 штук ≤ 300 мс, ступенька к середине находится',()=>{const M={};
  new Function('M',['tlines','markup','ow-near'].map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n')+';M.s=owNearSpots;')(M);
  const mk=Array.from({length:50},(_,i)=>L([i*30,0,0],[i*30+400,400,400]));mk.push(L([203,200,200],[203,260,200]));
  const t0=Date.now(),S=M.s(mk,{end:6,crumb:5,step:6}),dt=Date.now()-t0;assert.ok(dt<=300,dt+' мс');
  assert.ok(S.some(s=>s.kind==='step'&&s.i===50&&s.ei===0),'ступенька у (203, 200, 200)');});
