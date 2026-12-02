// CLI резов гнутых плит (#206, план docs/superpowers/plans/2026-12-01-horse-cuts.md, Task 3): node --test workshop-m3k8w/tools/line-cuts.test.js
// Проверка и перезапуск — на подставном сборщике, без модели коня.
const test=require('node:test'),assert=require('node:assert');
const {cutRounds,cutsInput,keepPlates}=require('./line-cuts.js');

// широкий квадрат 100×100 (ширина 50) и узкий треугольник (ширина < 8) с заданным ребром A–B
const square=(x0)=>[[x0,0,0],[x0+100,0,0],[x0+100,100,0],[x0,100,0]];
const out=(...polys)=>{const V=[],P=[];polys.forEach(Q=>{P.push(Q.map(p=>V.push(p)-1));});return {V,P};};
const thin=(a,b)=>[a,b,[(a[0]+b[0])/2+1,(a[1]+b[1])/2+1,(a[2]+b[2])/2]];   // щель вдоль A–B
const C1={key:'1_5',a:[10,0,0],b:[110,100,0]},C2={key:'2_7',a:[200,0,0],b:[300,40,0]};
const plan=ban=>[C1,C2].filter(c=>!ban.has(c.key));

test('narrow piece from cut is banned and rebuilt',()=>{
  const built=[];const build=cuts=>{built.push(cuts.map(c=>c.key));
    return cuts.some(c=>c.key===C2.key)?out(square(0),thin([200.5,0,0],[300,41,0])):out(square(0),square(200));};
  const r=cutRounds(build,plan);
  assert.equal(r.rounds,2); assert.deepEqual([...r.ban],[C2.key]); assert.deepEqual(built,[['1_5','2_7'],['1_5']]);
  assert.equal(r.narrowFromCuts.length,0); assert.equal(r.narrowFromLines.length,0); assert.deepEqual(r.banned.map(b=>[b.key,b.round]),[[C2.key,1]]); });

test('narrow on the mirror side bans the cut too',()=>{
  const build=cuts=>cuts.some(c=>c.key===C2.key)?out(thin([-200,0,0],[-300,40,0])):out(square(0));
  const r=cutRounds(build,plan); assert.equal(r.rounds,2); assert.deepEqual([...r.ban],[C2.key]); });

test('stops after 3 rounds',()=>{ // каждый круг узкую даёт первый оставшийся рез
  const cs=[1,2,3,4].map(k=>({key:'k'+k,a:[100*k,0,0],b:[100*k+50,50,0]}));let n=0;
  const build=cuts=>{n++;return out(thin(cuts[0].a,cuts[0].b));};
  const r=cutRounds(build,ban=>cs.filter(c=>!ban.has(c.key)));
  assert.equal(r.rounds,3); assert.equal(n,3); assert.deepEqual([...r.ban],['k1','k2']);
  assert.equal(r.narrowFromCuts.length,1); assert.equal(r.narrowFromCuts[0].cut,'k3'); });

test('narrow from lines is reported, not banned',()=>{
  const build=()=>out(square(0),thin([500,0,0],[600,10,0]));
  const r=cutRounds(build,plan); assert.equal(r.rounds,1); assert.equal(r.ban.size,0);
  assert.equal(r.narrowFromLines.length,1); assert.ok(r.narrowFromLines[0].w<8); assert.equal(r.narrowFromLines[0].plate,1); });

test('laid: cut is an edge of output plates (ends within 3 mm)',()=>{
  const build=()=>out([[10,0,0],[110,0,0],[112,101,0]],[[10,0,0],[112,101,0],[10,100,0]]);   // C1 лёг (конец сдвинут на 2,2 мм), C2 нет
  const r=cutRounds(build,plan); assert.deepEqual(r.laid,[true,false]); });

test('no curved plates → input unchanged',()=>{
  const j={type:'md-art',v:1,ow:{src:'file',id:'Конь на стену.glb'},name:'Конь на стену',mk:[{k:'line',pts:[[0,1,2],[3,4,5]]}]};
  const j0=JSON.stringify(j),r=cutsInput(j,[]);
  assert.deepEqual(r.mk,j.mk); assert.equal(JSON.stringify(r),j0); assert.equal(JSON.stringify(j),j0); });

