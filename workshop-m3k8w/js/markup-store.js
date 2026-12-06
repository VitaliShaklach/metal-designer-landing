/* ---------- Разметки файлами (#213, спека docs/superpowers/specs/2026-12-02-workshop-design.md §3–4) ----------
   Версии фигуры живут в файлах markup/<horse|shepherd>/<имя>.<N>.json; страница читает их при старте (index.json + каждый файл) в память, «Сохранить» отправляет новый файл
   серверу tests/serve.py (POST /api/save). MSTO — обёртка памяти с теми же ключами, что были у localStorage (shepherd-ver-<base>, shepherd-ver-<base>-<n>): versions.js не меняется.
   Нет каталога, index.json пуст или сервера нет (опубликованный сайт) — страница работает: версия остаётся в памяти до перезагрузки, файл скачивается. */
const MEM=new Map(),MKPLATES={},MKNOTE=new Map();   // MKNOTE: verKey → пометка версии из index.json (#217)
let MK_LOCAL=false;
const MSTO={pending:null,get:k=>MEM.has(k)?MEM.get(k):null,
  set(k,v){MEM.set(k,String(v));const m=/^shepherd-ver-(.+)-(\d+)$/.exec(k);if(m&&!MK_LOCAL)MSTO.pending=markupPersist(m[1],+m[2],JSON.parse(v));},
  local(f){MK_LOCAL=true;try{return f();}finally{MK_LOCAL=false;}}};   // local: версия только в памяти, без записи на сервер (файл из «Открыть модель» не плодит копий в markup/)
const markupNote=(base,n)=>{const t=MKNOTE.get(verKey(base,n));return t?' ('+t+')':'';};
const markupLabel=(base,n)=>'Разметка '+n+markupNote(base,n);
const markupDirOf=base=>figModel(base);
async function markupJSON(url){const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);return r.text();}
// каталог одной папки → [{n,base,at,text}] (нет index.json, он битый или пуст — [])
async function markupRead(dir){let idx;try{idx=JSON.parse(await markupJSON('markup/'+dir+'/index.json'));}catch(e){return [];}
  if(!Array.isArray(idx))return [];
  const ok=idx.filter(e=>e&&Number.isInteger(e.n)&&e.n>0&&typeof e.file==='string'&&e.file&&!/[\/\\]|\.\./.test(e.file)&&typeof e.base==='string'&&FIGURES[e.base]);
  const got=await Promise.all(ok.map(async e=>{try{const text=await markupJSON('markup/'+dir+'/'+encodeURIComponent(e.file));JSON.parse(text);return {n:e.n,base:e.base,at:String(e.at||''),note:typeof e.note==='string'?e.note:'',text};}catch(x){return null;}}));
  return got.filter(Boolean);}
async function markupLoad(dirs){for(const dir of dirs){
    const L=await markupRead(dir);
    try{const p=JSON.parse(await markupJSON('markup/'+dir+'/plates.json'));if(p&&typeof p==='object'&&!Array.isArray(p))Object.keys(p).forEach(k=>{if(typeof p[k]==='string')MKPLATES[k]=p[k];});}catch(e){}
    const by={};L.forEach(e=>{(by[e.base]=by[e.base]||[]).push(e);});
    Object.keys(by).forEach(b=>{const have=new Map(verList(MSTO,b).map(v=>[v.n,v.at]));   // что уже есть в памяти (несохранённое остаётся), файлы перекрывают
      by[b].forEach(e=>{have.set(e.n,e.at);MEM.set(verKey(b,e.n),e.text);if(e.note)MKNOTE.set(verKey(b,e.n),e.note);else MKNOTE.delete(verKey(b,e.n));});
      MEM.set(verListKey(b),JSON.stringify([...have].sort((x,y)=>x[0]-y[0]).map(([n,at])=>({n,at}))));});}}
// отправить версию (base, n, json) серверу → {ok:true, n, file} (n мог смениться: номер занят) или {err}
async function markupPersist(base,n,json){const dir=markupDirOf(base),name=(FIGURES[base]||{}).name||base;let cur=n;
  for(let k=0;k<4;k++){let r,j=null;
    try{r=await fetch('/api/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dir,base,name,n:cur,data:json})});}catch(e){return {err:'сервер недоступен'};}
    try{j=await r.json();}catch(e){}
    if(r.status===200&&j&&typeof j.file==='string')return {ok:true,n:cur,file:j.file};
    if(r.status!==409)return {err:'сервер ответил '+r.status};
    // номер занят: перечитать каталог, версию — под следующий свободный номер
    const mine=MEM.get(verKey(base,cur));await markupLoad([dir]);const L=verList(MSTO,base),next=(L.length?L[L.length-1].n:0)+1;
    if(mine!==undefined)MEM.set(verKey(base,next),mine);
    MEM.set(verListKey(base),JSON.stringify(L.map(v=>({n:v.n,at:v.at})).concat([{n:next,at:new Date().toISOString()}])));cur=next;}
  return {err:'номер всё время занят'};}
// подпись плит: «Плиты 4. Из разметки 15» (имя разметки — из markup/<dir>/plates.json; «Конь на стену (10)» — «(10)»); записи нет — «Плиты 4»
const markupSrc=name=>{const m=/\.(\d+)$/.exec(name)||/(\(\d+\))$/.exec(name);return m?m[1]:name;};
const markupPlateText=id=>'Плиты '+plateNo(id)+(MKPLATES[id]?'. Из разметки '+markupSrc(MKPLATES[id]):'');
function markupRelabel(sel){[...sel.options].forEach(o=>{if(/^(horsep|shepherd7p)\d+$/.test(o.value))o.textContent=markupPlateText(o.value);});}
