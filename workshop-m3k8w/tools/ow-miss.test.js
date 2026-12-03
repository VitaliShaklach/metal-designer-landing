// #207 «Где нет линии»: куски шва текстуры, рядом с которыми нет линии разметки (план docs/superpowers/plans/2026-12-03-ws-miss-seams.md, Task 2–3): node --test workshop-m3k8w/tools/ow-miss.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const c={console,Math,Float32Array,Uint32Array,Int32Array,Uint8ClampedArray,Uint8Array,Map,Set};vm.createContext(c);['tlines','markup','ow-core','ow-miss'].forEach(f=>vm.runInContext(fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8'),c));   // mkMirror (markup), owSeamCloud (ow-core) — как на странице
const run=s=>vm.runInContext(s,c);
// облако — точки шва через 1 мм от a до b
const seam=(a,b)=>{const n=Math.round(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])),o=[];for(let i=0;i<=n;i++)for(let k=0;k<3;k++)o.push(a[k]+(b[k]-a[k])*i/n);return o;};
const cloud=(...S)=>Float32Array.from([].concat(...S));
const miss=(C,mk,sym,o)=>{c.C=C;c.MK=mk;c.SYM=sym;c.O=o;return run('owMissPieces(C,owLineGrid(MK,SYM),O)');};

test('шов 30 мм без линий → один кусок ~30 мм, номер 1, at — на шве у середины',()=>{
  const P=miss(cloud(seam([0,0,0],[30,0,0])),[],false,{len:15,gap:3});
  assert.strictEqual(P.length,1);assert.ok(P[0].len>=27&&P[0].len<=33,'длина '+P[0].len);assert.strictEqual(P[0].no,1);
  assert.ok(Math.abs(P[0].at[0]-15)<=2&&P[0].at[1]===0,'at '+P[0].at);assert.ok(P[0].pts instanceof c.Float32Array&&P[0].pts.length===31*3);});

test('короткий кусок отброшен: шов 10 мм при len 15 → пусто',()=>{
  assert.deepStrictEqual(miss(cloud(seam([0,0,0],[10,0,0])),[],false,{len:15,gap:3}).length,0);});

test('линия в 2,5 мм от шва его покрывает, в 3,5 мм — нет (gap 3)',()=>{const C=cloud(seam([0,0,0],[30,0,0]));
  assert.strictEqual(miss(C,[{k:'line',pts:[[-5,2.5,0],[35,2.5,0]]}],false,{len:15,gap:3}).length,0);
  assert.strictEqual(miss(C,[{k:'pen',pts:[[-5,3.5,0],[15,3.5,0],[35,3.5,0]]}],false,{len:15,gap:3}).length,1);});

test('зачёркивание швов не покрывает: считаются только линии и карандаш',()=>{
  assert.strictEqual(miss(cloud(seam([0,0,0],[30,0,0])),[{k:'cross',pts:[[-5,0,0],[35,0,0]]}],false,{len:15,gap:3}).length,1);});

test('зеркало линии покрывает левый шов только при симметрии',()=>{const C=cloud(seam([-40,0,0],[-40,30,0])),mk=[{k:'line',pts:[[40,-5,0],[40,35,0]]}];
  assert.strictEqual(miss(C,mk,true,{len:15,gap:3}).length,0);
  assert.strictEqual(miss(C,mk,false,{len:15,gap:3}).length,1);});

test('пустая разметка → подсвечены все длинные куски, по убыванию длины',()=>{
  const P=miss(cloud(seam([0,0,0],[20,0,0]),seam([0,50,0],[40,50,0])),[],false,{len:15,gap:3});
  assert.strictEqual(P.length,2);assert.ok(P[0].len>P[1].len);assert.ok(P[0].len>=37&&P[0].len<=43);assert.deepStrictEqual([P[0].no,P[1].no],[1,2]);});

test('два шва через 20 мм — два куска; линия покрывает половину шва — остаётся вторая',()=>{
  assert.strictEqual(miss(cloud(seam([0,0,0],[30,0,0]),seam([0,20,0],[30,20,0])),[],false,{len:15,gap:3}).length,2);
  const P=miss(cloud(seam([0,0,0],[60,0,0])),[{k:'line',pts:[[0,1,0],[30,1,0]]}],false,{len:15,gap:3});
  assert.strictEqual(P.length,1);assert.ok(P[0].len>=24&&P[0].len<=31,'осталось ~28 мм: '+P[0].len);});

test('owNearLine: точка в 2 мм от линии — да, в 5 мм — нет; пустая сетка — нет',()=>{c.MK=[{k:'line',pts:[[0,0,0],[100,0,0]]}];run('GG=owLineGrid(MK,false)');
  assert.strictEqual(run('owNearLine(GG,[50,2,0],3)'),true);assert.strictEqual(run('owNearLine(GG,[50,5,0],3)'),false);
  assert.strictEqual(run('owNearLine(owLineGrid([],false),[0,0,0],3)'),false);});

// скорость — обычной функцией (в vm Math.* в 20 раз медленнее), как в браузере
test('500 тыс. точек облака, 500 линий — быстро (≤ 1500 мс)',()=>{const M={};
  new Function('M',['tlines','markup','ow-core','ow-miss'].map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n')+';M.g=owLineGrid;M.p=owMissPieces;')(M);
  let s=3;const rnd=()=>(s=(s*16807)%2147483647)/2147483647,C=new Float32Array(1.5e6);for(let i=0;i<C.length;i+=3){const a=Math.floor(i/3/1000);C[i]=a%20*20+rnd();C[i+1]=Math.floor(a/20)*20+(i/3%1000)*.02;C[i+2]=rnd();}
  const mk=Array.from({length:500},(_,i)=>({k:'line',pts:[[i%20*20,Math.floor(i/20)*40,0],[i%20*20,Math.floor(i/20)*40+20,0]]}));
  const t0=Date.now(),P=M.p(C,M.g(mk,true),{len:10,gap:3}),dt=Date.now()-t0;assert.ok(dt<=1500,dt+' мс');assert.ok(P.length>0);});
