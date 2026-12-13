// #236, #247 таблица «Гибка»: строка сравнения вариантов и «советуем». node --test workshop-m3k8w/tools/bend-pick.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.join(__dirname,'../..'),P=path.join(ROOT,'horse-r4t9p/js');   // конь 37 — фигура страницы коня, движок — зеркало мастерской
const c={console,TextDecoder,Math};vm.createContext(c);
vm.runInContext(['mesh','edit','models-poly','figures','../../workshop-m3k8w/js/plates-horsep37','prod','slots','sheets','bend'].map(f=>fs.readFileSync(path.join(P,f+'.js'),'utf8')).join('\n;\n'),c);
vm.runInContext('MODELS_POLY.horse=MODELS_POLY.horsep37',c);   // числа и номера деталей в тестах — плиты 37; на странице коня с 13.12 — плиты 38
const run=s=>vm.runInContext(s,c),get=s=>JSON.parse(run(`JSON.stringify(${s})`));

// числа из тикета #236 (расчёт 10.12): предел в сгибах → кусков варить, швов м (#238: пределы 1 и 2 сгиба добавлены, 5…8 убраны — максимум «до 5 деталей» = 4 сгиба)
const TICKET={0:[177,38.3],1:[102,27.5],2:[84,24.6],3:[66,21.7],4:[62,21.9]};   // #244: стенка и боковая полоса больше не склеены в одну деталь (176 → 177) — было 176 / 104 / 80 / 67 / 66, исправление ошибки, не ослабление. #243: в куске негнутых сторон нет (змейка вокруг вершины тоже угол коробки) — было 104 / 80 / 65 / 60, теперь 104 / 80 / 67 / 66. #242: угол коробки (соседи детали касаются друг друга) запрещён, пары зеркальны — без шага «без сирот» было 104 / 77 / 63 / 50 (до 2…5 деталей), теперь 104 / 80 / 65 / 60
// #236 часть Б: «без сирот» — кусков меньше или столько же, сколько в тикете. Расчёт 10.12 с ним; #238: «до 5 деталей» — 49, «до 4» — 59
const NOW={0:[177,38.3],1:[102,27.5],2:[81,24.7],3:[65,21.9],4:[60,21.9]};   // #244: было 176 / 104 / 77 / 64 / 63 — стенка и полоса разделены, исправление ошибки, не ослабление. #243: было 104 / 77 / 63 / 53, теперь 104 / 77 / 64 / 63 — смена правила, не ослабление. #242: было 103 / 73 / 59 / 49 (до 2…5 деталей) — смена правила и зеркальность «без сирот», не ослабление
const OPTS='[0,1,2,3,4]';

test('конь 37: без шага «без сирот» строка сравнения для каждого предела — кусков и швов, как в тикете',()=>{
  run(`HE=modelPoly('horse');HR=buildParts(polyBase(HE.V,HE.P,HE.S),1.5,1.5);ROWS0=${OPTS}.map(n=>bendCompareRow(HR,HE.V,n,{sheet:[1250,2500],orphans:false},{t:2,gap:.5,useT:true}))`);
  for(const r of get('ROWS0'))assert.deepStrictEqual([r.pieces,Math.round(r.weld/100)/10],TICKET[r.n],'предел '+r.n);
});

test('конь 37: с шагом «без сирот» кусков не больше, чем в тикете, — «до 5 деталей» 60, «до 4» 65 (#244)',()=>{
  run(`ROWS=${OPTS}.map(n=>bendCompareRow(HR,HE.V,n,{sheet:[1250,2500]},{t:2,gap:.5,useT:true}))`);
  for(const r of get('ROWS')){assert.ok(r.pieces<=TICKET[r.n][0],'предел '+r.n);assert.deepStrictEqual([r.pieces,Math.round(r.weld/100)/10],NOW[r.n],'предел '+r.n);}
});

test('конь 37: крупные — заготовки в 5 деталей (4 сгиба); у «до 2…4 деталей» их нет, у «до 5» есть; все пределы достижимы',()=>{
  const R=get('ROWS');
  assert.deepStrictEqual(R.filter(r=>r.n<4).map(r=>r.big),[0,0,0,0]);
  assert.ok(R.find(r=>r.n===4).big>0);
  assert.ok(R.every(r=>r.ok));
});

test('советуем: самый маленький предел, у которого кусков не больше лучшего + 10 % (на коне после #244 — «до 4 деталей»: лучший 60, «до 4» 65 ≤ 66, «до 3» 81 — нет)',()=>{
  assert.strictEqual(run('bendAdvice(ROWS0)'),3);   // без шага «без сирот»: 62 × 1,1 = 68,2 — «до 4 деталей» (66) годится, «до 3» (84) нет
  assert.strictEqual(run('bendAdvice(ROWS)'),3);
});

