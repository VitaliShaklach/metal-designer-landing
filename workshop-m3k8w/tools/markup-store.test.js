// разметки файлами (#213): node --test workshop-m3k8w/tools/markup-store.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),os=require('os'),path=require('path');
const JS=__dirname+'/../js/',J=x=>JSON.parse(JSON.stringify(x));
const mk=o=>{const c={console,Math,Buffer,JSON,Date,Promise,encodeURIComponent,Object,Array,Map,String,Number,Error,setTimeout,...o};vm.createContext(c);
  vm.runInContext(['mesh','models-poly','figures','versions','markup-store'].map(f=>fs.readFileSync(JS+f+'.js','utf8')).join('\n;\n'),c);return c;};
const run=(c,s)=>vm.runInContext(s,c);
const resp=(status,body)=>({ok:status>=200&&status<300,status,text:async()=>typeof body==='string'?body:JSON.stringify(body),json:async()=>body});
// подставной сервер: файлы по url, POST /api/save по сценарию
const net=(files,post)=>{const calls=[];const f=async(url,o)=>{calls.push({url,o});if(o&&o.method==='POST')return post(JSON.parse(o.body),calls);
  const k=decodeURIComponent(url);if(k in files)return resp(200,files[k]);return resp(404,'');};f.calls=calls;return f;};
const idx=n=>Array.from({length:n},(_,i)=>({n:i+1,base:'horse_orig',name:'Конь на стену',file:'Конь на стену.'+(i+1)+'.json',at:1000+i}));
const horseFiles=n=>{const f={'markup/horse/index.json':JSON.stringify(idx(n))};idx(n).forEach(e=>{f['markup/horse/'+e.file]=JSON.stringify({type:'md-art',mk:[{k:'line',n:e.n}]});});return f;};

test('markupLoad читает index.json и файлы, verList(MSTO,"horse_orig") отдаёт номера по порядку (1..21)',async()=>{
  const c=mk({fetch:net(horseFiles(21))});await run(c,"markupLoad(['horse','shepherd'])");
  assert.deepStrictEqual(J(run(c,"verList(MSTO,'horse_orig').map(v=>v.n)")),Array.from({length:21},(_,i)=>i+1));
  assert.deepStrictEqual(J(run(c,"verGet(MSTO,verKey('horse_orig',15))")),{type:'md-art',mk:[{k:'line',n:15}]});
  assert.strictEqual(run(c,"markupLabel('horse_orig',15)"),'Разметка 15');});

test('нет index.json → пусто, не бросает; пустой и битый index тоже; сеть упала — тоже',async()=>{
  for(const files of [{},{'markup/horse/index.json':'[]'},{'markup/horse/index.json':'мусор'},{'markup/horse/index.json':'{"a":1}'}]){
    const c=mk({fetch:net(files)});await run(c,"markupLoad(['horse','shepherd'])");assert.deepStrictEqual(J(run(c,"verList(MSTO,'horse_orig')")),[]);}
  const c=mk({fetch:async()=>{throw new Error('offline');}});await run(c,"markupLoad(['horse'])");assert.deepStrictEqual(J(run(c,"verList(MSTO,'horse_orig')")),[]);});

test('файл из index, которого нет, и записи с «..», «/», чужой фигурой пропускаются',async()=>{
  const f=horseFiles(2);f['markup/horse/index.json']=JSON.stringify([...idx(2),{n:5,base:'horse_orig',file:'нет.json'},{n:6,base:'horse_orig',file:'../x.json'},{n:7,base:'zzz',file:'a.json'}]);
  const fx=net(f),c=mk({fetch:fx});await run(c,"markupLoad(['horse'])");assert.deepStrictEqual(J(run(c,"verList(MSTO,'horse_orig').map(v=>v.n)")),[1,2]);
  assert.ok(!fx.calls.some(x=>/\.\./.test(x.url)));});

test('verPut(MSTO,"horse_orig",json) даёт n = максимальный+1 и зовёт markupPersist с dir "horse", name "Конь на стену", тем же n',async()=>{
  const c=mk({fetch:net(horseFiles(21))});await run(c,"markupLoad(['horse'])");const seen=[];
  c.markupPersist=async(b,n,j)=>{seen.push([b,n,j]);return {ok:true,n,file:'x'};};
  assert.deepStrictEqual(J(run(c,"verPut(MSTO,'horse_orig',{a:1})")),{n:22});assert.deepStrictEqual(seen,[['horse_orig',22,{a:1}]]);
  assert.deepStrictEqual([run(c,"markupDirOf('horse_orig')"),run(c,"FIGURES.horse_orig.name")],['horse','Конь на стену']);});

