// модели мастерской (#200): node --test workshop-m3k8w/tools/figlist.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const c={console,Math,Buffer};vm.createContext(c);vm.runInContext(['mesh','models-poly','figures'].map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n;\n'),c);
const run=s=>vm.runInContext(s,c),J=x=>JSON.parse(JSON.stringify(x));
test('figModel: все овчарки — shepherd, «Конь на стену» — horse, неизвестный id — shepherd',()=>{
  const ids=J(run('Object.keys(FIGURES)')).filter(id=>id!=='horse_orig'&&!/^horsep\d+$/.test(id)&&!/^(shepherdplus|bonya)/.test(id));assert.deepStrictEqual(ids.sort(),['shepherd7_orig','shepherd7p1']);
  ids.forEach(id=>assert.strictEqual(run(`figModel('${id}')`),'shepherd',id));
  assert.strictEqual(run("figModel('horse_orig')"),'horse');assert.strictEqual(run("figModel('zzz')"),'shepherd');});
test('horse_orig: модель из файла, имя файла — прежнее (ключ разметки в браузере Виталия)',()=>{
  assert.deepStrictEqual(J(run('FIGURES.horse_orig')),{name:'Конь на стену',model:'horse',seam:'dark',file:{url:'models/horse/horse.glb',name:'Конь на стену.glb',lines:'models/horse/lines.json',removed:'models/horse/removed.json'}});});
// #203 Конь — плиты N: фигуры модели «Конь» (в списке — только при выбранном «Конь»), ленивый файл, без калек; пункты — сразу за «Конь на стену»
test('horsep: «Конь — плиты N» — model horse, ленивый файл plates-horsepN, высота 1000, в гипсе, без калек',()=>{
  const HP=J(run('HP'));assert.ok(HP.length>=1);
  HP.forEach(n=>{const id='horsep'+n,f=J(run(`({name:FIGURES.${id}.name,model:FIGURES.${id}.model,H:FIGURES.${id}.H,poly:FIGURES.${id}.poly,plaster:FIGURES.${id}.plaster,need:FIGURES.${id}.need,ref:FIGURES.${id}.ref,refs:FIGURES.${id}.refs})`));
    assert.deepStrictEqual(f,{name:'Конь — плиты '+n,model:'horse',H:1000,poly:true,plaster:true,need:'plates-'+id});assert.strictEqual(run(`figModel('${id}')`),'horse');
    assert.strictEqual(run(`typeof LAZY['plates-${id}'].ok`),'function');});});
