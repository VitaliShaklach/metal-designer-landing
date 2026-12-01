// модели мастерской (#200): node --test shepherd-v6j3w/tools/figlist.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const c={console,Math,Buffer};vm.createContext(c);vm.runInContext(['mesh','models-poly','figures'].map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n;\n'),c);
const run=s=>vm.runInContext(s,c),J=x=>JSON.parse(JSON.stringify(x));
test('figModel: все овчарки — shepherd, «Конь на стену» — horse, неизвестный id — shepherd',()=>{
  const ids=J(run('Object.keys(FIGURES)')).filter(id=>id!=='horse_orig'&&!/^horsep\d+$/.test(id));assert.ok(ids.length>=10);
  ids.forEach(id=>assert.strictEqual(run(`figModel('${id}')`),'shepherd',id));
  assert.strictEqual(run("figModel('horse_orig')"),'horse');assert.strictEqual(run("figModel('zzz')"),'shepherd');});
test('horse_orig: модель из файла, имя файла — прежнее (ключ разметки в браузере Виталия)',()=>{
  assert.deepStrictEqual(J(run('FIGURES.horse_orig')),{name:'Конь на стену',model:'horse',file:{url:'../horse-h8m2q/horse.glb',name:'Конь на стену.glb',lines:'../horse-h8m2q/lines.json',removed:'../horse-h8m2q/removed.json'}});});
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