test('советуем: ровно +10 % ещё годится, чуть больше — нет; недостижимые пределы и «без гибки» не в счёт',()=>{
  const adv=a=>run(`bendAdvice(${JSON.stringify(a)})`),r=(n,pieces,ok=true)=>({n,pieces,ok});
  assert.strictEqual(adv([r(0,10),r(1,110),r(2,105),r(4,100)]),1);
  assert.strictEqual(adv([r(0,200),r(1,111),r(2,105),r(4,100)]),2);
  assert.strictEqual(adv([r(1,60),r(2,40),r(3,20,false)]),2);
  assert.strictEqual(adv([r(0,10),r(1,10,false)]),0);
});

// #238: предел считается деталями (сгибов + 1); в файле и внутри — сгибы
const bpSrc=fs.readFileSync(path.join(P,'bendpick.js'),'utf8').split(/\r?\n/).filter(l=>/^const (BEND_OPTS|bendLimitLabel|bendClampN|bendCells)=/.test(l)).join('\n');
vm.runInContext(fs.readFileSync(path.join(P,'ui.js'),'utf8').split(/\r?\n/).find(l=>l.startsWith('const FMT='))+'\n'+bpSrc,c);   // fmt — из ui.js
test('предел в деталях: 2…5; старый файл без предела — до 5 (BEND.bends)',()=>{
  assert.deepStrictEqual(get('BEND_OPTS'),[0,1,2,3,4]);assert.strictEqual(run('BEND.bends'),4);
  assert.strictEqual(run('bendLimitLabel(0)'),'Без гибки');assert.strictEqual(run('bendLimitLabel(1)'),'до 2 деталей в узле');assert.strictEqual(run('bendLimitLabel(4)'),'до 5 деталей в узле');
});

// #247 строка таблицы: название — как предел, «…» до расчёта, «—» после ошибки, «советуем», недостижимый вариант
test('строка таблицы: название предела, «…», «—», числа, «советуем», «не получается»',()=>{
  const cells=s=>run(s).split('</td>').slice(0,-1).map(x=>x.replace(/<[^>]*>/g,'').trim());
  assert.deepStrictEqual(cells('bendCells(0,undefined,0,false)'),['Без гибки','…','…','…']);
  assert.deepStrictEqual(cells('bendCells(3,undefined,0,true)'),['до 4 деталей в узле','—','—','—']);
  assert.deepStrictEqual(cells('bendCells(3,{n:3,ok:true,pieces:65,big:0,weld:21900},3,false)'),['до 4 деталей в узле советуем','65','0','21,9']);
  assert.deepStrictEqual(cells('bendCells(4,{n:4,ok:true,pieces:60,big:7,weld:21900},3,false)'),['до 5 деталей в узле','60','7','21,9']);
  assert.deepStrictEqual(cells('bendCells(4,{n:4,ok:false,pieces:2,big:0,weld:0},3,false)'),['до 5 деталей в узле','для этой фигуры не получается']);
});

test('новая фигура — «до 4 деталей в узле» (3 сгиба) в мастерской и у коня',()=>{
  for(const d of ['workshop-m3k8w','horse-r4t9p'])assert.match(fs.readFileSync(path.join(ROOT,d,'js/ui.js'),'utf8'),/^const ST=\{.*\bbendN:3,/m,d);
});

test('старый файл с bendN 6 — до 5 деталей и сообщение; до 5 деталей и меньше — как есть',()=>{
  assert.deepStrictEqual(get('bendClampN(6)'),{n:4,was:6});assert.deepStrictEqual(get('bendClampN(8)'),{n:4,was:8});
  assert.deepStrictEqual(get('bendClampN(3)'),{n:3,was:null});assert.deepStrictEqual(get('bendClampN(4)'),{n:4,was:null});
});

test('предел, которого не набирает ни одна заготовка, помечен недостижимым (куб: 6 деталей, четыре сгиба на заготовку не набрать)',()=>{
  run(`cube=parseOBJ("v 0 0 0\\nv 100 0 0\\nv 100 100 0\\nv 0 100 0\\nv 0 0 100\\nv 100 0 100\\nv 100 100 100\\nv 0 100 100\\nf 1 4 3 2\\nf 5 6 7 8\\nf 1 2 6 5\\nf 2 3 7 6\\nf 3 4 8 7\\nf 4 1 5 8");CR=buildParts(cube);C4=bendCompareRow(CR,cube.V,4,{sheet:[1250,2500]},{t:2,gap:.5,useT:true})`);
  assert.strictEqual(run('C4.ok'),false);
});

test('движок коня и мастерской — копии: bend.js, bendpick.js и bendnode.js (#239) одинаковы',()=>{
  const f=(d,n)=>fs.readFileSync(path.join(ROOT,d,'js',n),'utf8').split('\r').join('');
  for(const n of ['bend.js','bendpick.js','bendnode.js'])assert.ok(f('horse-r4t9p',n)===f('workshop-m3k8w',n),n);
});
