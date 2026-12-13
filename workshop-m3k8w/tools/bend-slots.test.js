// #243 контур реза с прорезями (#140): вырезы на концах линий не съедают заготовку. node --test workshop-m3k8w/tools/bend-slots.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const P=path.join(__dirname,'../../horse-r4t9p/js');   // конь 37 — фигура страницы коня, движок — зеркало мастерской
const c={console,TextDecoder,Math,Map,Set};vm.createContext(c);
vm.runInContext(['mesh','edit','models-poly','figures','../../workshop-m3k8w/js/plates-horsep37','prod','slots','sheets','bend','bendnode'].map(f=>fs.readFileSync(path.join(P,f+'.js'),'utf8')).join('\n;\n'),c);
vm.runInContext('MODELS_POLY.horse=MODELS_POLY.horsep37',c);   // числа и номера деталей в тестах — плиты 37; на странице коня с 13.12 — плиты 38
const run=s=>vm.runInContext(s,c),get=s=>JSON.parse(run(`JSON.stringify(${s})`));
run(`ST={slotNotch:true,slotD:3};HE=modelPoly('horse');HR=buildParts(polyBase(HE.V,HE.P,HE.S),1.5,1.5);pairNumbers(HR,HE.V);no=p=>HR.parts[p].no;sq=S=>Math.abs(area2(shapeFlat(S)));`);

test('три линии сходятся в одной точке на кромке (23–37–55–68–69 и зеркальная): контур не схлопывается в обрезок',()=>{
  run(`ids=a=>a.map(n=>HR.parts.find(p=>p.no===n).id);AP=bendPlanBlanks(HR,HE.V,{sheet:[1250,2500],bends:4,groups:[ids([23.1,37.1,55.1,68.1,69.1])]},{t:2,gap:.5,useT:true});B=AP.BL.find(b=>b.parts.some(p=>no(p)===37.1));B.no=1;S=blankSlots(B)`);   // заготовка с листа Виталия (13.12) — узлом
  assert.deepStrictEqual(get('B.parts.map(no).sort((a,b)=>a-b)'),[23.1,37.1,55.1,68.1,69.1]);
  assert.ok(get('sq(S.outline)')>0.99*get('Math.abs(area2(B.pts))'),'площадь контура '+get('sq(S.outline)')+' из '+get('Math.abs(area2(B.pts))'));
});
test('у всех заготовок коня 37 (до 2…5 деталей) контур реза теряет не больше самих вырезов на концах линий',()=>{
  for(const n of [1,2,3,4]){
    run(`AP=bendPlanBlanks(HR,HE.V,{sheet:[1250,2500],bends:${n}},{t:2,gap:.5,useT:true});AP.BL.forEach((b,i)=>b.no=i+1)`);
    const bad=get(`AP.BL.filter(b=>{const S=blankSlots(b);return Math.abs(area2(b.pts))-sq(S.outline)>15*(S.ends.edge+S.ends.relief)+1;}).map(b=>b.parts.map(no))`);   // крайняя прорезь 5 × 2 мм, отверстие Ø 3 — меньше 15 мм² на конец
    assert.deepStrictEqual(bad,[],'до '+(n+1)+' деталей');
  }
});
