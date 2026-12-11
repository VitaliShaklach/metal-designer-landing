// #239 ручной узел: проверка на клике (nodeTap), кого можно добавить (nodeCandidates), чтение из браузера (nodeLoad). node --test workshop-m3k8w/tools/bend-node.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.join(__dirname,'../..'),P=path.join(ROOT,'horse-r4t9p/js');   // конь 37 — фигура страницы коня, движок — зеркало мастерской
const c={console,TextDecoder,Math,Map,Set};vm.createContext(c);
vm.runInContext(['mesh','edit','models-poly','figures','plates-horse','prod','slots','sheets','bend','bendnode'].map(f=>fs.readFileSync(path.join(P,f+'.js'),'utf8')).join('\n;\n'),c);
const run=s=>vm.runInContext(s,c),get=s=>JSON.parse(run(`JSON.stringify(${s})`));
run(`HE=modelPoly('horse');HR=buildParts(polyBase(HE.V,HE.P,HE.S),1.5,1.5);pairNumbers(HR,HE.V);ids=a=>a.map(n=>HR.parts.find(p=>p.no===n).id);nos=a=>a.map(pi=>HR.parts[pi].no).sort((x,y)=>x-y);
  SH={sheet:[1250,2500],bends:4};BO={t:2,gap:.5,useT:true};EYE=ids([34,36,49,50,51,65]);
  tapAll=(nos0,busy)=>{let node=[];const out=[];for(const pi of ids(nos0)){const r=nodeTap(HR,HE.V,node,pi,busy||new Map(),SH,BO);out.push(r);if(r.ok)node=r.node;}return {node,out};};`);

test('потолок и порог предупреждения: 8 и 5 деталей',()=>{
  assert.strictEqual(run('NODE_MAX'),8);assert.strictEqual(run('NODE_WARN'),5);
});

test('глаз коня 37 (34, 36, 49, 50, 51, 65) собирается кликами — каждый клик принят, в узле 6 деталей',()=>{
  run(`E1=tapAll([34,36,50,49,51,65])`);
  assert.deepStrictEqual(get('E1.out.map(r=>r.ok)'),[true,true,true,true,true,true],get('E1.out.map(r=>r.why||"")').join(' | '));
  assert.deepStrictEqual(get('nos(E1.node)'),[34,36,49,50,51,65]);
});

test('деталь без общей стороны с выбранными — не добавляется, причина словами с номером',()=>{
  const r=get('nodeTap(HR,HE.V,ids([34]),ids([65])[0],new Map(),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/нет общей стороны/);assert.match(r.why,/65/);
});

test('проверка развёртки на клике: стык, который не гнётся, — отказ с причиной из bendGroupCheck',()=>{
  const r=get('nodeTap(HR,HE.V,ids([36]),ids([50])[0],new Map(),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/грань у сгиба уже 20 мм/);
});

test('девятая деталь — «в узле не больше 8 деталей»',()=>{
  const r=get('nodeTap(HR,HE.V,[0,1,2,3,4,5,6,7],8,new Map(),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/в узле не больше 8 деталей/);
});

test('деталь, которая уже в другом узле, — «деталь 36 уже в узле 2»',()=>{
  const r=get('nodeTap(HR,HE.V,ids([34]),ids([36])[0],new Map([[ids([36])[0],2]]),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/деталь 36 уже в узле 2/);
});

test('повторный клик снимает деталь; снять ту, без которой узел распадётся, — нельзя',()=>{
  run(`C3=tapAll([36,34,49])`);   // 34 — посредине: у 36 и 49 общей стороны нет
  assert.deepStrictEqual(get('C3.out.map(r=>r.ok)'),[true,true,true],get('C3.out.map(r=>r.why||"")').join(' | '));
  const r=get('nodeTap(HR,HE.V,C3.node,ids([34])[0],new Map(),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/распад/);
  const r2=get('nodeTap(HR,HE.V,C3.node,ids([49])[0],new Map(),SH,BO)');
  assert.strictEqual(r2.ok,true);
  assert.deepStrictEqual(get(`nos(${JSON.stringify(r2.node)})`),[34,36]);
  const r3=get('nodeTap(HR,HE.V,ids([34]),ids([34])[0],new Map(),SH,BO)');
  assert.deepStrictEqual(r3,{ok:true,node:[]});
});

test('nodeCandidates — только соседи узла по общей стороне, не занятые, и каждый проходит nodeTap',()=>{
  run(`N2=tapAll([34,36,50]).node;BUSY=new Map([[ids([51])[0],1]]);CAND=[...nodeCandidates(HR,HE.V,N2,BUSY,SH,BO)]`);   // глаз на полпути: дальше 49 — принят (тест выше)
  const cand=get('CAND');
  assert.ok(cand.length>0);
  assert.ok(!cand.includes(run('ids([51])[0]')),'занятая 51 не в кандидатах');
  assert.ok(get('CAND.every(pi=>!N2.includes(pi)&&N2.some(q=>nodeAdj(HR).get(pi).has(q)))'));
  assert.ok(get('CAND.every(pi=>nodeTap(HR,HE.V,N2,pi,BUSY,SH,BO).ok)'));
  assert.ok(get('nos(CAND)').includes(49),'49: '+get('nos(CAND)'));
});

test('старый формат групп (#236, массив массивов) читается как узлы без зеркала; мусор отброшен',()=>{
  const L=get('nodeLoad([[1,2],[3,4,5],[7],[1,"x"],"y"],176)');
  assert.deepStrictEqual(L,[{parts:[1,2],mirror:false,twin:null,why:''},{parts:[3,4,5],mirror:false,twin:null,why:''}]);
  const L2=get('nodeLoad([{parts:[9,10],mirror:false,twin:null,why:""}],176)');
  assert.deepStrictEqual(L2,[{parts:[9,10],mirror:false,twin:null,why:''}]);
  assert.deepStrictEqual(get('nodeLoad("мусор",176)'),[]);
  assert.deepStrictEqual(get('nodeLoad(null,176)'),[]);
});

test('другое разбиение — узлы с чужими номерами не применяются, расчёт не падает',()=>{
  assert.deepStrictEqual(get('nodeLoad([[0,500]],176)'),[]);   // детали 500 в этом разбиении нет
  run(`PB=bendPlanBlanks(HR,HE.V,Object.assign({groups:nodeGroups(nodeLoad([[0,500],[ids([34])[0],ids([65])[0]]],176))},SH),BO)`);
  assert.deepStrictEqual(get('PB.groups.map(g=>g.ok)'),[false]);
  assert.ok(get('PB.BL.length')>0);
});

test('группа #236 больше 8 деталей не теряется — у старых групп потолка не было',()=>{
  assert.deepStrictEqual(get('nodeLoad([[1,2,3,4,5,6,7,8,9]],176).map(x=>x.parts.length)'),[9]);
});

test('own — в причине уже назван номер детали (всплывашка не повторяет «Деталь N:»)',()=>{
  assert.strictEqual(get('nodeTap(HR,HE.V,ids([34]),ids([65])[0],new Map(),SH,BO).own'),true);
  assert.strictEqual(get('nodeTap(HR,HE.V,[0,1,2,3,4,5,6,7],8,new Map(),SH,BO).own||false'),false);
});

test('nodeGroups — что отдать в bendPlanBlanks: детали каждого узла',()=>{
  assert.deepStrictEqual(get('nodeGroups([{parts:[1,2],mirror:false,twin:null,why:""},{parts:[5,6,7],mirror:false,twin:null,why:""}])'),[[1,2],[5,6,7]]);
});
