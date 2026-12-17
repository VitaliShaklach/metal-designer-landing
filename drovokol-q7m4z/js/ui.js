/* ---------- страница дровокола: вкладки, панель заказа, «Рассчитать», DXF ---------- */
const $=id=>document.getElementById(id);
const fmt=(v,d=0)=>v.toLocaleString('ru-RU',{minimumFractionDigits:d,maximumFractionDigits:d});
// память браузера — копия store из editor/mangal/js/ui.js: закрыта или в ней мусор — null
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k)||'null');localStorage.setItem(k,JSON.stringify(v));}catch(e){return null;}};
// заказ при открытии — по умолчанию, в браузере не запоминаем (решение грилинга 4); помним только край листа, как в мангале (#260)
const PLACE_KEY='md-drv-place';
let ORDER=normOrder({...ORDER_DEFAULT,place:store(PLACE_KEY)});

/* ---------- вкладки (как у мангала и коня): клик и стрелки ---------- */
const TABS=[...document.querySelectorAll('.tabbar [role=tab]')];
function showTab(k){TABS.forEach(b=>{const on=b.dataset.tab===k;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;$('tab-'+b.dataset.tab).hidden=!on;});
  if(k==='draw')drawViews();
  if(k==='joint')jointOpen();}
TABS.forEach((b,i)=>{b.addEventListener('click',()=>showTab(b.dataset.tab));
  b.addEventListener('keydown',e=>{const d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;if(!d)return;const n=TABS[(i+d+TABS.length)%TABS.length];n.focus();showTab(n.dataset.tab);});});

/* ---------- панель заказа ---------- */
const val=id=>$(id)?$(id).value:undefined;
function readOrder(){return normOrder({t:val('oT'),sheet:val('oSheet'),sw:val('oSW'),sl:val('oSL'),gap:val('oGap'),margin:val('oMargin'),place:val('oPlace'),
  platesL:val('oPlatesL'),platesR:val('oPlatesR'),play:val('oPlay'),logo:val('oLogo'),side:val('oSide'),
  ears:val('oEars'),struts:val('oStruts'),handles:readHandles()},ORDER);}
// поля — по заказу: пустое и отрицательное после ввода показывается тем, чем считается (0 или прошлое значение)
function writeOrder(){const o=ORDER,set=(id,v)=>{const e=$(id);if(e&&e.value!==String(v))e.value=v;};
  set('oT',o.t);set('oSheet',o.sheet);set('oSW',o.sw);set('oSL',o.sl);set('oGap',o.gap);set('oMargin',o.margin);set('oPlace',o.place);set('oPlatesL',o.platesL);set('oPlatesR',o.platesR);
  set('oLogo',o.logo);set('oSide',o.side);set('oEars',o.ears);set('oStruts',o.struts);set('oPlay',o.play);}
// любое изменение заказа: результат «Рассчитать» сверяется с новым ключом (устарел — убирается, идущий расчёт бросается вместе с потоком), картинки и «Что купить» — сразу
function onOrderChange(){ORDER=readOrder();CALC.check();if(!CALC.held())workerStop();orderViews();if(!$('tab-draw').hidden)drawViews();}
// всё, что видно по заказу без кнопки: щель, пластины с лого, картинки сборки, ухо, «Что купить»
function orderViews(){const o=ORDER,L=buyList(o);
  $('ownSheet').hidden=o.sheet!=='own';$('oSide').disabled=o.logo==='none';$('gapNow').textContent=`щель ${mmText(gapOf(o.t,o.play))} мм`;
  for(const s of ['L','R'])$('plate'+s).innerHTML=partSVG(platePart(s,plateLogo(o,s),o.t),{m:8,title:s==='L'?'Левая пластина, стена слева':'Правая пластина, стена справа'});
  showAsm('A',SEL.A);showAsm('B',SEL.B);earPaint($('earSvg'),o,tipHL());tipsRefresh();
  $('buyBox').innerHTML=L.length?`<table class="buy"><thead><tr><th>Что</th><th>Размер</th><th>Штук</th></tr></thead><tbody>${L.map(r=>`<tr><td>${escH(r.name)}</td><td>${escH(r.size)}</td><td>${r.n}</td></tr>`).join('')}</tbody></table>`:'<p class="empty">Покупать нечего: в заказе нет деталей</p>';}
$('panel').addEventListener('input',onOrderChange);
$('oPlace').addEventListener('change',()=>{onOrderChange();store(PLACE_KEY,ORDER.place);});   // «Размещение» — не в панели, а рядом с «Рассчитать»
$('panel').addEventListener('change',()=>{onOrderChange();writeOrder();});

/* ---------- ручки: картинки сборки, миниатюры A1–B5, строки заказа ---------- */
const SEL={A:1,B:1},FORM={A:'s',B:'s'};   // профиль и сужение на картинке сборки своего типа; по умолчанию — как ручки заказа по умолчанию
function showAsm(type,prof,form=FORM[type]){SEL[type]=prof;FORM[type]=form;$('asm'+type).innerHTML=asmSVG(type,prof,{form,logo:ORDER.logo,side:ORDER.side});
  document.querySelectorAll(`#thumbs [data-thumb^="${type}"]`).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.thumb===type+prof)));}
