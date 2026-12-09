# Овчарка плюс — план работ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** в мастерской — модель «Овчарка плюс»: оригинал Meshy и четыре круга плит, собранных прямо из граней модели (без слияния, 5°/2, 12°/5, 15°/6 мм).

**Architecture:** новый модуль `fp-core.js` сливает треугольники модели в плоские куски по порогу (угол + допуск в мм) и строит контуры плит; готовый `lpLevel` (с выключенной симметрией) выравнивает плиты с общими вершинами; новый CLI `facet-plates.js` пишет тот же файл плит, что `line-plates.js`, и зовёт готовый `make-shepherd.js` (плиты → `js/plates-<id>.js`, отчёт, снимки). Мастерская получает третью модель в `#modelSel`.

**Tech Stack:** Node (`node:test`, `vm` — как остальные сборщики), браузерный JS мастерской, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-shepherd-plus-design.md` (читать вместе с таблицей «Решения грилинга» — Г2 перекрывает «высота 1000»).

## Global Constraints

- Модель: `Meshy_AI_German_Shepherd_Perfe_1125204252_texture.glb` из `C:\Users\Vitali\Downloads\` → копия в `workshop-m3k8w/models/shepherdplus/shepherd-plus.glb` (в git не идёт: `.gitignore` `workshop-m3k8w/models/**/*.glb`, Г1). 2628 треугольников, после сварки 1316 вершин.
- Модель не меняется: ни чистки, ни упрощения, ни спрямления краёв (`clean:false`, `flat:0`).
- Размер — оригинальный Meshy (Г2): высота 810 мм (единицы GLB — метры, ×1000). Пороги в мм — в этом размере.
- Круги: `1` — без слияния; `2` — 5° / 2 мм; `3` — 12° / 5 мм; `4` — 15° / 6 мм.
- Id: оригинал `shepherdplus_orig`, круги `shepherdpluspN`; имена «Овчарка плюс — оригинал», «Овчарка плюс — плиты N»; пункт `#modelSel` — «Овчарка плюс» (`value="shepherdplus"`).
- Без отражения и без симметрии: модель несимметрична.
- Детерминированно: тот же вход → те же файлы байт в байт.
- npm/npx — с `NODE_OPTIONS=--use-system-ca`.
- Код — только при открытом тикете в `.claude/ticket`. **Коммит, push, закрытие тикета — только после «работает» Виталия**; шагов «commit» в задачах нет.
- Метка `?v=` у изменённых скриптов в `workshop-m3k8w/index.html` — новая дата.

## Два тикета и ночной запуск (решение Виталия 10.12)

| Тикет | Задачи плана | Что даёт |
|---|---|---|
| A — оригинал и плиты 1 | 3 и 4 только для круга 1 (`SPP=[1]`), 5 для круга 1 | «Овчарка плюс» в мастерской: оригинал + «Плиты 1» (грань = плита, без слияния). Модуль `fp-core.js` не нужен: плита — треугольник модели. `facet-plates.js 2…4` — ошибка «круги 2–4 — следующий тикет». |
| B — плиты 2–4 (блокирован A) | 1, 2, затем 3–5 для кругов 2–4 (`SPP=[1,2,3,4]`) | слияние, выравнивание, зигзаги, лист сравнения, отчёт. Круг 1 переводится на `fpMerge(deg=0)` — тот же результат байт в байт. |

