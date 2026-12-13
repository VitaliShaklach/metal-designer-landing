// #236 часть Б: «Гнуть вместе» (ручная группа деталей — одна заготовка) и «без сирот». node --test workshop-m3k8w/tools/bend-group.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.join(__dirname,'../..'),P=path.join(ROOT,'horse-r4t9p/js');   // конь 37 — фигура страницы коня, движок — зеркало мастерской
const c={console,TextDecoder,Math};vm.createContext(c);
vm.runInContext(['mesh','edit','models-poly','figures','../../workshop-m3k8w/js/plates-horsep37','prod','slots','sheets','bend'].map(f=>fs.readFileSync(path.join(P,f+'.js'),'utf8')).join('\n;\n'),c);
vm.runInContext('MODELS_POLY.horse=MODELS_POLY.horsep37',c);   // числа и номера деталей в тестах — плиты 37; на странице коня с 13.12 — плиты 38
const run=s=>vm.runInContext(s,c),get=s=>JSON.parse(run(`JSON.stringify(${s})`));
// номера деталей — как на странице (зеркальные пары: 34 и 34.1)
run(`HE=modelPoly('horse');HR=buildParts(polyBase(HE.V,HE.P,HE.S),1.5,1.5);pairNumbers(HR,HE.V);ids=a=>a.map(n=>HR.parts.find(p=>p.no===n).id);nos=a=>a.map(pi=>HR.parts[pi].no).sort((x,y)=>x-y);
  SH={sheet:[1250,2500]};BO={t:2,gap:.5,useT:true};EYE=ids([47,64,77,78,89,90]);   // #242: прежний «глаз» 34…65 — угол коробки, запрещён; цепочка 47-64-77-78-89-90 — 6 деталей, 5 сгибов, сосед с каждой стороны
  singles=PB=>HR.parts.length-PB.BL.reduce((s,b)=>s+b.parts.length,0);pieces=PB=>singles(PB)+PB.BL.length;`);

test('цепочка коня 37 (47, 64, 77, 78, 89, 90) гнётся одной заготовкой: 5 сгибов',()=>{
  const r=get('bendGroupCheck(HR,HE.V,EYE,SH,BO)');
  assert.strictEqual(r.ok,true,r.why);
  assert.strictEqual(r.bends,5);
});

test('ручная группа главнее предела: при «до 4» цепочка — одна заготовка на 5 сгибов, с пометкой «больше предела»',()=>{
  run(`G4=bendPlanBlanks(HR,HE.V,Object.assign({bends:4,groups:[EYE]},SH),BO)`);
  const b=get('G4.BL.filter(b=>b.grp===0).map(b=>({parts:nos(b.parts),bends:b.bends.length}))');
  assert.deepStrictEqual(b,[{parts:[47,64,77,78,89,90],bends:5}]);
  assert.deepStrictEqual(get('G4.groups'),[{ok:true,bends:5,over:true}]);
});

test('ручная группа не растёт: при «до 8» к цепочке ничего не добавляется, остальные считаются вокруг',()=>{
  run(`G8=bendPlanBlanks(HR,HE.V,Object.assign({bends:8,groups:[EYE]},SH),BO)`);
  assert.deepStrictEqual(get('G8.BL.filter(b=>b.grp===0).map(b=>nos(b.parts))'),[[47,64,77,78,89,90]]);
  assert.deepStrictEqual(get('G8.groups'),[{ok:true,bends:5,over:false}]);
  assert.ok(get('G8.BL.filter(b=>b.grp==null).every(b=>b.bends.length<=8)'));
});

test('нельзя: детали без общей стороны — так и сказано, с номерами',()=>{
  const r=get('bendGroupCheck(HR,HE.V,ids([47,90]),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/нет общей стороны/);
  assert.match(r.why,/47/);assert.match(r.why,/90/);
});

test('нельзя: единственный стык не гнётся — какой и почему (90 и 81: грань у сгиба уже 20 мм)',()=>{
  const r=get('bendGroupCheck(HR,HE.V,ids([90,81]),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/90 и 81|81 и 90/);
  assert.match(r.why,/грань у сгиба уже 20 мм/);
});

test('нельзя: одна деталь — не группа',()=>{
  const r=get('bendGroupCheck(HR,HE.V,ids([47]),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/две детали/);
});

// без сирот: шаг «без сирот» против того же расчёта без него (orphans:false) — одиночных меньше, кусков не больше. #242: тикетные числа 7/50 и 17/47 были при разрешённом угле коробки; теперь сравнение с тем же правилом
for(const n of [4,8])
  test(`без сирот, «до ${n}»: одиночных меньше, кусков не больше, чем без шага`,()=>{
    run(`S${n}=bendPlanBlanks(HR,HE.V,Object.assign({bends:${n}},SH),BO);N${n}=bendPlanBlanks(HR,HE.V,Object.assign({bends:${n},orphans:false},SH),BO)`);
    const s=run(`singles(S${n})`),p=run(`pieces(S${n})`),s0=run(`singles(N${n})`),p0=run(`pieces(N${n})`);
    console.log(`  до ${n}: одиночных ${s0} → ${s}, кусков ${p0} → ${p}`);
    assert.ok(s<s0,`одиночных ${s} из ${s0}`);
    assert.ok(p<=p0,`кусков ${p} из ${p0}`);
    assert.ok(run(`S${n}.BL.every(b=>b.bends.length<=${n})`));
  });