test('markupPersist: POST /api/save с dir, base, name, n, data; 200 → {ok,n,file}',async()=>{
  let body;const c=mk({fetch:net(horseFiles(3),b=>{body=b;return resp(200,{file:'markup/horse/Конь на стену.4.json',n:4});})});await run(c,"markupLoad(['horse'])");
  const r=J(await run(c,"markupPersist('horse_orig',4,{a:1})"));assert.deepStrictEqual(r,{ok:true,n:4,file:'markup/horse/Конь на стену.4.json'});
  assert.deepStrictEqual(body,{dir:'horse',base:'horse_orig',name:'Конь на стену',n:4,data:{a:1}});});

test('409 от сервера → markupLoad перечитывает каталог, повтор с новым n, чужой файл не затёрт',async()=>{
  const files=horseFiles(3);let first=true;const posted=[];
  const f=net(files,b=>{posted.push(b.n);if(first){first=false;files['markup/horse/index.json']=JSON.stringify(idx(4));files['markup/horse/Конь на стену.4.json']='{"other":1}';return resp(409,{err:'exists'});}
    return resp(200,{file:'markup/horse/Конь на стену.'+b.n+'.json',n:b.n});});
  const c=mk({fetch:f});await run(c,"markupLoad(['horse'])");assert.strictEqual(J(run(c,"verPut(MSTO,'horse_orig',{mine:1})")).n,4);
  assert.deepStrictEqual(J(await run(c,"MSTO.pending")),{ok:true,n:5,file:'markup/horse/Конь на стену.5.json'});assert.deepStrictEqual(posted,[4,5]);
  assert.deepStrictEqual(J(run(c,"verList(MSTO,'horse_orig').map(v=>v.n)")),[1,2,3,4,5]);
  assert.deepStrictEqual(J(run(c,"verGet(MSTO,verKey('horse_orig',5))")),{mine:1});assert.deepStrictEqual(J(run(c,"verGet(MSTO,verKey('horse_orig',4))")),{other:1});});

test('сервер недоступен (fetch бросает) или 404 → {err}, версия остаётся в памяти',async()=>{
  for(const f of [async(u,o)=>{if(o&&o.method)throw new Error('offline');return resp(404,'');},async()=>resp(404,'')]){
    const c=mk({fetch:f});await run(c,"markupLoad(['horse'])");assert.deepStrictEqual(J(run(c,"verPut(MSTO,'horse_orig',{mine:1})")),{n:1});
    const p=J(await run(c,"MSTO.pending"));assert.ok(p.err&&!p.ok);assert.deepStrictEqual(J(run(c,"verGet(MSTO,verKey('horse_orig',1))")),{mine:1});
    assert.deepStrictEqual(J(run(c,"verList(MSTO,'horse_orig').map(v=>v.n)")),[1]);}});

test('MSTO.local: версия только в памяти, на сервер не идёт',()=>{
  const f=net({},()=>resp(200,{file:'x'})),c=mk({fetch:f});run(c,"MSTO.local(()=>verPut(MSTO,'horse_orig',{a:1}))");assert.strictEqual(f.calls.length,0);assert.strictEqual(run(c,"MSTO.pending"),null);});

test('ui.js: «Сохранить» — без скачивания, если сервер записал; иначе скачивание и «файл только скачан»; старт после markupLoad; VSTO нет',()=>{
  const ui=fs.readFileSync(JS+'ui.js','utf8');assert.match(ui,/if\(!wrote\)saveBlob\(file/);assert.match(ui,/файл только скачан/);
  assert.match(ui,/markupLoad\(\['horse','shepherd'\]\)\.catch\(\(\)=>\{\}\)\.then\(/);assert.doesNotMatch(ui,/VSTO/);assert.match(fs.readFileSync(JS+'owork.js','utf8'),/MSTO\.local\(/);});

test('подпись плит: horsep4 с plates.json {"horsep4":"Конь на стену.15"} → «Плиты 4. Из разметки 15», без записи → «Плиты 4»; «(10)» → «Из разметки (10)»',async()=>{
  const c=mk({fetch:net({'markup/horse/plates.json':JSON.stringify({horsep4:'Конь на стену.15',horsep1:'Конь на стену (10)'}),'markup/shepherd/plates.json':JSON.stringify({shepherd7p1:'Овчарка 7 — оригинал.14'})})});
  assert.strictEqual(run(c,"markupPlateText('horsep4')"),'Плиты 4');await run(c,"markupLoad(['horse','shepherd'])");
  assert.deepStrictEqual(J(run(c,"['horsep4','horsep5','horsep1','shepherd7p1'].map(markupPlateText)")),['Плиты 4. Из разметки 15','Плиты 5','Плиты 1. Из разметки (10)','Плиты 1. Из разметки 14']);
  const opts=['horsep4','horsep5','horse_orig'].map(v=>({value:v,textContent:'x'}));run(c,"markupRelabel")({options:opts});
  assert.deepStrictEqual(opts.map(o=>o.textContent),['Плиты 4. Из разметки 15','Плиты 5','x']);});

test('markup-index.js даёт index.json, совпадающий с каталогом (число файлов, порядок по n, base); «(10)» и чужие файлы не входят',()=>{
  const {buildIndex,writeIndex}=require('./markup-index.js'),d=fs.mkdtempSync(path.join(os.tmpdir(),'mkidx-'));
  ['Конь на стену.10.json','Конь на стену.2.json','Конь на стену.1.json','Конь на стену (10).json','Овчарка 7 — оригинал.14.json','plates.json','x.3.json'].forEach(f=>fs.writeFileSync(path.join(d,f),'{}'));
  const L=writeIndex(d);assert.deepStrictEqual(L.map(e=>e.n),[1,2,10,14]);assert.deepStrictEqual(L.map(e=>e.base),['horse_orig','horse_orig','horse_orig','shepherd7_orig']);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(d,'index.json'),'utf8')),L);assert.ok(L.every(e=>fs.existsSync(path.join(d,e.file))&&Number.isInteger(e.at)));
  fs.writeFileSync(path.join(d,'index.json'),JSON.stringify(L.map(e=>({...e,at:5}))));assert.ok(buildIndex(d).every(e=>e.at===5),'прежний at сохраняется');});