$('thumbs').innerHTML=['A','B'].map(t=>`<div class="trow"><span class="tlab">${t}</span>${[1,2,3,4,5].map(p=>
  `<button type="button" class="thumbbtn" data-thumb="${t}${p}" aria-pressed="false" title="${t}${p}: угол ${HANDLE_PROFILES[p].angle}°, переход ${HANDLE_PROFILES[p].stub}">${thumbSVG(t,p)}<span>${t}${p} · ${HANDLE_PROFILES[p].angle}°</span></button>`).join('')}</div>`).join('');
$('thumbs').addEventListener('click',e=>{const b=e.target.closest('[data-thumb]');if(b)showAsm(b.dataset.thumb[0],+b.dataset.thumb[1]);});
const opts=(L,v,f=x=>x)=>L.map(x=>`<option value="${x}"${String(x)===String(v)?' selected':''}>${f(x)}</option>`).join('');
function hrowHtml(h){return `<div class="hrow"><select class="hType" aria-label="Тип ручки">${opts(['A','B'],h.type)}</select>`
  +`<select class="hProf" aria-label="Профиль">${opts([1,2,3,4,5],h.prof)}</select>`
  +`<select class="hLen" aria-label="Длина, см">${opts(HANDLE_LENS,h.len,x=>x+' см')}</select>`
  +`<select class="hForm" aria-label="Сужение">${opts(['t','s'],h.form,x=>x==='s'?'без сужения':'с сужением')}</select>`
  +`<span class="hx">×</span><input class="inp hN" type="number" min="0" step="1" value="${h.n}" aria-label="Штук">`
  +`<button type="button" class="hDel" aria-label="Удалить строку">✕</button></div>`;}
// строки ручек как в панели (одинаковые складывает normOrder)
const readHandles=()=>[...document.querySelectorAll('#hrows .hrow')].map(r=>({type:r.querySelector('.hType').value,prof:+r.querySelector('.hProf').value,len:+r.querySelector('.hLen').value,form:r.querySelector('.hForm').value,n:r.querySelector('.hN').value}));
const rowAsm=r=>showAsm(r.querySelector('.hType').value,+r.querySelector('.hProf').value,r.querySelector('.hForm').value);
$('hrows').innerHTML=ORDER.handles.map(hrowHtml).join('');
// клик и фокус по строке, смена типа, профиля или сужения — картинка своего типа показывает эту ручку
$('hrows').addEventListener('focusin',e=>{const r=e.target.closest('.hrow');if(r)rowAsm(r);});
$('hrows').addEventListener('click',e=>{const r=e.target.closest('.hrow');if(!r)return;if(e.target.closest('.hDel')){r.remove();onOrderChange();return;}rowAsm(r);});
$('hrows').addEventListener('change',e=>{const r=e.target.closest('.hrow');if(r&&e.target.matches('.hType,.hProf,.hForm'))rowAsm(r);if(e.target.matches('.hN')){const n=cnt(e.target.value);if(e.target.value!==String(n))e.target.value=n;}});
$('hAdd').addEventListener('click',()=>{$('hrows').insertAdjacentHTML('beforeend',hrowHtml({type:'A',prof:SEL.A,len:60,form:FORM.A,n:1}));onOrderChange();});

/* ---------- «Лазер · DXF»: «Рассчитать» — общий makeCalc (editor/common/calc.js); считает отдельный поток calc-worker.js (#261) ---------- */
let RESULT=null;   // {res, o} — показанный результат
const groupNames=L=>{const m=new Map();L.forEach(n=>m.set(n,(m.get(n)||0)+1));return [...m].map(([n,k])=>`${n} × ${k}`).join(', ');};
const CUT_NAMES={outline:'Наружные контуры',holes:'Отверстия (круглые)',slots:'Пазы в ушах',text:'Текст лого',logo:'Лого',engrave:'Гравировка «ЛЕЗВИЕ»'};
function cutsHtml(c){const m=v=>fmt(v/1000,2),tr=(a,td='td')=>'<tr>'+a.map(x=>`<${td}>${x}</${td}>`).join('')+'</tr>';
  return `<table class="cuts">${tr(['Что','Метров','Штук','На 1 шт'],'th')}${c.rows.map(r=>tr([CUT_NAMES[r.key],m(r.mm),r.n,r.each==null?'—':m(r.each)])).join('')}${tr(['Всего',m(c.total),'—','—'])}</table>`;}
