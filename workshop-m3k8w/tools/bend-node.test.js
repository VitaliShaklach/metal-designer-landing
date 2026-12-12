// #239 ручной узел: проверка на клике (nodeTap), кого можно добавить (nodeCandidates), чтение из браузера (nodeLoad). node --test workshop-m3k8w/tools/bend-node.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.join(__dirname,'../..'),P=path.join(ROOT,'horse-r4t9p/js');   // конь 37 — фигура страницы коня, движок — зеркало мастерской
const c={console,TextDecoder,Math,Map,Set};vm.createContext(c);
vm.runInContext(['mesh','edit','models-poly','figures','../../workshop-m3k8w/js/plates-horsep37','prod','slots','sheets','bend','bendnode'].map(f=>fs.readFileSync(path.join(P,f+'.js'),'utf8')).join('\n;\n'),c);
vm.runInContext('MODELS_POLY.horse=MODELS_POLY.horsep37',c);   // числа и номера деталей в тестах — плиты 37; на странице коня с 13.12 — плиты 38
const run=s=>vm.runInContext(s,c),get=s=>JSON.parse(run(`JSON.stringify(${s})`));
run(`HE=modelPoly('horse');HR=buildParts(polyBase(HE.V,HE.P,HE.S),1.5,1.5);pairNumbers(HR,HE.V);ids=a=>a.map(n=>HR.parts.find(p=>p.no===n).id);nos=a=>a.map(pi=>HR.parts[pi].no).sort((x,y)=>x-y);
  SH={sheet:[1250,2500],bends:4};BO={t:2,gap:.5,useT:true};EYE=ids([47,64,77,78,89,90]);   // #242: цепочка из 6 деталей (прежний «глаз» 34…65 — угол коробки: 50 и 51 касаются)
  tapAll=(nos0,busy)=>{let node=[];const out=[];for(const pi of ids(nos0)){const r=nodeTap(HR,HE.V,node,pi,busy||new Map(),SH,BO);out.push(r);if(r.ok)node=r.node;}return {node,out};};`);

test('потолок и порог предупреждения: 8 и 5 деталей',()=>{
  assert.strictEqual(run('NODE_MAX'),8);assert.strictEqual(run('NODE_WARN'),5);
});

test('цепочка коня 37 (47, 64, 77, 78, 89, 90) собирается кликами — каждый клик принят, в узле 6 деталей',()=>{
  run(`E1=tapAll([47,64,77,78,89,90])`);
  assert.deepStrictEqual(get('E1.out.map(r=>r.ok)'),[true,true,true,true,true,true],get('E1.out.map(r=>r.why||"")').join(' | '));
  assert.deepStrictEqual(get('nos(E1.node)'),[47,64,77,78,89,90]);
});

