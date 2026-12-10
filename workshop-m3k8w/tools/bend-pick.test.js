// #236 выпадашка «Гибка»: строка сравнения вариантов и «советуем». node --test workshop-m3k8w/tools/bend-pick.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.join(__dirname,'../..'),P=path.join(ROOT,'horse-r4t9p/js');   // конь 37 — фигура страницы коня, движок — зеркало мастерской
const c={console,TextDecoder,Math};vm.createContext(c);
vm.runInContext(['mesh','edit','models-poly','figures','plates-horse','prod','slots','sheets','bend'].map(f=>fs.readFileSync(path.join(P,f+'.js'),'utf8')).join('\n;\n'),c);
const run=s=>vm.runInContext(s,c),get=s=>JSON.parse(run(`JSON.stringify(${s})`));

// числа из тикета #236 (расчёт 10.12): предел → кусков варить, швов м. Здесь модель без подгонки под целые мм размеров, поэтому у «до 6» 20,64 м (на странице — 20,7)
const TICKET={0:[176,37.9],3:[63,23.3],4:[50,22.6],5:[52,20.7],6:[52,20.6],7:[54,21.5],8:[47,20.0]};
// #236 часть Б: «без сирот» — кусков меньше или столько же, сколько в тикете (сироту пристёгиваем или отдаём ей ветку соседней заготовки). Расчёт 10.12 с ним
const NOW={0:[176,37.9],3:[59,23.1],4:[49,22.3],5:[50,21.1],6:[46,20.3],7:[52,20.5],8:[43,20.6]};

test('конь 37: без шага «без сирот» строка сравнения для каждого предела — кусков и швов, как в тикете',()=>{
  run(`HE=modelPoly('horse');HR=buildParts(polyBase(HE.V,HE.P,HE.S),1.5,1.5);ROWS0=[0,3,4,5,6,7,8].map(n=>bendCompareRow(HR,HE.V,n,{sheet:[1250,2500],orphans:false},{t:2,gap:.5,useT:true}))`);
  for(const r of get('ROWS0'))assert.deepStrictEqual([r.pieces,Math.round(r.weld/100)/10],TICKET[r.n],'предел '+r.n);
});

test('конь 37: с шагом «без сирот» кусков не больше, чем в тикете, — числа расчёта 10.12',()=>{
  run(`ROWS=[0,3,4,5,6,7,8].map(n=>bendCompareRow(HR,HE.V,n,{sheet:[1250,2500]},{t:2,gap:.5,useT:true}))`);
  for(const r of get('ROWS')){assert.ok(r.pieces<=TICKET[r.n][0],'предел '+r.n);assert.deepStrictEqual([r.pieces,Math.round(r.weld/100)/10],NOW[r.n],'предел '+r.n);}
});

test('конь 37: крупные — заготовки от 5 сгибов; до 4 их нет, до 8 есть; все пределы достижимы',()=>{
  const R=get('ROWS');
  assert.deepStrictEqual(R.filter(r=>r.n<5).map(r=>r.big),[0,0,0]);
  assert.ok(R.find(r=>r.n===8).big>0);
  assert.ok(R.every(r=>r.ok));
});

test('советуем: самый маленький предел, у которого кусков не больше лучшего + 10 % (на коне без «без сирот» это 4, с ним — 6: лучший 43, 4 даёт 49 > 47,3)',()=>{
  assert.strictEqual(run('bendAdvice(ROWS0)'),4);
  assert.strictEqual(run('bendAdvice(ROWS)'),6);
});

test('советуем: ровно +10 % ещё годится, чуть больше — нет; недостижимые пределы и «без гибки» не в счёт',()=>{
  const adv=a=>run(`bendAdvice(${JSON.stringify(a)})`),r=(n,pieces,ok=true)=>({n,pieces,ok});
  assert.strictEqual(adv([r(0,10),r(3,110),r(4,105),r(8,100)]),3);
  assert.strictEqual(adv([r(0,200),r(3,111),r(4,105),r(8,100)]),4);
  assert.strictEqual(adv([r(3,60),r(4,40),r(5,20,false)]),4);
  assert.strictEqual(adv([r(0,10),r(3,10,false)]),0);
});

test('предел, которого не набирает ни одна заготовка, помечен недостижимым (куб: 6 деталей, до 8 сгибов не набрать)',()=>{
  run(`cube=parseOBJ("v 0 0 0\\nv 100 0 0\\nv 100 100 0\\nv 0 100 0\\nv 0 0 100\\nv 100 0 100\\nv 100 100 100\\nv 0 100 100\\nf 1 4 3 2\\nf 5 6 7 8\\nf 1 2 6 5\\nf 2 3 7 6\\nf 3 4 8 7\\nf 4 1 5 8");CR=buildParts(cube);C8=bendCompareRow(CR,cube.V,8,{sheet:[1250,2500]},{t:2,gap:.5,useT:true})`);
  assert.strictEqual(run('C8.ok'),false);
});

test('движок коня и мастерской — копии: bend.js и bendpick.js одинаковы',()=>{
  const f=(d,n)=>fs.readFileSync(path.join(ROOT,d,'js',n),'utf8').split('\r').join('');
  for(const n of ['bend.js','bendpick.js'])assert.ok(f('horse-r4t9p',n)===f('workshop-m3k8w',n),n);
});
