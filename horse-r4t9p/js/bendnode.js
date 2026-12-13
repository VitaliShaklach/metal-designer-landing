/* ---------- #239 ручной узел: детали, которые гнутся вместе одной заготовкой; собирает пользователь кликами в разделе «Гибка» ----------
   Чистые функции поверх bendGroupCheck (bend.js, #236). Узел — массив id деталей; busy — Map(id детали → номер узла с 1) для деталей других узлов.
   Узел всегда корректный: каждый клик проверяется сразу, плохой собрать нельзя. Копия этого файла — в horse-r4t9p/js и workshop-m3k8w/js. Тест: workshop-m3k8w/tools/bend-node.test.js */
const NODE_MAX=8,NODE_WARN=5;   // в ручном узле 2…8 деталей; больше NODE_WARN — предупреждение «гнуть сложнее»
const NODE_ADJ=new WeakMap();   // кэш соседей на разбиение R
// соседи по общей стороне (те же стыки, что в bendJoints): id детали → Set id соседей; одно на разбиение R
function nodeAdj(R){let A=NODE_ADJ.get(R);if(A)return A;A=new Map(R.parts.map((_,i)=>[i,new Set()]));
  R.edges.forEach(e=>{if(e.open||e.p.length!==2||e.p[0]===e.p[1])return;A.get(e.p[0]).add(e.p[1]);A.get(e.p[1]).add(e.p[0]);});NODE_ADJ.set(R,A);return A;}
// детали S связаны общими сторонами (обход в ширину внутри S)
function nodeLinked(R,S){if(S.length<2)return true;const A=nodeAdj(R),inS=new Set(S),seen=new Set([S[0]]),q=[S[0]];
  while(q.length){const p=q.pop();A.get(p).forEach(x=>{if(inS.has(x)&&!seen.has(x)){seen.add(x);q.push(x);}});}return seen.size===S.length;}
// проверка развёртки одной заготовкой: предел сгибов и «без сирот» узлу не указ — считаем без них (быстро: остальная фигура не гнётся)
const nodeCheck=(R,V,g,o,bo)=>{const r=bendGroupCheck(R,V,g,Object.assign({},o,{bends:0,orphans:false}),bo);return r||{ok:false,why:'развёртка не складывается'};};
/* клик по детали pi: нет в узле — добавить, есть — снять. → {ok:true,node} (новый массив) | {ok:false,why} — деталь не добавлена (не снята), why — простыми словами.
   Отказы: занята другим узлом, девятая, нет общей стороны с выбранными, развёртка не складывается (why из bendGroupCheck), снятие разрывает узел.
   own:true — в why уже назван номер этой детали (подпись всплывашки не повторяет «Деталь N:») */
function nodeTap(R,V,node,pi,busy,o,bo){const no=R.parts[pi].no;
  if(node.includes(pi)){const rest=node.filter(x=>x!==pi);if(!nodeLinked(R,rest))return {ok:false,own:true,why:'без детали '+no+' узел распадётся на два куска'};
    if(rest.length>1){const r=nodeCheck(R,V,rest,o,bo);if(!r.ok)return {ok:false,own:true,why:'без детали '+no+' узел не складывается: '+r.why};}
    return {ok:true,node:rest};}
  if(busy&&busy.has(pi))return {ok:false,own:true,why:'деталь '+no+' уже в узле '+busy.get(pi)};
  if(node.length>=NODE_MAX)return {ok:false,why:'в узле не больше '+NODE_MAX+' деталей'};
  if(!node.length)return {ok:true,node:[pi]};
  const A=nodeAdj(R);if(!node.some(q=>A.get(pi).has(q)))return {ok:false,own:true,why:'у детали '+no+' нет общей стороны с выбранными'};
  const g=node.concat([pi]),r=nodeCheck(R,V,g,o,bo);if(!r.ok)return {ok:false,own:new RegExp('(^|[^\\d.])'+String(no).replace('.','\\.')+'(?![\\d.])').test(r.why),why:r.why};
  return {ok:true,node:g};}
