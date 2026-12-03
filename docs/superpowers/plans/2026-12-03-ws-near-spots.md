# Мастерская: «Близкие места» (#204) — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Кнопка «Близкие места (N)» по одному показывает места разметки, где концы линий почти сходятся, крошки-линии и «ступеньки», и по подтверждению Виталия сводит их; при «Сохранить» — напоминание.

**Architecture:** Чистые функции в новом `js/ow-near.js`: поиск мест (`owNearSpots`) и правка одного места (`owFixSpot`, возвращает новую разметку). Правка идёт через `mkReplace` (`js/markup.js:80`), поэтому Ctrl+Z работает как у любой правки. Зеркальное место сводится тем же подтверждением.

**Tech Stack:** браузерный JS, `node:test` + `vm`, Playwright.

**Spec:** тикет #204 + «Решения грилинга 03.12» в нём. Делается **после #207** (берёт `OW_THR`/`owThrGet`).

## Global Constraints

- Код только в `workshop-m3k8w/`. `204` в `.claude/ticket`. Ветка `ws-near-204` от `master`.
- Виды мест и пороги (поля в «Пороги», по умолчанию):
  - **«Концы ближе»** 6 мм (1–20): два конца разных линий ближе порога, но не в одной точке (расстояние > 0,01 мм);
  - **«Крошка короче»** 5 мм (1–20): линия (`line`/`pen`), длина по точкам меньше порога;
  - **«Ступенька ближе»** 6 мм (1–20): конец линии ближе порога к середине чужой линии (не к её концу), но не на ней (> 0,01 мм).
- Молча ничего не правим: одно место — одно подтверждение. Пакетной правки нет.
- «Свести»: двигается конец **короткой** линии — к концу длинной (конец) или в ближайшую точку чужой линии («ступенька»; чужая линия не режется). «Удалить крошку» — удаляет линию. Линии Виталия по-другому не меняются.
- Зеркальное место (`mkMirror` того же места) правится вместе с основным; нет зеркального — правится одно, подсказка «зеркального места нет».
- Новая `?v=`; перед коммитом — `node --test workshop-m3k8w/tools/*.test.js`, `npm test`, `npm run test:editor` (фоном). Коммиты с `(#204)`.

## Review Focus

1. **Место на оси** (x ≈ 0, зеркало совпадает с собой): правится один раз, без двойного сдвига. Тест в Task 2.
2. **Замкнутая линия** (`closed`): у неё нет концов, в «концы» и «ступеньки» не попадает. Тест в Task 1.
3. **Крошка между двумя линиями** (концы крошки — концы соседей): после удаления концы соседей остаются и сразу видны как новое место «концы ближе». Тест в Task 2.
4. **Одинаковые длины** при «Свести»: двигается линия с бо́льшим индексом (детерминированно). Тест в Task 2.
5. **Разметка поменялась, пока открыто место** (Ctrl+Z, ластик): список пересчитывается, кнопки «Свести» для устаревшего места нет. Тест в Task 3.

---

### Task 1: Поиск мест — `owNearSpots`

**Files:**
- Create: `workshop-m3k8w/js/ow-near.js`, `workshop-m3k8w/tools/ow-near.test.js`
- Modify: `workshop-m3k8w/js/ow-thr.js` (ключи `nearEnd {def:6,min:1,max:20,unit:'мм',label:'Концы ближе'}`, `crumb {def:5,…,label:'Крошка короче'}`, `step {def:6,…,label:'Ступенька ближе'}`)

**Interfaces:**
- Produces: `owNearSpots(mk, o={end:6, crumb:5, step:6}) → [{kind:'end'|'crumb'|'step', i, ei, j, ej, at:[x,y,z], d}]` — `i`/`ei` — линия и её конец (0 — первый, 1 — последний), для `end` `j`/`ej` — вторая линия и её конец, для `step` `j` — чужая линия, `ej` — индекс её отрезка; для `crumb` только `i`. Порядок: по `at[1]` сверху вниз, потом `at[0]`. Пара «A↔B» и «B↔A» — одно место.

