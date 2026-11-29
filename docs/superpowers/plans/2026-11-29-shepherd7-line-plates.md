# Овчарка 7 — плиты по линиям обводки: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Node-скрипт разработки, который из файла разметки мастерской (линии Виталия на модели Овчарки 7) собирает фигуру из плоских плит «Овчарка 7 — плиты N» в выпадашке и отчёт.

**Architecture:** Чистые функции сборщика — `shepherd-v6j3w/tools/lp-core.js` (штрихи → сеть узлов и рёбер → куски поверхности модели → плоскости → узлы в 3D → плиты `{V,P}`), тесты на синтетике (куб) — `tools/lp-core.test.js`. CLI `tools/line-plates.js` грузит модель оригинала (`js/orig-shepherd5.js`) и сайтовые `tlines.js` + `ow-core.js` через `vm` (как `make-shepherd.js`), пишет плиты в `tools/lineplates/`, дальше — существующий `make-shepherd.js` (вариант `plates:true`) делает `js/plates-<id>.js`, отчёт и картинки; фигура и калька «Обводка» регистрируются в `js/figures.js`.

**Tech Stack:** Node (без новых зависимостей), `node:test`, сайтовые модули через `vm`, three.js r128 на странице (без изменений).

**Spec:** `docs/superpowers/specs/2026-11-29-shepherd7-line-plates-design.md` (таблицы «Решения» Р1–Р6 и «Решения грилинга» Г1–Г8 — закон).

## Global Constraints

- Тикет: перед первой правкой номер открытого тикета в `.claude/ticket` (хук). Код — только с тикетом.
- Править можно: `shepherd-v6j3w/tools/` (новые `lp-core.js`, `lp-core.test.js`, `line-plates.js`, папка `lineplates/`; `make-shepherd.js`, `smoke.js`), `shepherd-v6j3w/js/figures.js`, новые `shepherd-v6j3w/js/plates-shepherd7p<N>.js`, `shepherd-v6j3w/js/trace-shepherd7p<N>o.js`, `shepherd-v6j3w/index.html` (только метки `?v=`). `from-dev/` — только читать. Овчарки 1–6, мастерскую, формат разметки — не менять.
- Числа из спеки: край плиты от линии ≤ **3 мм** (Р2); щель — притянуть ≤ **6 мм**; продлить конец 6–**25 мм** (Г1); обрезок < **3 см²** → к соседу (Р5); мелкая плита < **15 см²**; отклонение: зелёный ≤ **6 мм**, жёлтый 6–**15**, красный > 15 (Г6); почти совпадающие линии ≤ **4 мм** — слить; упрощение «Карандаша» — **3 мм**; «1 в 1» — край на шве текстуры в пределах **3 мм** (Г5). Все — параметры CLI с этими значениями по умолчанию.
- Плита = ровно кусок между линиями; сборщик сам по кривизне **не режет** (Р1, анти-цель).
- Симметрия: линии с обоих боков складываются (Г3); кусок через x = 0 без линии по середине — одна симметричная плита (Г8); итог строго симметричен.
- id фигуры `shepherd7p<N>`, имя «Овчарка 7 — плиты N»; каждый круг — новая фигура, прошлые остаются (решение Виталия).
- Детерминированно: тот же файл разметки → те же файлы.
- Код сайта — плотные однострочники: **не вставлять `//` посреди строки**; после правки JS — `node --check`. Поменялся `js/` или `css/` страницы — метка `?v=` во всех `<script>`/`<link>` `shepherd-v6j3w/index.html` (`2026-11-29<буква>` → следующая буква, иначе `2026-11-29a`).
- Проверки перед коммитом: `NODE_OPTIONS=--use-system-ca npm test`; `node --test shepherd-v6j3w/tools/*.test.js`; `NODE_OPTIONS=--use-system-ca npm run test:editor` (~30 мин, фоном); e2e мастерской `npx playwright test tests/e2e/shepherd-flat.spec.js tests/e2e/shepherd-light.spec.js --project=desktop`.

