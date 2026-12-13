// #234 гибка на столе: порядок гибки без помех (край стола, дощечка, струбцины). node --test workshop-m3k8w/tools/bend-seq.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.join(__dirname,'../..'),P=path.join(ROOT,'horse-r4t9p/js');   // конь 37 — фигура страницы коня, движок — зеркало мастерской
const c={console,TextDecoder,Math,Date};vm.createContext(c);
vm.runInContext(['mesh','edit','models-poly','figures','../../workshop-m3k8w/js/plates-horsep37','prod','slots','sheets','bend','bendseq'].map(f=>fs.readFileSync(path.join(P,f+'.js'),'utf8')).join('\n;\n'),c);
vm.runInContext('MODELS_POLY.horse=MODELS_POLY.horsep37',c);   // числа и номера деталей в тестах — плиты 37; на странице коня с 13.12 — плиты 38
const run=s=>vm.runInContext(s,c),get=s=>JSON.parse(run(`JSON.stringify(${s})`));
run(`HE=modelPoly('horse');HR=buildParts(polyBase(HE.V,HE.P,HE.S),1.5,1.5);pairNumbers(HR,HE.V);ids=a=>a.map(n=>HR.parts.find(p=>p.no===n).id);no=pi=>HR.parts[pi].no;
  SH={sheet:[1250,2500]};BO={t:2,gap:.5,useT:true};EYE=ids([47,64,77,78,89,90]);   // #242: ручная группа — цепочка (прежний «глаз» 34…65 — угол коробки, запрещён)
  plan=o=>{const PB=bendPlanBlanks(HR,HE.V,Object.assign({},SH,o),BO);blankNumbers(PB.BL,HR);return PB;};
  G5I=ids([8,14,20,31,32,35,46]);TWP=partTwins(HR,HE.V);P6=plan({bends:6,corner:false,groups:[G5I,G5I.map(p=>TWP[p])]});   // Г5 из 7 деталей — с углом коробки (31 касается 35 и 46): после #242 не собирается, порядок гибки проверяем на ней ручной группой с зеркальной через corner:false
  G5=P6.BL.find(b=>b.parts.map(no).sort((x,y)=>x-y).join()==='8,14,20,31,32,35,46');
  jid=(a,b)=>G5.bends.find(id=>{const j=P6.P.J[id];return [no(j.p),no(j.q)].sort((x,y)=>x-y).join()===[a,b].sort((x,y)=>x-y).join();});
  CH=[[8,14],[14,20],[20,31],[31,35],[35,46],[46,32]].map(([a,b])=>jid(a,b));
  valid=(b,S)=>{const seen=new Set();return S.steps.length===b.bends.length&&S.steps.every(s=>{const cl=new Set(s.clamp),ok=!seen.has(s.id)&&s.clamp.length+s.move.length===b.parts.length&&
    b.bends.every(id=>{const j=P6.P.J[id]||PB_J[id];return !(seen.has(id)&&cl.has(j.p)&&cl.has(j.q));});seen.add(s.id);return ok;});};`);

test('Г5 коня 37 (бывшая Г4 прототипа): порядок 1…6 по цепочке упирается на шагах 5 и 6, 5 → 6 → 4 → 3 → 2 → 1 проходит без помех',()=>{
  const old=get('bendSeqEval(G5,HR,HE.V,P6.P.J,CH)');
  assert.ok(old.hit>0,'старый порядок без помех — модель стола не та');
  assert.deepStrictEqual(old.steps.map(s=>s.hit>0),[false,false,false,false,true,true]);
  const pr=get('bendSeqEval(G5,HR,HE.V,P6.P.J,[4,5,3,2,1,0].map(i=>CH[i]))');
  assert.strictEqual(pr.hit,0,'порядок прототипа задевает: '+JSON.stringify(pr.steps.map(s=>s.hit)));
});

test('Г5: поиск находит порядок без помех, каждый шаг — одна сторона плоская на столе',()=>{
  const s=get('bendSeq(G5,HR,HE.V,P6.P.J)');
  assert.strictEqual(s.ok,true);assert.strictEqual(s.hit,0);
  assert.strictEqual(s.steps.length,6);
  assert.ok(run('valid(G5,bendSeq(G5,HR,HE.V,P6.P.J))'));
  s.steps.forEach(st=>{assert.strictEqual(typeof st.engrUp,'boolean');assert.strictEqual(typeof st.up,'boolean');assert.ok(st.sg===1||st.sg===-1);});
});

test('bendSeqApply: номера линий = порядок гибки (1…n подряд), b.order — тот же; зеркальная Г5.1 — как Г5 через зеркальные стыки',()=>{
  run(`blankTwins(P6.BL,HR,P6.P.J);bendSeqApply(P6.BL,HR,HE.V,P6.P.J);blankTwins(P6.BL,HR,P6.P.J);`);
  assert.ok(run('P6.BL.every(b=>b.seq&&b.lines.map(l=>l.k).join()===b.lines.map((_,i)=>i+1).join()&&b.order.join()===b.seq.steps.map(s=>s.id).join()&&b.lines.map(l=>l.id).join()===b.order.join())'));
  assert.ok(run('G5.seq.ok'));
  const m=get('(()=>{const t=P6.BL.find(b=>b.no===G5.no+.1);return [G5.order.map(id=>P6.P.J[id].mate),t.order];})()');
  assert.deepStrictEqual(m[0],m[1]);
});

test('все заготовки коня 37 при «до 8» и ручная группа-цепочка при «до 4» (5 сгибов — больше предела): шаги правильные, вся фигура не дольше 5 с',()=>{
  for(const o of ['{bends:8}','{bends:4,groups:[EYE]}']){
    run(`PB=plan(${o});PB_J=PB.P.J;blankTwins(PB.BL,HR,PB.P.J);T0=Date.now();bendSeqApply(PB.BL,HR,HE.V,PB.P.J,{fresh:true});T1=Date.now()-T0;`);
    console.log(`  ${o}: заготовок ${run('PB.BL.length')}, без помех ${run('PB.BL.filter(b=>b.seq.ok).length')}, ${run('T1')} мс`);
    assert.ok(run('T1')<=5000,'долго: '+run('T1')+' мс');
    assert.ok(run('PB.BL.every(b=>valid(b,b.seq))'));
  }
  assert.strictEqual(run('PB.BL.find(b=>b.grp===0).seq.steps.length'),5);
});

test('быстрый (жадный) порядок — когда время на фигуру вышло: тупиков нет, шаги правильные у всех заготовок',()=>{
  run(`PB=plan({bends:8});PB_J=PB.P.J;`);
  assert.ok(run('PB.BL.every(b=>{const s=bendSeq(b,HR,HE.V,PB.P.J,{quick:true});return s&&!s.full&&valid(b,s);})'));
});