test('cuts go to the end of mk, input not mutated',()=>{
  const j={type:'md-art',mk:[{k:'line',pts:[[0,1,2],[3,4,5]]}]},s={k:'pen',pts:[[1,1,1],[2,2,2]]},j0=JSON.stringify(j),r=cutsInput(j,[s]);
  assert.equal(r.mk.length,2); assert.deepEqual(r.mk[1],s); assert.equal(JSON.stringify(j),j0); });

test('keepPlates: plate holding the point nearest to at',()=>{
  const V=[...square(0),...square(200)],pl={V,P:[[0,1,2,3],[4,5,6,7]]};
  assert.deepEqual([...keepPlates(pl,[{at:[250,50,5],why:'x'},{at:[-3,10,0]}])].sort(),[0,1]);
  assert.equal(keepPlates(pl,[]).size,0); });

// после выравнивания углы уходят от линий: ребро реза узнаётся по исходным точкам линий его концов (lineP выхода), если сборщик их дал
test('laid and narrow by lineP of output vertices when given',()=>{
  const sq=out([[10,0,0],[110,0,0],[110,100,0],[10,100,0]]),moved=sq.V.map(p=>[p[0]+9,p[1],p[2]+9]);
  const r=cutRounds(()=>({V:moved,P:[[0,1,2],[0,2,3]],lineP:sq.V}),plan); assert.deepEqual(r.laid,[true,false]);
  const T=thin([200,0,0],[300,40,0]),build=cuts=>cuts.some(c=>c.key===C2.key)?{V:T.map(p=>[p[0],p[1]+5,p[2]]),P:[[0,1,2]],lineP:[...T.slice(0,2),null]}:out(square(0));
  const r2=cutRounds(build,plan); assert.equal(r2.rounds,2); assert.deepEqual([...r2.ban],[C2.key]); });

// ревью: рез, который сеть порвала (не лёг ребром), а у его конца узкая деталь — виноват рез, не линии
test('narrow at the end of a cut that did not lay → cut is banned',()=>{
  const build=cuts=>cuts.some(c=>c.key===C2.key)?out(square(0),thin([200.5,0,0],[230,-20,0])):out(square(0),square(200));
  const r=cutRounds(build,plan); assert.equal(r.rounds,2); assert.deepEqual([...r.ban],[C2.key]); assert.equal(r.narrowFromLines.length,0); });
test('narrow at the end of a cut that laid → from lines',()=>{
  const build=()=>out([[200,0,0],[300,40,0],[300,100,0]],thin([200.5,0,0],[230,-20,0]));
  const r=cutRounds(build,plan); assert.equal(r.ban.size,0); assert.equal(r.narrowFromLines.length,1); });
test('CLI: explicit keep= file that does not exist → error',()=>{
  const cp=require('child_process'),os=require('os'),fs=require('fs'),path=require('path'),d=fs.mkdtempSync(path.join(os.tmpdir(),'lc-')),f=path.join(d,'h.json');
  fs.writeFileSync(f,JSON.stringify({type:'md-art',v:1,ow:{src:'file',id:'Конь на стену.glb'},mk:[]}));
  const r=cp.spawnSync(process.execPath,[path.join(__dirname,'line-cuts.js'),'9',f,'keep='+path.join(d,'nope.json')],{encoding:'utf8'});
  assert.equal(r.status,1); assert.match(r.stderr,/не резать/); });

// #213: подпись плит — сборка по входу «Конь на стену.99.json» записывает {"horsep99":"Конь на стену.99"} в plates.json (временный каталог, настоящий не трогаем)
test('recordSource: вход «Конь на стену.99.json» → {"horsep99":"Конь на стену.99"}; main зовёт его после сборки',()=>{
  const fs=require('fs'),os=require('os'),path=require('path'),{recordSource}=require('./line-cuts.js'),d=fs.mkdtempSync(path.join(os.tmpdir(),'lcsrc-'));
  recordSource('horsep99','/где/угодно/Конь на стену.99.json',d);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d,'horse','plates.json'),'utf8')),{horsep99:'Конь на стену.99'});
  const src=fs.readFileSync(path.join(__dirname,'line-cuts.js'),'utf8');assert.ok(src.indexOf("recordSource(ID,FILE)")>src.indexOf("line-plates.js'),[NS,IN"),'вызов после запуска сборщика');});
