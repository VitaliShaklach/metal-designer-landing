/* ---------- plates.json (#213): node workshop-m3k8w/tools/markup-source.js <фигура> "<имя разметки без .json>" ----------
   Пишет в markup/<dir>/plates.json запись «фигура → имя входной разметки» ({"horsep4":"Конь на стену.15"}): по ней список «Фигура» подписывает плиты.
   dir: horse — у фигур horse*, иначе shepherd. Файл ведёт эта обёртка, сборщик плит его не пишет. */
'use strict';
const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..','markup');
const dirOf=id=>/^horse/.test(id)?'horse':'shepherd';
function setSource(id,name,root=ROOT){if(!/^[a-z0-9_]+$/i.test(id||'')||typeof name!=='string'||!name)throw new Error('markup-source: нужны фигура и имя разметки');
  const dir=path.join(root,dirOf(id)),file=path.join(dir,'plates.json');let m={};
  try{m=JSON.parse(fs.readFileSync(file,'utf8'));if(!m||typeof m!=='object'||Array.isArray(m))m={};}catch(e){m={};}
  m[id]=name;const sorted=Object.fromEntries(Object.keys(m).sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(k=>[k,m[k]]));
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(file,JSON.stringify(sorted,null,1)+'\n');return file;}
module.exports={setSource,dirOf};
if(require.main===module){try{console.log('plates.json:',setSource(process.argv[2],process.argv[3]));}catch(e){console.error(e.message);process.exit(1);}}
