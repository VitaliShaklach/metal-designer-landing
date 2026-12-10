/* ---------- #236 выпадашка «Гибка»: без гибки / до 3…8 сгибов, таблица сравнения по «Рассчитать», «советуем», предупреждение ----------
   Расчёт строки и совет — bend.js (bendCompareRow, bendAdvice). Копия этого файла — в horse-r4t9p/js и workshop-m3k8w/js. */
const BEND_OPTS=[0,3,4,5,6,7,8],BCMP={rows:[],calc:null};
const bendNow=()=>ST.bend?ST.bendN:0;
const bendOptText=n=>n?`До ${n} сгибов`:'Без гибки';
// ключ таблицы: фигура, лист и поправки развёртки. Сам выбранный предел в него не входит — клик по строке таблицу не сбрасывает
function bendCmpKey(){if(!CUR)return '';let h=0;CUR.M3.V.forEach(p=>{h=(Math.imul(h,31)+Math.round(p[0]*10)*7+Math.round(p[1]*10)*13+Math.round(p[2]*10)*17)|0;});
  return JSON.stringify([ST.name,h,CUR.M3.V.length,CUR.R.partOf.join(),sheetWL(),ST.t,ST.gap,ST.useT]);}
function bendTable(rows){const adv=bendAdvice(rows),top=Math.max(0,...rows.filter(r=>r.ok).map(r=>r.n));
  return `<table class="bendtbl"><thead><tr><th>Гибка</th><th>Кусков варить</th><th>из них крупных<small>5 сгибов и больше</small></th><th>Швов, м</th></tr></thead><tbody>${rows.map(r=>r.ok
    ?`<tr data-n="${r.n}" tabindex="0"><td>${r.n?'До '+r.n:'Без гибки'}${r.n&&r.n===adv?' <b class="advice">советуем</b>':''}</td><td>${r.pieces}</td><td>${r.big}</td><td>${fmt(r.weld/1000,1)}</td></tr>`
    :`<tr data-n="${r.n}" class="off" aria-disabled="true"><td>До ${r.n}</td><td colspan="3">для этой фигуры не получается</td></tr>`).join('')}</tbody></table>
  <p class="note">Нажмите строку — раскрой, карты и DXF пересчитаются под неё.</p>${adv?`<p class="note">«До ${adv}» — гнуть проще, брать первый раз.${top>adv?` «До ${top}» — крупные куски (пол спины сразу), но гнуть сложнее.`:''}</p>`:''}`;}
// выпадашка и таблица — под нынешний выбор; пока таблица свежая, недостижимые пункты выключены, советуемый помечен
function bendUI(){const fresh=!!BCMP.calc&&BCMP.calc.ready(),adv=fresh?bendAdvice(BCMP.rows):0,cur=bendNow();
  [...$('sBend').options].forEach(o=>{const n=+o.value,r=fresh&&BCMP.rows.find(x=>x.n===n),no=!!r&&!r.ok;o.disabled=no;o.textContent=bendOptText(n)+(no?' — для этой фигуры не получается':n&&n===adv?' — советуем':'');});
  $('sBend').value=String(cur);
  $('bendBox').querySelectorAll('tr[data-n]').forEach(tr=>tr.setAttribute('aria-selected',String(+tr.dataset.n===cur)));}
// предупреждение при выборе больше 3 сгибов — один раз на браузер (store сам в try/catch: без памяти покажется снова)
function bendWarn(){if(store('bend-warned'))return;$('bendWarn').hidden=false;$('bendWarnOk').focus();}
function bendWarnClose(){$('bendWarn').hidden=true;store('bend-warned','1');}
function bendChoose(n){if(n===bendNow())return;ST.bend=n>0;if(n)ST.bendN=n;ST.allParts=false;ST.selB=-1;perfUI();bendUI();recalc();if(n>3)bendWarn();}
// таблица: по варианту за шаг, между шагами страница успевает показать счётчик
BCMP.calc=makeCalc({btn:$('bendRun'),box:$('bendBox'),save:[],wait:$('bendWait'),key:bendCmpKey,run:(done,live)=>{
  const R=CUR.R,V=CUR.M3.V,[W,H]=sheetWL(),bo={t:ST.t,gap:ST.gap,useT:ST.useT},rows=[];
  const step=()=>{if(!live())return;$('bendCnt').textContent=`· ${rows.length+1} из ${BEND_OPTS.length}`;
    setTimeout(()=>{if(!live())return;
      try{rows.push(bendCompareRow(R,V,BEND_OPTS[rows.length],{sheet:[H,W]},bo));}catch(e){BCMP.calc.stale();bendUI();throw e;}
      if(rows.length<BEND_OPTS.length){step();return;}
      BCMP.rows=rows;if(done(bendTable(rows)))bendUI();},30);};
  step();}});
CALCS.push(BCMP.calc);   // правка фигуры или листа убирает таблицу — вместе с раскроем и чертежами (sheetsUI)
$('sBend').addEventListener('change',e=>bendChoose(+e.target.value));
const bendRowClick=e=>{const tr=e.target.closest('tr[data-n]');if(tr&&!tr.classList.contains('off'))bendChoose(+tr.dataset.n);};
$('bendBox').addEventListener('click',bendRowClick);
$('bendBox').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();bendRowClick(e);}});
$('bendWarnOk').addEventListener('click',bendWarnClose);
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('bendWarn').hidden)bendWarnClose();});
bendUI();
