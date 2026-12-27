/* ---------- страница усиленного дровокола: вкладки, панель заказа, «Рассчитать», DXF ---------- */
const $=id=>document.getElementById(id);
const fmt=(v,d=0)=>v.toLocaleString('ru-RU',{minimumFractionDigits:d,maximumFractionDigits:d});
// память браузера — копия store из editor/mangal/js/ui.js: закрыта или в ней мусор — null
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');localStorage.setItem(k,JSON.stringify(v));}catch(e){return null;}};
// заказ при открытии — по умолчанию, в браузере не запоминаем (решение грилинга 4); помним только край листа, как в мангале (#260)
const PLACE_KEY='md-drvu-place';   // свой ключ: край листа у Дровокола не меняется
let ORDER=normOrder({...ORDER_DEFAULT,place:store(PLACE_KEY)});

/* ---------- вкладки (как у мангала и коня): клик и стрелки ---------- */
const TABS=[...document.querySelectorAll('.tabbar [role=tab]')];
function showTab(k){tipClose();TABS.forEach(b=>{const on=b.dataset.tab===k;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;$('tab-'+b.dataset.tab).hidden=!on;});
  if(k==='draw')drawViews();
  if(k==='joint')jointOpen(()=>ORDER);else jStop();}
TABS.forEach((b,i)=>{b.addEventListener('click',()=>showTab(b.dataset.tab));
  b.addEventListener('keydown',e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;const n=TABS[(i+d+TABS.length)%TABS.length];n.focus();showTab(n.dataset.tab);});});

/* ---------- панель заказа ---------- */
const val=id=>$(id)?$(id).value:undefined;
let ANGLE=EDGE_ANGLE;   // выбранный угол заточки, градусы: держится при смене толщины ножа, миллиметры пересчитываются (edgeFor)
function readOrder(){return normOrder({t:val('oT'),k:val('oK'),sheet:val('oSheet'),sw:val('oSW'),sl:val('oSL'),kSheet:val('oKSheet'),kSW:val('oKSW'),kSL:val('oKSL'),gap:val('oGap'),margin:val('oMargin'),place:val('oPlace'),
  platesL:val('oPlatesL'),platesR:val('oPlatesR'),play:val('oPlay'),logo:val('oLogo'),side:val('oSide'),
  ears:val('oEars'),struts:val('oStruts'),strutL:val('oStrutL'),strutW:val('oStrutW'),edge:edgeFor(+val('oK'),ANGLE),bars:val('oBars'),handles:readHandles()},ORDER);}
// поля — по заказу: пустое и отрицательное после ввода показывается тем, чем считается (0 или прошлое значение)
function writeOrder(){const o=ORDER,set=(id,v)=>{const e=$(id);if(e&&e.value!==String(v))e.value=v;};
  set('oT',o.t);set('oK',o.k);set('oSheet',o.sheet);set('oSW',o.sw);set('oSL',o.sl);set('oKSheet',o.kSheet);set('oKSW',o.kSW);set('oKSL',o.kSL);set('oGap',o.gap);set('oMargin',o.margin);set('oPlace',o.place);set('oPlatesL',o.platesL);set('oPlatesR',o.platesR);
  set('oLogo',o.logo);set('oSide',o.side);set('oEars',o.ears);set('oStruts',o.struts);set('oStrutL',o.strutL);set('oStrutW',o.strutW??'');set('oBars',o.bars);set('oPlay',o.play);}
