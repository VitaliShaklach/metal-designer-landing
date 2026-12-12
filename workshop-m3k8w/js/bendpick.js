/* ---------- #236 выпадашка «Гибка»: без гибки / до 2…5 деталей в узле (#238), таблица сравнения по «Рассчитать», «советуем» ----------
   Расчёт строки и совет — bend.js (bendCompareRow, bendAdvice). Копия этого файла — в horse-r4t9p/js и workshop-m3k8w/js. */
const BEND_OPTS=[0,1,2,3,4];   // сгибы: деталей в узле на одну больше (#238), «до 5 деталей» = 4 сгиба
const BCMP={rows:[],calc:null};
const bendLimitLabel=n=>n?'до '+(n+1)+' деталей в узле':'Без гибки';
const bendClampN=n=>n>4?{n:4,was:n}:{n,was:null};   // предел из файла: больше 5 деталей не даём — до 5, was — что было (сгибов)
const bendNow=()=>ST.bend?ST.bendN:0;
// ключ таблицы: фигура, лист и поправки развёртки. Сам выбранный предел в него не входит — клик по строке таблицу не сбрасывает
function bendCmpKey(){if(!CUR)return '';const G=JSON.stringify(bendGroupsNow());let h=0;CUR.M3.V.forEach(p=>{h=(Math.imul(h,31)+Math.round(p[0]*10)*7+Math.round(p[1]*10)*13+Math.round(p[2]*10)*17)|0;});
  return JSON.stringify([ST.name,h,CUR.M3.V.length,CUR.R.partOf.join(),sheetWL(),ST.t,ST.gap,ST.useT,G]);}
function bendTable(rows){const adv=bendAdvice(rows),top=Math.max(0,...rows.filter(r=>r.ok).map(r=>r.n));
  return `<table class="bendtbl"><thead><tr><th>Гибка</th><th>Кусков варить</th><th>из них крупных<small>5 деталей</small></th><th>Швов, м</th></tr></thead><tbody>${rows.map(r=>r.ok
    ?`<tr data-n="${r.n}" tabindex="0"><td>${r.n?'по '+(r.n+1)+' '+plural(r.n+1,'деталь','детали','деталей'):'Без гибки'}${r.n&&r.n===adv?' <b class="advice">советуем</b>':''}</td><td>${r.pieces}</td><td>${r.big}</td><td>${fmt(r.weld/1000,1)}</td></tr>`
    :`<tr data-n="${r.n}" class="off" aria-disabled="true"><td>по ${r.n+1} ${plural(r.n+1,'деталь','детали','деталей')}</td><td colspan="3">для этой фигуры не получается</td></tr>`).join('')}</tbody></table>
  <p class="note">Нажмите строку — раскрой, карты и DXF пересчитаются под неё.</p>${adv?`<p class="note">«${bendLimitLabel(adv)}» — гнуть проще, брать первый раз.${top>adv?` «${bendLimitLabel(top)}» — крупные куски (пол спины сразу), но гнуть сложнее.`:''}</p>`:''}`;}
// выпадашка и таблица — под нынешний выбор; пока таблица свежая, недостижимые пункты выключены, советуемый помечен
function bendUI(){const fresh=!!BCMP.calc&&BCMP.calc.ready(),adv=fresh?bendAdvice(BCMP.rows):0,cur=bendNow();
  [...$('sBend').options].forEach(o=>{const n=+o.value,r=fresh&&BCMP.rows.find(x=>x.n===n),no=!!r&&!r.ok;o.disabled=no;o.textContent=bendLimitLabel(n)+(no?' — для этой фигуры не получается':n&&n===adv?' — советуем':'');});
  $('sBend').value=String(cur);
  $('bendBox').querySelectorAll('tr[data-n]').forEach(tr=>tr.setAttribute('aria-selected',String(+tr.dataset.n===cur)));bendGrpUI();}
function bendChoose(n){if(n===bendNow())return;ST.bend=n>0;if(n)ST.bendN=n;ST.allParts=false;ST.selB=-1;perfUI();bendUI();recalc();}
// таблица: по варианту за шаг, между шагами страница успевает показать счётчик
BCMP.calc=makeCalc({btn:$('bendRun'),box:$('bendBox'),save:[],wait:$('bendWait'),key:bendCmpKey,run:(done,live)=>{
  const R=CUR.R,V=CUR.M3.V,[W,H]=sheetWL(),bo={t:ST.t,gap:ST.gap,useT:ST.useT},rows=[];
  const step=()=>{if(!live())return;$('bendCnt').textContent=`· ${rows.length+1} из ${BEND_OPTS.length}`;
    setTimeout(()=>{if(!live())return;
      try{rows.push(bendCompareRow(R,V,BEND_OPTS[rows.length],{sheet:[H,W],groups:bendGroupsNow()},bo));}catch(e){BCMP.calc.stale();bendUI();throw e;}
      if(rows.length<BEND_OPTS.length){step();return;}
      BCMP.rows=rows;if(done(bendTable(rows)))bendUI();},30);};
  step();}});