test('note from file: «X.22.json» с note «из плит 9» → у записи индекса note, в списке «Разметка 22 (из плит 9)», markupNote — « (из плит 9)»',async()=>{
  const {buildIndex}=require('./markup-index.js'),d=fs.mkdtempSync(path.join(os.tmpdir(),'mknote-'));
  fs.writeFileSync(path.join(d,'Конь на стену.21.json'),JSON.stringify({type:'md-art',mk:[]}));fs.writeFileSync(path.join(d,'Конь на стену.22.json'),JSON.stringify({type:'md-art',note:'из плит 9',mk:[]}));
  const L=buildIndex(d);assert.strictEqual(L[1].note,'из плит 9');assert.ok(!('note' in L[0]),'у .21 поля note нет');
  const c=mk({fetch:net({'markup/horse/index.json':JSON.stringify(L),'markup/horse/Конь на стену.21.json':'{"mk":[]}','markup/horse/Конь на стену.22.json':'{"note":"из плит 9","mk":[]}'})});
  await run(c,"markupLoad(['horse'])");
  assert.deepStrictEqual(J(run(c,"[markupLabel('horse_orig',21),markupLabel('horse_orig',22),markupNote('horse_orig',22)]")),['Разметка 21','Разметка 22 (из плит 9)',' (из плит 9)']);});

test('old entries without note: файлы без note → в записях поля note нет, порядок и at прежние',()=>{
  const {buildIndex}=require('./markup-index.js'),d=fs.mkdtempSync(path.join(os.tmpdir(),'mknote-'));
  ['Конь на стену.2.json','Конь на стену.1.json'].forEach(f=>fs.writeFileSync(path.join(d,f),'{"mk":[]}'));fs.writeFileSync(path.join(d,'Конь на стену.3.json'),'не json');
  fs.writeFileSync(path.join(d,'index.json'),JSON.stringify([{n:1,base:'horse_orig',name:'Конь на стену',file:'Конь на стену.1.json',at:7},{n:2,base:'horse_orig',name:'Конь на стену',file:'Конь на стену.2.json',at:9}]));
  const L=buildIndex(d);assert.deepStrictEqual(L.map(e=>[e.n,e.at]).slice(0,2),[[1,7],[2,9]]);assert.ok(L.every(e=>!('note' in e)));});

test('настоящие каталоги markup/: index.json совпадает с файлами, .1–.28 коня, .14 и .15 овчарки на месте, plates.json ссылается на существующие файлы',()=>{
  const {buildIndex}=require('./markup-index.js'),R=__dirname+'/../markup/';
  for(const d of ['horse','shepherd']){assert.deepStrictEqual(JSON.parse(fs.readFileSync(R+d+'/index.json','utf8')),buildIndex(R+d),d);
    Object.values(JSON.parse(fs.readFileSync(R+d+'/plates.json','utf8'))).forEach(n=>assert.ok(fs.existsSync(R+d+'/'+n+'.json'),d+': '+n));}
  assert.strictEqual(buildIndex(R+'horse').length,28);assert.deepStrictEqual(buildIndex(R+'shepherd').map(e=>e.n),[14,15]);});

test('markup-source.js: запись в plates.json нужной папки, остальные записи целы',()=>{
  const {setSource}=require('./markup-source.js'),d=fs.mkdtempSync(path.join(os.tmpdir(),'mksrc-'));
  setSource('horsep4','Конь на стену.15',d);setSource('horsep10','Конь на стену.3',d);setSource('shepherd7p1','Овчарка 7 — оригинал.14',d);
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(d+'/horse/plates.json','utf8')),{horsep4:'Конь на стену.15',horsep10:'Конь на стену.3'});
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(d+'/shepherd/plates.json','utf8')),{shepherd7p1:'Овчарка 7 — оригинал.14'});});