// любое изменение заказа: результат «Рассчитать» сверяется с новым ключом (устарел — убирается, идущий расчёт бросается вместе с потоком), картинки и «Что купить» — сразу
// сменили металл ножа — своя ширина распорки сбрасывается: пустое поле считается по новой щели (#305)
function onOrderChange(){if(+val('oK')!==ORDER.k)$('oStrutW').value='';ORDER=readOrder();CALC.check();if(!CALC.held())workersStop();orderViews();if(!$('tab-draw').hidden)drawViews();}
// блоки заказа: рисунок, строка-итог и предупреждение коротко. Новое предупреждение раскрывает свой блок; закрыли его сами — больше не раскрывается, пока оно не уйдёт и не появится снова
const WARN_IDS=['logoWarn','strutWarn','handWarn','barsWarn'];
// Блок выше раскрылся — страница прокручивается следом: поле, в котором работают, остаётся на месте
function blockViews(o){const B=orderBrief(o),W=orderWarns(o),act=$('panel').contains(document.activeElement)&&document.activeElement,y=act&&act.getBoundingClientRect().top;
  for(const id of WARN_IDS){const w=W.find(q=>q.id===id),e=$(id),fresh=w&&e.hidden;e.textContent=w?w.text:'';e.hidden=!w;if(fresh)e.closest('details').open=true;}
  if(act)scrollBy({top:act.getBoundingClientRect().top-y,behavior:'instant'});
  document.querySelectorAll('#panel .ob').forEach(b=>{const k=b.dataset.block,q=s=>b.querySelector(s),t=W.filter(w=>w.block===k).map(w=>w.brief).join(' · ');
    q('.obpic').innerHTML=BLOCK_PIC[k](o);q('.obs').textContent=B[k].split(' · ').map(x=>x.length<27?x.replace(/ /g,'\u00a0'):x).join(' · ');q('.obw').textContent=t&&'⚠ '+t;q('.obw').hidden=!t;});
  $('strutPics').innerHTML=strutPics(o);$('earCut').innerHTML=earCutSVG(o);$('earSlotNote').textContent=earSlotNote(o);}
// подсказки по числам заказа: расчётные значения в пустых полях, что из них вышло
function orderNotes(o){const gap=gapOf(o.k,o.play),same=o.t===o.k;
  $('ownSheet').hidden=o.sheet!=='own';$('ownKSheet').hidden=o.kSheet!=='own';['oKSheet','oKSW','oKSL'].forEach(id=>{$(id).disabled=same;});
  $('oStrutW').placeholder=gap;$('barsNow').textContent=`2 на один нож, он станет ${wideOf(o)} мм`;$('barSize').textContent=barSizeText(o);
  const G=orderGroups(o);$('bDxfP').textContent=G[0].title;$('bDxfK').hidden=G.length<2;if(G[1])$('bDxfK').textContent=G[1].title;}
// заточка в блоке ножа: итог и варианты.
// Кнопки вариантов рисуются заново только для другой толщины: иначе нажатая теряла бы фокус
function edgeViews(o){const b=edgeOf(o),box=$('edgePicks');
  $('edgeSum').innerHTML=edgeSumHtml(o);
  if(box.dataset.k!==String(o.k)){box.dataset.k=o.k;box.innerHTML=edgePicksHtml(o.k);}
  box.querySelectorAll('.epick').forEach(e=>e.setAttribute('aria-pressed',String(+e.dataset.mm===b)));}
// нож с боковинами: с торца и в 3/4. В «Заказе» — при числе полосок больше 0, в «Заточке» — всегда: вкладка только показывает
function barViews(o){const end=barEndSVG(o),v3=bar3dHtml(o);$('barFig').hidden=$('bar3dFig').hidden=!o.bars;
  $('barBox').innerHTML=o.bars?end:'';$('bar3dBox').innerHTML=o.bars?v3:'';$('sharpEnd').innerHTML=end;$('sharp3d').innerHTML=v3;}
