# Дровокол усиленный — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (способ выбрал Виталий, 27.12). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** новая скрытая страница `drovokol-usil-v5r8n/`: нож 10 мм при пластинах 5, пластина 480, ограничитель, одна распорка, боковины по желанию, размеры на картинках и два DXF.

**Architecture:** копия `drovokol-q7m4z/` в своей папке. Заказ делится на группы по толщине (`orderGroups`): у каждой свой лист, свой поток расчёта и свой DXF. Девять файлов раскладки не меняются ни на байт, меняются геометрия, заказ, картинки и вкладки.

**Tech Stack:** HTML, CSS, JavaScript без сборки; Web Worker; three.js r128 из `vendor/`; `tools/smoke.js` в Node; Playwright 1.64.1.

**Spec:** `docs/superpowers/specs/2026-12-27-shchepokol-2-design.md`. Рисунки: `.superpowers/shchepokol2/index.html` и `kolun2.html` (через локальный сервер).

## Global Constraints

- Папка `C:\Work\StartUp\landing-drovokol2`. Начать с новой ветки: `git fetch origin && git switch -c drovokol-usil origin/master` (`night-drovokol-271` отстала на 47 коммитов). Спека и план ещё не в git, идут первым коммитом первого тикета.
- Код — только по открытому тикету («делай #N»). Коммит и push — после «работает», поэтому шагов «Commit» нет. В `master` — по отдельной команде.
- `drovokol-q7m4z/` и `editor/` не меняем ни в одном файле. Ссылок на новую страницу нигде не ставим, в скрытое меню не добавляем.
- Пути ниже — от `drovokol-usil-v5r8n/`, кроме `tests/`, `package.json`, `CLAUDE.md`.
- Всё, что спека не называет, работает как в Дровоколе. Ничего со сторонних серверов. На 390 px прокрутки вбок нет.
- Размеры в мм, Y вверх, контур детали против часовой. «От стены» — от стенового края пластины (`plateX`), как в старом коде.
- Метка `?v=` одна у всех тегов страницы, перед каждым вливанием новая.
- Smoke: `node drovokol-usil-v5r8n/tools/smoke.js [geom|order|nest|pics]`, без аргумента — всё, цель до минуты. E2e: `NODE_OPTIONS=--use-system-ca npx playwright test tests/e2e/drovokol-usil.spec.js --project=desktop`.

**Тикеты:** #298 — задачи 1 и 2, #299 — 3, 4, 5, #301 — правка боковин и заточки (решения ниже), потом #300 — 6 и 7. Один тикет — одна сессия, без субагентов, в конце тикета один ревьюер. После задачи 1 страница в браузере ещё не работает, оживает после задачи 2.

## Review Focus

1. В заказе нет ножей или только ножи: пустая группа не мешает второй посчитаться и скачаться (задача 2).
2. Нож не лезет на свой обрезок: «Не помещается» только у ножа, DXF пластин доступен (задача 2).
3. Толщина ножа 10 → 5 → 10: выбранный лист ножа не теряется (задача 2).
4. Упал поток одной группы: сообщение, второй поток остановлен, кнопка снова «Рассчитать» (задача 2).
5. «Кромка», «Ширина» и «Длина распорки» пустые или вне границ: по расчёту или по границе, без NaN на картинках и в DXF (задача 2).

## Допущения (решения плана сверх спеки)

- Границы: ширина распорки 3…30, кромка 4…24, шаг 0,5; длина распорки 50…405. Вне границ — прижимается к границе. Пустые ширина и кромка = `null`, то есть по расчёту; пустое число полосок = 0.
- Ухо удлиняется целыми миллиметрами. Стрелка кончается за 2 мм до линии заточки.
- Имя полоски на раскладке — «Бк». У полоски `kind:'strut'`: так файлы раскладки не меняются.
- Болтов M6 — 2 на ручку, а не 3: отверстий Ø6,5 на хвостовике два с #271. На старой странице осталось 3, её не трогаем.
- Распорку сначала варим к одной пластине, пока второй нет, — спереди и сзади. Вторую пластину к распорке — только спереди: от края шейки до неё 8 мм, сзади 29, между пластинами электродом не достать.
- Smoke сверяет девять файлов раскладки с Дровоколом: общую ошибку надо чинить в двух местах.

**Решено после плана (Виталий, 27.12):** распорка в **34 мм** от стены, а не в 37: при 37 клык ударял в неё за 0,45° до вертикали, при 34 не достаёт (зазор 0,67 мм). При пластинах 8, 9 и 10 мм передний край в 35, 36 и 37, чтобы полоса не зашла за буквы; там клык касается её у самой вертикали. В черновиках `.superpowers/shchepokol2/` распорка нарисована ещё на старом месте.

**Решено 27.12 по ходу #298 (Виталий):** распорка длиннее, **405** вместо 380, — от 75 мм до самого верха пластины (480). В `index.html` и `kolun2.html` она ещё короткая, в `sborka.html` уже новая.

**Порядок сборки (Виталий, 27.12, картинки одобрил):** одна пластина → к ней распорка → варим с двух сторон → сверху вторая пластина → обе сразу в уши → варим пластины к ушам спереди → варим вторую пластину к распорке. Черновик: `.superpowers/shchepokol2/sborka.html`, кадры `sborka/list.png`. Тело тикета #300 писалось раньше: где расходится с задачами 6 и 7, верен план.

**Решено 27.12 после #299 (Виталий, тикет #301).** Где задачи 1–3 ниже говорят иначе, верно это:
- галочки `.hBar`, `.hWide`, кнопки `#barsAuto`, `#edgeNow`, функций `barsAuto`, `barsOf` и признака `bar` у ручки больше нет; `bars` в заказе — просто число, по умолчанию 0, `#barsNow` — «2 на один нож, он станет 20 мм»;
- уголков в гравировке нет, `engr` = слово, 3 отрезка стрелки, линия заточки; «ЛЕЗВИЕ» на 3 мм ближе к обуху (y −17…−9), до края ножа 3 мм;
- поля `#oEdge` больше нет; в блоке `#edgeBlock` под толщинами — `#edgeSum` и `#edgePicks`. В `ui.js` держится выбранный угол `ANGLE`, в `sharp.js`: `edgeFor(k,угол)`, `edgeGrade(угол)`, `edgePicksHtml(k)`, `edgeSumHtml(o)`; снятый угол — кривая `skin` из `barSizes(o)`;
- `asmSVG(…,{bars})` рисует полоску на сборках, `barEndSVG(o)` — нож с торца в `#barFig`; части разреза общие с подсказкой — `barParts` в `sharp.js`;
- новый `js/bar3d.js`: `bar3dHtml(o)` — нож в 3/4 целиком (`barWholeSVG`) и в разрезе (`barCutSVG`), плоским SVG без three.js; стоит в `#bar3dFig` («Заказ») и `#sharp3d` («Заточка»).

## Файлы

| Файл | Что с ним |
|---|---|
| `js/geom.js`, `js/engrave.js` | пластина, ухо, распорка, полоска, клык, линия заточки, уголки |
| `js/order.js`, `js/calc-run.js`, `js/calc-worker.js` | две толщины, два листа, группы, итоги, «Что купить» |
| `js/ear.js` (новый) | картинка уха с размерами (из `tips.js` уходит всё про ухо, строки 17–32) |
| `js/sharp.js` (новый) | разрезы вкладки «Заточка» |
| `js/view.js`, `js/tips.js`, `js/drawing.js`, `js/joint.js` | сборки, подсказки, чертежи, 3D |
| `js/ui.js`, `index.html`, `css/style.css` | поля, вкладки, две кнопки DXF |
| `js/{nest,columns,strip,turn,rows,search,pack,dxf,logo}.js` | копия байт в байт |
| `tools/smoke.js`, `tools/joint-shots.js`, `img/joint/` | проверка; съёмка 17 рисунков |
| `tests/e2e/drovokol-usil.spec.js` (новый), `package.json`, `CLAUDE.md` | тесты страницы, запуск smoke, строка о странице |

---

### Task 1: Копия страницы, геометрия, гравировка

**Files:** Create: папка — копия `drovokol-q7m4z/` без `img/joint/`, `tools/logo-build.js`, `tools/raskroy.js`. Modify: `js/geom.js`, `js/engrave.js`, `tools/smoke.js`, `index.html` (`title`, `h1`, `?v=`).

**Interfaces — Produces** (`geom.js`):
- `PLATE.H=480`, `PLATE.BRACE_Y=404`, `TENON.y=[20,240,460]`; `logoCuts(side,logo)` поднимает текст на 30 (`logo.js` не пересобирать).
- `gapOf(k=10,play=3)`; `earPart(t=5,k=10,play=3)` — «У», новое поле `len`; удлинение `2·max(0, ceil((k+play)/2 + t + 0,2 + 5 − 19))`.
- `STRUT={len:405,min:50,front:34,mid:277.5}`; `strutPart(len=405,w=13)` — «Р»; `strutAt(len,t)` → `{r0:r1−t, r1:max(front, 27+t), y0:mid−len/2, y1:mid+len/2}`, `r` — от стены.
- `BAR_W=12`; `barPart()` — «Бк», `HANDLE.BLADE_TO − HANDLE.BLADE_FROM` на `BAR_W`.
- `edgeAuto(k)` = `round(k/2/tg 17,5°)`; `edgeAngle(k,b)` = `2·atg(k/2/b)` в градусах.
- `handleName(type,prof,len,form,bar=false)`; `handlePart(type,prof,len,form='t',{k=10,edge=null,bar=false}={})`, новые поля `k`, `bar`, `edge` (число), `edgeLine=[[40,20−edge],[300,20−edge]]`; `bladeEdge=[[40,20],[300,20]]`.

- [ ] **Step 1: тесты.** В `smoke.js` разложить проверки по частям `geom, order, nest, pics` (аргументы запуска). Проверки алгоритмов раскладки (столбцы, поток, серия, перебор) не переносить: их держит старый smoke. Часть `geom`:

```js
for(const f of ['nest','columns','strip','turn','rows','search','pack','dxf','logo'])ok(fs.readFileSync(P+f+'.js').equals(fs.readFileSync(__dirname+'/../../drovokol-q7m4z/js/'+f+'.js')),f+'.js — как в Дровоколе');
{const p=run("platePart('R','none')"),b=bbox(p.pts),T=bbox(run("logoCuts('R','text')").flat()),I=bbox(run("logoCuts('R','icon')").flat());
  ok(near(b[2],104)&&near(b[3],480)&&near(p.holes[0][0],21)&&near(p.holes[0][1],459)&&simple(p.pts),'пластина 480, ось 79 / 459');
  ok(run('PLATE.BRACE_Y')===404&&run('TENON.y.join()')==='20,240,460','косынка 404, шипы 20/240/460');
  ok([[285,38],[225,35],[175,32],[125,29],[75,26]].every(([y,x])=>p.pts.some(q=>near(q[0],x)&&near(q[1],y))),'зубья на месте');
  ok(near(T[1],141,.1)&&near(T[3],393,.1)&&near(I[1],12,.1)&&near(I[3],63.3,.1),'надпись +30, значок на месте');}
const earOf=(t,k,p)=>{const e=run(`earPart(${t},${k},${p})`),[a,b]=e.cuts.map(bbox);return {e,len:e.len,inn:b[0]-a[2]+.4,out:b[2]-a[0]-.4,mid:(b[0]+b[2]-a[0]-a[2])/2,holes:e.holes.map(h=>h[0]).join(),d:Math.min(...e.holes.flatMap(h=>e.cuts.map(q=>c.polyDist(q)([h[0],h[1]])-h[2]/2)))};};
for(const [t,k,p,len,inn,out,mid,holes] of [[5,10,3,120,13,23,18,'20,38,82,100'],[8,10,3,122,13,29,21,'20,38,84,102'],[10,10,3,126,13,33,23,'20,38,88,106'],[10,10,6,130,16,36,26,'20,38,92,110'],[3,3,1,120,4,10,7,'20,38,82,100']]){const r=earOf(t,k,p);
  ok(r.len===len&&near(bbox(r.e.pts)[2],len)&&near(r.inn,inn)&&near(r.out,out)&&near(r.mid,mid)&&r.holes===holes,`ухо ${t}/${k}/${p}`);}
ok([3,4,5,6,7,8,9,10].every(t=>[3,6,10].every(k=>[1,3,6].every(p=>{const r=earOf(t,k,p);return r.d>=5-1e-6&&holesIn(r.e,3)&&simple(r.e.pts);}))),'ухо: от паза до отверстия ≥ 5 при всех толщинах');
{const H=['A','B'].flatMap(t=>[1,2,3,4,5].flatMap(p=>[60,70,80].flatMap(l=>['t','s'].map(f=>run(`handlePart('${t}',${p},${l},'${f}')`)))));
  ok(H.length===60&&H.every(h=>simple(h.pts)&&c.areaS(h.pts)>0&&holesIn(h,3)),'60 ножей: контур целый, против часовой');
  ok(H.every(h=>{const z=h.pts.filter(q=>q[0]>280&&q[0]<336&&q[1]>20.01);return near(Math.max(...z.map(q=>q[1])),44.33,.03)&&near(Math.min(...z.map(q=>q[0])),290.36,.03);}),'ограничитель на всех, остриё R2');}
ok([3,4,5,6,7,8,9,10].map(k=>run(`edgeAuto(${k})`)).join()==='5,6,8,10,11,13,14,16','кромка под 35°');
ok([[5,7],[10,7],[10,14],[10,16],[10,19]].map(q=>Math.round(run(`edgeAngle(${q})`))).join()==='39,71,39,35,29','углы заточки');
for(const k of [3,5,10])for(const e of [null,4,24])for(const b of [false,true]){const h=run(`handlePart('B',1,60,'s',{k:${k},edge:${e},bar:${b}})`),n=b?5:1,E=h.engr,y=20-(e??run(`edgeAuto(${k})`)),d=c.polyDist(h.pts);
  ok(E[E.length-n].join()===[40,y,300,y].join()&&E.slice(0,-n).every(z=>Math.max(z[1],z[3])<=y-2+1e-9)&&E.every(z=>[[z[0],z[1]],[z[2],z[3]]].every(q=>c.inPoly(q,h.pts)&&d(q)>=4-1e-9))&&JSON.stringify(h.pts)===JSON.stringify(run("handlePart('B',1,60,'s').pts")),`гравировка: нож ${k}, кромка ${e}, боковины ${b}`);}
{const s=bbox(run('strutPart()').pts),q=bbox(run('barPart()').pts),a=run('strutAt(405,5)');
  ok(near(s[2],405)&&near(s[3],13)&&near(q[2],260)&&near(q[3],12)&&[a.r0,a.r1,a.y0,a.y1].join()==='29,34,75,480'&&run('strutAt(50,5).y0')===252.5,'распорка 405 × 13 на месте, полоска 260 × 12');
  ok([3,4,5,6,7,8,9,10].every(t=>{const z=run(`strutAt(405,${t})`);return ['L','R'].every(s=>run(`logoCuts('${s}','all')`).flat().every(([x,y])=>{const r=s==='L'?x:100-x;return !(r>z.r0&&r<z.r1&&y>z.y0&&y<z.y1);}));}),'распорка не заходит на прорези лого');
  ok([3,4,5,6,7,8,9,10].map(t=>run(`strutAt(405,${t}).r1`)).join()==='34,34,34,34,34,35,36,37','распорка: 34 от стены, у толстых пластин 35–37');
  ok(['A','B'].every(t=>[1,2,3,4,5].every(p=>{for(let a=262;a<=270;a+=.25)if(run(`polyGap(handlePart('${t}',${p},60,'s').pts.map(q=>rotPt(q,${a},...PLATE_PIVOT)),rectPts(66,75,71,480))`)<=0)return false;return true;})),'клык не достаёт до распорки до самой вертикали');}
{const gap=k=>{const y=20-run(`edgeAuto(${k})`);let m=1e9;for(let a=90;a<=270;a++)m=Math.min(m,run(`polyGap(rectPts(40,${y-12},300,${y}).map(p=>rotPt(p,${a},...PLATE_PIVOT)),plateOutline(5))`));return m;};
  ok(gap(10)>=7-.01&&gap(8)>0&&gap(6)>0,'полоска не задевает пластины у ножей 6–10');}
```

- [ ] **Step 2:** `node drovokol-usil-v5r8n/tools/smoke.js geom` → FAIL: пластина 420, `edgeAuto is not defined`.
- [ ] **Step 3: `geom.js`.** Клык — функция `stopPts()`: (335,20), (326,38), дуга R2 у (289,45), дуга R3 у (300,20), шаг дуг 15°; вставить в контур между точкой излома на стороне лезвия и точкой (0,20).
- [ ] **Step 4: `engrave.js`, `bladeMark(h)`.** Порядок в `engr`: слово (на прежней высоте −14…−6, середина лезвия теперь x = 170), 3 отрезка стрелки с остриём на `20−edge−2`, линия заточки, у `bar` ещё 4 отрезка: уголки у (40, линия−12) и (300, линия−12) внутрь, плечи 8 мм.
- [ ] **Step 5:** smoke `geom` → всё `ok`.

### Task 2: Заказ: две толщины, два листа, боковины, распорка, два DXF

**Files:** `js/order.js`, `js/calc-run.js`, `js/calc-worker.js`, `js/ui.js`, `js/view.js` (`waitAll`), `index.html`, `css/style.css`, `package.json`; вызовы `earPart`, `gapOf`, `strutPart`, `STRUT.y` в `tips.js`, `drawing.js`, `joint.js` перевести на новые подписи, чтобы страница открывалась. Test: `tools/smoke.js`, Create `tests/e2e/drovokol-usil.spec.js`.

**Interfaces — Produces:**
- `METALS=[3…10]`; `ORDER_DEFAULT`: `t:5, k:10, sheet, sw, sl` как были, `kSheet:'1250x2500', kSW:1250, kSL:2500, gap:5, margin:10, place:'left', platesL:1, platesR:1, play:3, logo:'all', side:'both', ears:3, struts:1, strutL:405, strutW:null, edge:null, bars:null, handles:[{type:'B',prof:1,len:60,form:'s',bar:false,n:1}]`.
- `strutWOf(o)`, `edgeOf(o)`, `barsAuto(o)` (2 на нож с боковинами), `barsOf(o)`, `wideOf(o)` = `k+2t`, `axleLen(t,k,play)`. `normHandles` не складывает строки с разным `bar`.
- `sheetWH(o,id)`; `orderGroups(o)` → `[{id:'plates',t,title:'Пластины, 5 мм'},{id:'knife',t:k,title:'Нож, 10 мм'}]`, при `t===k` → `[{id:'all',t,title:'Все детали, 5 мм'}]` на листе пластин.
- `orderParts(o,id)`, без `id` — весь заказ; `orderItems(o,id)`, `runOrderGen(o,id,lim=LIMIT)`, `runOrder(o,id)`, `orderDxf(res)`; масса — по толщине группы.
- `groupTotals(results)` → `{sheets,mass,cut,pierces}`; `cut` — с гравировкой.
- `dxfName(o,id,d)` → `drovokol-usil-plastiny-5mm-2026-12-27.dxf`, `…-nozh-10mm-…`, `…-vse-5mm-…`; хвост края листа прежний.
- Поток получает `{o,id,lim}`. `waitAll([{title,step,done}])` → «Пластины, 5 мм · 12 с · полоса 136 мм; Нож, 10 мм · готово».

**Поля на странице:**

| Что | id | Поведение |
|---|---|---|
| Толщина пластин, ножа | `#oT`, `#oK` | 3…10 |
| Лист для пластин, для ножа | `#oSheet`, `#oKSheet`; свой: `#ownSheet` (`#oSW`, `#oSL`), `#ownKSheet` (`#oKSW`, `#oKSL`) | толщины равны — поля ножа `disabled`, значения остаются |
| Распорка | `#oStruts`, `#oStrutL`, `#oStrutW`, `#strutWarn` | в пустой ширине placeholder — щель; не равна щели — предупреждение |
| Кромка заточки, мм | `#oEdge`, `#edgeNow` | placeholder — по расчёту; рядом «угол 35°» |
| Ручка | в строке `.hBar`, `.hWide` («20 мм»); `#handWarn` | есть ручка A — «рукоять приходит к пластинам, берегите пальцы» |
| Полосок, шт | `#oBars`, `#barsAuto` («по ножам»), `#barsWarn` | вписали число — держится, пока не нажали «по ножам» |
| Лого | `#logoWarn` | пластины толще 6 и лого есть — «прорези 2 мм могут оплавиться, спросите у лазерщика» |
| Скачать DXF | `#bDxfP`, `#bDxfK` | подписи — `title` группы; у пустой группы неактивна; толщины равны — `#bDxfK` скрыта |

- [ ] **Step 1: smoke `order` и `nest`:**

```js
const N=d=>`normOrder({...ORDER_DEFAULT,${d}})`,G=(d,id)=>run(`orderParts(${N(d)},'${id}').map(p=>p.part.name+'×'+p.n).join()`),BAR="handles:[{type:'B',prof:1,len:60,form:'s',bar:true,n:2}]";
ok(G('','plates')==='Пл×1,Пп×1,У×3,Р×1'&&G('','knife')==='B1-60п×1','заказ по умолчанию по группам');
ok(run('orderGroups(ORDER_DEFAULT).map(g=>g.id+g.t).join()')==='plates5,knife10'&&run(`orderGroups(${N('k:5')}).map(g=>g.id+g.t).join()`)==='all5','группы по толщине');
ok(G(BAR,'plates').endsWith(',Бк×4')&&G(BAR,'knife')==='B1-60п+б×2'&&G(BAR+',bars:3','plates').endsWith(',Бк×3')&&!G(BAR+',bars:0','plates').includes('Бк')&&run('wideOf(ORDER_DEFAULT)')===20,'боковины: 2 на нож, своё число держится');
ok(run(`(o=>[o.strutL,o.strutW,o.edge,strutWOf(o),edgeOf(o)].join())(${N("strutL:999,strutW:'',edge:''")})`)==='405,,,13,16'&&run(`(o=>[o.strutL,o.strutW,o.edge].join())(${N('strutL:10,strutW:99,edge:1')})`)==='50,30,4','пустые и вне границ');
const P1=run("P1=runOrder(ORDER_DEFAULT,'plates')"),K1=run("K1=runOrder(ORDER_DEFAULT,'knife')"),dp=run('orderDxf(P1)'),dk=run('orderDxf(K1)'),cp=cutCount(dp),ck=cutCount(dk);
ok(cp.poly===54&&cp.circ===14&&!/8\r\nENGRAVE\r\n62/.test(dp)&&P1.stats.pierces===68,'DXF пластин: 6 деталей + 6 пазов + 42 прорези, 14 отверстий, без гравировки');
ok(ck.poly===1&&ck.circ===3&&(dk.match(/LINE\r\n8\r\nENGRAVE/g)||[]).length===run("handlePart('B',1,60,'s').engr.length")&&K1.stats.pierces===4,'DXF ножа: один контур, 3 отверстия, гравировка');
ok(near(P1.stats.mass,2.794,.002)&&near(K1.stats.mass,1.913,.002)&&run('groupTotals([P1,K1])').pierces===72,'масса по своей толщине, общий итог');
ok(JSON.stringify(run(`runOrder(${N("kSheet:'1000x2000'")},'plates').sheets`))===JSON.stringify(P1.sheets)&&run(`runOrder(${N("kSheet:'1000x2000'")},'knife').W`)!==K1.W,'лист ножа меняет только раскладку ножа');
ok(cutCount(run(`orderDxf(runOrder(${N('k:5')},'all'))`)).poly===55,'одна толщина: один DXF, все 7 деталей');
ok(run(`runOrder(${N('handles:[]')},'knife').empty`)&&run(`runOrder(${N('platesL:0,platesR:0,ears:0,struts:0')},'plates').empty`),'пустая группа не падает');
ok(run("(r=>r.too.join()==='B1-60п'&&!r.sheets.length)(runOrder(normOrder({...ORDER_DEFAULT,kSheet:'own',kSW:300,kSL:300}),'knife'))"),'нож не лезет на свой обрезок');
ok(run('buyList(ORDER_DEFAULT)').map(r=>r.size+'×'+r.n).join('; ')==='M12 × 45×1; M12×1; M12×2; до 1,5 мм×2; 200 мм×2; M6 / Ø6×2; под Ø10×6; до 5,5 мм, под Ø6×6','что купить');
// nest: 8 пластин, 12 ушей, 4 распорки, 16 ножей разной формы; layoutOK берёт лист группы
run("OB=normOrder({...ORDER_DEFAULT,platesL:4,platesR:4,ears:12,struts:4,handles:[['A',1,60],['B',1,60],['A',3,80],['B',5,70]].flatMap(([type,prof,len])=>['t','s'].map(form=>({type,prof,len,form,bar:form==='s',n:2})))})");
for(const place of ['left','right','bottom','top'])for(const id of ['plates','knife']){const r=run(`runOrder({...OB,place:'${place}'},'${id}')`);ok(!r.too.length&&layoutOK(r,run('OB'),id),`раскладка ${id}, ${place}: зазор и край соблюдены`);}
```

- [ ] **Step 2: e2e** (помощники `calc`, `fastSearch`, `openEditor` — как в `drovokol.spec.js`):
  - «открывается без ошибок и сторонних запросов»: значения полей = `ORDER_DEFAULT`, `#gapNow` «щель 13 мм», `#edgeNow` «угол 35°», `failed`, `errors`, `external` пустые;
  - «два листа и два файла»: в `#nestBox` блоки `[data-grp=plates]` и `[data-grp=knife]`, у каждого таблицы `.stats` и `.cuts`, под ними `.total`; `suggestedFilename()` = `/^drovokol-usil-plastiny-5mm-\d{4}-\d\d-\d\d\.dxf$/` и `/^drovokol-usil-nozh-10mm-…/`;
  - «толщина 10 → 5 → 10»: выбрать `#oKSheet` 1000x2000; при 5 поле неактивно, `#bDxfK` скрыта, `#bDxfP` «Все детали, 5 мм»; снова 10 — в поле 1000x2000;
  - «пустая группа»: `.hN` = 0 → `#bDxfP` активна, `#bDxfK` нет; пластины, уши, распорки 0 и нож 1 → наоборот;
  - «нож на обрезке 300 × 300»: `[data-grp=knife] .too` содержит «B1-60п», в `plates` `.too` нет, `#bDxfP` активна;
  - «поток ножа упал» (подменить `calc-worker.js` на `self.onmessage=e=>{if(e.data.id==='knife')throw new Error('упал')}`): «Расчёт не удался», `#nestRun` «Рассчитать» и активна, `page.workers()` пуст, обе кнопки DXF неактивны;
  - «боковины»: `.hBar` → `#oBars` 2; `.hN` 3 → 6; вписать 5 → `#barsWarn` виден, смена `.hN` число не трогает; `#barsAuto` → по ножам;
  - «распорка и кромка»: ширина 12 → `#strutWarn`, расчёт идёт; кромка 24 → «угол 24°»; очистить оба поля → 13 и 16 в placeholder, в DXF нет `NaN`;
  - «край листа не общий со старой страницей»: выбрать правый край → `localStorage['md-drv-place']` пуст.
- [ ] **Step 3:** smoke `order nest` и e2e → FAIL.
- [ ] **Step 4:** `order.js`, `calc-run.js`, `calc-worker.js` по Interfaces. `orderKey`: лист ножа входит в ключ только при разных толщинах, длина и ширина распорки — только когда распорок больше 0.
- [ ] **Step 5:** `index.html`, `css`, `ui.js`. Потоки всех групп стартуют сразу, результат показывается, когда готовы все; правка заказа или ошибка одного останавливает все. `makeCalc` принимает список: `save:[$('bDxfP'),$('bDxfK')]`. `PLACE_KEY='md-drvu-place'`. «+ ручка» добавляет B. Тексты «Металл один на весь заказ» и «Комплект на стену» переписать под две толщины и одну распорку; `CUT_NAMES.engrave` — «Гравировка ножа».
- [ ] **Step 6:** в `package.json`, `test:editor`: после smoke Дровокола добавить `node drovokol-usil-v5r8n/tools/smoke.js`.
- [ ] **Step 7:** smoke целиком и e2e → PASS. Полный расчёт по умолчанию без урезанного бюджета: пластины ~42 с, нож ~1 с.

### Task 3: Картинки «Заказа» и подсказки

**Files:** Create `js/ear.js`. Modify `js/view.js`, `js/tips.js`, `js/ui.js`, `index.html`, `css/style.css`. Test: `tools/smoke.js`, e2e.

**Interfaces — Produces:** `earSVG(o,hl=false)` (на `svg.ear` — `data-in`, `data-out`, `data-len`), `earPaint(box,o,hl)`; `asmBox(len)`; `asmSVG(type,prof,{form='s',len=60,boxLen=len,logo='all',side='both',t=5,k=10,edge=null,bar=false,strutL=0}={})`, `strutL` 0 — распорки нет. В `ui.js` `SEL={A:{prof,form,len,bar},B:{…}}`, `showAsm(type,patch)`.

- [ ] **Step 1: smoke `pics`:**

```js
const tx=h=>[...String(h).matchAll(/<text[^>]*>([^<]*)</g)].map(m=>m[1]),cntT=(h,s)=>tx(h).filter(q=>q===s).length;
{const a=run('earSVG(ORDER_DEFAULT)'),b=run('earSVG({...ORDER_DEFAULT,t:8,k:6,play:2})');
  ok(['ВНУТРИ 13','СНАРУЖИ 23','НОЖ 10'].every(s=>cntT(a,s)===1)&&cntT(a,'пластина 5')===2&&cntT(a,'прокладка 1,5')===2&&!tx(a).includes('18'),'ухо: внутри, снаружи, нож, прокладки');
  ok(['ВНУТРИ 8','СНАРУЖИ 24','НОЖ 6'].every(s=>cntT(b,s)===1)&&cntT(b,'пластина 8')===2&&cntT(b,'прокладка 1')===2,'ухо 8/6/2');}
for(const [t,l,r] of [['A',60,'240'],['B',70,'340'],['B',80,'440']]){const h=run(`asmSVG('${t}',1,{len:${l},strutL:405})`);
  ok(cntT(h,r)===(l===70?2:1)&&tx(h).includes('340')&&tx(h).includes('480')&&tx(h).includes('ограничитель')&&/class="strutline"/.test(h)&&/class="blade"/.test(h),`сборка ${t}1, ${l} см: размеры, ограничитель, линия, распорка`);}
ok(!/strutline/.test(run("asmSVG('B',1)")),'сборка: без распорки её контура нет');
```

  Подсказки: ключей 21 — прежние 14 и `knife, ksheet, kown, strutL, strutW, edge, bars`. Перенести старые проверки (у каждого ключа есть кнопка, текст и рисунок без NaN на четырёх заказах), в крайний заказ добавить `t:10,k:10,play:6`. `tipFig('bars',…)` содержит «1. Вырезать», «2. Приварить», «3. Снять угол», «4. Наточить»; текст `edge` — «с одной стороны».
- [ ] **Step 2: e2e:** «размеры на ухе» — смена `#oT`, `#oK`, `#oPlay` сразу меняет `data-in` и `data-out`, расчёт не нужен; «сборки» — длина B 60 → 80: `viewBox` A и B одинаковы, у B «440»; «ход ножа в фокусе подсвечивает пластины на ухе»; «390 px: вкладка „Заказ“ и открытая подсказка `bars` без прокрутки вбок».
- [ ] **Step 3:** → FAIL.
- [ ] **Step 4: `ear.js`** по черновику: пластины в пазах, нож, прокладки; «ВНУТРИ» красным, «СНАРУЖИ» синим, «НОЖ» снизу. Пластинам — класс `slot`: на нём держатся плавный ход и подсветка из `tips.js`. Ширина картинки до 640 px, длина уха в подписи — из `len`.
- [ ] **Step 5: `view.js`.** Рамка общая, по большей из двух длин. Кромка чёрная, линия заточки красная (`edgeLine`), распорка пунктиром за пластиной по `strutAt`. Под картинками: «Красная линия — досюда точить».
- [ ] **Step 6: `tips.js`.** Боковины — четыре разреза из `kolun2.html`: шов сзади 5 × 30 мм, спереди кусками по 30 вразбивку, торцы полностью, скос от 3 мм ниже линии до 6 мм выше.
- [ ] **Step 7:** smoke `pics` и e2e → PASS; глазами на 1440 и 390: подписи на ухе не налезают при 5/10/3, 3/3/1, 10/10/6.

### Task 4: «Чертежи»

**Files:** `js/drawing.js`, `js/ui.js` (`drawViews`, `drawHandleView`), `index.html`. Test: `tools/smoke.js`, e2e.

**Interfaces:** `drawHandle(type,prof,len,form,{k=10,edge=null}={})`, `drawAxle(S,y,t,g,k)`; остальные `draw…(o)` — как были.

- [ ] **Step 1: smoke `pics`** (помощник `has` из старого smoke):

```js
has('drawPlate(ORDER_DEFAULT)',['480','79','21','Ø13','R21','R10','R40','3 шипа 4 × 24'],'чертёж пластины');
has('drawEar(ORDER_DEFAULT)',['120','18','между серединами пазов','2 паза 5,4 × 24,4'],'чертёж уха');has('drawEar({...ORDER_DEFAULT,t:8})',['122','21','2 паза 8,4 × 24,4'],'чертёж уха: пластины 8');
has('drawStrut(ORDER_DEFAULT)',['405','13'],'распорка');has('drawStrut({...ORDER_DEFAULT,strutL:300,strutW:12})',['300','12'],'распорка: свой размер');
has('drawFront(ORDER_DEFAULT)',['480','23','нож, 10','пластина левая, 5','распорка'],'вид спереди');has('drawTop(ORDER_DEFAULT)',['13','5','нож, 10','распорка'],'вид сверху');
has("drawHandle('B',1,60,'s')",['340','240','40','260','300','25','16','R2','R3','2 отв. Ø6,5'],'ручка: ограничитель и линия заточки');has("drawHandle('B',1,60,'s',{edge:12})",['12'],'ручка: своя кромка');
ok(!/распорк|class="r"/.test(run('drawFront({...ORDER_DEFAULT,struts:0})+drawTop({...ORDER_DEFAULT,struts:0})')),'без распорки на видах её нет');
```

- [ ] **Step 2: e2e:** нож 10 → 8 меняет `#dGap` на «щель 11 = нож 8 + ход 3» и чертёж ручки (13); 0 распорок прячет `#dStrutFig`.
- [ ] **Step 3:** → FAIL. **Step 4:** перевести зашитые высоты на константы: холст `PLATE.H+42`, выноски у головы `H−29` и `H−42`, у косынки `BRACE_Y−7` и `−22`, у шипа `TENON.y[1]+52`; холсты уха и распорки — по длине детали. Размеры клыка — по точкам до скругления.
- [ ] **Step 5:** smoke, e2e → PASS; глазами: выноски не налезают на буквы и друг на друга.

### Task 5: «Заточка»

**Files:** Create `js/sharp.js`. Modify `index.html` (вкладка `#t-sharp` между «Чертежи» и «Варианты сборки», `#sharpBox`), `js/ui.js`, `css/style.css`. Test: `tools/smoke.js`, e2e.

**Interfaces — Produces:** `SHARP=[[5,7,'подходит'],[10,7,'тупо, мнёт дерево'],[10,14,'крепкая, как у колуна'],[10,16,'выбрано'],[10,19,'острее, но слабее']]`; `sharpSVG(k,b)`; `sharpHtml(o)` — карточки `figure[data-angle]`, первая «Ваш нож» по `o.k` и `edgeOf(o)`.

- [ ] **Step 1: smoke `pics`:**

```js
const ang=o=>[...run(`sharpHtml(${o})`).matchAll(/data-angle="(\d+)"/g)].map(m=>m[1]).join();
ok(ang('ORDER_DEFAULT')==='35,39,71,39,35,29'&&ang('{...ORDER_DEFAULT,k:6,edge:12}').startsWith('28,'),'заточка: «Ваш нож» и пять разрезов');
ok(/Ваш нож[\s\S]*подходит[\s\S]*тупо, мнёт дерево[\s\S]*как у колуна[\s\S]*выбрано[\s\S]*слабее/.test(run('sharpHtml(ORDER_DEFAULT)')),'заточка: порядок и подписи');
```

- [ ] **Step 2: e2e:** 6 карточек; `#oEdge` 24 → первая 24°, остальные прежние; на 390 px карточки столбцом, прокрутки вбок нет. **Step 3:** → FAIL.
- [ ] **Step 4:** разрез как в черновике: `(0,0) (k/2,b) (k/2,40) (−k/2,40) (−k/2,b)`, поле −20…20 × −8…44 у всех; угол красным, ширина кромки синим, красная линия на высоте `b`. Под карточками: «Точить с двух сторон. Линия на ноже только с одной, вторую разметьте сами». **Step 5:** → PASS.

### Task 6: «Варианты сборки»: с распоркой и без

**Files:** `js/joint.js`, `js/ui.js`, `index.html`, `tools/joint-shots.js`, `img/joint/R{0..8}.png`, `img/joint/N{0..7}.png`. Test: `tools/smoke.js`, e2e.

**Interfaces:** `JT=5, JK=10, JPLAY=3, JGAP=13`; `JOINTS`: `R` «С распоркой» (первый), `N` «Без распорки»; `jointState(id,k,knife,welds).insert` = `id==='R'`. Нож — `handlePart('B',1,60,'s')` толщиной `JK`.

Кадры R — по порядку сборки, сцену и ракурсы брать из черновика `sborka.html`:
0. одна пластина лежит, к ней подносим распорку; 1. распорка стоит на ребре вдоль шейки, верх вровень с верхом пластины; 2. электрод варит её спереди; 3. электрод варит сзади, с другой стороны; 4. сверху кладём вторую пластину; 5. обе сразу вставляем в уши; 6. варим шипы в ушах сзади; 7. варим вторую пластину к распорке спереди; 8. готово, с ножом.

Кадры N — прежний вариант А, щель 13.

**Решено 27.12 по ходу #300 (Виталий):** шипы в ушах сзади не варим. Кадр R6 и кадр N5 — пластины к ушам спереди, в наружном углу. Где в плане сказано иначе, верно это.

- [ ] **Step 1: smoke `pics`:** `JOINTS.map(j=>j.id).join('')==='RN'`, у `R` 9 рисунков, у `N` 8, все с подписями и файлами; `jointState('N',0,true,true).insert===false`, у `R` — `true`; `joint.js` не читает `ORDER`.
- [ ] **Step 2: e2e:** перенести четыре теста #255 (загрузка при открытии, ползунок и галочки, рисунок крупно, без three.js) на `R` и `N`. Новый — «без распорки её нет»: зелёных точек (`g>60 && g>1.3*r && g>1.2*b`) у `N` ноль и на холсте, и на всех 8 рисунках, у `R` на холсте и на кадрах 0–4 и 7 больше 200.
- [ ] **Step 3:** → FAIL. **Step 4: сцена.** Распорка — по `strutAt(405,5)`, всегда вместе с первой (левой) пластиной; ползунок «Разобрано» отводит вторую пластину по `kx` и обе — от ушей. Электрод с искрой — только на рисунках, в живом 3D его нет. Болт и шайбы — от `JGAP/2+JT`. Швы: первая пластина спереди `[82,110],[190,215],[295,325],[370,398],[440,465]`, сзади `[80,110],[150,180],[250,280],[350,380],[425,450]`; вторая — спереди `[82,110],[190,215],[295,325],[370,398]`. Спереди на высоте 150–170 шва не класть: там клык у самой вертикали цепляет катет 3 мм. Точки взгляда камер поднять примерно на 30 и добавить крупный ракурс на передние швы.
- [ ] **Step 5:** `node drovokol-usil-v5r8n/tools/joint-shots.js` → 17 картинок; smoke, e2e → PASS; просмотреть все 17 глазами.

### Task 7: Приёмка

**Files:** `tests/e2e/drovokol-usil.spec.js`, `CLAUDE.md`, `index.html` (`?v=`).

- [ ] **Step 1: e2e** «390 px: на всех шести вкладках `document.documentElement.scrollWidth <= clientWidth`», расчёт к этому времени сделан.
- [ ] **Step 2:** smoke страницы целиком и её e2e → PASS. `npm test`, `npm run test:editor` и тесты других изделий не гоняем: правка только в папке страницы (решение Виталия 27.12, правило в `CLAUDE.md`).
- [ ] **Step 3:** `git status --short drovokol-q7m4z editor` и `git diff origin/master --stat -- drovokol-q7m4z editor` → пусто.
- [ ] **Step 4: глазами,** 1440 и 390: ухо и обе сборки с размерами; «Рассчитать» и оба DXF; нож с боковинами; пластины 10 мм; тёмная тема.
- [ ] **Step 5:** в `CLAUDE.md` строка о папке («копия Дровокола; раскладка общая байт в байт, чинить в двух местах»); строка в таблице e2e и правило про тесты уже есть (#298).
- [ ] **Step 6:** новая `?v=`; ссылка `http://localhost:8000/drovokol-usil-v5r8n/`.