// кого можно добавить прямо сейчас: соседи узла по общей стороне, не занятые, и nodeTap их принимает. Пустой узел — любая свободная деталь
function nodeCandidates(R,V,node,busy,o,bo){const free=pi=>!(busy&&busy.has(pi))&&!node.includes(pi);
  if(!node.length)return new Set(R.parts.map((_,i)=>i).filter(free));if(node.length>=NODE_MAX)return new Set();
  const A=nodeAdj(R),near=new Set();node.forEach(q=>A.get(q).forEach(x=>{if(free(x))near.add(x);}));
  return new Set([...near].filter(pi=>nodeTap(R,V,node,pi,busy,o,bo).ok));}
/* узлы из браузера: новый формат — {parts,mirror,twin,why}, старый (#236) — массив массивов id → узлы без зеркала.
   n — сколько деталей в нынешнем разбиении: чужие номера, повторы, меньше 2 деталей, деталь в двух узлах — узел отброшен.
   Больше NODE_MAX — не отбрасываем: у групп #236 потолка не было, а следующее сохранение затёрло бы их навсегда; править такой узел можно только снимая детали */
function nodeLoad(a,n){if(!Array.isArray(a))return [];const used=new Set(),out=[];
  a.forEach(x=>{const parts=Array.isArray(x)?x:x&&Array.isArray(x.parts)?x.parts:null;if(!parts||parts.length<2)return;
    if(!parts.every(pi=>Number.isInteger(pi)&&pi>=0&&pi<n)||new Set(parts).size!==parts.length||parts.some(pi=>used.has(pi)))return;
    parts.forEach(pi=>used.add(pi));out.push({parts:parts.slice(),mirror:!Array.isArray(x)&&x.mirror===true,twin:null,why:''});});
  return out;}
/* #240 зеркальный узел: те же детали на другой стороне (глаза коня). tw — partTwins(R,V) (пара / сама / −1); busy — детали других узлов и чужих зеркал (id → номер узла с 1).
   → {parts} | {why}: зеркало не строится — причина словами, основной узел остаётся как был */
function nodeMirror(R,V,node,tw,busy,o,bo){const no=pi=>R.parts[pi].no,out=[];
  for(const pi of node){const t=tw[pi];
    if(t===pi)return {why:'деталь '+no(pi)+' на середине — зеркальной пары нет'};
    if(t==null||t<0)return {why:'у детали '+no(pi)+' нет зеркальной пары'};
    if(node.includes(t))return {why:'зеркальная деталь '+no(t)+' уже в этом узле'};
    if(busy&&busy.has(t))return {why:'зеркальная деталь '+no(t)+' уже в узле '+busy.get(t)};
    out.push(t);}
  if(!nodeLinked(R,out))return {why:'зеркальные детали не соединены общими сторонами'};
  if(out.length>1){const r=nodeCheck(R,V,out,o,bo);if(!r.ok)return {why:'зеркальный узел не складывается: '+r.why};}
  return {parts:out};}
// пересчитать зеркала всех узлов по порядку (list меняется на месте): основные детали всех узлов главнее зеркал, зеркало узла 1 главнее зеркала узла 2
function nodeRelink(R,V,list,o,bo){const tw=partTwins(R,V),busy=new Map();list.forEach((x,i)=>x.parts.forEach(pi=>busy.set(pi,i+1)));
  list.forEach((x,i)=>{x.twin=null;x.why='';if(!x.mirror)return;
    const b=new Map(busy);x.parts.forEach(pi=>b.delete(pi));const r=nodeMirror(R,V,x.parts,tw,b,o,bo);
    if(r.parts){x.twin=r.parts;r.parts.forEach(pi=>busy.set(pi,i+1));}else x.why=r.why;});}
// что отдать в bendPlanBlanks({groups}): детали каждого узла по порядку (индекс группы = индекс узла), потом зеркальные у узлов с галкой «Зеркально»
const nodeGroups=nodes=>nodes.map(x=>x.parts).concat(nodes.filter(x=>x.mirror&&x.twin).map(x=>x.twin));
const nodeFile=nodes=>nodes.map(x=>({parts:x.parts.slice(),mirror:!!x.mirror}));   // #241 что писать в файл фигуры (bendNodes): детали и галка «Зеркально»; twin и why считаются заново
