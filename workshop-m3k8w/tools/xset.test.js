// #225 набор деталей («Прозрачность» показывает только набор): клик по плите кладёт деталь в набор, повторный — убирает, мимо фигуры — набор пуст.
// node --test workshop-m3k8w/tools/xset.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const fresh=()=>{const c={console,Math,Set};vm.createContext(c);vm.runInContext(fs.readFileSync(__dirname+'/../js/xset.js','utf8'),c);return c;};
const run=(c,s)=>vm.runInContext(s,c);

test('xsetTap: клик по плите добавляет деталь, она — выбранная',()=>{const c=fresh();
  run(c,'S=new Set();');
  assert.strictEqual(run(c,'xsetTap(S,-1,4)'),4);
  assert.strictEqual(run(c,'xsetTap(S,4,9)'),9,'последняя кликнутая — выбранная');
  assert.deepStrictEqual([...run(c,'[...S]')],[4,9],'обе в наборе: клик по другой не снимает прежнюю');});

test('xsetTap: повторный клик убирает деталь; убрали выбранную — выбрана последняя оставшаяся',()=>{const c=fresh();
  run(c,'S=new Set([2,5,7]);');
  assert.strictEqual(run(c,'xsetTap(S,7,5)'),7,'убрали не выбранную — выбранная та же');
  assert.deepStrictEqual([...run(c,'[...S]')],[2,7]);
  assert.strictEqual(run(c,'xsetTap(S,7,7)'),2,'убрали выбранную — выбрана последняя оставшаяся');
  assert.strictEqual(run(c,'xsetTap(S,2,2)'),-1,'набор пуст — ничего не выбрано');
  assert.strictEqual(run(c,'S.size'),0);});

test('xsetTap: клик мимо фигуры снимает весь набор',()=>{const c=fresh();
  run(c,'S=new Set([1,2,3]);');
  assert.strictEqual(run(c,'xsetTap(S,3,-1)'),-1);
  assert.strictEqual(run(c,'S.size'),0);});

test('xsetTap: выбранная строкой таблицы (не в наборе) — клик по ней кладёт её в набор',()=>{const c=fresh();
  run(c,'S=new Set([1]);');
  assert.strictEqual(run(c,'xsetTap(S,6,6)'),6);
  assert.deepStrictEqual([...run(c,'[...S]')],[1,6]);});

test('xsetFit: разбиение на детали то же (растянули фигуру) — набор на месте; другое (номера деталей сдвинулись) — набор пуст',()=>{const c=fresh();
  run(c,'S=new Set([0,3,8]);k=xsetFit(S,"20/300",undefined);k=xsetFit(S,"20/300",k);');
  assert.deepStrictEqual([...run(c,'[...S]')],[0,3,8]);
  run(c,'k=xsetFit(S,"20/310",k);');
  assert.strictEqual(run(c,'S.size'),0,'граней стало больше — номера деталей уже не те');
  assert.strictEqual(run(c,'k'),'20/310');});
