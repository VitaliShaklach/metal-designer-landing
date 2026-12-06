# Разметка коня из плит 9 («Конь на стену.22 (из плит 9)») Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Края плит «Конь — плиты 9» становятся новой разметкой коня «.22 (из плит 9)», чтобы на ней кнопками «Где нет линии», «Изломы» и «Близкие места» искать изъяны плит.

**Architecture:** Node-скрипт берёт выход сборщика `workshop-m3k8w/tools/lineplates/horsep9.json`: он уже в кадре модели коня, в том же, что и разметка (`horsep9-xf.json`: «линии разметки — в нём же»), поэтому перевода координат нет. Каждое ребро плиты правой половины становится линией `{k:'line', pts:[a,b]}`. Общие рёбра соседних плит идут один раз, рёбра среза задней стенки (z = −392) выкидываются. Файл кладётся в `markup/horse/` рядом с .1–.21, `index.json` пересобирается тем же `markup-index.js`. Мастерская открывает его как любую версию.

**Tech Stack:** Node (CommonJS, `node:test`), браузерный JS мастерской, Playwright для скриншотов.

**Spec:** спеки нет. Решения — разговор с Виталием 06.12 (ниже, «Решения»); тикет создаёт Виталий (`/to-tickets`).

## Решения (Виталий, 06.12)
- Цель — **поиск изъянов плит 9**, а не новая чистовая разметка. Где сборщик сдвинул угол (выравнивание в плоскость), в .22 линия тоже сдвинута, и «Где нет линии» это покажет.
- Название — «Конь на стену.22 (из плит 9)»: для истории видно, что разметка не нарисована руками.
- Старые разметки (.1–.21, «(10)») и плиты не трогаем.

## Global Constraints
- Править только `workshop-m3k8w/` (`tools/`, `js/`, `index.html`, `markup/horse/`: новый файл и `index.json`). Сборщик (`line-plates.js`, `lp-core.js`, `line-cuts.js`, `make-shepherd.js`) и `js/plates-*.js` не трогать.
- Новых npm-зависимостей нет.
- Код — плотные однострочники проекта; `//` посреди строки не ставить; после правки JS — `node --check`.
- Поменялся JS мастерской — метка `?v=` во всех `<script>` и `<link rel="stylesheet">` в `workshop-m3k8w/index.html`.
- Модель коня `horse.glb` в git не добавлять.

## Review Focus
1. Повторный запуск скрипта не должен затирать уже существующую .22 (и тем более .21): должен отказать с понятным текстом. Тест — Task 1, Step 1, `refuses existing`.
2. Неверный кадр (линии в метре от коня) — ловится сравнением с .21: медиана расстояния от узлов .22 до линий .21 ≤ 5 мм (в отчёте плит 9 медиана ухода углов — 3,2 мм). Тест — Task 1, `real horsep9 lies on .21`.
3. Двойные линии на общих рёбрах соседних плит — с «Симметрией» дадут кашу в «Близких местах». Тест — Task 1, `shared edge once`.
4. Линии на оси (x = 0) при «Симметрии» не должны удваиваться: берём правую половину вместе с осью, левую выкидываем. Тест — Task 1, `left half dropped, axis kept once`.
5. Пометка «(из плит 9)» не должна ломать список версий у старых файлов без пометки. Тест — Task 3, `old entries without note`.

---

### Task 1: Скрипт «плиты → разметка»

**Files:**
- Create: `workshop-m3k8w/tools/horse/plates-to-markup.js`
- Test: `workshop-m3k8w/tools/plates-to-markup.test.js`

**Interfaces:**
- Produces:
  - `platesToLines(E:{V:number[][], P:number[][]}, o:{wallZ:number|null, eps:number}) → {mk:{k:'line',pts:number[][]}[], stat:{edges:number, shared:number, wall:number, left:number, kept:number}}`. Вершины с одинаковыми координатами (округление до 0,01 мм) считаются одной точкой. Ребро — неупорядоченная пара точек. Выкидываются рёбра, у которых обе точки в плоскости `|z − wallZ| ≤ eps`, и рёбра, у которых хоть одна точка `x < −eps`.
  - `distStat(mkA, mkB) → {median:number, p90:number, max:number}`: расстояние от каждой точки линий `mkA` до ближайшего отрезка `mkB`, мм.
  - CLI: `node workshop-m3k8w/tools/horse/plates-to-markup.js horsep9 22 "из плит 9"` пишет `workshop-m3k8w/markup/horse/Конь на стену.22.json` = `{type:'md-art', v:1, ow:{src:'file', id:'Конь на стену.glb', name:'Конь на стену'}, name:'Конь на стену', note:'из плит 9', mk}` (как .21, плюс `note`). Затем `writeIndex` из `tools/markup-index.js` для `horse`. Печатает `stat` и `distStat(.22, .21)`. Если файл уже есть — выход с кодом 1 и текстом «Конь на стену.22.json уже есть — не перезаписываю».

