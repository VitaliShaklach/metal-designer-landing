# Мастерская: «Изломы» (#193) — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Галочка «Изломы» показывает на модели рёбра, где соседние треугольники стоят под углом не меньше заданного; угол и длина обрывков — поля в мастерской; магнит тянет к видимым изломам.

**Architecture:** Чистые функции в новом `js/ow-crease.js`: один раз на модель — углы всех рёбер после сварки вершин по положению (`owCreaseEdges`), при смене порога — только отбор и цепочки (`owCreaseSeg`). Рисуется лентой, как разметка; для магнита отрезки склеиваются с остальными через `owSnapJoin`.

**Tech Stack:** браузерный JS, three.js r128, `node:test` + `vm`, Playwright.

**Spec:** тикет #193 + «Решения грилинга 03.12» в нём. Делается **после #207**: берёт оттуда `OW_THR`/`owThrGet` и `owLineGrid`/`owNearLine` (план `2026-12-03-ws-miss-seams.md`).

## Global Constraints

- Код только в `workshop-m3k8w/` (в тикете старый путь `shepherd-v6j3w/` — читать как `workshop-m3k8w/`). Только браузер.
- `193` в `.claude/ticket`. Ветка `ws-creases-193` от `master` (после влития #207).
- «Изломы» по умолчанию **выключены**. Включена галочка — видны поля **«Угол от» 10° (3–30)**, **«Обрывки короче» 15 мм (5–100)** и галочка **«Только без линии»** (выключена, линия ближе `missGap` из #207 = 3 мм).
- Магнит тянет только к видимым изломам; порядок притяжения не меняется: свой угол → своя линия → излом/шов кальки (`mkAim`, `js/ui.js:544`).
- Сварка вершин — как `weld` в `workshop-m3k8w/tools/horse/lines.js:8` (вершины по положению; UV-швы делят вершины Meshy).
- Новая `?v=`; перед коммитом — `node --test workshop-m3k8w/tools/*.test.js`, `npm test`, `npm run test:editor` (фоном). Коммиты с `(#193)`.

## Review Focus

1. **Ребро на краю модели** (один треугольник, у открытых моделей): не излом, не падает. Тест в Task 1.
2. **Вырожденный треугольник** (нулевая площадь, у Meshy бывает): нормаль не NaN, ребро пропускается. Тест в Task 1.
3. **Конь, 1,28 млн треугольников:** первый расчёт > 5 с — надпись «Считаю изломы…», вкладка не «висит» без отклика. Замер в Task 3.
4. **Ползунок двигают быстро:** углы не пересчитываются, только отбор (не дольше 200 мс на коне). Тест в Task 3.
5. **Смена модели:** изломы прошлой модели пропадают, кэш углов — новой. Тест в Task 3.

---

### Task 1: Углы рёбер и цепочки — `js/ow-crease.js`

**Files:**
- Create: `workshop-m3k8w/js/ow-crease.js`, `workshop-m3k8w/tools/ow-crease.test.js`

**Interfaces:**
- Produces:
  - `owCreaseEdges(V, F) → {P:Float32Array, a:Uint32Array, b:Uint32Array, ang:Float32Array}` — вершины после сварки (`P`), рёбра с двумя треугольниками, угол между нормалями в градусах; рёбра с одним или тремя+ треугольниками и у вырожденных треугольников — не входят;
  - `owCreaseSeg(E, ang, minLen) → Float32Array` — рёбра с `E.ang ≥ ang`, связанные через общие вершины в цепочки; цепочки короче `minLen` мм выброшены; результат — пары точек (по 6 чисел на отрезок), как `seg` у `mkSnap`.

- [ ] **Step 1: тесты:**
  - `cube → 12 edges at 90°`: куб 100 мм (12 треугольников, вершины продублированы по граням, как у Meshy) → `owCreaseSeg(E,10,15)` = 12 отрезков;
  - `flat plane → no creases`;
  - `5° fold`: две плиты 100 мм под 5° → при `ang 10` пусто, при `ang 3` — 1 отрезок;
  - `short chain dropped`: излом длиной 10 мм → при `minLen 15` пусто, при `minLen 5` — есть;
  - `open edge ignored`: один треугольник → `E.a.length===0`;
  - `degenerate triangle skipped`: три точки на одной прямой → нет NaN в `E.ang`.
- [ ] **Step 2:** FAIL. **Step 3:** реализовать. **Step 4:** PASS.
- [ ] **Step 5:** коммит `Мастерская: углы рёбер и цепочки изломов (#193)`.

### Task 2: Пороги и «Только без линии»

**Files:**
- Modify: `workshop-m3k8w/js/ow-thr.js` (ключи), `workshop-m3k8w/js/ow-crease.js`, `workshop-m3k8w/tools/ow-crease.test.js`, `workshop-m3k8w/tools/ow-thr.test.js`

**Interfaces:**
- Consumes: `owLineGrid`, `owNearLine` (#207).
- Produces: ключи `OW_THR.creaseAng {def:10,min:3,max:30,unit:'°',label:'Угол от'}`, `OW_THR.creaseLen {def:15,min:5,max:100,unit:'мм',label:'Обрывки короче'}`; `owCreaseFree(seg, grid, gap) → Float32Array` — отрезки, у которых середина дальше `gap` от линий.

- [ ] **Step 1: тесты:** `owThrClamp('creaseAng',50)===30`; излом с линией в 2 мм → `owCreaseFree` пусто; без линии — отрезок остался.
- [ ] **Step 2:** FAIL. **Step 3:** реализовать. **Step 4:** PASS. **Step 5:** коммит `Мастерская: пороги изломов и «Только без линии» (#193)`.

### Task 3: Галочка, лента, магнит

**Files:**
- Modify: `workshop-m3k8w/index.html` (галочка «Изломы»; поля и «Только без линии» — `hidden`, пока галочка выключена), `workshop-m3k8w/js/owork.js` (`owSnapSeg`: склеить отрезки изломов, когда галочка включена), `workshop-m3k8w/tools/smoke.js`
- Test: `tests/e2e/workshop-creases.spec.js` (новый)

**Interfaces:**
- Consumes: `owCreaseEdges`, `owCreaseSeg`, `owCreaseFree`, `owThrGet`, `owSnapJoin`.
- Produces: `OW.crease={o3, E, seg, ms}` — `E` один раз на модель (время в консоль «изломы: N рёбер, T мс»); `owCreaseShow()` — пересчёт `seg` и ленты по порогам; вызывается по галочке, `ow-thr` и смене разметки (если «Только без линии»).

- [ ] **Step 1: e2e** (desktop, `test.slow()`):
  - Овчарка 7 (`#f=shepherd7_orig`): галочка выключена → полей угла не видно; включить → поля видны, на груди есть лента (снимок `test-results/creases-chest.png`);
  - угол 30 → отрезков меньше, чем при 10; перезагрузка → 30 осталось;
  - смена угла: строка «изломы: … рёбер» в консоли одна (углы не пересчитаны);
  - конь (`#f=horse_orig`), 10°: лента у уха и лба есть; первый расчёт ≤ 5000 мс по `OW.crease.ms` (дольше — тест жёлтый `test.info().annotations`, в отчёт Виталию);
  - магнит: клик «Линией» в 3 мм от излома при включённой галочке — точка на изломе; галочка выключена — на месте клика;
  - смена модели → ленты прошлой модели нет.
- [ ] **Step 2:** FAIL. **Step 3:** реализовать; если расчёт коня > 5 с — разбить `owCreaseEdges` на порции через `setTimeout` с надписью «Считаю изломы… N %». Цвет ленты — свой, не малиновый (#207) и не зелёный (разметка): голубой `0x2fb7ff`. **Step 4:** PASS; `smoke.js`: куб → 12 изломов.
- [ ] **Step 5:** новая `?v=`, все проверки, коммит `Мастерская: калька «Изломы» (#193)`. Ссылка: `http://localhost:8000/workshop-m3k8w/#f=horse_orig`.
