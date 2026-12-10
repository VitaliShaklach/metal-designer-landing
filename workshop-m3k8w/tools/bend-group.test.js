// #236 часть Б: «Гнуть вместе» (ручная группа деталей — одна заготовка) и «без сирот». node --test workshop-m3k8w/tools/bend-group.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.join(__dirname,'../..'),P=path.join(ROOT,'horse-r4t9p/js');   // конь 37 — фигура страницы коня, движок — зеркало мастерской
const c={console,TextDecoder,Math};vm.createContext(c);
vm.runInContext(['mesh','edit','models-poly','figures','plates-horse','prod','slots','sheets','bend'].map(f=>fs.readFileSync(path.join(P,f+'.js'),'utf8')).join('\n;\n'),c);
const run=s=>vm.runInContext(s,c),get=s=>JSON.parse(run(`JSON.stringify(${s})`));
// номера деталей — как на странице (зеркальные пары: 34 и 34.1)
run(`HE=modelPoly('horse');HR=buildParts(polyBase(HE.V,HE.P,HE.S),1.5,1.5);pairNumbers(HR,HE.V);ids=a=>a.map(n=>HR.parts.find(p=>p.no===n).id);nos=a=>a.map(pi=>HR.parts[pi].no).sort((x,y)=>x-y);
  SH={sheet:[1250,2500]};BO={t:2,gap:.5,useT:true};EYE=ids([34,36,49,50,51,65]);
  singles=PB=>HR.parts.length-PB.BL.reduce((s,b)=>s+b.parts.length,0);pieces=PB=>singles(PB)+PB.BL.length;`);

test('глаз коня 37 (34, 36, 49, 50, 51, 65) гнётся одной заготовкой: 5 сгибов',()=>{
  const r=get('bendGroupCheck(HR,HE.V,EYE,SH,BO)');
  assert.strictEqual(r.ok,true,r.why);
  assert.strictEqual(r.bends,5);
});

test('ручная группа главнее предела: при «до 4» глаз — одна заготовка на 5 сгибов, с пометкой «больше предела»',()=>{
  run(`G4=bendPlanBlanks(HR,HE.V,Object.assign({bends:4,groups:[EYE]},SH),BO)`);
  const b=get('G4.BL.filter(b=>b.grp===0).map(b=>({parts:nos(b.parts),bends:b.bends.length}))');
  assert.deepStrictEqual(b,[{parts:[34,36,49,50,51,65],bends:5}]);
  assert.deepStrictEqual(get('G4.groups'),[{ok:true,bends:5,over:true}]);
});

test('ручная группа не растёт: при «до 8» к глазу ничего не добавляется, остальные считаются вокруг',()=>{
  run(`G8=bendPlanBlanks(HR,HE.V,Object.assign({bends:8,groups:[EYE]},SH),BO)`);
  assert.deepStrictEqual(get('G8.BL.filter(b=>b.grp===0).map(b=>nos(b.parts))'),[[34,36,49,50,51,65]]);
  assert.deepStrictEqual(get('G8.groups'),[{ok:true,bends:5,over:false}]);
  assert.ok(get('G8.BL.filter(b=>b.grp==null).every(b=>b.bends.length<=8)'));
});

test('нельзя: детали без общей стороны — так и сказано, с номерами',()=>{
  const r=get('bendGroupCheck(HR,HE.V,ids([34,65]),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/нет общей стороны/);
  assert.match(r.why,/34/);assert.match(r.why,/65/);
});

test('нельзя: единственный стык не гнётся — какой и почему (50 и 36: грань у сгиба уже 20 мм)',()=>{
  const r=get('bendGroupCheck(HR,HE.V,ids([36,50]),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/50 и 36|36 и 50/);
  assert.match(r.why,/грань у сгиба уже 20 мм/);
});

test('нельзя: одна деталь — не группа',()=>{
  const r=get('bendGroupCheck(HR,HE.V,ids([34]),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/две детали/);
});

// без сирот: числа «до» — расчёт 10.12 (тикет #236): одиночных 7 при «до 4» и 17 при «до 8», кусков 50 и 47
for(const [n,was,wasPieces] of [[4,7,50],[8,17,47]])
  test(`без сирот, «до ${n}»: одиночных меньше ${was}, кусков не больше ${wasPieces}`,()=>{
    run(`S${n}=bendPlanBlanks(HR,HE.V,Object.assign({bends:${n}},SH),BO)`);
    const s=run(`singles(S${n})`),p=run(`pieces(S${n})`);
    console.log(`  до ${n}: одиночных ${was} → ${s}, кусков ${wasPieces} → ${p}`);
    assert.ok(s<was,`одиночных ${s}`);
    assert.ok(p<=wasPieces,`кусков ${p}`);
    assert.ok(run(`S${n}.BL.every(b=>b.bends.length<=${n})`));
  });