## Review Focus

1. **Штрих с точками мимо модели** (луч не лёг на поверхность, `owNear` → null) — сегмент пропускается, в отчёт «не легло N точек», сборка не падает. Тест — Task 2.
2. **Кусок с двумя углами** (две линии сходятся в обоих концах — «линза») — углы плиты берутся из всех узлов границы, включая углы ломаных; кусок с < 3 узлами → к соседу как обрезок, не вырожденная плита. Тест — Task 3.
3. **Узел на ≥ 4 почти параллельных плоскостях** — МНК плохо обусловлен, узел «улетает»: если решение дальше 10 мм от исходной точки — взять среднее проекций на плоскости и пометить в отчёт. Тест — Task 4.
4. **Замкнутый штрих (`closed:true`) внутри куска** — островок (Г2), а не потеря линии. Тест — Task 3.
5. **Файл не той фигуры** (`ow.id` ≠ `shepherd7_orig` или `ow.src` = `'file'`) — понятная ошибка «разметка для …, а сборщик — для Овчарки 7», выход с кодом 1. Тест — Task 5.

---

### Task 1: Штрихи — фильтр, зеркало, упрощение, слияние дублей

**Files:**
- Create: `shepherd-v6j3w/tools/lp-core.js`
- Test: `shepherd-v6j3w/tools/lp-core.test.js`

**Interfaces:**
- Produces: `lpStrokes(mk:Array<{k,pts,closed?}>, o?:{simp=3, axis=1}) → Array<{pts:[x,y,z][], closed:boolean, src:number, mir:boolean}>` — без `cross`; `pen` упрощён Дуглас — Пекером (`simp` мм; можно взять `tvSimplify` из `tools/trace-variants.js`), `line` — точки как есть; плюс зеркальные (x → −x) для штрихов, не лежащих целиком в `axis` мм от x = 0 (как `mkMirror` в `js/markup.js`). `lpMergeDup(S, tol=4) → {S, merged:number}` — штрих, который на всей длине ближе `tol` к другому (с шагом 1 мм), выбрасывается (остаётся более длинный). `module.exports` — все `lp*` функции (CommonJS, файл только для Node).

- [ ] **Step 1: Write the failing tests**

```js
test('lpStrokes: cross выброшен, зеркало добавлено, на оси не двоится',()=>{
  const S=lpStrokes([{k:'line',pts:[[10,0,0],[10,10,0]]},{k:'cross',pts:[[0,0,0],[1,1,1]]},{k:'line',pts:[[0.5,0,0],[0.5,9,0]]}]);
  assert.equal(S.length,3); assert.deepEqual(S.find(s=>s.mir).pts[0],[-10,0,0]); });
test('lpStrokes: pen упрощён до углов (3 мм)',()=>{ const pts=[];for(let i=0;i<=100;i++)pts.push([i,i<50?0:i-50+0.5*Math.sin(i),0]);
  const s=lpStrokes([{k:'pen',pts}]).find(x=>!x.mir); assert.ok(s.pts.length<=4); });
test('lpMergeDup: параллельная в 3 мм сливается, в 6 мм — нет',()=>{
  assert.equal(lpMergeDup([{pts:[[0,0,0],[100,0,0]]},{pts:[[0,3,0],[100,3,0]]}]).merged,1);
  assert.equal(lpMergeDup([{pts:[[0,0,0],[100,0,0]]},{pts:[[0,6,0],[100,6,0]]}]).merged,0); });
```