- [ ] **Step 1: Написать падающие тесты** (`node:test`, `assert`):
  - `shared edge once`: два квадрата 10 × 10 мм в x ≥ 0 с общим ребром → `stat.edges` = 8, `stat.shared` = 1, `mk.length` = 7.
  - `wall edges dropped`: квадрат, у которого одно ребро лежит в z = −392 (`wallZ:-392`) → 3 линии, `stat.wall` = 1.
  - `left half dropped, axis kept once`: квадрат с ребром на x = 0 и его зеркало в x < 0 → 4 линии, ребро на оси одно, `stat.left` = 3.
  - `line format`: каждая линия — `k:'line'`, 2 точки по 3 конечных числа.
  - `real horsep9 lies on .21`: `horsep9.json` и `markup/horse/Конь на стену.21.json` → `distStat(...).median ≤ 5`, `mk.length` от 300 до 700.
  - `refuses existing`: CLI во временный каталог, где уже есть `Конь на стену.22.json` → код 1, файл не изменился.
- [ ] **Step 2:** `node --test workshop-m3k8w/tools/plates-to-markup.test.js` → FAIL (модуля нет).
- [ ] **Step 3:** Реализовать `platesToLines`, `distStat` и CLI в `tools/horse/plates-to-markup.js`. Каталог разметок — параметр (для теста), по умолчанию `workshop-m3k8w/markup/horse`.
- [ ] **Step 4:** Тест → PASS; `node --test workshop-m3k8w/tools/*.test.js` и `NODE_OPTIONS=--use-system-ca npm test` — зелёные.
- [ ] **Step 5:** Коммит `Мастерская: скрипт «плиты → разметка» (#N)`.

### Task 2: Файл «.22» и проверка в мастерской

**Files:**
- Create: `workshop-m3k8w/markup/horse/Конь на стену.22.json` (выход скрипта)
- Modify: `workshop-m3k8w/markup/horse/index.json` (пересобран скриптом)

**Interfaces:**
- Consumes: CLI из Task 1.

- [ ] **Step 1:** `node workshop-m3k8w/tools/horse/plates-to-markup.js horsep9 22 "из плит 9"` → печать `stat` и `distStat`; медиана ≤ 5 мм. Цифры — в комментарий тикета.
- [ ] **Step 2:** `node --test workshop-m3k8w/tools/markup-store.test.js` → PASS (`index.json` совпадает с каталогом).
- [ ] **Step 3:** Глазами (скрипт Playwright, `.superpowers/`, окно 1440 × 1400, `MK.fine=true`): конь `#f=horse_orig`, версия .22, «Симметрия» включена. Снять вид сбоку и спереди; нажать «Где нет линии» (тёмные швы), «Близкие места», включить «Изломы» + «Только без линии». Записать три счётчика и сравнить с .21 (на .21: «Близкие места» — 662). Ошибок консоли — 0.
- [ ] **Step 4:** Коммит `Мастерская: разметка коня .22 из плит 9 (#N)`.

### Task 3: Пометка «(из плит 9)» в списке версий

**Files:**
- Modify: `workshop-m3k8w/tools/markup-index.js` (в запись индекса — `note` из файла, если есть строка)
- Modify: `workshop-m3k8w/js/markup-store.js` (держать `note` у версии)
- Modify: `workshop-m3k8w/js/ui.js:255` (`verName` → `«Конь на стену.22 (из плит 9)»`, если есть `note`)
- Modify: `workshop-m3k8w/index.html` (метка `?v=`)
- Test: `workshop-m3k8w/tools/markup-store.test.js`

**Interfaces:**
- Consumes: поле `note` в файле из Task 1.
- Produces: запись `index.json` `{n, base, name, file, at, note?}`.

- [ ] **Step 1: Падающие тесты** в `markup-store.test.js`:
  - `note from file`: каталог с `X.22.json` (`note:'из плит 9'`) → у записи `note === 'из плит 9'`.
  - `old entries without note`: файлы без `note` → в записи поля `note` нет, порядок и `at` прежние.
- [ ] **Step 2:** → FAIL.
- [ ] **Step 3:** Реализовать; пересобрать `index.json` (`node workshop-m3k8w/tools/markup-index.js horse`).
- [ ] **Step 4:** Тесты → PASS; `npm test`; e2e соседей `NODE_OPTIONS=--use-system-ca npx playwright test tests/e2e/model-switch.spec.js tests/e2e/workshop-near.spec.js --project=desktop` — зелёные. Глазами: в списке версий коня — «Конь на стену.22 (из плит 9)», у .21 — без скобок.
- [ ] **Step 5:** Коммит `Мастерская: пометка версии разметки в списке (#N)`.

## Что посмотреть Виталию
- Малиновое «Где нет линии» на .22 — где плиты 9 ушли от швов (щека, глаз, ухо — по отчёту там до 34 мм).
- «Близкие места» на .22 — ждём в основном «крошки» от коротких рёбер плит (в отчёте 85 рёбер короче 5 мм): это огрехи сборщика.
- Внутренних линий .21, которые не делят кусок (31 шт.), и висячих концов в .22 нет — только края плит.
