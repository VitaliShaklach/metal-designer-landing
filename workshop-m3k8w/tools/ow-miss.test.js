// #207 «Где нет линии»: куски шва текстуры, рядом с которыми нет линии разметки (план docs/superpowers/plans/2026-12-03-ws-miss-seams.md, Task 2–3): node --test workshop-m3k8w/tools/ow-miss.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const S=new Map(),c={console,Math,Float32Array,Uint32Array,Int32Array,Uint8ClampedArray,Uint8Array,Map,Set,S,OW_SEAM:[0.65,0.80],store:(k,v)=>{if(v===undefined)return S.has(k)?S.get(k):null;S.set(k,String(v));}};vm.createContext(c);['tlines','markup','ow-core','ow-miss'].forEach(f=>vm.runInContext(fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8'),c));   // mkMirror (markup), owSeamCloud (ow-core) — как на странице; OW_SEAM — как в owork.js; store — как в ui.js, на Map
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

// Task 3: тёмные швы (у коня) — та же owSeamCloud по перевёрнутой яркости, как verify.js
test('owPxInvert: (20,30,10) → (225,225,225), альфа 255; исходная картинка не меняется',()=>{c.PX={W:1,H:1,data:new Uint8ClampedArray([20,30,10,0])};const q=run('owPxInvert(PX)');
  assert.deepStrictEqual([...q.data],[225,225,225,255]);assert.strictEqual(q.W,1);assert.strictEqual(q.H,1);assert.deepStrictEqual([...c.PX.data],[20,30,10,0]);});

test('тёмная полоса на сером: облако по owPxInvert + owMissThr(true) не пусто, светлое по исходной + owMissThr(false) — пусто',()=>{
  const d=new Uint8ClampedArray(4*4*4);for(let y=0;y<4;y++)for(let x=0;x<4;x++){const o=(y*4+x)*4,v=x===1?[20,30,10]:[150,150,150];d.set([...v,255],o);}
  c.PX={W:4,H:4,data:d};c.V=new Float32Array([0,0,0, 40,0,0, 0,40,0, 40,40,0]);c.T=new Float32Array([0,0, 1,0, 0,1, 1,1]);c.F=new Uint32Array([0,1,2, 1,3,2]);
  const dark=run('owSeamCloud(V,T,F,owPxInvert(PX),owMissThr(true))'),light=run('owSeamCloud(V,T,F,PX,owMissThr(false))');
  assert.ok(dark.length>0,'тёмные швы найдены');assert.strictEqual(light.length,0,'светлых швов нет');
  for(let i=0;i<dark.length;i+=3)assert.ok(dark[i]>=10&&dark[i]<=20,'точки — на полосе x = 1 (10…20 мм): '+dark[i]);
  assert.strictEqual(run('owMissThr(true)'),(255-60)/255);assert.strictEqual(run('owMissThr(false)'),0.80);});

test('owSeamDark: по модели (seam:"dark"), пока галочку не трогали; тронули — её значение, у каждой модели своё',()=>{S.clear();
  assert.strictEqual(run("owSeamDark({seam:'dark'})"),true);assert.strictEqual(run('owSeamDark({})'),false);
  S.set('ow-seam-dark:horse_orig','0');assert.strictEqual(run("owSeamDark({seam:'dark'},'horse_orig')"),false);assert.strictEqual(run("owSeamDark({},'shepherd7_orig')"),false,'галочка коня овчарку не трогает');
  S.set('ow-seam-dark:x.glb','1');assert.strictEqual(run("owSeamDark({},'x.glb')"),true);S.clear();});

test('конь в списке фигур — с тёмными швами',()=>{const f={console,LAZY:{},FIGURES:{}};vm.createContext(f);
  vm.runInContext(fs.readFileSync(__dirname+'/../js/figures.js','utf8').replace(/^const /gm,'var '),f);assert.strictEqual(f.FIGURES.horse_orig.seam,'dark');assert.notStrictEqual(f.FIGURES.shepherd7_orig&&f.FIGURES.shepherd7_orig.seam,'dark');});