- [ ] **Step 2: Run — FAIL** (`node --test shepherd-v6j3w/tools/lp-core.test.js` → `lpStrokes is not a function`)
- [ ] **Step 3: Implement `lpStrokes`, `lpMergeDup` в `lp-core.js`**
- [ ] **Step 4: Run — PASS**
- [ ] **Step 5: Commit** — `git add shepherd-v6j3w/tools/lp-core.js shepherd-v6j3w/tools/lp-core.test.js`; «Сборщик плит: штрихи — зеркало, упрощение, дубли (#<N>)»

### Task 2: Сеть — узлы, пересечения, притягивание, продление

**Files:**
- Modify: `shepherd-v6j3w/tools/lp-core.js`
- Test: `shepherd-v6j3w/tools/lp-core.test.js`

**Interfaces:**
- Consumes: штрихи `lpStrokes`/`lpMergeDup` (Task 1).
- Produces: `lpNetwork(S, o?:{snap=6, ext=25}) → {N:[x,y,z][], E:Array<{a:number,b:number}>, ext:Array<{at:[x,y,z],len:number}>, hang:Array<{at:[x,y,z],gap:number}>}` — узлы: вершины штрихов + пересечения отрезков (в 3D: ближайшие точки двух отрезков ≤ `snap`, узел — середина) ; узлы ближе 1 мм — один; конец штриха в ≤ `snap` от чужого отрезка — узел на отрезке (отрезок делится); в (`snap`, `ext`] по направлению последнего отрезка до первого встреченного (луч — отрезок длиной `ext`, встреча — ≤ `snap`) — продлить новым ребром, в `ext`; иначе — в `hang`. Рёбра — отрезки между соседними узлами штриха.
- Produces: `lpDrape(N, near:(p)=>{p,n,tri}|null) → {N2, miss:number}` — каждый узел на ближайшую точку модели (`near` в CLI — `owNear(G,p,8)||owNear(G,p,40)`); null → узел как был, `miss++`.

- [ ] **Step 1: Write the failing tests**

```js
test('lpNetwork: крест из двух отрезков — 5 узлов, 4 ребра',()=>{ const n=lpNetwork([{pts:[[0,0,0],[100,0,0]]},{pts:[[50,-50,0],[50,50,0]]}]);
  assert.equal(n.N.length,5); assert.equal(n.E.length,4); });
test('lpNetwork: недотянут на 4 мм — притянут (узел на чужом отрезке), без ext/hang',()=>{
  const n=lpNetwork([{pts:[[0,0,0],[100,0,0]]},{pts:[[50,4,0],[50,60,0]]}]); assert.equal(n.ext.length+n.hang.length,0); assert.equal(n.E.length,3); });
test('lpNetwork: недотянут на 20 мм — продлён (ext), на 40 — висячий (hang)',()=>{
  assert.equal(lpNetwork([{pts:[[0,0,0],[100,0,0]]},{pts:[[50,20,0],[50,60,0]]}]).ext.length,1);
  assert.equal(lpNetwork([{pts:[[0,0,0],[100,0,0]]},{pts:[[50,40,0],[50,90,0]]}]).hang.length,1); });
test('lpDrape: точка мимо модели — miss, не падает',()=>{ const r=lpDrape([[0,0,0],[9,9,9]],p=>p[0]?null:{p,n:[0,0,1],tri:0}); assert.equal(r.miss,1); });
```

- [ ] **Step 2: Run — FAIL**
- [ ] **Step 3: Implement `lpNetwork`, `lpDrape`** — поиск пересечений перебором пар отрезков с отсевом по габаритам (≤ ~2000 отрезков на `.14`, этого хватает).
- [ ] **Step 4: Run — PASS**
- [ ] **Step 5: Commit** — «Сборщик плит: сеть линий — пересечения, щели, продление (#<N>)»

### Task 3: Куски поверхности — разрез модели сетью, контуры, островки, обрезки

**Files:**
- Modify: `shepherd-v6j3w/tools/lp-core.js`
- Test: `shepherd-v6j3w/tools/lp-core.test.js`

**Interfaces:**
- Consumes: `{N,E}` (Task 2, узлы уже на модели); модель `M={V:Float32Array|number[], F:Uint32Array|number[]}` (мм, кадр фигуры); `near` (как в Task 2).
- Produces: `lpRegions(M, net, near, o?:{sliver=300 /* мм² */}) → {lab:Int32Array /* кусок треугольника */, R:Array<{tris:number[], area:number, loops:number[][] /* узлы контура по порядку; [0] — внешний, остальные — островки внутри */}>, merged:number /* обрезков приклеено */, inner:number /* рёбер внутри одного куска (линия не делит) */}`.
  Резать: рёбра сети положить на модель с шагом 1 мм (`near`), треугольники под путём — стена (+ соседи по рёбрам, чтобы стена была без щелей); заливка по рёбрам треугольников; стену раздать соседним кускам (BFS). Сторону ребра сети определить по меткам треугольников слева/справа от его середины (нормаль модели × направление ребра, отступ 3 мм). Ребро с одним и тем же куском по обе стороны — `inner` (линия не делит). Контур куска — цепочка его граничных рёбер по узлам. Кусок площадью < `sliver` или с < 3 узлами на внешнем контуре → к соседу с самой длинной общей границей (`merged`).
  Сварка вершин модели по положению (UV-швы делят вершины) — до заливки, как в прототипе `.superpowers/head7/build.js`.

- [ ] **Step 1: Write the failing tests** — модель: куб 100 мм, каждая грань разбита на сетку 10×10 (2 треугольника на клетку); `near` — ближайшая точка на кубе.

```js
test('lpRegions: линии по 12 рёбрам куба — 6 кусков, у каждого контур из 4 узлов',()=>{ const r=lpRegions(CUBE,lpNetwork(cubeEdges()),nearCube);
  assert.equal(r.R.length,6); r.R.forEach(x=>assert.equal(x.loops[0].length,4)); });
test('lpRegions: + диагональ одной грани — 7 кусков',()=>{ assert.equal(lpRegions(CUBE,lpNetwork([...cubeEdges(),{pts:[[0,0,100],[100,100,100]]}]),nearCube).R.length,7); });
test('lpRegions: замкнутый квадрат 40 мм внутри грани — островок (loops.length 2 у внешней)',()=>{
  const r=lpRegions(CUBE,lpNetwork([...cubeEdges(),{pts:[[30,30,100],[70,30,100],[70,70,100],[30,70,100]],closed:true}]),nearCube);
  assert.equal(r.R.length,7); assert.ok(r.R.some(x=>x.loops.length===2)); });
test('lpRegions: «линза» и треугольник-обрезок 1 см² — приклеены к соседу',()=>{ /* две линии на грани с общими концами + перелёт на 10 мм через ребро */
  const r=lpRegions(CUBE,lpNetwork([...cubeEdges(),{pts:[[0,50,100],[100,50,100]]},{pts:[[0,50,100],[50,52,100],[100,50,100]]}]),nearCube); assert.equal(r.R.length,7); assert.ok(r.merged>=1); });
```

- [ ] **Step 2: Run — FAIL**
- [ ] **Step 3: Implement `lpRegions`**
- [ ] **Step 4: Run — PASS**
- [ ] **Step 5: Commit** — «Сборщик плит: куски поверхности по сети, островки, обрезки (#<N>)»

### Task 4: Плоскости, узлы в 3D, симметрия → плиты `{V,P}`

**Files:**
- Modify: `shepherd-v6j3w/tools/lp-core.js`
- Test: `shepherd-v6j3w/tools/lp-core.test.js`

**Interfaces:**
- Consumes: `M`, `{N}` (Task 2), `lpRegions` (Task 3).
- Produces: `lpPlates(M, net, reg, o?:{fly=10}) → {V:[x,y,z][], P:number[][] /* контуры плит, индексы V; островок — своя плита; внешняя с островком — отверстие не держим: разрезать мостиком по кратчайшему пути от островка к внешнему контуру, две плиты, в stat.bridges */, plane:Array<{n,d}>, dev:number[] /* мм, макс. отход треугольников куска от итоговой плиты */, edgeOff:number /* мм, макс. отход узла от исходной точки линии */, stat:{fly:number, bridges:number, axis:number}}`.
  Плоскость куска — МНК по треугольникам куска (вес — площадь). Узел: k ≥ 3 плит — точка, ближайшая ко всем плоскостям и к исходному узлу (МНК с малым весом исходной точки); k = 2 — на линии пересечения, ближайшая к исходному; k = 1 — проекция. Дальше `fly` мм от исходного — среднее проекций, `stat.fly++`. Симметрия: пары узлов (x ↔ −x, ≤ 1 мм) — среднее зеркально; узлы в 1 мм от x = 0 — x = 0 (`stat.axis`); куски-пары — плоскости зеркально усреднены; кусок через x = 0 — нормаль с x = 0.
- Produces: `lpSym(V,P) → boolean` — каждая плита имеет зеркальную (или сама симметрична) с точностью 0,01 мм.

- [ ] **Step 1: Write the failing tests**

```js
test('lpPlates: куб по рёбрам — 6 плит, углы в углах куба (≤ 0,5 мм), dev ≈ 0',()=>{ const n=lpNetwork(cubeEdges()),p=lpPlates(CUBE,n,lpRegions(CUBE,n,nearCube));
  assert.equal(p.P.length,6); assert.ok(p.edgeOff<=0.5); assert.ok(Math.max(...p.dev)<0.01); });
test('lpPlates: кусок через x = 0 без линии по середине — одна симметричная плита',()=>{ /* куб x∈[-50,50] */ const n=lpNetwork(cubeEdgesC()),p=lpPlates(CUBEC,n,lpRegions(CUBEC,n,nearCubeC));
  assert.equal(p.P.length,6); assert.ok(lpSym(p.V,p.P)); });
test('lpPlates: 4 почти параллельные плоскости в узле — узел не дальше 10 мм, stat.fly учтён',()=>{ /* пологая пирамида: высота 0,5 мм на основании 100 мм */
  const p=lpPlates(FLATPYR,lpNetwork(pyrEdges()),lpRegions(FLATPYR,lpNetwork(pyrEdges()),nearPyr)); assert.ok(p.edgeOff<=10); });
```

- [ ] **Step 2: Run — FAIL**
- [ ] **Step 3: Implement `lpPlates`, `lpSym`**
- [ ] **Step 4: Run — PASS**
- [ ] **Step 5: Commit** — «Сборщик плит: плоскости, узлы, симметрия (#<N>)»

### Task 5: CLI и фигура в выпадашке — «Овчарка 7 — плиты N»

**Files:**
- Create: `shepherd-v6j3w/tools/line-plates.js`, `shepherd-v6j3w/tools/lineplates/` (вход и выход кругов: `marks/shepherd7p<N>.json` — копия присланной разметки; `shepherd7p<N>.json` — плиты `{V,P,lab:[],L:[],eye:[], about, stat}`; `shepherd7p<N>-xf.json`)
- Modify: `shepherd-v6j3w/tools/make-shepherd.js` (варианты `shepherd7p<N>`), `shepherd-v6j3w/js/figures.js`, `shepherd-v6j3w/tools/smoke.js`, `shepherd-v6j3w/index.html` (`?v=`)
- Create (генерируются): `shepherd-v6j3w/js/plates-shepherd7p1.js`, `shepherd-v6j3w/js/trace-shepherd7p1o.js`, `shepherd-v6j3w/tools/report-shepherd7p1.md`, `shepherd-v6j3w/tools/img/shepherd7p1_*.png`
- Test: `shepherd-v6j3w/tools/lp-core.test.js` (проверка входа), `tools/smoke.js`

**Interfaces:**
- Consumes: всё из Tasks 1–4; `ORIG.shepherd5` из `js/orig-shepherd5.js` (base64: V float32 мм, F uint32); `owGrid`, `owNear` из `js/ow-core.js` (+ `tlClosest` из `js/tlines.js`) через `vm`; `tvEncode`, `tvFile` из `tools/trace-variants.js`.
- Produces: `lpCheckInput(j) → string|null` — текст ошибки, если `j.type!=='md-art'`, нет `j.mk`, `j.ow.src!=='fig'` или `j.ow.id!=='shepherd7_orig'` («Разметка для «<name>», а сборщик — для «Овчарка 7 — оригинал»»).
- CLI: `node shepherd-v6j3w/tools/line-plates.js <N> "<разметка.json>" [snap=6 ext=25 sliver=300 small=1500 simp=3 dup=4]` → копирует вход в `lineplates/marks/`, пишет `lineplates/shepherd7p<N>.json`, затем запускает `node shepherd-v6j3w/tools/make-shepherd.js shepherd7p<N>` (тот же процесс или `child_process`).
- `make-shepherd.js`: id по образцу `/^shepherd7p\d+$/` — вариант `{src:'shepherd-v6j3w/tools/lineplates/<id>.json', plates:true, clean:false, flat:0, nose:false, ticket:<из json>, xf:'shepherd-v6j3w/tools/lineplates/<id>-xf.json', head:'Плиты — по линиям обводки Виталия (сборщик `tools/line-plates.js`), без чистки.', about:<из json>}`; `xf` пишется туда же (не в `from-dev`).
- `figures.js`: список кругов `const S7P=[1];` и цикл: `FIGURES['shepherd7p'+n]={name:'Овчарка 7 — плиты '+n, H:1000, poly:true, plaster:true, need:'plates-shepherd7p'+n, build:()=>modelPoly('shepherd7p'+n), ref:'shepherd6r', refs:[['shepherd7p'+n+'o','обводка'],...S6REFS]}` + `LAZY` как у `shepherd6`. Новый круг — дописать номер в `S7P`.
- Калька «Обводка»: `js/trace-shepherd7p<N>o.js` = `tvFile('shepherd7p<N>o', L, 'обводка круга N')`, где `L` — штрихи после Task 1 (с зеркалом), переведённые в кадр фигуры тем же `xf` (`p·s + d`), что пишет `make-shepherd.js`.

- [ ] **Step 1: Failing test** — `lpCheckInput({type:'md-art',ow:{src:'file'},mk:[]})` возвращает строку; `lpCheckInput({type:'md-art',ow:{src:'fig',id:'shepherd7_orig'},mk:[]})` → `null`.
- [ ] **Step 2: Run — FAIL; Step 3: implement; Step 4: PASS**
- [ ] **Step 5: CLI** — `line-plates.js` по интерфейсу выше; запуск на копии `Овчарка 7 — оригинал.14.json` (из `C:\Users\Vitali\Downloads`): `node shepherd-v6j3w/tools/line-plates.js 1 "<путь>"`. Expected: печать «штрихов … узлов … кусков … плит … обрезков приклеено … продлено … висячих … не легло …», файлы `lineplates/shepherd7p1.json`, `js/plates-shepherd7p1.js`, `tools/report-shepherd7p1.md`, `tools/img/shepherd7p1_{front,side,iso}.png`.
- [ ] **Step 6: Фигура и калька** — `figures.js` (S7P, LAZY), `trace-shepherd7p1o.js`, `?v=` в `index.html`; `node --check` для `js/figures.js`.
- [ ] **Step 7: smoke** — блок «Овчарка 7 — плиты 1» по образцу блока Овчарки 6 в `tools/smoke.js` (~стр. 549): фигура строится, замкнутая, плоские плиты (как у shepherd6), `lpSym` по `MODELS_POLY.shepherd7p1`, калька «обводка» грузится и в кадре фигуры (габарит линий внутри габарита фигуры ± 5 мм).
- [ ] **Step 8: Проверки** — Global Constraints (все зелёные); Овчарки 1–6 в smoke — без изменений.
- [ ] **Step 9: Commit** — `lp-core.js`, `line-plates.js`, `lineplates/`, `make-shepherd.js`, `figures.js`, `smoke.js`, `index.html`, `plates-shepherd7p1.js`, `trace-shepherd7p1o.js`, `report-shepherd7p1.md`, `img/shepherd7p1_*`; «Овчарка 7 — плиты 1: сборщик по линиям обводки (#<N>)»

### Task 6: Отчёт круга — отклонение, мелкие, концы, «1 в 1»

**Files:**
- Modify: `shepherd-v6j3w/tools/line-plates.js`, `shepherd-v6j3w/tools/make-shepherd.js` (раздел отчёта для `shepherd7p*`)
- Create (генерируются): `shepherd-v6j3w/tools/img/shepherd7p<N>_dev_{side,front,iso}.png`, `shepherd7p<N>_tex.png`
- Test: `shepherd-v6j3w/tools/lp-core.test.js`

**Interfaces:**
- Consumes: `lpPlates` (`dev`, `edgeOff`, `stat`), `lpNetwork` (`ext`, `hang`), `lpRegions` (`merged`, `inner`); калька текстуры `TRACE_L.shepherd6m2` (`tvRead('shepherd-v6j3w/js/trace-shepherd6m2.js','shepherd6m2')`, кадр shepherd6).
- Produces: `lpTexMatch(V,P,L, tol=3) → {pct:number, off:Array<[a,b]> /* рёбра плит дальше tol */}` — доля длины рёбер плит (шаг 1 мм), лежащих в ≤ `tol` от ломаных `L`.
- Отчёт `report-shepherd7p<N>.md` — раздел «Сборка по линиям» в начале: файл разметки; штрихов / узлов / плит; плит на голове (как у Овчарки 6); **мелкие** (< 15 см²) — число и список «№, см², центр (x,y,z)»; **отклонение** — число зелёных / жёлтых / красных, список красных «№, см², отход мм, центр»; **продлено** (Г1) — число и список; **висячие** — число и список; **сведено щелей**, **слито дублей**, **приклеено обрезков**, **не легло точек**, **узлов «улетело»** (`stat.fly`), **мостиков** (`stat.bridges`); **край от линии** — макс. `edgeOff` и где > 3 мм; **«1 в 1»** — `pct` %. Картинки: `_dev_*` — плиты цветом по отклонению (Г6), `_tex` — рёбра плит, ушедшие от швов текстуры, красным (рендер — `tools/plates/rend.js`, как картинки `make-shepherd.js`).

- [ ] **Step 1: Failing test**

```js
test('lpTexMatch: ребро на линии — 100 %, в 5 мм — 0 %',()=>{
  assert.equal(lpTexMatch([[0,0,0],[100,0,0],[100,100,0]],[[0,1,2]],[[[0,0,0],[100,0,0]],[[100,0,0],[100,100,0]],[[100,100,0],[0,0,0]]]).pct,100);
  assert.equal(lpTexMatch([[0,0,0],[100,0,0],[100,100,0]],[[0,1,2]],[[[0,5,0],[100,5,0]]]).pct,0); });
```

- [ ] **Step 2: FAIL; Step 3: implement `lpTexMatch` + отчёт и картинки; Step 4: PASS**
- [ ] **Step 5: Перегенерировать круг 1** — `node shepherd-v6j3w/tools/line-plates.js 1 "<путь .14>"`; глазами: `tools/img/shepherd7p1_dev_side.png`, `_tex.png`, отчёт.
- [ ] **Step 6: Проверки** (Global Constraints) **и Commit** — «Овчарка 7 — плиты 1: отчёт сборки — отклонение, мелкие, концы, «1 в 1» (#<N>)»

### Task 7: Показ Виталию

- [ ] **Step 1:** сервер `python tests/serve.py` (если 8000 не отвечает); снимки «Овчарка 7 — плиты 1» и «Овчарка 7 — оригинал» с «Текстурой» с одного ракурса (сбоку, спереди, морда крупно) — `.superpowers/lineplates/`.
- [ ] **Step 2:** комментарий в тикете: цифры отчёта (плит, на голове, мелких, красных, «1 в 1» %), список мест «добавь линию», картинки, ссылка `http://localhost:8000/shepherd-v6j3w/#f=shepherd7p1`. Тикет не закрывать до «работает».
