/* ---------- #207 «Пороги»: числа для кнопок разметки мастерской — поля в разделе «Пороги», помнятся в браузере (store, ключ ow-thr-<имя>) ----------
   OW_THR — {имя: {def, min, max, unit, label}}; планы #193 и #204 дописывают сюда свои. Ерунда в поле («abc», пусто) → def, вне пределов → ближайший предел */
const OW_THR={missLen:{def:15,min:5,max:100,unit:'мм',label:'Кусок шва от'},missGap:{def:3,min:1,max:10,unit:'мм',label:'Линия дальше'},
  creaseAng:{def:10,min:3,max:30,unit:'°',label:'Угол от'},creaseLen:{def:15,min:5,max:100,unit:'мм',label:'Обрывки короче'},   // #193 «Изломы»: поля видны при включённой галочке «Изломы»
  nearEnd:{def:6,min:1,max:20,unit:'мм',label:'Концы ближе'},crumb:{def:5,min:1,max:20,unit:'мм',label:'Крошка короче'},step:{def:6,min:1,max:20,unit:'мм',label:'Ступенька ближе'}};   // #204 «Близкие места» (ow-near.js)
function owThrClamp(key,v){const t=OW_THR[key],x=typeof v==='number'?v:parseFloat(v);if(Number.isNaN(x))return t.def;return Math.min(t.max,Math.max(t.min,x));}
function owThrGet(key){const v=store('ow-thr-'+key);return owThrClamp(key,v===null||v===undefined?NaN:v);}
function owThrSet(key,v){const x=owThrClamp(key,v);store('ow-thr-'+key,String(x));return x;}
