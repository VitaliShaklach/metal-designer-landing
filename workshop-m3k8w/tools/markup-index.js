/* ---------- index.json каталога разметок (#213): node workshop-m3k8w/tools/markup-index.js <horse|shepherd> ----------
   Пересобирает markup/<dir>/index.json по содержимому каталога: массив {n, base, name, file, at}, по n. Берутся файлы «<имя>.<N>.json»; base — по таблице префиксов.
   note: строка note из самого файла, если есть (#217: «Конь на стену.22 (из плит 9)»); у файлов без неё поля нет.
   at: у файла, уже бывшего в index.json, прежний; иначе время изменения файла (мс). Файлы без «.N» («Конь на стену (10).json») и с неизвестным именем в список не идут. */
'use strict';
const fs=require('fs'),path=require('path');
const PREFIX={'Конь на стену':'horse_orig','Овчарка 7 — оригинал':'shepherd7_orig'};
const ROOT=path.join(__dirname,'..','markup');
function buildIndex(folder){let old=[];try{old=JSON.parse(fs.readFileSync(path.join(folder,'index.json'),'utf8'));}catch(e){old=[];}
  const was=new Map((Array.isArray(old)?old:[]).filter(e=>e&&typeof e.file==='string').map(e=>[e.file,e]));
  const out=[];for(const f of fs.existsSync(folder)?fs.readdirSync(folder):[]){const m=/^(.*)\.(\d+)\.json$/.exec(f);if(!m||!PREFIX[m[1]])continue;
    const p=was.get(f);let note='';try{const j=JSON.parse(fs.readFileSync(path.join(folder,f),'utf8'));if(j&&typeof j.note==='string')note=j.note.trim();}catch(e){note='';}
    out.push({n:+m[2],base:PREFIX[m[1]],name:m[1],file:f,at:p&&Number.isInteger(p.at)?p.at:Math.round(fs.statSync(path.join(folder,f)).mtimeMs),...(note?{note}:{})});}
  return out.sort((a,b)=>a.n-b.n||(a.file<b.file?-1:1));}
function writeIndex(folder){const L=buildIndex(folder);fs.writeFileSync(path.join(folder,'index.json'),JSON.stringify(L,null,1)+'\n');return L;}
module.exports={buildIndex,writeIndex,PREFIX,ROOT};
if(require.main===module){const d=process.argv[2];if(!['horse','shepherd'].includes(d)){console.error('markup-index: node workshop-m3k8w/tools/markup-index.js <horse|shepherd>');process.exit(1);}
  const L=writeIndex(path.join(ROOT,d));console.log(`markup/${d}/index.json: ${L.length} шт.`+(L.length?`, n ${L[0].n}…${L[L.length-1].n}`:''));}