Ночью — без Виталия, поэтому:
- **База:** ветка `horse-plates-206` (в ней спека, план и свежая мастерская: `master` отстаёт на #206/#227). Ночная ветка — от неё.
- **Рабочая папка — отдельный worktree**, не `C:\Work\StartUp\landing`: там лежит незакоммиченная работа Виталия (`CLAUDE.md`, разметка коня, `horse-h8m2q/`).
- **GLB в worktree сам не появится** (он в `.gitignore`) — первым шагом тикета A скопировать из `C:\Users\Vitali\Downloads\Meshy_AI_German_Shepherd_Perfe_1125204252_texture.glb` в `workshop-m3k8w/models/shepherdplus/shepherd-plus.glb` и проверить: 2628 треугольников. Тесты с моделью при отсутствии файла **падают**, а не пропускаются (`skip` ночью прячет провал).
- **Эталон для регресса — до первой правки:** `node workshop-m3k8w/tools/make-shepherd.js horsep1` и `shepherd7p1` → `git diff --stat` должен быть пуст. Если не пуст уже до правок — сохранить эти файлы в `.superpowers/night-…/base/` и сравнивать после правок с ними, а не с git; в комментарии тикета — что код в `master` и так не воспроизводил файлы. После правок — `git checkout` этих файлов, в коммит не идут.
- **Долгие команды** (`make-shepherd` на 2628 плитах — раскрой, минуты; `npm run test:editor` ~30 мин) — фоном с выводом в файл, ждать по ≤ 10 мин.
- **Сомнение → самый осторожный вариант** и строка в комментарии тикета. Порог, число или поведение, которого нет в спеке, не придумывать — записать вопрос Виталию.

## Review Focus

1. **Кусок с дыркой или «восьмёркой»** (область слияния окружает другую или касается себя в вершине) — у плиты должен быть один простой контур; ожидание: такой кусок разбирается обратно на треугольники и попадает в отчёт числом. Тест — в задаче 1.
2. **Мастерская сама сливает соседние почти плоские грани** (`buildParts(M3,1.5,1.5)`): у плит 1 деталей будет меньше 2628. Ожидание: отчёт показывает и плиты, и детали, ничего не «чинит». Проверка — в задаче 5.
3. **Асимметрия ломает проверки `make-shepherd`** (`checkFigure(...,{sym:true})`, `lpSym`): ожидание — для `shepherdplusp*` проверка симметрии выключена, файлы пишутся, в отчёте «симметрия — не проверяется». Тест — в задаче 3.
4. **Нет GLB на месте** (сайт, чужая машина): CLI — понятная ошибка и код 1; страница — пункт оригинала говорит «не загрузился», круги плит открываются. Тесты — в задачах 3 и 4.
5. **Переключение моделей не ломает коня и Овчарку 7**: из «Овчарки плюс» назад в «Конь» и «Овчарка» открываются их фигуры, запомненная `shepherd-fig` = `shepherdpluspN` после F5 открывает её. Тест — в задаче 4.

---

### Task 1: модуль слияния граней `fp-core.js`

**Files:**
- Create: `workshop-m3k8w/tools/fp-core.js`
- Test: `workshop-m3k8w/tools/fp-core.test.js`

**Interfaces:**
- Consumes: ничего (чистый модуль; `lpWeldMesh` не нужен — сетку даёт CLI уже сваренной).
- Produces:
  - `fpMerge(V: Float32Array, F: Uint32Array, o: {deg: number, tol: number}) → {R: Int32Array /* номер куска на треугольник */, n: number, rings: number /* кусков, разобранных на треугольники из-за дырки/восьмёрки */}`. `deg=0` → каждый треугольник — свой кусок.
  - `fpPolys(V, F, R) → {P: number[][] /* контур плиты — номера вершин модели, обход как у треугольников */, src: number[] /* кусок плиты */}`.
  - `fpZig(V, P, o: {dev: number}) → {zig: number[][] /* цепочки — номера вершин */, plates: number[] /* плиты, касающиеся зигзагов */}`. Зигзаг — общая граница двух плит из 3+ рёбер, отходящая от хорды больше `dev` (по умолчанию 3 мм).
  - `fpOff(V0, F, R, V, P) → {max, mean}` — отход фигуры от модели, мм: для каждой вершины модели — расстояние до плоскости её плиты после выравнивания (внутренние) или сдвиг (вершины контура).

- [ ] **Step 1: тесты** (`node:test`, сетки строить в тесте):
  - `куб из 12 треугольников: deg=0 → 12 кусков; deg=5,tol=2 → 6 кусков, у каждой плиты 4 вершины`;
  - `полоса 10 треугольников, изломы по 3°: deg=5,tol=50 → 1 кусок; deg=5,tol=0.5 → больше 1`;
  - `кольцо: плоская шайба вокруг выпуклой пирамиды → rings === 1, у каждой плиты один контур без повторов вершин`;
  - `fpPolys: каждое ребро контуров — ровно у двух плит (замкнутая сетка)`;
  - `fpZig: ступенчатая граница 4 ребра с отходом 5 мм → 1 зигзаг; прямая граница → 0`;
  - `детерминизм: fpMerge дважды → одинаковый R`.
- [ ] **Step 2:** `node --test workshop-m3k8w/tools/fp-core.test.js` → FAIL (нет модуля).
- [ ] **Step 3: реализация.** Рост куска: затравки — треугольники по убыванию площади, при равенстве — по номеру. Сосед (через общее ребро) входит, если угол между его нормалью и средней нормалью куска (взвешенной по площади) ≤ `deg` и все три его вершины — не дальше `tol` от плоскости куска (через центроид куска). Обход — очередь в порядке номеров соседей. Кусок, у которого контур не один или вершина в контуре повторяется, — каждый его треугольник становится своим куском (`rings++`). Контур — рёбра, у которых соседний треугольник в другом куске, сшитые в петлю по направлению обхода.
- [ ] **Step 4:** тест → PASS.

### Task 2: `lpLevel` без симметрии

**Files:**
- Modify: `workshop-m3k8w/tools/lp-core.js` (`lpLevel`, ~строка 486)
- Test: `workshop-m3k8w/tools/lp-core.test.js`

**Interfaces:**
- Produces: `lpLevel(V0, P, {anchor, sym=true, ...})` — при `sym:false` зеркальные пары не ищутся и `x=0` не прижимается.

- [ ] **Step 1: тест** `lpLevel sym:false: вершина с x=1e-12 и пара (±x) — не сводятся к зеркалу, плиты плоские до 0,01 мм`; прежние тесты `lpLevel` — без изменений.
- [ ] **Step 2:** `node --test workshop-m3k8w/tools/lp-core.test.js` → новый FAIL, старые PASS.
- [ ] **Step 3:** `mir` — все `-1`, если `o.sym===false`.
- [ ] **Step 4:** тест → PASS.

### Task 3: сборщик `facet-plates.js` и `make-shepherd.js` для `shepherdplusp*`

**Files:**
- Create: `workshop-m3k8w/tools/facet-plates.js`
- Modify: `workshop-m3k8w/tools/make-shepherd.js` (VARIANTS из `tools/lineplates/`, `H`, `checkFigure(...,{sym})`, голова, картинки зигзагов)
- Test: `workshop-m3k8w/tools/facet-plates.test.js`

**Interfaces:**
- Consumes: задачи 1–2; `parseGLB`, `owMesh` (vm, как в `line-plates.js:33`), `lpWeldMesh`, `lpWeld`.
- Produces: `node workshop-m3k8w/tools/facet-plates.js <N> [deg= tol=]` → `tools/lineplates/shepherdpluspN.json` того же вида, что у `line-plates.js` (`{V,P,lab:[],L:[],eye:[],about,ticket,stat}`), затем вызывает `make-shepherd.js shepherdpluspN`. Пороги по `N` из таблицы Global Constraints; `deg=`/`tol=` — для новых кругов (N > 4 без них — ошибка).
  - `stat`: `{tris, plates, rings, small /* < 15 см² */, narrow /* уже 15 мм */, short /* рёбер < 13 мм */, zig, zigPlates, flat /* неплоскость после выравнивания */, offMax, offMean, edgesOne, edgesMany, opts}`.

- [ ] **Step 1: тесты** (на модели из `models/shepherdplus/`; нет файла — тест падает с текстом «положить GLB», не `skip`):
  - `нет модели → код 1 и текст «нет модели … положить shepherd-plus.glb в workshop-m3k8w/models/shepherdplus/»` (подменить путь через переменную окружения `FP_GLB`);
  - `круг 1: plates === 2628, offMax === 0, edgesOne === 0, edgesMany === 0`;
  - `круг 2: plates < 2628, flat ≤ 0.01, offMax ≤ 2 + 0.5`;
  - `повторный запуск круга 2 → тот же json байт в байт`;
  - `make-shepherd shepherdplusp1 пишет js/plates-shepherdplusp1.js и report без ошибки симметрии`.
- [ ] **Step 2:** `node --test workshop-m3k8w/tools/facet-plates.test.js` → FAIL.
- [ ] **Step 3: `facet-plates.js`.** Загрузка: `owMesh(parseGLB(buf))` (кадр мастерской, высота 1000) → умножить на `k = H0/1000`, где `H0` — высота сырой модели GLB × 1000 (810) → `lpWeldMesh`. Слияние `fpMerge` → `fpPolys` → (круг 1: без выравнивания) `lpLevel(V, P, {anchor: V, sym:false})` → `lpWeld` → `fpZig`, `fpOff` → json. Печать сводки одной строкой на круг, как `line-plates.js`.
- [ ] **Step 4: `make-shepherd.js`.** Префикс `shepherdplusp` в `LPV`; у варианта `H:810`, `sym:false`, `ticket` из json. `const H=1000` → `H` варианта (`VARIANTS[ID].H||1000`) везде, где он идёт в масштаб, `SITE` и строку `FIGURES.${ID}` в файле плит. `checkFigure(...,{sym:VARIANTS[ID].sym!==false,...})`. Голова: пороги `560`/`330` × `H/1000`. Если `J.stat.zigPlates` не пуст — ещё `tools/img/<id>_zig_{front,side,iso}.png`, эти плиты красным. Строка отчёта «Замкнутость / симметрия» — «не проверяется» при `sym:false`.
- [ ] **Step 5:** тесты задач 1–3 и `node --test workshop-m3k8w/tools/lp-core.test.js` → PASS; прежние варианты не задеты: `make-shepherd.js horsep1` и `shepherd7p1` дают те же файлы, что эталон до правок (см. «Два тикета и ночной запуск»). `horsep37` для этого не годится: его правили в Blender, сборщик его не воспроизводит.

### Task 4: «Овчарка плюс» в мастерской

**Files:**
- Modify: `workshop-m3k8w/js/figures.js` (оригинал, `SPP`, пункты кругов), `workshop-m3k8w/index.html` (`#modelSel`, `#figSel`, `?v=`), `workshop-m3k8w/js/ui.js:298` (выбор модели), `workshop-m3k8w/js/owork.js:21-29` (`owFigFile` без `file.lines`)
- Test: `tests/e2e/model-switch.spec.js` (обновить), `tests/e2e/shepherd-plus.spec.js` (новый)

**Interfaces:**
- Consumes: `js/plates-shepherdpluspN.js` из задачи 3.
- Produces: `FIGURES.shepherdplus_orig={name:'Овчарка плюс — оригинал',model:'shepherdplus',file:{url:'models/shepherdplus/shepherd-plus.glb',name:'Овчарка плюс.glb'}}`; `const SPP=[1,2,3,4]` → `FIGURES.shepherdpluspN={name:'Овчарка плюс — плиты N',model:'shepherdplus',H:810,poly:true,plaster:true,need:'plates-shepherdpluspN',build:…}` и `LAZY`, как `HP`. Пункты кругов — за `shepherdplus_orig` в том же IIFE, что у коня.

- [ ] **Step 1: тесты e2e:**
  - `model-switch`: `#modelSel option` → `['Конь', 'Овчарка', 'Овчарка плюс']`;
  - `shepherd-plus`: выбор «Овчарка плюс» → `#figSel` — `['Овчарка плюс — оригинал', 'Плиты 1', 'Плиты 2', 'Плиты 3', 'Плиты 4']`, выбран оригинал;
  - `Плиты 2 открываются, высота в размерах 810`;
  - `GLB отдаёт 404 (page.route) → сообщение «… не загрузился», «Плиты 1» потом открывается`;
  - `оригинал без lines.json — нет сообщения «Линии не загрузились»`;
  - `назад «Конь» → horse_orig; «Овчарка» → фигура Овчарки 7`;
  - `#f=shepherdplusp3 после перезагрузки → «Плиты 3», модель «Овчарка плюс»`.
- [ ] **Step 2:** `NODE_OPTIONS=--use-system-ca npx playwright test tests/e2e/model-switch.spec.js tests/e2e/shepherd-plus.spec.js --project=desktop` → FAIL.
- [ ] **Step 3:** реализация по Interfaces. Выбор модели: `{horse:'horse_orig', shepherdplus:'shepherdplus_orig'}`, для `shepherd` — прежняя логика с `shepherd-dog`. `owFigFile`: нет `F.lines` — не грузить линии и не писать «Линии не загрузились»; `removed` — так же.
- [ ] **Step 4:** тесты Step 2 → PASS; затем уровень 1 (`npm test`, `npm run test:editor`) и e2e мастерской из таблицы `CLAUDE.md` → PASS.

### Task 5: сборка четырёх кругов и показ

**Files:**
- Create: `workshop-m3k8w/tools/lineplates/shepherdpluspN.json`, `js/plates-shepherdpluspN.js`, `tools/report-shepherdpluspN.md`, `tools/img/shepherdpluspN_*.png` (N = 1…4) — выход сборщика
- Create: `workshop-m3k8w/tools/img/shepherdplus_compare.png` — лист сравнения

- [ ] **Step 1:** положить GLB (Global Constraints), `node workshop-m3k8w/tools/facet-plates.js 1` … `4`. Ожидание: плиты ≈ 2628 / ~2015 / ~1330 / ~1117 (оценка, не требование), `edgesOne = edgesMany = 0`, `flat ≤ 0.01`, `offMax` ≤ допуска круга.
- [ ] **Step 2:** лист сравнения — четыре `_iso.png` в ряд с подписями «Плиты N — плит, деталей, отход макс./средн.» (Python + PIL в scratchpad, не в репозитории).
- [ ] **Step 3:** глазами: снимки спереди/сбоку/3/4 каждого круга, картинки зигзагов (если есть); мастерская на десктопе 1440 и телефоне 390 — «Овчарка плюс» открывается, все пять пунктов.
- [ ] **Step 4:** отчёт Виталию: таблица по кругам (плиты, детали мастерской, мелкие/узкие/короткие рёбра, зигзаги, отход макс./средн., масса, позиций), лист сравнения с номерами, ссылка `http://localhost:8000/workshop-m3k8w/#f=shepherdplus_orig`, напоминание Ctrl+F5. Ждать «работает».

## Допущения

- `owMesh` для этого GLB — только сдвиг и масштаб (модель уже Y вверх, x по центру); если он перевернёт обход — плиты ориентирует `make-shepherd` (`orientPolys`), на форму не влияет.
- «Мелкая плита» < 15 см², «узкая» < 15 мм, «короткое ребро» < 13 мм — пороги мастерской (`TH`, `minW:15`), новых не вводим.
- Оригинал в мастерской показывается в её кадре (высота 1000), плиты — в 810: рядом не накладываются, на сравнение не влияет.
