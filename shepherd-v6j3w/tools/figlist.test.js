// модели мастерской (#200): node --test shepherd-v6j3w/tools/figlist.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const c={console,Math,Buffer};vm.createContext(c);vm.runInContext(['mesh','models-poly','figures'].map(f=>fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8')).join('\n;\n'),c);
const run=s=>vm.runInContext(s,c),J=x=>JSON.parse(JSON.stringify(x));
test('figModel: все овчарки — shepherd, «Конь на стену» — horse, неизвестный id — shepherd',()=>{
  const ids=J(run('Object.keys(FIGURES)')).filter(id=>id!=='horse_orig');assert.ok(ids.length>=10);
  ids.forEach(id=>assert.strictEqual(run(`figModel('${id}')`),'shepherd',id));
  assert.strictEqual(run("figModel('horse_orig')"),'horse');assert.strictEqual(run("figModel('zzz')"),'shepherd');});
test('horse_orig: модель из файла, имя файла — прежнее (ключ разметки в браузере Виталия)',()=>{
  assert.deepStrictEqual(J(run('FIGURES.horse_orig')),{name:'Конь на стену',model:'horse',file:{url:'../horse-h8m2q/horse.glb',name:'Конь на стену.glb',lines:'../horse-h8m2q/lines.json',removed:'../horse-h8m2q/removed.json'}});});