- [ ] **Step 1: тесты:**
  - `end gap 2 mm found, 0 mm and 7 mm not` (`end:6`);
  - `crumb 3 mm found, 6 mm not` (`crumb:5`);
  - `step: end 4 mm from middle of other line found; 4 mm from its end — kind 'end', not 'step'`;
  - `closed line has no ends`;
  - `one spot per pair` (две линии, концы в 2 мм → 1 место);
  - разметка .20 коня (копия `from-dev/.../horse-wall-lines-0212-20.json` — в фикстуру `tools/fixtures/horse-20.json`): находится место у (32, 885, 125)–(32, 885, 127) и крошка (96, 946, 175)–(96, 947, 176).
- [ ] **Step 2:** FAIL. **Step 3:** реализовать (сетка клеток по концам, как `owFreeEnds` в `js/ow-core.js:47`). **Step 4:** PASS.
- [ ] **Step 5:** коммит `Мастерская: поиск близких мест разметки (#204)`.

### Task 2: Правка места — `owFixSpot`

**Files:**
- Modify: `workshop-m3k8w/js/ow-near.js`, `workshop-m3k8w/tools/ow-near.test.js`

**Interfaces:**
- Consumes: `owNearSpots`, `mkMirror`, `mkMovePoint` (`js/markup.js:119`).
- Produces: `owFixSpot(mk, spot, sym) → {mk, mirrored:boolean}` — новая разметка (вход не меняется); `owMirrorSpot(mk, spot, spots) → spot|null` — зеркальное место из списка (то же `kind`, `at` с −x в пределах 0,5 мм), `null` — если его нет или место на оси.

- [ ] **Step 1: тесты:**
  - `end: shorter line end moves onto longer line end` — после правки концы совпадают ровно;
  - `equal lengths → line with larger index moves`;
  - `step: end lands on the other line, other line unchanged`;
  - `crumb deleted; neighbours' ends now reported as 'end' spot`;
  - `mirror spot fixed too` (при `sym` и наличии зеркала — обе правки, `mirrored:true`);
  - `axis spot fixed once` (место при x = 0 → `owMirrorSpot` → `null`);
  - `input mk not mutated`.
- [ ] **Step 2:** FAIL. **Step 3:** реализовать. **Step 4:** PASS. **Step 5:** коммит `Мастерская: правка близкого места (#204)`.

### Task 3: Кнопка, подтверждение, напоминание при «Сохранить»

**Files:**
- Modify: `workshop-m3k8w/index.html` (кнопка «Близкие места (N)», панель места: вид, расстояние, «Свести» / «Удалить крошку» / «Пропустить»), `workshop-m3k8w/js/owork.js`, `workshop-m3k8w/js/ui.js` (строка после «Сохранить»)
- Test: `tests/e2e/workshop-near.spec.js` (новый)

**Interfaces:**
- Consumes: `owNearSpots`, `owFixSpot`, `owMirrorSpot`, `owThrGet`, `mkReplace`.
- Produces: `OW.near={spots, k, key}` — список и текущее место; пересчёт при смене `MK.key|MK.ver|ST.sym` и `ow-thr`; камера подлетает к `at` текущего места, место отмечено кружком.

- [ ] **Step 1: e2e** (desktop) на коне с фикстурой `horse-20.json`, загруженной через «Открыть разметку»:
  - кнопка показывает «Близкие места (N)», N > 0;
  - «Свести» на месте `end` → N уменьшилось на 1 (или 2 с зеркалом), Ctrl+Z → N вернулось;
  - «Пропустить» → следующее место, N не изменилось;
  - «Удалить крошку» доступна только у `crumb`;
  - ластиком стереть линию открытого места → панель показывает следующее место, а не старое;
  - «Сохранить» при N > 0 → строка «Близких мест: N — посмотреть», файл сохранён; клик по строке открывает первое место.
- [ ] **Step 2:** FAIL. **Step 3:** реализовать. **Step 4:** PASS.
- [ ] **Step 5:** новая `?v=`, все проверки, коммит `Мастерская: «Близкие места» по кнопке (#204)`. Ссылка: `http://localhost:8000/workshop-m3k8w/#f=horse_orig`.
