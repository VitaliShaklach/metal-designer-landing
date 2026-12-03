# Мастерская: «Где нет линии» и пороги (#207) — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Кнопка «Где нет линии» подсвечивает на модели куски швов текстуры (светлых или тёмных), рядом с которыми нет линии Виталия; все пороги задаются полями в мастерской.

**Architecture:** Чистые функции в новом `js/ow-miss.js` (облако швов → куски без линии) и `js/ow-thr.js` (пороги: значения, пределы, память в браузере), тесты в `tools/*.test.js` через vm, как `ow-core.test.js`. Облако швов считается в браузере по первому нажатию (`owSeamCloud`, для тёмных швов — по перевёрнутой яркости) и держится на модель; после каждой правки разметки пересчитывается только сравнение с линиями.

**Tech Stack:** браузерный JS без сборки, three.js r128 (`vendor/`), Node `node:test` + `vm`, Playwright.

**Spec:** тикет #207 (`gh issue view 207`) + «Решения грилинга 03.12» в нём. Подфича «провести по шву» — НЕ здесь, это #207б.

## Global Constraints

- Код только в `workshop-m3k8w/`. Только браузер: без сервера, библиотек и запросов наружу.
- Перед первой правкой: `207` в `.claude/ticket`. Ветка `ws-miss-207` от `master`.
- Пороги — поля в мастерской, по умолчанию: **длина куска 15 мм**, **линия дальше 3 мм**. Значения помнятся в браузере (`store()` из `js/ui.js`, ключи `ow-thr-<имя>`).
- Швы: у модели с `seam:'dark'` (конь) тёмные — светлота `max(r,g,b)` < 60/255; иначе светлые — как калька «Текстура» (`OW_SEAM[1]` = 0,80). Галочка «Тёмные швы» меняет выбор руками.
- Кнопка только показывает: разметку не меняет.
- Новая `?v=` у всех изменённых `<script>`/`<link>` в `workshop-m3k8w/index.html`.
- Перед коммитом: `node --test workshop-m3k8w/tools/*.test.js`, `NODE_OPTIONS=--use-system-ca npm test`, `npm run test:editor` (долгий — фоном). Коммиты с `(#207)` и строкой соавтора. Push и закрытие — после «работает» Виталия.
- **Подсказки «?»** (`TIPS` в `js/tips.js`, как у `bSave`) — у каждого нового элемента, текст дословно:
  - `thr` (раздел «Пороги»): «Числа для кнопок разметки: миллиметры и градусы. Введите своё — запомнится и после перезагрузки. Ерунда в поле — вернётся ближайшее допустимое число.»
  - `bMiss`: «Ищет швы на текстуре (у коня тёмные, у овчарки светлые) и подсвечивает малиновым куски длиннее „Кусок шва от“, рядом с которыми нет вашей линии ближе „Линия дальше“. ◀ ▶ — к следующему куску. Провели линию — кусок гаснет. Разметку кнопка не меняет.»
  - `cSeamDark`: «Какие швы искать: тёмные или светлые. Обычно выбирается само по модели; поставьте или снимите, если подсветилось не то.»

## Review Focus

1. **Модель без текстуры** (OBJ/STL из «Открыть модель»): кнопка неактивна, подсказка «у модели нет текстуры». Тест в Task 4.
2. **Симметрия выключена:** левый бок сравнивается только со своими линиями, зеркала не считаются. Тест в Task 2.
3. **Разметка пустая:** все куски длиннее порога подсвечены, счётчик не падает. Тест в Task 2.
4. **Порог введён мусором** («abc», −5, 0, 1000): поле откатывается к ближайшему допустимому значению. Тест в Task 1.
5. **Смена модели при открытом счётчике:** облако и подсветка прошлой модели не остаются. Тест в Task 4.

---

### Task 1: Пороги — `js/ow-thr.js` и раздел «Пороги»

**Files:**
- Create: `workshop-m3k8w/js/ow-thr.js`, `workshop-m3k8w/tools/ow-thr.test.js`
- Modify: `workshop-m3k8w/index.html` (раздел «Пороги» в панели разметки, рядом с «Магнит»; `<script src="js/ow-thr.js?v=…">` до `owork.js`), `workshop-m3k8w/js/owork.js` (поля ↔ `owThrSet`)