test('horsep: пункты выпадашки — сразу за «Конь на стену», круги S7P — за «Овчарка 7 — оригинал»',()=>{
  const L=[],mk=(v,t)=>({value:v,textContent:t,after(o){L.splice(L.indexOf(this)+1,0,o);}});L.push(mk('shepherd7_orig',''),mk('horse_orig',''),mk('x',''));
  const sel={querySelector:q=>L.find(o=>q.includes('"'+o.value+'"'))||null},dc={console,Math,document:{getElementById:id=>id==='figSel'?sel:null,createElement:()=>mk('',''),currentScript:null}};vm.createContext(dc);
  vm.runInContext(['mesh','models-poly','figures'].map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n;\n'),dc);
  const S7=J(vm.runInContext('S7P',dc)).map(n=>'shepherd7p'+n),HP=J(vm.runInContext('HP',dc)).map(n=>'horsep'+n);
  assert.deepStrictEqual(L.map(o=>o.value),['shepherd7_orig',...S7,'horse_orig',...HP,'x']);
  HP.forEach(id=>assert.strictEqual(L.find(o=>o.value===id).textContent,'Плиты '+id.slice(6)));});   // #213: «Конь — » убрано (модель уже выбрана), подпись «Из разметки N» добавляет markup-store.js
// #211 состав списка: только конь (оригинал и все круги из HP) и Овчарка 7 (оригинал, плиты из S7P); ни одной ссылки на отсутствующее
test('состав FIGURES: horse_orig, все horsepN из HP, shepherd7_orig, shepherd7pN из S7P, «Овчарка плюс» (оригинал, круги SPP и две «Овчарка плюс 2»), пять Бонь — и больше ничего',()=>{
  const HP=J(run('HP')),S7=J(run('S7P')),SPP=J(run('SPP'));assert.ok(HP.length>=9&&S7.length>=1&&SPP.length>=1);
  const want=['horse_orig',...HP.map(n=>'horsep'+n),'shepherd7_orig',...S7.map(n=>'shepherd7p'+n),'shepherdplus_orig','shepherdplus_gray',...SPP.map(n=>'shepherdplusp'+n),'shepherdplus2_zara','shepherdplus2_sabre','bonya','bonya1','bonya2','bonya3','bonya4','bonya_sobrat'].sort();
  assert.deepStrictEqual(J(run('Object.keys(FIGURES)')).sort(),want);
  want.forEach(id=>assert.ok(['horse','shepherd','shepherdplus','bonya'].includes(run(`figModel('${id}')`)),id));});
// #232 «Овчарка плюс»: оригинал из файла модели (без линий — файла линий нет) и круги плит в размере модели, 810 мм
test('shepherdplus: оригинал — из файла модели с текстурой и без линий; плиты — H 810, ленивый файл',()=>{
  assert.deepStrictEqual(J(run('FIGURES.shepherdplus_orig')),{name:'Овчарка плюс — оригинал',model:'shepherdplus',file:{url:'models/shepherdplus/shepherd-plus.glb',name:'Овчарка плюс.glb',tex:true,fallback:'shepherdplusp1'}});
  J(run('SPP')).forEach(n=>{const id='shepherdplusp'+n,f=J(run(`({name:FIGURES.${id}.name,model:FIGURES.${id}.model,H:FIGURES.${id}.H,poly:FIGURES.${id}.poly,plaster:FIGURES.${id}.plaster,need:FIGURES.${id}.need})`));
    assert.deepStrictEqual(f,{name:'Овчарка плюс — плиты '+n,model:'shepherdplus',H:810,poly:true,plaster:true,need:'plates-'+id});assert.strictEqual(run(`figModel('${id}')`),'shepherdplus');});});
test('shepherdplus: «оригинал (без цвета)» — тот же файл модели, гранями и без текстуры',()=>{
  assert.deepStrictEqual(J(run('FIGURES.shepherdplus_gray')),{name:'Овчарка плюс — оригинал (без цвета)',model:'shepherdplus',file:{url:'models/shepherdplus/shepherd-plus.glb',name:'Овчарка плюс.glb',facets:true,fallback:'shepherdplusp1'}});
  const h=fs.readFileSync(__dirname+'/../index.html','utf8');
  assert.match(h,/<option value="shepherdplus_orig">[^<]*<\/option><option value="shepherdplus_gray">Овчарка плюс — оригинал \(без цвета\)<\/option>/);});
// #248 «Овчарка плюс 2»: модель под фото, два хвоста; без цвета; запасной фигуры нет — fallback открыл бы плиты старой модели
test('shepherdplus2: две модели «Овчарка плюс 2» — из своих файлов, гранями, без запасной фигуры; файлы цельные; пункты — в списке «Овчарки плюс»',()=>{
  const h=fs.readFileSync(__dirname+'/../index.html','utf8');
  [['shepherdplus2_zara','Овчарка плюс 2 — хвост вытянут','zara'],['shepherdplus2_sabre','Овчарка плюс 2 — хвост саблей','sabre']].forEach(([id,name,f])=>{
    const url='models/shepherdplus/shepherd-plus-2-'+f+'.glb';
    assert.deepStrictEqual(J(run(`FIGURES.${id}||null`)),{name,model:'shepherdplus',file:{url,name:name+'.glb',facets:true}});assert.strictEqual(run(`figModel('${id}')`),'shepherdplus');
    assert.ok(h.includes(`<option value="${id}">${name}</option>`),'index.html: '+id);
    const b=fs.readFileSync(__dirname+'/../'+url),m=(c.GLB=b.buffer.slice(b.byteOffset,b.byteOffset+b.length),c.TextDecoder=TextDecoder,J(run('(()=>{const m=parseGLB(GLB);return {V:m.V,F:m.F,why:m.why};})()')));
    assert.strictEqual(m.why,'none');const e=new Map();m.F.forEach(t=>t.forEach((v,i)=>{const w=t[(i+1)%3],k=v<w?v+'_'+w:w+'_'+v;e.set(k,(e.get(k)||0)+1);}));
    assert.ok([...e.values()].every(n=>n===2),id+': оболочка не цельная');assert.strictEqual(m.V.length-e.size+m.F.length,2,id+': не один замкнутый кусок');});
  assert.ok(h.indexOf('shepherdplus_gray">')<h.indexOf('shepherdplus2_zara">')&&h.indexOf('shepherdplus2_zara">')<h.indexOf('shepherdplus2_sabre">'));});
// #287 «Боня»: пять моделей из своих файлов, гранями; линий и запасной фигуры нет
test('bonya: пять фигур модели «Боня» — из своих файлов, гранями; оболочка цельная; пункты — по порядку',()=>{
  const h=fs.readFileSync(__dirname+'/../index.html','utf8'),L=[['bonya','Боня','bonya-28',2714],['bonya1','Боня 1 (меши)','bonya-1-meshi',504],['bonya2','Боня 2','bonya-29',2714],['bonya3','Боня 3 (ошейник)','bonya-30-osheynik',2952],['bonya4','Боня 4','bonya-30',2704]];
  assert.ok(h.includes('<option value="bonya">Боня</option></select></label>'),'модель «Боня» — в списке «Модель»');
  assert.ok(h.includes(L.map(([id,name])=>`<option value="${id}">${name}</option>`).join('')),'пункты «Фигуры» — подряд');
  L.forEach(([id,name,f,faces])=>{const url='models/bonya/'+f+'.glb';
    assert.deepStrictEqual(J(run(`FIGURES.${id}||null`)),{name,model:'bonya',file:{url,name:name+'.glb',facets:true}});assert.strictEqual(run(`figModel('${id}')`),'bonya');
    const b=fs.readFileSync(__dirname+'/../'+url),m=(c.GLB=b.buffer.slice(b.byteOffset,b.byteOffset+b.length),c.TextDecoder=TextDecoder,J(run('(()=>{const m=parseGLB(GLB);return {V:m.V,F:m.F,why:m.why};})()')));
    assert.strictEqual(m.why,'none');
    assert.strictEqual(m.F.length,faces,id);const e=new Map();m.F.forEach(t=>t.forEach((v,i)=>{const w=t[(i+1)%3],k=v<w?v+'_'+w:w+'_'+v;e.set(k,(e.get(k)||0)+1);}));
    assert.ok([...e.values()].every(n=>n===2),id+': оболочка не цельная');});});
test('shepherdplus: пункты выпадашки — за «Овчарка плюс — оригинал», подпись «Плиты N»',()=>{
  const L=[],mk=(v,t)=>({value:v,textContent:t,after(o){L.splice(L.indexOf(this)+1,0,o);}});L.push(mk('shepherdplus_orig',''),mk('shepherdplus_gray',''),mk('x',''));
  const sel={querySelector:q=>L.find(o=>q.includes('"'+o.value+'"'))||null},dc={console,Math,document:{getElementById:id=>id==='figSel'?sel:null,createElement:()=>mk('',''),currentScript:null}};vm.createContext(dc);
  vm.runInContext(['mesh','models-poly','figures'].map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n;\n'),dc);
  const SPP=J(vm.runInContext('SPP',dc));
  assert.deepStrictEqual(L.map(o=>o.value),['shepherdplus_orig','shepherdplus_gray',...SPP.map(n=>'shepherdplusp'+n),'x']);
  SPP.forEach(n=>assert.strictEqual(L.find(o=>o.value==='shepherdplusp'+n).textContent,'Плиты '+n));});
test('ссылки фигур: view/orig/ow/need/ref/refs указывают на существующее (фигура, LAZY-файл, файл на диске)',()=>{
  const F=J(run('FIGURES')),L=J(run('Object.keys(LAZY)')),dir=__dirname+'/../js/';
  Object.entries(F).forEach(([id,f])=>{
    if(f.view)assert.ok(F[f.view],id+': view');
    const tr=x=>assert.ok(F[x]||fs.existsSync(dir+'trace-'+x+'.js'),id+': ref/refs → '+x+' (нет ни фигуры, ни js/trace-'+x+'.js)');
    if(f.ref)tr(f.ref);(f.refs||[]).forEach(r=>{tr(r[0]);if(r[2])tr(r[2]);});
    if(f.need&&f.need!=='models'){assert.ok(L.includes(f.need),id+': LAZY '+f.need);assert.ok(fs.existsSync(dir+f.need+'.js'),id+': нет js/'+f.need+'.js');}
    if(f.photos)assert.ok(fs.existsSync(dir+'photos-'+f.photos+'.js'),id+': photos');});
  L.filter(n=>n!=='models').forEach(n=>assert.ok(fs.existsSync(dir+n+'.js'),'LAZY '+n));});
test('index.html: каждый <script src> и <option> figSel ведут на существующее; по умолчанию — Конь и horse_orig',()=>{
  const h=fs.readFileSync(__dirname+'/../index.html','utf8'),F=J(run('FIGURES')),root=__dirname+'/../';
  [...h.matchAll(/<script src="([^"?]+)/g)].forEach(m=>assert.ok(fs.existsSync(root+m[1]),'нет файла '+m[1]));
  const sel=/<select id="figSel">(.*?)<\/select>/s.exec(h)[1];[...sel.matchAll(/<option value="([^"]+)"/g)].forEach(m=>assert.ok(F[m[1]],'figSel: нет фигуры '+m[1]));
  const ms=/<select id="modelSel">(.*?)<\/select>/s.exec(h)[1];assert.match(ms,/<option value="horse" selected>/);assert.doesNotMatch(ms,/value="shepherd" selected/);
  assert.match(sel,/<option value="horse_orig" selected>/);});
