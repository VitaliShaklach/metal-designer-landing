// модели мастерской (#200): node --test workshop-m3k8w/tools/figlist.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const c={console,Math,Buffer};vm.createContext(c);vm.runInContext(['mesh','models-poly','figures'].map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n;\n'),c);
const run=s=>vm.runInContext(s,c),J=x=>JSON.parse(JSON.stringify(x));
test('figModel: все овчарки — shepherd, «Конь на стену» — horse, неизвестный id — shepherd',()=>{
  const ids=J(run('Object.keys(FIGURES)')).filter(id=>id!=='horse_orig'&&!/^horsep\d+$/.test(id));assert.deepStrictEqual(ids.sort(),['shepherd7_orig','shepherd7p1']);
  ids.forEach(id=>assert.strictEqual(run(`figModel('${id}')`),'shepherd',id));
  assert.strictEqual(run("figModel('horse_orig')"),'horse');assert.strictEqual(run("figModel('zzz')"),'shepherd');});
test('horse_orig: модель из файла, имя файла — прежнее (ключ разметки в браузере Виталия)',()=>{
  assert.deepStrictEqual(J(run('FIGURES.horse_orig')),{name:'Конь на стену',model:'horse',file:{url:'models/horse/horse.glb',name:'Конь на стену.glb',lines:'models/horse/lines.json',removed:'models/horse/removed.json'}});});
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
  HP.forEach(id=>assert.strictEqual(L.find(o=>o.value===id).textContent,'Конь — плиты '+id.slice(6)));});
// #211 состав списка: только конь (оригинал и все круги из HP) и Овчарка 7 (оригинал, плиты из S7P); ни одной ссылки на отсутствующее
test('состав FIGURES: horse_orig, все horsepN из HP, shepherd7_orig, shepherd7pN из S7P — и больше ничего',()=>{
  const HP=J(run('HP')),S7=J(run('S7P'));assert.ok(HP.length>=9&&S7.length>=1);
  const want=['horse_orig',...HP.map(n=>'horsep'+n),'shepherd7_orig',...S7.map(n=>'shepherd7p'+n)].sort();
  assert.deepStrictEqual(J(run('Object.keys(FIGURES)')).sort(),want);
  want.forEach(id=>assert.ok(['horse','shepherd'].includes(run(`figModel('${id}')`)),id));});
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