function resultHtml(res,o){if(res.empty)return '<p class="empty">Нечего резать: во вкладке «Заказ» все количества — 0</p>';
  const s=res.stats,size=`${Math.min(res.W,res.H)} × ${Math.max(res.W,res.H)}`,too=res.too.length?`<p class="too">Не помещается на лист ${size}: ${escH(groupNames(res.too))}</p>`:'';
  if(!res.sheets.length)return too+'<p class="empty">Нечего резать: ни одна деталь не помещается на лист</p>';
  const kinds=Object.entries(s.byKind).map(([n,k])=>`${escH(n)} × ${k}`).join(', ');
  const rows=[['Листов',`${s.sheets} · ${size} мм`],[`Занято${s.sheets>1?' на последнем листе':''} (с отступом от края)`,`${s.box[0]} × ${s.box[1]} мм`],['Заполнение листа (среднее)',fmt(s.fill*100)+' %'],['Деталей',kinds],
    ['Врезок (контур и каждое отверстие)',fmt(s.pierces)],['Масса металла (сталь, '+o.t+' мм)',fmt(s.mass,1)+' кг']];
  return too+`<table class="stats">${rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>`+cutsHtml(s.cuts)
    +res.sheets.map((sh,i)=>`<figure class="sheet"><figcaption>Лист ${i+1} из ${res.sheets.length} · деталей ${sh.items.length} · заполнение ${fmt(sh.used*100)} %</figcaption>${sheetSVG(sh,res.W,res.H)}</figure>`).join('');}
// поток — с той же меткой ?v=, что у ui.js: после выкладки страница не возьмёт из кеша старый расчёт
const WORKER_URL=new URL('calc-worker.js'+new URL(document.currentScript.src).search,document.currentScript.src).href;
let WORKER=null;   // идущий поток; ответы любого другого (брошенного) не принимаются
const workerStop=()=>{if(WORKER){WORKER.terminate();WORKER=null;}};
const CALC=makeCalc({btn:$('nestRun'),box:$('nestBox'),save:$('bDxf'),wait:$('nestWait'),key:()=>orderKey(ORDER),
  run(done,live){const o=ORDER;workerStop();$('nestCnt').textContent='';
    // поток не запустился или упал — кнопка снова «Рассчитать», вместо результата сообщение, а не вечное «Считаю…»
    const fail=()=>{workerStop();$('nestCnt').textContent='';CALC.stale();$('nestBox').innerHTML='<p class="too">Расчёт не удался. Нажмите «Рассчитать» ещё раз или обновите страницу</p>';};
    let w;try{w=WORKER=new Worker(WORKER_URL);}catch(e){fail();return;}
    w.onerror=e=>{e.preventDefault();if(WORKER===w)fail();};
    w.onmessage=({data:d})=>{if(WORKER!==w)return;if(!live()){workerStop();return;}
      if(d.step){$('nestCnt').textContent=waitText(d.step);return;}
      workerStop();$('nestCnt').textContent='';const res=d.res;let html;try{html=resultHtml(res,o);}catch(e){fail();throw e;}
      if(done(html)){RESULT={res,o};if(!res.sheets.length)$('bDxf').disabled=true;}};   // нечего резать — DXF неактивна
    w.postMessage({o,lim:LIMIT});}});
function saveText(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.rel='noopener';a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);}
$('bDxf').addEventListener('click',()=>{CALC.check();if(!CALC.ready()||!RESULT||!RESULT.res.sheets.length)return;saveText(dxfName(RESULT.o),orderDxf(RESULT.res,RESULT.o),'application/dxf');});

/* ---------- «Чертежи»: всё по текущему заказу, без «Рассчитать»; рисуется при показе вкладки и смене заказа ---------- */
let dPicked=false;   // ручку выбрали в самой вкладке — заказ её больше не подменяет
function drawHandleView(){const [type,prof,len,form]=['dType','dProf','dLen','dForm'].map(val);
  $('dHandle').innerHTML=drawHandle(type,+prof,+len,form);
  $('dHandleCap').innerHTML=`<b>Ручка ${handleName(type,+prof,+len,form)}</b> · ${form==='s'?'без сужения, под накладки':`с сужением, хвостовик под трубу Ø${TUBE_D} × 2`}`;}
function drawViews(){const o=ORDER;
  if(!dPicked){const h=firstHandle(o);$('dType').value=h.type;$('dProf').value=h.prof;$('dLen').value=h.len;$('dForm').value=h.form;}
  $('dFront').innerHTML=drawFront(o);$('dTop').innerHTML=drawTop(o);$('dGap').textContent=`щель ${mmText(gapOf(o.t,o.play))} = нож ${o.t} + ход ${mmText(o.play)}`;
  $('dPlate').innerHTML=drawPlate(o);const logo=drawLogo(o);$('dLogo').innerHTML=logo;$('dLogoFig').hidden=!logo;
  $('dEar').innerHTML=drawEar(o);$('dStrut').innerHTML=drawStrut(o);$('dStrutFig').hidden=!(o.struts>0);drawHandleView();$('dTable').innerHTML=handleTable();}
['dType','dProf','dLen','dForm'].forEach(id=>$(id).addEventListener('change',()=>{dPicked=true;drawHandleView();}));

/* ---------- старт ---------- */
writeOrder();orderViews();tipsInit(()=>ORDER);
const JQ=new URLSearchParams(location.search).get('joint');if(JQ)jointShot(JQ);