**Interfaces:**
- Produces: `OW_THR` — `{key:{def,min,max,unit,label}}`; `owThrClamp(key, v) → number` (не число → `def`, иначе в `[min,max]`); `owThrGet(key) → number` (из `store('ow-thr-'+key)` через `owThrClamp`); `owThrSet(key, v) → number` (записывает приведённое, возвращает его). Ключи этого плана: `missLen {def:15,min:5,max:100,unit:'мм',label:'Кусок шва от'}`, `missGap {def:3,min:1,max:10,unit:'мм',label:'Линия дальше'}`. Планы #193 и #204 дописывают свои ключи в `OW_THR`.

- [ ] **Step 1: тесты** `ow-thr.test.js` (vm-контекст с подставным `store` на `Map`): `owThrClamp('missLen','abc')===15`; `owThrClamp('missLen',-5)===5`; `owThrClamp('missGap',1000)===10`; `owThrSet('missLen',20)` → `owThrGet('missLen')===20`; пустой store → `owThrGet('missGap')===3`.
- [ ] **Step 2:** `node --test workshop-m3k8w/tools/ow-thr.test.js` → FAIL.
- [ ] **Step 3:** реализовать `ow-thr.js`; в `index.html` поля `<input type="number" class="inp" id="thr-<key>">` с подписью и единицей, строятся из `OW_THR` (одна функция `owThrUI()` в `owork.js`, вызывается при входе в режим), `change` → `owThrSet` → значение в поле → событие `ow-thr` на `document`.
- [ ] **Step 4:** тест → PASS; открыть мастерскую, ввести «abc» → поле стало 15, перезагрузка → значение то же.
- [ ] **Step 5:** коммит `Мастерская: раздел «Пороги» (#207)`.

### Task 2: Куски шва без линии — `owMissPieces`

**Files:**
- Create: `workshop-m3k8w/js/ow-miss.js`, `workshop-m3k8w/tools/ow-miss.test.js`

**Interfaces:**
- Consumes: `mkMirror` (`js/markup.js`).
- Produces:
  - `owLineGrid(mk, sym, step=2) → grid` — точки всех линий (`k:'line'|'pen'`; при `sym` — и зеркал) через `step` мм в сетке клеток;
  - `owNearLine(grid, p, r) → boolean` — есть точка линии ближе `r` мм;
  - `owMissPieces(cloud, grid, o={len, gap, cell:3}) → [{no, pts:Float32Array, len, at:[x,y,z]}]` — точки облака дальше `gap` от линий → клетки `cell` мм → связные куски (соседние клетки по 26 соседям) → длина куска = наибольшее расстояние между двумя его точками → куски с `len ≥ o.len`, по убыванию длины, `no` с 1, `at` — точка куска, ближайшая к его центру.
  - Это же `owLineGrid`/`owNearLine` берут #193 («Только без линии») и #204.

- [ ] **Step 1: тесты** (облако — точки прямой через 1 мм):
  - `uncovered 30 mm seam → one piece ~30 mm`: шов (0..30, 0, 0), линий нет → 1 кусок, `27 ≤ len ≤ 33`;
  - `short piece filtered`: шов 10 мм, `len:15` → `[]`;
  - `line at 2.5 mm covers, at 3.5 mm does not` (`gap:3`);
  - `mirror line covers left seam only with sym`: шов при x = −40, линия при x = +40 → `sym:true` → `[]`, `sym:false` → 1 кусок;
  - `empty markup → every long piece shown`: два шва 20 и 40 мм → 2 куска, первый 40;
  - `two separate seams → two pieces` (между ними 20 мм).
- [ ] **Step 2:** FAIL. **Step 3:** реализовать. **Step 4:** PASS.
- [ ] **Step 5:** коммит `Мастерская: куски шва без линии — owMissPieces (#207)`.

### Task 3: Тёмные швы

**Files:**
- Modify: `workshop-m3k8w/js/ow-miss.js`, `workshop-m3k8w/tools/ow-miss.test.js`, `workshop-m3k8w/js/figures.js:47` (`seam:'dark'` у `FIGURES.horse_orig`)