// всё, что видно по заказу без кнопки: щель, пластины с лого, картинки сборки, ухо, нож с торца, «Заточка», «Что купить»
function orderViews(){const o=ORDER,L=buyList(o);orderNotes(o);blockViews(o);edgeViews(o);
  $('oSide').disabled=o.logo==='none';$('gapNow').textContent=`щель ${mmText(gapOf(o.k,o.play))} мм`;
  for(const s of ['L','R'])$('plate'+s).innerHTML=partSVG(platePart(s,plateLogo(o,s),o.t),{m:8,title:s==='L'?'Левая пластина, стена слева':'Правая пластина, стена справа'});
  asmDraw();$('earSize').textContent=`${earPart(o.t,o.k,o.play).len} × ${EAR.W}`;earPaint($('earSvg'),o,tipHL());barViews(o);$('sharpBox').innerHTML=sharpHtml(o);tipsRefresh();
  $('buyBox').innerHTML=L.length?`<table class="buy"><thead><tr><th>Что</th><th>Размер</th><th>Штук</th></tr></thead><tbody>${L.map(r=>`<tr><td>${escH(r.name)}</td><td>${escH(r.size)}</td><td>${r.n}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Покупать нечего: в заказе нет деталей</p>';}
$('edgePicks').addEventListener('click',e=>{const b=e.target.closest('.epick');if(!b)return;ANGLE=+b.dataset.angle;onOrderChange();});
$('panel').addEventListener('input',onOrderChange);
$('oPlace').addEventListener('change',()=>{onOrderChange();store(PLACE_KEY,ORDER.place);});   // «Размещение» — не в панели, а рядом с «Рассчитать»
$('panel').addEventListener('change',()=>{onOrderChange();writeOrder();});

/* ---------- ручки: картинки сборки, миниатюры A1–B5, строки заказа ---------- */
// ручка на картинке сборки своего типа; при открытии — как ручка заказа по умолчанию
const SEL={A:{prof:1,form:'s',len:60},B:{prof:1,form:'s',len:60}};
// обе картинки — всегда вместе: рамка у них общая, по длинной ручке
// ручек типа в заказе нет — его картинка снова 60 см: иначе удалённая длинная ручка держала бы масштаб обеих
function asmDraw(){const o=ORDER;for(const t of ['A','B'])if(!o.handles.some(h=>h.type===t))SEL[t].len=60;
  const boxLen=Math.max(SEL.A.len,SEL.B.len);
  for(const t of ['A','B'])$('asm'+t).innerHTML=asmSVG(t,SEL[t].prof,{...SEL[t],boxLen,logo:o.logo,side:o.side,t:o.t,k:o.k,edge:o.edge,bars:o.bars,strutL:o.struts>0?o.strutL:0});
  document.querySelectorAll('#thumbs [data-thumb]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.thumb[1]===SEL[b.dataset.thumb[0]].prof)));}
function showAsm(type,patch){Object.assign(SEL[type],patch);asmDraw();}
$('thumbs').innerHTML=['A','B'].map(t=>`<div class="trow"><span class="tlab">${t}</span>${[1,2,3,4,5].map(p=>
  `<button type="button" class="thumbbtn" data-thumb="${t}${p}" aria-pressed="false" title="${t}${p}: угол ${HANDLE_PROFILES[p].angle}°, переход ${HANDLE_PROFILES[p].stub}">${thumbSVG(t,p)}<span>${t}${p} · ${HANDLE_PROFILES[p].angle}°</span></button>`).join('')}</div>`).join('');
$('thumbs').addEventListener('click',e=>{const b=e.target.closest('[data-thumb]');if(b)showAsm(b.dataset.thumb[0],{prof:+b.dataset.thumb[1]});});
const opts=(L,v,f=x=>x)=>L.map(x=>`<option value="${x}"${String(x)===String(v)?' selected':''}>${f(x)}</option>`).join('');
function hrowHtml(h){return `<div class="hrow"><select class="hType" aria-label="Тип ручки">${opts(['A','B'],h.type)}</select>`
  +`<select class="hProf" aria-label="Профиль">${opts([1,2,3,4,5],h.prof)}</select>`
  +`<select class="hLen" aria-label="Длина, см">${opts(HANDLE_LENS,h.len,x=>x+' см')}</select>`
  +`<select class="hForm" aria-label="Сужение">${opts(['t','s'],h.form,x=>x==='s'?'без сужения':'с сужением')}</select>`
  +`<span class="hx">×</span><input class="inp hN" type="number" min="0" step="1" value="${h.n}" aria-label="Штук">`
  +`<button type="button" class="hDel" aria-label="Удалить строку">✕</button></div>`;}
// строки ручек как в панели (одинаковые складывает normOrder)
const readHandles=()=>[...document.querySelectorAll('#hrows .hrow')].map(r=>({type:r.querySelector('.hType').value,prof:+r.querySelector('.hProf').value,len:+r.querySelector('.hLen').value,form:r.querySelector('.hForm').value,n:r.querySelector('.hN').value}));
const rowAsm=r=>showAsm(r.querySelector('.hType').value,{prof:+r.querySelector('.hProf').value,form:r.querySelector('.hForm').value,len:+r.querySelector('.hLen').value});
$('hrows').innerHTML=ORDER.handles.map(hrowHtml).join('');
// клик и фокус по строке, любая смена в ней — картинка своего типа показывает эту ручку
$('hrows').addEventListener('focusin',e=>{const r=e.target.closest('.hrow');if(r)rowAsm(r);});
$('hrows').addEventListener('click',e=>{const r=e.target.closest('.hrow');if(!r)return;if(e.target.closest('.hDel')){const type=r.querySelector('.hType').value;r.remove();onOrderChange();const same=[...document.querySelectorAll('#hrows .hrow')].filter(q=>q.querySelector('.hType').value===type).pop();if(same)rowAsm(same);return;}rowAsm(r);});
$('hrows').addEventListener('change',e=>{const r=e.target.closest('.hrow');if(r&&e.target.matches('select'))rowAsm(r);if(e.target.matches('.hN')){const n=cnt(e.target.value);if(e.target.value!==String(n))e.target.value=n;}});
$('hAdd').addEventListener('click',()=>{$('hrows').insertAdjacentHTML('beforeend',hrowHtml({type:'B',prof:SEL.B.prof,len:60,form:SEL.B.form,n:1}));onOrderChange();});

/* ---------- «Лазер · DXF»: «Рассчитать» — общий makeCalc (editor/common/calc.js); у каждой группы заказа свой поток calc-worker.js ---------- */
let RESULT=null;   // {res:{id: результат группы}, o} — показанный результат
const groupNames=L=>{const m=new Map();L.forEach(n=>m.set(n,(m.get(n)||0)+1));return [...m].map(([n,k])=>`${n} × ${k}`).join(', ');};
const CUT_NAMES={outline:'Наружные контуры',holes:'Отверстия (круглые)',slots:'Пазы в ушах',text:'Текст лого',logo:'Лого',engrave:'Гравировка ножа'};
function cutsHtml(c){const m=v=>fmt(v/1000,2),tr=(a,td='td')=>'<tr>'+a.map(x=>`<${td}>${x}</${td}>`).join('')+'</tr>';
  return `<table class="cuts">${tr(['Что','Метров','Штук','На 1 шт'],'th')}${c.rows.map(r=>tr([CUT_NAMES[r.key],m(r.mm),r.n,r.each==null?'—':m(r.each)])).join('')}${tr(['Всего',m(c.total),'—','—'])}</table>`;}
// результат одной группы g; пустая — одной строкой
function groupHtml(res,g,o){if(res.empty)return '<p class="empty">Нечего резать: таких деталей в заказе нет</p>';
  const s=res.stats,size=`${Math.min(res.W,res.H)} × ${Math.max(res.W,res.H)}`,too=res.too.length?`<p class="too">Не помещается на лист ${size}: ${escH(groupNames(res.too))}</p>`:'';
  if(!res.sheets.length)return too+'<p class="empty">Нечего резать: ни одна деталь не помещается на лист</p>';
  const kinds=Object.entries(s.byKind).map(([n,k])=>`${escH(n)} × ${k}`).join(', ');
  const rows=[['Листов',`${s.sheets} · ${size} мм`],[`Занято${s.sheets>1?' на последнем листе':''} (с отступом от края)`,`${s.box[0]} × ${s.box[1]} мм`],['Заполнение листа (среднее)',fmt(s.fill*100)+' %'],['Деталей',kinds],
    ['Врезок (контур и каждое отверстие)',fmt(s.pierces)],['Масса металла (сталь, '+g.t+' мм)',fmt(s.mass,1)+' кг']];
  return too+`<table class="stats">${rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>`+cutsHtml(s.cuts)
    +res.sheets.map((sh,i)=>`<figure class="sheet"><figcaption>Лист ${i+1} из ${res.sheets.length} · деталей ${sh.items.length} · заполнение ${fmt(sh.used*100)} %</figcaption>${sheetSVG(sh,res.W,res.H)}</figure>`).join('');}
// весь результат: блок на каждую группу, при двух — общий итог под ними
function resultHtml(res,o){const G=orderGroups(o),L=G.map(g=>res[g.id]);if(L.every(r=>r.empty))return '<p class="empty">Нечего резать: во вкладке «Заказ» все количества — 0</p>';
  const T=groupTotals(L),rows=[['Листов',T.sheets],['Масса металла',fmt(T.mass,1)+' кг'],['Рез с гравировкой',fmt(T.cut/1000,2)+' м'],['Врезок',fmt(T.pierces)]];
  return G.map(g=>`<section class="grp" data-grp="${g.id}"><h2>${g.title}</h2>${groupHtml(res[g.id],g,o)}</section>`).join('')
    +(G.length>1&&T.sheets?`<section class="total"><h2>Всего</h2><table class="stats">${rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table></section>`:'');}
// поток — с той же меткой ?v=, что у ui.js: после выкладки страница не возьмёт из кеша старый расчёт
const WORKER_URL=new URL('calc-worker.js'+new URL(document.currentScript.src).search,document.currentScript.src).href;
let WORKERS=[];   // идущие потоки, по одному на группу; ответы любых других (брошенных) не принимаются
const workersStop=()=>{WORKERS.forEach(w=>w.terminate());WORKERS=[];};
const DXF_BTN=['bDxfP','bDxfK'].map($);   // кнопка i — группа i заказа
const hasDxf=i=>{const g=RESULT&&orderGroups(RESULT.o)[i];return !!g&&RESULT.res[g.id].sheets.length>0;};
const CALC=makeCalc({btn:$('nestRun'),box:$('nestBox'),save:DXF_BTN,wait:$('nestWait'),key:()=>orderKey(ORDER),
  run(done,live){const o=ORDER,G=orderGroups(o).map(g=>({...g,step:null,done:false})),res={};workersStop();$('nestCnt').textContent='';
    // любой поток не запустился или упал — остальные остановлены, кнопка снова «Рассчитать», вместо результата сообщение, а не вечное «Считаю…»
    const fail=()=>{workersStop();$('nestCnt').textContent='';CALC.stale();$('nestBox').innerHTML='<p class="too">Расчёт не удался. Нажмите «Рассчитать» ещё раз или обновите страницу</p>';};
    const start=g=>{const w=new Worker(WORKER_URL);WORKERS.push(w);
      w.onerror=e=>{e.preventDefault();if(WORKERS.includes(w))fail();};
      w.onmessage=({data:d})=>{if(!WORKERS.includes(w))return;if(!live()){workersStop();return;}
        if(d.step)g.step=d.step;else{g.done=true;res[g.id]=d.res;w.terminate();}
        if(!G.every(q=>q.done)){$('nestCnt').textContent=waitAll(G);return;}
        workersStop();$('nestCnt').textContent='';let html;try{html=resultHtml(res,o);}catch(e){fail();throw e;}
        if(done(html)){RESULT={res,o};DXF_BTN.forEach((b,i)=>{b.disabled=!hasDxf(i);});}};   // в группе нечего резать — её DXF неактивна
      w.postMessage({o,id:g.id,lim:LIMIT});};
    try{G.forEach(start);}catch(e){fail();}}});
function saveText(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);}
DXF_BTN.forEach((b,i)=>b.addEventListener('click',()=>{CALC.check();if(!CALC.ready()||!hasDxf(i))return;const {res,o}=RESULT,{id}=orderGroups(o)[i];saveText(dxfName(o,id),orderDxf(res[id]),'application/dxf');}));

/* ---------- «Чертежи»: всё по текущему заказу, без «Рассчитать»; рисуется при показе вкладки и смене заказа ---------- */
let dPicked=false;   // ручку выбрали в самой вкладке — заказ её больше не подменяет
function drawHandleView(){const [type,prof,len,form]=['dType','dProf','dLen','dForm'].map(val);
  const {k,edge}=ORDER,b=edgeOf(ORDER);$('dHandle').innerHTML=drawHandle(type,+prof,+len,form,{k,edge});
  $('dHandleCap').innerHTML=`<b>Ручка ${handleName(type,+prof,+len,form)}</b> · ${form==='s'?'без сужения, под накладки':`с сужением, хвостовик под трубу Ø${TUBE_D} × 2`} · нож ${k} мм, линия заточки ${mmText(b)} мм от кромки, угол ${Math.round(edgeAngle(k,b))}°`;}
function drawViews(){const o=ORDER;
  if(!dPicked){const h=firstHandle(o);$('dType').value=h.type;$('dProf').value=h.prof;$('dLen').value=h.len;$('dForm').value=h.form;}
  $('dFront').innerHTML=drawFront(o);$('dTop').innerHTML=drawTop(o);$('dGap').textContent=`щель ${mmText(gapOf(o.k,o.play))} = нож ${o.k} + ход ${mmText(o.play)}`;
  $('dPlate').innerHTML=drawPlate(o);const logo=drawLogo(o);$('dLogo').innerHTML=logo;$('dLogoFig').hidden=!logo;
  $('dEar').innerHTML=drawEar(o);$('dStrut').innerHTML=drawStrut(o);$('dStrutFig').hidden=!(o.struts>0);drawHandleView();$('dTable').innerHTML=handleTable();}
['dType','dProf','dLen','dForm'].forEach(id=>$(id).addEventListener('change',()=>{dPicked=true;drawHandleView();}));

/* ---------- старт ---------- */
writeOrder();orderViews();tipsInit(()=>ORDER);
const JQ=new URLSearchParams(location.search).get('joint');if(JQ)jointShot(JQ);
