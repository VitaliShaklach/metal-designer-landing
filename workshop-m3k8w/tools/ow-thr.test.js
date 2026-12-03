// #207 «Пороги»: числа кнопок разметки — значения, пределы, память в браузере (план docs/superpowers/plans/2026-12-03-ws-miss-seams.md, Task 1): node --test workshop-m3k8w/tools/ow-thr.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
// store — как в ui.js (localStorage), только на Map: пустой ключ → null
const fresh=()=>{const S=new Map(),c={console,Math,S,store:(k,v)=>{if(v===undefined)return S.has(k)?S.get(k):null;S.set(k,String(v));}};vm.createContext(c);vm.runInContext(fs.readFileSync(__dirname+'/../js/ow-thr.js','utf8'),c);return c;};
const run=(c,s)=>vm.runInContext(s,c);

test('owThrClamp: мусор → по умолчанию, вне пределов → ближайший предел',()=>{const c=fresh();
  assert.strictEqual(run(c,"owThrClamp('missLen','abc')"),15);
  assert.strictEqual(run(c,"owThrClamp('missLen',-5)"),5);
  assert.strictEqual(run(c,"owThrClamp('missLen',0)"),5);
  assert.strictEqual(run(c,"owThrClamp('missGap',1000)"),10);
  assert.strictEqual(run(c,"owThrClamp('missGap','')"),3,'пустое поле — по умолчанию, а не 0 → 1');
  assert.strictEqual(run(c,"owThrClamp('missGap','2.5')"),2.5);});

test('owThrSet пишет приведённое и возвращает его; owThrGet читает из браузера',()=>{const c=fresh();
  assert.strictEqual(run(c,"owThrSet('missLen',20)"),20);assert.strictEqual(run(c,"owThrGet('missLen')"),20);
  assert.strictEqual(c.S.get('ow-thr-missLen'),'20','ключ ow-thr-<имя>');
  assert.strictEqual(run(c,"owThrSet('missLen',1000)"),100);assert.strictEqual(run(c,"owThrGet('missLen')"),100);});

test('пустой браузер → значения по умолчанию; мусор в браузере → по умолчанию',()=>{const c=fresh();
  assert.strictEqual(run(c,"owThrGet('missGap')"),3);assert.strictEqual(run(c,"owThrGet('missLen')"),15);
  c.S.set('ow-thr-missGap','xyz');assert.strictEqual(run(c,"owThrGet('missGap')"),3);});

test('OW_THR: подписи и единицы ключей этого плана',()=>{const c=fresh(),T=run(c,'OW_THR');
  assert.deepStrictEqual({...T.missLen},{def:15,min:5,max:100,unit:'мм',label:'Кусок шва от'});
  assert.deepStrictEqual({...T.missGap},{def:3,min:1,max:10,unit:'мм',label:'Линия дальше'});});

// #193 «Изломы»: «Угол от» и «Обрывки короче» (план docs/superpowers/plans/2026-12-03-ws-creases.md, Task 2)
test('OW_THR: пороги изломов (#193) — угол 10° (3–30), обрывки 15 мм (5–100)',()=>{const c=fresh(),T=run(c,'OW_THR');
  assert.deepStrictEqual({...T.creaseAng},{def:10,min:3,max:30,unit:'°',label:'Угол от'});
  assert.deepStrictEqual({...T.creaseLen},{def:15,min:5,max:100,unit:'мм',label:'Обрывки короче'});
  assert.strictEqual(run(c,"owThrClamp('creaseAng',50)"),30);assert.strictEqual(run(c,"owThrClamp('creaseAng',1)"),3);assert.strictEqual(run(c,"owThrGet('creaseAng')"),10);assert.strictEqual(run(c,"owThrGet('creaseLen')"),15);});

// #204 «Близкие места»: «Концы ближе», «Крошка короче», «Ступенька ближе» (план docs/superpowers/plans/2026-12-03-ws-near-spots.md, Task 1)
test('OW_THR: пороги близких мест (#204) — концы 6 мм, крошка 5 мм, ступенька 6 мм (все 1–20)',()=>{const c=fresh(),T=run(c,'OW_THR');
  assert.deepStrictEqual({...T.nearEnd},{def:6,min:1,max:20,unit:'мм',label:'Концы ближе'});
  assert.deepStrictEqual({...T.crumb},{def:5,min:1,max:20,unit:'мм',label:'Крошка короче'});
  assert.deepStrictEqual({...T.step},{def:6,min:1,max:20,unit:'мм',label:'Ступенька ближе'});
  assert.strictEqual(run(c,"owThrClamp('crumb',50)"),20);assert.strictEqual(run(c,"owThrGet('nearEnd')"),6);});