**Interfaces:**
- Produces: `owPxInvert(px) → px` — новый объект `{W,H,data}`, канал = `255 − max(r,g,b)`, альфа 255 (как `verify.js`); `owMissThr(dark) → number` — порог для `owSeamCloud`: тёмные `(255−60)/255`, светлые `OW_SEAM[1]`; `owSeamDark(fig) → boolean` — `fig.seam==='dark'`, если галочка «Тёмные швы» не трогалась (`store('ow-seam-dark')` пуст), иначе её значение.

- [ ] **Step 1: тесты:** пиксель (20,30,10) → после `owPxInvert` (225,225,225); картинка 4×4 с тёмной полосой + `owSeamCloud(…, owMissThr(true))` на треугольнике с UV по полосе → облако не пусто, а с `owMissThr(false)` пусто; `owSeamDark({seam:'dark'})===true` при пустом store.
- [ ] **Step 2:** FAIL. **Step 3:** реализовать, добавить `seam:'dark'` коню. **Step 4:** PASS.
- [ ] **Step 5:** коммит `Мастерская: тёмные швы для «Где нет линии» (#207)`.

### Task 4: Кнопка, подсветка, счётчик

**Files:**
- Modify: `workshop-m3k8w/index.html` (кнопка «Где нет линии», галочка «Тёмные швы», строка счётчика с ◀ ▶), `workshop-m3k8w/js/owork.js`
- Test: `tests/e2e/workshop-miss.spec.js` (новый), `workshop-m3k8w/tools/smoke.js` (блок про коня)

**Interfaces:**
- Consumes: `owThrGet('missLen'|'missGap')`, `owLineGrid`, `owMissPieces`, `owPxInvert`, `owMissThr`, `owSeamDark`, `owSeamCloud`.
- Produces (в `owork.js`): `OW.miss={o3, dark, cloud, pieces, at}`; `owMissRun()` — по кнопке: при первом нажатии на модель строит облако из пикселей текстуры (как `owSeamPrep`, с `owPxInvert` для тёмных), пишет время в консоль; `owMissUpdate()` — пересчёт кусков из `OW.miss.cloud`; вызывается из `owMk3D` при смене ключа разметки и по событию `ow-thr`; `owMissFly(d)` — камера к куску `at` ±1 по кругу.

- [ ] **Step 1: e2e** `workshop-miss.spec.js` (desktop, `test.slow()`), на `#f=horse_orig`:
  - нажать «Где нет линии» → счётчик «Без линии: N кусков, X м», `N > 0`;
  - ◀ ▶ меняют номер «П k из N»;
  - поле «Кусок шва от» = 100 → N уменьшилось без нового расчёта облака (в консоли одна строка «облако швов»);
  - провести линию через `at` первого куска (как в `shepherd-markup.spec.js`) → этот кусок пропал, N − 1;
  - открыть модель без текстуры (фикстура из `open-model.test.js`) → кнопка `disabled`, подсказка «у модели нет текстуры»;
  - переключить модель «Конь» → «Овчарка» → подсветки коня на сцене нет, счётчик скрыт.
- [ ] **Step 2:** FAIL. **Step 3:** реализовать. Подсветка — лентой `rbMesh` малиновым `0xff2bd6` поверх разметки; номер П k у выбранного куска — подписью, как подписи деталей. **Step 4:** PASS + `smoke.js`: на коне `owMissPieces` по `models/horse/lines.json` даёт > 0 кусков.
- [ ] **Step 5:** время облака на коне — в отчёт тикета (цель ≤ 5 с; дольше — написать Виталию, не ускорять молча).
- [ ] **Step 4a: подсказки** `thr`, `bMiss`, `cSeamDark` — тексты из Global Constraints; e2e: у кнопки «Где нет линии» есть «?» и при наведении виден текст с «малиновым».
- [ ] **Step 6:** новая `?v=`, все проверки из Global Constraints, коммит `Мастерская: «Где нет линии» — кнопка и подсветка (#207)`. Ссылка Виталию: `http://localhost:8000/workshop-m3k8w/#f=horse_orig`.