CALCS.push(BCMP.calc);   // правка фигуры или листа убирает таблицу — вместе с раскроем и чертежами (sheetsUI)
$('sBend').addEventListener('change',e=>bendChoose(+e.target.value));
const bendRowClick=e=>{const tr=e.target.closest('tr[data-n]');if(tr&&!tr.classList.contains('off'))bendChoose(+tr.dataset.n);};
$('bendBox').addEventListener('click',bendRowClick);
$('bendBox').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();bendRowClick(e);}});
/* ---------- #239 ручные узлы (js/bendnode.js): «Выбрать детали для гибки самому» — режим выбора, клик по 3D идёт в nodeTap (не в набор «Прозрачности» ST.xset) ----------
   Узлы помнятся в браузере для фигуры: ключ — имя и разбиение на детали (другое разбиение — другие номера, свои узлы); старые группы #236 (массив массивов) читаются как узлы.
   Ручной узел главнее предела сгибов: больше — делаем и помечаем. В расчёт идут через prodCalc (ui.js) и таблицу сравнения.
   ST.node — режим выбора: {i — какой узел правим (−1 — новый), parts — id деталей (массив, порядок кликов), key — разбиение, cand — кого можно добавить, flash — деталь мигает красным} | null */
var BGRP={key:'',list:[]};ST.node=null;
const NODE_COL=['#9fc7e8','#f2c48d','#b9dca0','#e3a9c9','#d8cf8a','#b3aee0'];   // бледные цвета сохранённых узлов, по кругу
const NODE_HOT=['#3f8fd1','#e08a1f','#5fa83a','#c9508f','#a99a1f','#6c62c9'];   // тот же узел под наведением строки
let NODE_HOV=-1,NODE_TOAST_T=0,NODE_FLASH_T=0;   // строка списка под мышью; таймеры: всплывашка гаснет, мигание кончается
function bendGrpKey(){let h=0;CUR.R.partOf.forEach(x=>{h=(Math.imul(h,31)+x)|0;});return 'bend-groups:'+ST.name+':'+CUR.R.parts.length+':'+h;}
function bendNodesNow(){if(!CUR)return [];const k=bendGrpKey();if(k!==BGRP.key){BGRP.key=k;let a=[],fromFile=!!BGRP.pend&&BGRP.take;if(fromFile){a=BGRP.pend;BGRP.pend=null;BGRP.take=false;}else try{a=JSON.parse(store(k)||"[]");}catch(e){a=[];}BGRP.list=nodeLoad(a,CUR.R.parts.length);nodeRelinkNow();if(fromFile)bendGrpSave();}
  return BGRP.list;}
const bendGroupsNow=()=>nodeGroups(bendNodesNow());
function nodeRelinkNow(){const [o,bo]=nodeOpts();nodeRelink(CUR.R,CUR.M3.V,BGRP.list,o,bo);}   // зеркала следуют за основными узлами (#240)
function bendGrpSave(){store(BGRP.key,JSON.stringify(BGRP.list));}
const nDet=n=>n+' '+plural(n,'деталь','детали','деталей'),nBend=n=>n+' '+plural(n,'сгиб','сгиба','сгибов');
const bendNos=g=>g.map(pi=>CUR.R.parts[pi].no).sort((a,b)=>a-b).join(', ');
const nodeOpts=()=>{const [W,H]=sheetWL();return [{sheet:[H,W],bends:ST.bendN},{t:ST.t,gap:ST.gap,useT:ST.useT}];};
// детали других узлов: id → номер узла (с 1); skip — узел, который сейчас правим
function nodeBusy(skip){const m=new Map();bendNodesNow().forEach((x,i)=>{if(i!==skip){x.parts.forEach(pi=>m.set(pi,i+1));if(x.twin)x.twin.forEach(pi=>m.set(pi,i+1));}});return m;}
function nodeSay(t,bad){const m=$('nodeMsg');m.textContent=t||'';m.classList.toggle('bad',!!bad);$('nodeWhy').textContent=bad?t:'';}   // nodeWhy — та же причина в полосе «Готово / Отмена» (на телефоне панель убрана)
const NODE_WARN_TXT='больше '+NODE_WARN+' деталей — гнуть сложнее: согнутое может упереться в стол или тиски, ошибка в одном угле перекосит весь кусок';
function nodeCandNow(){const N=ST.node,[o,bo]=nodeOpts();N.cand=N.parts.length?nodeCandidates(CUR.R,CUR.M3.V,N.parts,nodeBusy(N.i),o,bo):new Set();}
function nodeStart(i){if(!CUR||ST.edit)return;if(typeof ANG!=='undefined'&&ANG.on)angSet(false);const L=bendNodesNow();ST.node={i,parts:i>=0&&L[i]?L[i].parts.slice():[],key:bendGrpKey(),cand:new Set(),flash:-1};ST.sel=-1;ST.selB=-1;NODE_HOV=-1;nodeCandNow();
  nodeSay(i>=0?`Правим узел ${i+1}: клик по детали — добавить или снять.`:'');
  if(getComputedStyle($('drawerBtn')).display!=='none'){drawer(false);$('stage').scrollIntoView({block:'start'});}   // телефон: шторку убираем — кликать по фигуре
  renderAll();}