test('стартовая фигура: без #f= и без запомненной — horse_orig; неизвестный id — тоже; известный из адреса / запомненный — он',()=>{
  const ui=fs.readFileSync(__dirname+'/../js/ui.js','utf8'),m=/function startFig\(.*/.exec(ui)[0];
  const sf=vm.runInContext('('+m.replace(/^function startFig/,'function')+')',c);
  assert.strictEqual(sf('',null),'horse_orig');assert.strictEqual(sf('#f=zzz','zzz'),'horse_orig');assert.strictEqual(sf('#f=shepherd5','shepherd3'),'horse_orig');
  assert.strictEqual(sf('#f=shepherd7p1',null),'shepherd7p1');assert.strictEqual(sf('','horsep4'),'horsep4');});
// #213 выпадашка по файлам markup/: подставной fetch, настоящие figures.js, versions.js, markup-store.js и verOptions из ui.js; отдаёт список <option> после старта страницы
async function figSel(fetch){const JS=__dirname+'/../js/',L=[];
  const mkO=(v,t)=>({value:v,textContent:t,dataset:{},after(o){L.splice(L.indexOf(this)+1,0,o);},remove(){L.splice(L.indexOf(this),1);}});
  ['shepherd7_orig','horse_orig'].forEach(v=>L.push(mkO(v,'')));
  const sel={get options(){return L;},querySelector:q=>L.find(o=>q.includes('"'+o.value+'"')&&!/data-ver/.test(q))||null,querySelectorAll:q=>/data-ver/.test(q)?L.filter(o=>o.dataset.ver):[]};
  const dc={console,Math,JSON,Date,Promise,Object,Array,Map,String,Number,Error,encodeURIComponent,fetch,document:{getElementById:id=>id==='figSel'?sel:null,createElement:()=>mkO('',''),currentScript:null}};
  dc.$=id=>id==='figSel'?sel:null;vm.createContext(dc);
  vm.runInContext(['mesh','models-poly','figures','versions','markup-store'].map(f=>fs.readFileSync(JS+f+'.js','utf8')).join('\n;\n'),dc);
  const vo=/function verOptions\(\)\{.*?\n(?=async function save)/s.exec(fs.readFileSync(JS+'ui.js','utf8'))[0];
  vm.runInContext("const verName=(b,n)=>n;"+vo,dc);
  await vm.runInContext("markupLoad(['horse','shepherd'])",dc);vm.runInContext("markupRelabel($('figSel'));verOptions();",dc);
  return {L,HP:J(vm.runInContext('HP',dc))};}
test('выпадашка коня: «Разметка 15» и «Плиты 4. Из разметки 15» в нужном порядке (разметки — сразу за «Конь на стену», плиты — за ними)',async()=>{
  const R=__dirname+'/../markup/',{L}=await figSel(async u=>{const f=R+decodeURIComponent(u).replace(/^markup\//,'');return fs.existsSync(f)?{ok:true,status:200,text:async()=>fs.readFileSync(f,'utf8')}:{ok:false,status:404,text:async()=>''};});
  const T=L.map(o=>o.textContent),h=T.indexOf('Разметка 1');
  assert.ok(h>=0);assert.deepStrictEqual(T.slice(h,h+28),Array.from({length:28},(_,i)=>'Разметка '+(i+1)+(i===21?' (из плит 9)':i===25?' (лобик из .18, без кончика уха)':i===26?' (узел 5, за ухом, кончик уха)':i===27?' (узел 5, за ухом, слияния)':'')));
  const i15=T.indexOf('Разметка 15'),p4=T.indexOf('Плиты 4. Из разметки 15');assert.ok(i15>0&&p4>i15,'плиты 4 — после разметки 15');
  assert.strictEqual(T[T.indexOf('Плиты 5')],'Плиты 5');assert.ok(T.includes('Плиты 1. Из разметки (10)')&&T.includes('Плиты 1. Из разметки 14'));
  const V=L.map(o=>o.value);assert.deepStrictEqual(V.slice(V.indexOf('shepherd7_orig'),V.indexOf('shepherd7_orig')+3),['shepherd7_orig','ver:shepherd7_orig:14','shepherd7p1']);
  assert.deepStrictEqual(V.slice(V.indexOf('horse_orig'),V.indexOf('horse_orig')+30),['horse_orig',...Array.from({length:28},(_,i)=>'ver:horse_orig:'+(i+1)),'horsep1']);});
// Review Focus 5: каталога markup/ нет (fetch → 404) — старт не падает, выпадашка без разметок, плиты без подписи «Из разметки»
test('нет markup/: выпадашка — оригиналы и «Плиты N» без разметок и без «Из разметки»',async()=>{
  const {L,HP}=await figSel(async()=>({ok:false,status:404,text:async()=>''})),T=L.map(o=>o.textContent);
  assert.ok(!T.some(t=>/^Разметка|Из разметки/.test(t)),T.join('|'));assert.ok(!L.some(o=>o.dataset.ver));
  assert.deepStrictEqual(T.slice(T.indexOf('Плиты 1',2)),HP.map(n=>'Плиты '+n));});