test('деталь без общей стороны с выбранными — не добавляется, причина словами с номером',()=>{
  const r=get('nodeTap(HR,HE.V,ids([47]),ids([90])[0],new Map(),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/нет общей стороны/);assert.match(r.why,/90/);
});

test('проверка развёртки на клике: стык, который не гнётся, — отказ с причиной из bendGroupCheck',()=>{
  const r=get('nodeTap(HR,HE.V,ids([90]),ids([81])[0],new Map(),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/грань у сгиба уже 20 мм/);
});

test('девятая деталь — «в узле не больше 8 деталей»',()=>{
  const r=get('nodeTap(HR,HE.V,[0,1,2,3,4,5,6,7],8,new Map(),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/в узле не больше 8 деталей/);
});

test('деталь, которая уже в другом узле, — «деталь 64 уже в узле 2»',()=>{
  const r=get('nodeTap(HR,HE.V,ids([47]),ids([64])[0],new Map([[ids([64])[0],2]]),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/деталь 64 уже в узле 2/);
});

test('повторный клик снимает деталь; снять ту, без которой узел распадётся, — нельзя',()=>{
  run(`C3=tapAll([47,64,77])`);   // 64 — посредине: у 47 и 77 общей стороны нет
  assert.deepStrictEqual(get('C3.out.map(r=>r.ok)'),[true,true,true],get('C3.out.map(r=>r.why||"")').join(' | '));
  const r=get('nodeTap(HR,HE.V,C3.node,ids([64])[0],new Map(),SH,BO)');
  assert.strictEqual(r.ok,false);
  assert.match(r.why,/распад/);
  const r2=get('nodeTap(HR,HE.V,C3.node,ids([77])[0],new Map(),SH,BO)');
  assert.strictEqual(r2.ok,true);
  assert.deepStrictEqual(get(`nos(${JSON.stringify(r2.node)})`),[47,64]);
  const r3=get('nodeTap(HR,HE.V,ids([47]),ids([47])[0],new Map(),SH,BO)');
  assert.deepStrictEqual(r3,{ok:true,node:[]});
});

test('nodeCandidates — только соседи узла по общей стороне, не занятые, и каждый проходит nodeTap',()=>{
  run(`N2=tapAll([64,77,78]).node;BUSY=new Map([[ids([89])[0],1]]);CAND=[...nodeCandidates(HR,HE.V,N2,BUSY,SH,BO)]`);   // цепочка на полпути: дальше 47 — принят (тест выше)
  const cand=get('CAND');
  assert.ok(cand.length>0);
  assert.ok(!cand.includes(run('ids([89])[0]')),'занятая 89 не в кандидатах');
  assert.ok(get('CAND.every(pi=>!N2.includes(pi)&&N2.some(q=>nodeAdj(HR).get(pi).has(q)))'));
  assert.ok(get('CAND.every(pi=>nodeTap(HR,HE.V,N2,pi,BUSY,SH,BO).ok)'));
  assert.ok(get('nos(CAND)').includes(47),'47: '+get('nos(CAND)'));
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
  run(`PB=bendPlanBlanks(HR,HE.V,Object.assign({groups:nodeGroups(nodeLoad([[0,500],[ids([47])[0],ids([90])[0]]],176))},SH),BO)`);
  assert.deepStrictEqual(get('PB.groups.map(g=>g.ok)'),[false]);
  assert.ok(get('PB.BL.length')>0);
});

test('группа #236 больше 8 деталей не теряется — у старых групп потолка не было',()=>{
  assert.deepStrictEqual(get('nodeLoad([[1,2,3,4,5,6,7,8,9]],176).map(x=>x.parts.length)'),[9]);
});

test('own — в причине уже назван номер детали (всплывашка не повторяет «Деталь N:»)',()=>{
  assert.strictEqual(get('nodeTap(HR,HE.V,ids([47]),ids([90])[0],new Map(),SH,BO).own'),true);
  assert.strictEqual(get('nodeTap(HR,HE.V,[0,1,2,3,4,5,6,7],8,new Map(),SH,BO).own||false'),false);
  assert.strictEqual(get('nodeTap(HR,HE.V,ids([34,36]),ids([50])[0],new Map(),SH,BO).own'),true,'#243: «детали 36 и 50 касаются…» — номер уже назван');
  assert.strictEqual(get('nodeTap(HR,HE.V,ids([90]),ids([81])[0],new Map(),SH,BO).own'),true,'«не гнётся: 90 и 81 …»');
});

test('nodeGroups — что отдать в bendPlanBlanks: детали каждого узла',()=>{
  assert.deepStrictEqual(get('nodeGroups([{parts:[1,2],mirror:false,twin:null,why:""},{parts:[5,6,7],mirror:false,twin:null,why:""}])'),[[1,2],[5,6,7]]);
});

// #240 зеркальный узел: пара связана, причины словами, основной на месте
run(`TW=partTwins(HR,HE.V);twNos=a=>a.map(pi=>HR.parts[pi].no).sort((x,y)=>x-y);`);
test('зеркало цепочки: детали другой стороны (47.1 …), столько же деталей, развёртка проходит',()=>{
  const r=get('nodeMirror(HR,HE.V,EYE,TW,new Map(),SH,BO)');
  assert.ok(!r.why,r.why);assert.strictEqual(r.parts.length,6);
  assert.deepStrictEqual(get(`twNos(${JSON.stringify(r.parts)})`),[47.1,64.1,77.1,78.1,89.1,90.1]);
  assert.ok(r.parts.every(pi=>!get('EYE').includes(pi)));
});
test('зеркало не строится: деталь на середине — причина словами',()=>{
  run(`MID=HR.parts.map((_,i)=>i).find(i=>TW[i]===i)`);
  assert.ok(get('MID')>=0,'на коне есть деталь на середине');
  const r=get('nodeMirror(HR,HE.V,[MID],TW,new Map(),SH,BO)');
  assert.ok(!r.parts);assert.match(r.why,/на середине/);assert.match(r.why,new RegExp(String(get('HR.parts[MID].no'))));
});
test('зеркало не строится: пары нет — причина словами',()=>{
  const r=get('nodeMirror(HR,HE.V,EYE,TW.map((t,i)=>i===EYE[0]?-1:t),new Map(),SH,BO)');
  assert.ok(!r.parts);assert.match(r.why,/нет зеркальной пары/);
});
test('зеркало не строится: зеркальная деталь занята другим узлом — «уже в узле 2»',()=>{
  const r=get('nodeMirror(HR,HE.V,EYE,TW,new Map([[TW[EYE[1]],2]]),SH,BO)');
  assert.ok(!r.parts);assert.match(r.why,/уже в узле 2/);
});
test('зеркало не строится: зеркальные детали не соединены или не складываются — причина',()=>{
  const r=get('nodeMirror(HR,HE.V,EYE,TW.map((t,i)=>i===EYE[0]?TW[EYE[5]]:t),new Map(),SH,BO)');
  assert.ok(!r.parts);assert.ok(r.why.length>5);
});
test('зеркало не строится: зеркальная деталь уже в самом узле — причина',()=>{
  const r=get('nodeMirror(HR,HE.V,[EYE[0],TW[EYE[0]]],TW,new Map(),SH,BO)');
  assert.ok(!r.parts);assert.ok(r.why);
});
test('nodeRelink: зеркало следует за основным; снятая галка — зеркала нет; основной на месте при отказе',()=>{
  run(`LST=[{parts:EYE.slice(),mirror:true,twin:null,why:''}];nodeRelink(HR,HE.V,LST,SH,BO)`);
  assert.deepStrictEqual(get('twNos(LST[0].twin)'),[47.1,64.1,77.1,78.1,89.1,90.1]);
  run(`LST[0].parts=ids([47,64]);nodeRelink(HR,HE.V,LST,SH,BO)`);
  assert.deepStrictEqual(get('twNos(LST[0].twin)'),[47.1,64.1]);
  run(`LST[0].mirror=false;nodeRelink(HR,HE.V,LST,SH,BO)`);
  assert.strictEqual(get('LST[0].twin'),null);assert.strictEqual(get('LST[0].why'),'');
  run(`LST[0].mirror=true;LST[0].parts=[MID,...ids([47])];nodeRelink(HR,HE.V,LST,SH,BO)`);
  assert.strictEqual(get('LST[0].twin'),null);assert.ok(get('LST[0].why').length>3);assert.strictEqual(get('LST[0].parts.length'),2);
});
test('nodeRelink: основные узлы главнее зеркал — зеркало чужого узла не отбирает деталь у основного',()=>{
  run(`LS2=[{parts:ids([47,64]),mirror:true,twin:null,why:''},{parts:ids([47.1,64.1]),mirror:true,twin:null,why:''}];nodeRelink(HR,HE.V,LS2,SH,BO)`);
  assert.strictEqual(get('LS2[0].twin'),null);assert.match(get('LS2[0].why'),/уже в узле 2/);
  assert.strictEqual(get('LS2[1].twin'),null);
});
test('nodeGroups: основные по порядку, потом зеркальные у узлов с включённой галкой',()=>{
  assert.deepStrictEqual(get('nodeGroups([{parts:[1,2],mirror:true,twin:[11,12],why:""},{parts:[5,6],mirror:false,twin:null,why:""},{parts:[7,8],mirror:true,twin:null,why:"нет"}])'),[[1,2],[5,6],[7,8],[11,12]]);
});
test('nodeLoad хранит галку «Зеркально» нового формата; старый формат — без зеркала',()=>{
  assert.strictEqual(get('nodeLoad([{parts:[9,10],mirror:true,twin:[1,2],why:""}],176)[0].mirror'),true);
  assert.strictEqual(get('nodeLoad([{parts:[9,10],mirror:true,twin:[1,2],why:""}],176)[0].twin'),null);
});
test('«Без гибки» не нужна: расчёт с узлом и зеркалом даёт две группы',()=>{
  run(`LS3=[{parts:EYE.slice(),mirror:true,twin:null,why:''}];nodeRelink(HR,HE.V,LS3,SH,BO);PB3=bendPlanBlanks(HR,HE.V,Object.assign({groups:nodeGroups(LS3)},SH),BO)`);
  assert.deepStrictEqual(get('PB3.groups.map(g=>g.ok)'),[true,true]);
});
test('#241 «Без гибки» (bends:0) с узлом: узел — одна заготовка, остальное по одной детали',()=>{
  run(`LS4=[{parts:EYE.slice(),mirror:false,twin:null,why:''}];PB4=bendPlanBlanks(HR,HE.V,{sheet:[1250,2500],bends:0,groups:nodeGroups(LS4)},BO)`);
  assert.strictEqual(get('PB4.BL.length'),1);assert.deepStrictEqual(get('nos(PB4.BL[0].parts)'),[47,64,77,78,89,90]);
  assert.strictEqual(get('PB4.groups[0].ok'),true);
});
test('#241 таблица: строка «Без гибки» считает узлы на месте, остальные детали по одной',()=>{
  const free=get('bendCompareRow(HR,HE.V,0,{sheet:[1250,2500]},BO)'),withN=get('bendCompareRow(HR,HE.V,0,{sheet:[1250,2500],groups:nodeGroups(LS4)},BO)');
  assert.strictEqual(free.pieces,HRN=get('HR.parts.length'));assert.strictEqual(withN.pieces,HRN-5);assert.ok(withN.weld<free.weld);assert.strictEqual(withN.ok,true);
});
test('#241 bendNodesSave/Load: узлы с галкой «Зеркально» в файл и обратно; старый файл без узлов и старый формат групп читаются',()=>{
  assert.deepStrictEqual(get('nodeFile([{parts:[3,4],mirror:true,twin:[8,9],why:"x"}])'),[{parts:[3,4],mirror:true}]);
  assert.deepStrictEqual(get('nodeLoad(nodeFile([{parts:[3,4],mirror:true,twin:[8,9],why:"x"}]),176).map(x=>[x.parts,x.mirror,x.twin])'),[[[3,4],true,null]]);
  assert.deepStrictEqual(get('nodeLoad(undefined,176)'),[]);assert.deepStrictEqual(get('nodeLoad([[3,4]],176).map(x=>x.mirror)'),[false]);
});

// #242/#243 угол коробки: два гнутых соседа детали касаются друг друга — запрещено; линии, которые только сходятся в вершине, и цепочки — гнутся
test('#242 цепочка 64, 77, 78, 89, 90 и пара 28 + 28.1 принимаются — на клике и в bendGroupCheck',()=>{
  run(`CH5=tapAll([64,77,78,89,90])`);
  assert.deepStrictEqual(get('CH5.out.map(r=>r.ok)'),[true,true,true,true,true],get('CH5.out.map(r=>r.why||"")').join(' | '));
  const r=get('bendGroupCheck(HR,HE.V,ids([64,77,78,89,90]),Object.assign({},SH),BO)');
  assert.deepStrictEqual(r,{ok:true,bends:4,over:false});
  run(`PR=tapAll([28,28.1])`);
  assert.deepStrictEqual(get('PR.out.map(r=>r.ok)'),[true,true],get('PR.out.map(r=>r.why||"")').join(' | '));
});
test('#243 линии, которые только сходятся в вершине, гнутся: 12 + 13 + 12.1 (13 на середине), 30 + 18 + 28, 29 + 18 + 17',()=>{
  run(`TOP=ids([12,13,12.1]);jk=(PJ,a,b)=>PJ.find(j=>(j.p===a&&j.q===b)||(j.p===b&&j.q===a));TJ=bendPlan(HR,HE.V,{sheet:[1250,2500],bends:4,groups:[TOP]},BO).J`);
  assert.strictEqual(get('TW[TOP[1]]===TOP[1]&&TW[TOP[0]]===TOP[2]'),true,'13 на середине, 12 и 12.1 — пара');
  assert.ok(get('(()=>{const x=jk(TJ,TOP[0],TOP[1]),y=jk(TJ,TOP[2],TOP[1]);return [x.A,x.B].some(v=>v===y.A||v===y.B)})()'),'линии 13–12 и 13–12.1 сходятся в вершине');
  assert.deepStrictEqual(get('bendGroupCheck(HR,HE.V,TOP,SH,BO)'),{ok:true,bends:2,over:false});
  run(`TT=tapAll([12,13,12.1])`);assert.deepStrictEqual(get('TT.out.map(r=>r.ok)'),[true,true,true],get('TT.out.map(r=>r.why||"")').join(' | '));
  for(const g of [[30,18,28],[29,18,17]])assert.strictEqual(get(`bendGroupCheck(HR,HE.V,ids(${JSON.stringify(g)}),SH,BO).ok`),true,g.join(', '));
});
test('#243 угол коробки — два гнутых соседа детали касаются друг друга: прежний «глаз» (34, 36, 49, 50, 51, 65) — отказ «детали 50 и 51 касаются друг друга»; corner:false принимает',()=>{
  const r=get('bendGroupCheck(HR,HE.V,ids([34,36,49,50,51,65]),SH,BO)');
  assert.strictEqual(r.ok,false);assert.match(r.why,/детали 50 и 51 касаются друг друга — после гибки встанут кромка к кромке/);
  assert.doesNotMatch(r.why,/вершине|с одной стороны/);
  assert.strictEqual(get('bendGroupCheck(HR,HE.V,ids([34,36,49,50,51,65]),Object.assign({corner:false},SH),BO).ok'),true);
  run(`OLD=tapAll([34,36,50,49,51,65])`);   // на клике: отказ с той же причиной, узел остаётся без отказанной детали
  assert.ok(get('OLD.out.some(r=>!r.ok&&/касаются друг друга/.test(r.why))'),get('OLD.out.map(r=>r.why||"ok")').join(' | '));
});
test('#243 автосборка: внутри заготовки нет негнутой стороны — детали куска, которые касаются, гнутся между собой (угол коробки и змейка вокруг вершины)',()=>{
  run(`ADJ=nodeAdj(HR)`);
  for(const n of [2,3,4,8]){
    run(`AP=bendPlanBlanks(HR,HE.V,{sheet:[1250,2500],bends:${n}},BO)`);
    const bad=get(`(()=>{const J=AP.P.J,out=[];AP.BL.forEach(b=>{const bs=new Set(b.bends.map(i=>bendKey(J[i].p,J[i].q)));b.parts.forEach(a=>b.parts.forEach(q=>{if(q>a&&ADJ.get(a).has(q)&&!bs.has(bendKey(a,q)))out.push([nos(b.parts),nos([a,q])]);}));});return out})()`);
    assert.deepStrictEqual(bad,[],'до '+(n+1)+' деталей: негнутая сторона в '+JSON.stringify(bad));
  }
});
test('#243 змейка вокруг вершины 54, 64, 66, 67, 77 (до #243 — автосборка «до 5»): конец касается начала — отказ «детали 67 и 77 касаются друг друга»',()=>{
  const r=get('bendGroupCheck(HR,HE.V,ids([54,64,66,67,77]),SH,BO)');
  assert.strictEqual(r.ok,false);assert.match(r.why,/детали 67 и 77 касаются друг друга/);
  assert.strictEqual(get('bendGroupCheck(HR,HE.V,ids([54,64,66,67,77]),Object.assign({corner:false},SH),BO).ok'),true);
});
test('#243 автосборка зеркальна: у каждой заготовки есть зеркальная (или она сама симметрична) — пределы до 2…5 и до 9',()=>{
  for(const n of [1,2,3,4,8]){
    run(`AP=bendPlanBlanks(HR,HE.V,{sheet:[1250,2500],bends:${n}},BO)`);
    const bad=get(`(()=>{const key=a=>a.slice().sort((x,y)=>x-y).join(','),pr=b=>b.parts.filter(p=>TW[p]>=0),S=new Set(AP.BL.map(b=>key(pr(b))));return AP.BL.filter(b=>pr(b).length&&!S.has(key(pr(b).map(p=>TW[p])))).map(b=>nos(b.parts))})()`);   // детали без пары не считаются, остальные — те же на другой стороне
    assert.deepStrictEqual(bad,[],'до '+(n+1)+' деталей: нет зеркальной у '+JSON.stringify(bad));
  }
});
test('#243 старый узел из файла с углом коробки не пропадает молча: узел отказан с причиной, детали идут по одной',()=>{
  run(`OL=[{parts:ids([34,36,49,50,51,65]),mirror:false,twin:null,why:''}];OP=bendPlanBlanks(HR,HE.V,Object.assign({groups:nodeGroups(OL)},SH),BO)`);
  assert.strictEqual(get('OP.groups[0].ok'),false);assert.match(get('OP.groups[0].why'),/касаются друг друга/);
  assert.ok(get('OP.BL.every(b=>b.grp==null)'),'узел не должен остаться заготовкой');
  assert.ok(get('OP.BL.every(b=>!ids([34,36,49,50,51,65]).every(p=>b.parts.includes(p)))'));
});