function nodeEnd(){ST.node=null;clearTimeout(NODE_FLASH_T);$('nodeToast').hidden=true;}
function nodeToast(t){const b=$('nodeToast');b.textContent=t;b.hidden=false;clearTimeout(NODE_TOAST_T);NODE_TOAST_T=setTimeout(()=>{b.hidden=true;},3000);}   // не модальная: гаснет сама через 3 с
// клик по 3D в режиме выбора: мимо фигуры — ничего; иначе nodeTap. Отказ — деталь мигает красным ~0,6 с, всплывашка «Деталь N: причина», та же причина под кнопками
function nodeTapUI(pi){const N=ST.node;if(!N||!CUR||pi<0)return;const [o,bo]=nodeOpts(),r=nodeTap(CUR.R,CUR.M3.V,N.parts,pi,nodeBusy(N.i),o,bo),no=CUR.R.parts[pi].no;
  if(r.ok){N.parts=r.node;N.flash=-1;nodeCandNow();nodeSay('');$('nodeToast').hidden=true;renderAll();return;}
  const t=r.own?r.why[0].toUpperCase()+r.why.slice(1):'Деталь '+no+': '+r.why;
  nodeToast(t);nodeSay(t,true);N.flash=pi;renderAll();clearTimeout(NODE_FLASH_T);NODE_FLASH_T=setTimeout(()=>{if(ST.node===N&&N.flash===pi){N.flash=-1;renderAll();}},600);}
function nodeOk(){const N=ST.node;if(!N)return;if(!CUR||N.key!==bendGrpKey()){nodeEnd();nodeSay('Фигура поменялась — узел не сохранён, номера деталей уже другие.',true);renderAll();return;}if(N.parts.length<2){nodeSay('Выберите хотя бы две детали — или «Отмена».',true);return;}
  const L=bendNodesNow(),k=N.i>=0&&L[N.i]?N.i:L.length,x={parts:N.parts.slice(),mirror:k<L.length?L[k].mirror:true,twin:null,why:''};L[k]=x;nodeRelinkNow();bendGrpSave();nodeEnd();
  nodeSay(`Узел ${k+1}: ${nDet(x.parts.length)} — одна заготовка, ${nBend(x.parts.length-1)}.${x.twin?' Зеркальный узел построен.':x.why?' Зеркало не построено: '+x.why+'.':''}`);recalc();}
function nodeCancel(){if(!ST.node)return;nodeEnd();nodeSay('');renderAll();}
// цвета для build3D (ui.js): в режиме — выбранные оранжевые, отказ красный, кого можно добавить — светло-зелёные (o.near), остальное притушено (o.dim); вне режима — узлы бледными цветами
function nodeBuildOpts(){if(!CUR)return {};const N=ST.node,multi=new Map();if(!N&&(ST.edit||typeof ANG!=='undefined'&&ANG.on))return {};   // «Углы» и правка фигуры — со своими цветами
  if(N){N.parts.forEach(pi=>multi.set(pi,'#d0561f'));if(N.flash>=0)multi.set(N.flash,'#d01f1f');const near=new Set([...N.cand].filter(pi=>!multi.has(pi)));
    return {multi,near,dim:N.parts.length?new Set(CUR.R.parts.map((_,i)=>i).filter(pi=>!multi.has(pi)&&!near.has(pi))):null};}
  const keep=pi=>pi===ST.sel||ST.xray&&ST.xset.has(pi);bendNodesNow().forEach((x,i)=>x.parts.concat(x.twin||[]).forEach(pi=>{if(!keep(pi))multi.set(pi,(i===NODE_HOV?NODE_HOT:NODE_COL)[i%NODE_COL.length]);}));
  return multi.size?{multi}:{};}
function bendGrpUI(){const on=!!CUR,L=CUR?bendNodesNow():[],res=CUR&&CUR.BG||[];
  if(ST.node&&(!CUR||bendGrpKey()!==ST.node.key)){nodeEnd();nodeSay('');}   // другая фигура или разбиение во время выбора — режим закрыт, номера старые
  const N=ST.node,k=N?N.parts.length:0;document.body.classList.toggle('nodeon',!!N);
  $('nodeBar').hidden=!N;$('nodeCnt').textContent='выбрано: '+k;$('bNodeOk').disabled=k<2;$('bNodeNew').disabled=!on||!!N||!CUR||!!ST.edit;
  $('nodeWarn').hidden=$('nodeBarWarn').hidden=k<=NODE_WARN;$('nodeWarn').textContent=$('nodeBarWarn').textContent=NODE_WARN_TXT;
  $('bendGrpHint').textContent=N?(N.i>=0?`Правим узел ${N.i+1}. `:'')+'Кликайте детали на фигуре — подходящие подсвечены зелёным. Узел — от 2 до '+NODE_MAX+' деталей.':!ST.bend&&L.length?'Без гибки: гнутся только узлы, остальное варится по одной детали.':'';
  $('bendGrpList').innerHTML=L.map((x,i)=>{const r=res[i],b=on&&r&&r.ok&&CUR.BL?CUR.BL.find(y=>y.grp===i):null,n=x.parts.length;
    return `<li data-i="${i}"><i class="nsw" style="background:${NODE_COL[i%NODE_COL.length]}"></i><span>Узел ${i+1}: ${nDet(n)} (${bendNos(x.parts)}), ${nBend(n-1)}${b?` — Г${b.no}`:''}${n>NODE_WARN?`<b class="gwarn">${NODE_WARN_TXT}</b>`:''}${b&&r.over&&ST.bend?`<b class="gwarn">больше предела «до ${ST.bendN+1} деталей в узле» — гнуть сложнее</b>`:''}${on&&r&&!r.ok?`<b class="gwarn">не вышел: ${esc(r.why)}</b>`:''}${x.twin?`<small class="mirnote">зеркальный узел: ${nDet(x.twin.length)} (${bendNos(x.twin)})</small>`:x.mirror&&x.why?`<b class="gwarn mirwhy">зеркало не строится: ${esc(x.why)}</b>`:''}</span><label class="mir"><input type="checkbox" data-mir="${i}"${x.mirror?' checked':''}${N?' disabled':''}> Зеркально</label><button type="button" data-edit="${i}"${N||!on?' disabled':''}>Править</button><button type="button" data-del="${i}"${N?' disabled':''}>Убрать</button></li>`;}).join('');}
$('bNodeNew').addEventListener('click',()=>{if(!ST.node)nodeStart(-1);});
$('bNodeOk').addEventListener('click',nodeOk);
$('bNodeCancel').addEventListener('click',nodeCancel);
$('bendGrpList').addEventListener('click',e=>{const d=e.target.closest('button[data-del]'),ed=e.target.closest('button[data-edit]');if(ST.node)return;
  if(ed){nodeStart(+ed.dataset.edit);return;}if(!d)return;const i=+d.dataset.del;BGRP.list.splice(i,1);nodeRelinkNow();bendGrpSave();NODE_HOV=-1;nodeSay(`Узел ${i+1} убран — его детали снова в общей раскладке.`);recalc();});
$('bendGrpList').addEventListener('change',e=>{const m=e.target.closest('input[data-mir]');if(!m||ST.node)return;const i=+m.dataset.mir,x=BGRP.list[i];if(!x)return;x.mirror=m.checked;nodeRelinkNow();bendGrpSave();nodeSay(x.mirror?(x.twin?`Узел ${i+1}: зеркальный узел построен.`:`Узел ${i+1}: зеркало не строится — ${x.why}.`):`Узел ${i+1}: зеркальный узел убран.`,x.mirror&&!x.twin);recalc();});
// наведение на строку списка подсвечивает узел на фигуре
$('bendGrpList').addEventListener('mouseover',e=>{const li=e.target.closest('li[data-i]'),i=li?+li.dataset.i:-1;if(ST.node||i===NODE_HOV)return;NODE_HOV=i;renderAll();});
$('bendGrpList').addEventListener('mouseleave',()=>{if(NODE_HOV<0)return;NODE_HOV=-1;if(!ST.node)renderAll();});
bendUI();
