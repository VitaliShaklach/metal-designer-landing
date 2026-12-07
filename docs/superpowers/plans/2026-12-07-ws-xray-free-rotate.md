# Мастерская: прозрачность плит и свободное вращение — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Две независимые правки мастерской `workshop-m3k8w/`. Первая: камеру можно крутить мышью без упора внизу и вверху, чтобы заглянуть под подбородок. Вторая: галочка «Прозрачность», при которой все плиты просвечивают и видно, как грани идут внутри.

**Architecture:**
- **Вращение.** Встроенное вращение OrbitControls упирается в полюса. Его выключаем (`enableRotate=false`) и ставим своё: мышь поворачивает камеру вокруг `controls.target` вместе с её вектором «вверх». Приближение и сдвиг остаются от OrbitControls, поэтому перелёты, кнопки видов и ортокамера работают как раньше. Математика поворота — чистая функция в `mesh.js`, её можно проверить в node.
- **Прозрачность.** Флаг `ST.xray` передаётся в `build3D`. Плиты рисуются полупрозрачными и не пишут глубину, рёбра рисуются поверх всего.

**Tech Stack:** three.js r13x из `vendor/three` (OrbitControls 2021), обычный JS без сборки, `node --test`, Playwright.

**Spec:** отдельного файла нет. Решения Виталия в чате 07.12:
- 7: «чтобы я щёлкнул на элемент, далее ставил чекбокс "прозрачность" … и я видел, что внутри … как там пересекаются линии»; «7 — всё прозрачное».
- 8: «когда кручу элемент, иногда и под подбородок хочу глянуть и не получается докрутить»; про двойной клик: «НЕ НРАВИТСЯ. Я ХОЧУ ПРОСТО КРУТИТЬ».

## Global Constraints

- Правим только `workshop-m3k8w/` и `tests/e2e/`. `landing-studio`, `landing-workshop`, `from-dev/`, конфиги, хуки и `CLAUDE.md` не трогаем.
- Каждый тикет — своей задачей, в своей ветке от `master`. Номер тикета пишем в `.claude/ticket`.
- После правки JS или CSS поднимаем `?v=` у всех подключений в `workshop-m3k8w/index.html`, тем же значением.
- Коммит, push и закрытие тикета — только после «работает» Виталия. В `master` — только по его команде.
- Тексты интерфейса — по-русски, как у соседних галочек: «Прозрачность», подсказка в `<small>`.
- Прогоны: `node --test workshop-m3k8w/tools/*.test.js`, `NODE_OPTIONS=--use-system-ca npm test`. E2E: `npx playwright test tests/e2e/workshop-view.spec.js --project=desktop`, в отдельном окне PowerShell по правилу test-progress.

## Review Focus

1. **Клик без движения по-прежнему выбирает деталь.** Своё вращение не должно съедать клик: ui.js отличает клик от протяжки по своему `down`. Проверка — тест 1.4.
2. **Пока тянут точку разметки или вершину, камера не крутится.** ui.js на это время ставит `controls.enabled=false`, вращение должно проверять флаг на каждом движении. Проверка — тест 1.5.
3. **Инструменты, где вращение на правой кнопке** (`mkButtons`: `RIGHT: ROTATE`), крутят правой и не крутят левой. Вращение читает `controls.mouseButtons` при каждом нажатии. Проверка — тест 1.5.
4. **Фигура наклонилась или перевернулась, потом жмут кнопку вида или открывают другую фигуру** — она встаёт ровно (`camera.up` = (0, 1, 0)), без рывка посреди перелёта. Проверка — тест 1.3.
5. **Прозрачность и выбор детали.** При включённой прозрачности клик по плите выбирает деталь, выбранная остаётся оранжевой. Перерисовка (`renderAll`) прозрачность не сбрасывает. Проверка — тест 2.3.

---

### Task 1: Свободное вращение камеры (пункт 8)

**Files:**
- Modify: `workshop-m3k8w/js/mesh.js` — новая чистая функция `rotFree`, рядом с `partCam`.
- Modify: `workshop-m3k8w/js/view3d.js`:
  - выключить `enableRotate` и подключить своё вращение — рядом с созданием `controls`, строка ~18;
  - сбросить «вверх» в `fitBox` (~строка 116);
  - плавно менять «вверх» в `flyTo` и в цикле `loop` (~111 и ~149).
- Modify: `workshop-m3k8w/index.html` — `?v=`.
- Create: `workshop-m3k8w/tools/free-rotate.test.js`
- Create: `tests/e2e/workshop-view.spec.js`

**Interfaces:**
- Produces: `rotFree(off:number[3], up:number[3], dx:number, dy:number, h:number) → {off:number[3], up:number[3]}`.
  - `off` — камера минус цель, `up` — вектор «вверх» камеры, `dx`/`dy` — сдвиг мыши в пикселях, `h` — высота холста в пикселях.
  - Угол поворота — 2π·dx/h и 2π·dy/h, как у OrbitControls.
  - Сначала поворот `off` вокруг `up` на −2π·dx/h. Тянешь вправо — камера уходит влево, фигура едет за мышью.
  - Потом поворот `off` и `up` вокруг правой оси камеры `right = norm(up × off)` на −2π·dy/h. Тянешь вниз — камера поднимается.
  - Длина `off` сохраняется. `up` возвращается единичным и перпендикулярным `off`.
- Produces (view3d.js): `freeRotateOn()` — один раз после создания `controls`.
- Produces (view3d.js): `camAnim` получает поля `u0`, `u1`. `fitBox` ставит `u1` = (0, 1, 0), остальные перелёты — `u1` = текущий `camera.up`.

- [ ] **Step 1: Unit-тесты `rotFree`** в `tools/free-rotate.test.js`. `mesh.js` грузится через `vm`, как в `open-model.test.js`; сравнение с допуском 1e-6·|off|.

```js
test('вправо на четверть высоты — камера на четверть оборота влево вокруг «вверх», «вверх» не меняется', ()=>{
  const r=run('rotFree([0,0,1000],[0,1,0],250,0,1000)');near(r.off,[-1000,0,0]);near(r.up,[0,1,0]);});
test('вниз на четверть высоты — камера сверху, «вверх» смотрит от зрителя', ()=>{
  const r=run('rotFree([0,0,1000],[0,1,0],0,250,1000)');near(r.off,[0,1000,0]);near(r.up,[0,0,-1]);});
test('через полюс без упора: вниз на полвысоты — камера сзади, фигура вверх ногами', ()=>{
  const r=run('rotFree([0,0,1000],[0,1,0],0,500,1000)');near(r.off,[0,0,-1000]);near(r.up,[0,-1,0]);});
test('100 случайных протяжек подряд: |off| тот же, up единичный и перпендикулярен off', ()=>{ /* цикл с фиксированным зерном */ });
```

- [ ] **Step 2: Прогнать — тесты падают.** `node --test workshop-m3k8w/tools/free-rotate.test.js` → FAIL, `rotFree is not defined`.

- [ ] **Step 3: Написать `rotFree`** в `mesh.js`. Поворот по формуле Родрига на `V3`. В конце `up` ортогонализовать к `off` и нормировать, иначе ошибка копится.

- [ ] **Step 4: Прогнать — тесты проходят.** `node --test workshop-m3k8w/tools/free-rotate.test.js` → PASS.

- [ ] **Step 5: E2E-тесты** в `tests/e2e/workshop-view.spec.js`.
  - Шапка и `test.use` — как в `workshop-panel.spec.js`, только desktop.
  - Фигура — `/workshop-m3k8w/#f=horsep9`: плиты лежат в git, `horse.glb` не нужен.
  - Готовность: `CUR && !OW.on && ST.fig==='horsep9' && $('loading').hidden`.
  - **1.1** Левой кнопкой от центра холста вверх на 1,5 высоты холста, 30 шагов; после каждого шага читать `camera.up.y` и `camera.position.distanceTo(controls.target)`. `up.y` хотя бы раз < −0,5 (камера прошла под фигурой). Расстояние до цели в пределах ±1 % от начального.
  - **1.2** Влево-вправо на 0,25 ширины холста: `camera.up` почти не меняется (|Δ| < 0,02), как было.
  - **1.3** После 1.1 нажать `.vbar [data-v="front"]` и дождаться `camAnim===null`. `camera.up` ≈ (0, 1, 0) с точностью 1e-3, камера смотрит горизонтально: |position.y − target.y| < 1. Посреди перелёта `camera.up` — единичный вектор, без NaN.
  - **1.4** Клик по плите без движения → `ST.sel >= 0`, камера не сдвинулась.
  - **1.5** Две проверки:
    - `controls.enabled=false` через `page.evaluate`, протяжка левой — камера стоит на месте;
    - `controls.mouseButtons={...controls.mouseButtons, LEFT:-1, RIGHT:THREE.MOUSE.ROTATE}`, протяжка левой — камера стоит, протяжка правой — крутится.
  - **1.6** Сдвиг: правая кнопка с исходными `mouseButtons`, по умолчанию `RIGHT: PAN` — `controls.target` сдвинулся, `camera.up` не изменился.

- [ ] **Step 6: Прогнать — e2e падают.** На 1.1 `up.y` не уходит ниже 0: OrbitControls упирается в полюс.

- [ ] **Step 7: Встроить вращение** в `view3d.js`.
  - `freeRotateOn()`: `controls.enableRotate=false`; на `renderer.domElement` — `pointerdown`, `pointermove`, `pointerup`, `pointercancel`.
  - Мышь крутит, если `controls.enabled`, кнопка сопоставлена `THREE.MOUSE.ROTATE` в текущем `controls.mouseButtons` (0 — LEFT, 1 — MIDDLE, 2 — RIGHT) и не зажаты Ctrl, Meta, Shift. С модификатором OrbitControls сам делает сдвиг.
  - Палец крутит, только когда на экране ровно один палец. Два пальца остаются OrbitControls.
  - На каждом движении: `o=controls.object` (в ортокамере это `camO`) → `rotFree` → `o.position`, `o.up`, `o.lookAt(controls.target)` → `controls.dispatchEvent({type:'change'})` → `req3D()`.
  - Инерции нет: отпустил — камера стоит.
  - `fitBox`: `u1` = (0, 1, 0), при `instant` — сразу `camera.up.set(0,1,0)`.
  - `loop`: пока идёт `camAnim`, `camera.up` = нормированный lerp от `u0` к `u1`. Если `u0·u1 < −0,99`, сразу ставим `u1`.
  - Поднять `?v=` в `index.html`.

- [ ] **Step 8: Прогнать — всё зелёное.** `node --test workshop-m3k8w/tools/*.test.js` → PASS. `npx playwright test tests/e2e/workshop-view.spec.js --project=desktop` → 1.1–1.6 PASS. `NODE_OPTIONS=--use-system-ca npm test` → PASS. Затем e2e мастерской целиком — `model-switch`, `workshop-*`, `shepherd-*`, `--project=desktop` — без новых падений.

- [ ] **Step 9: Показать Виталию.** Ссылка `http://localhost:8000/workshop-m3k8w/#f=horsep12`, Ctrl+F5. Коммит — после «работает»:

```bash
git add workshop-m3k8w/js/mesh.js workshop-m3k8w/js/view3d.js workshop-m3k8w/index.html workshop-m3k8w/tools/free-rotate.test.js tests/e2e/workshop-view.spec.js
git commit -m "Мастерская: вращение камеры без упора внизу и вверху (#N)"
```

### Task 2: Галочка «Прозрачность» (пункт 7)

**Files:**
- Modify: `workshop-m3k8w/index.html` — строка после `gridRow` (~54) и `?v=`:
  `<label class="chk" id="xrayRow"><input type="checkbox" id="cXray"><span>Прозрачность<small>плиты просвечивают — видно, как грани идут внутри. Клавиша X</small></span></label>`
- Modify: `workshop-m3k8w/css/style.css` — `.owview #xrayRow, .origview #xrayRow {display:none}`: у оригинала и разметки галочки нет.
- Modify: `workshop-m3k8w/js/ui.js`:
  - `ST.xray=false`; обработчик галочки — рядом с «Сеткой пола», ~строка 243;
  - клавиша X;
  - `xray:ST.xray` в опциях `build3D` в `renderAll`, ~строка 82.
- Modify: `workshop-m3k8w/js/view3d.js` — `build3D`, материал плит (~строка 77) и рёбра (~строки 85–87).
- Modify: `tests/e2e/workshop-view.spec.js` — тесты 2.x в тот же файл.

**Interfaces:**
- Consumes: ничего из Task 1, задачи независимы. Если Task 1 уже влит, тесты 2.x просто добавляются в его файл.
- Produces: `o.xray:boolean` в `build3D`. При `true`:
  - у сетки плит (`userData.pick`) `transparent:true`, `opacity:0.35`, `depthWrite:false`;
  - у `LineSegments` швов (`L`, `Lo`, `Lr`, пунктир `Lb`) `depthTest:false`, `renderOrder:2`.
  
  При `false` всё как сейчас.

- [ ] **Step 1: E2E-тесты** в `tests/e2e/workshop-view.spec.js`, фигура та же — `horsep9`.
  - **2.1** `#xrayRow` виден, `#cXray` не отмечен. Отметить → у сетки с `userData.pick` `material.transparent===true`, `opacity<=0.4`, `depthWrite===false`; у всех `LineSegments` в `root` `material.depthTest===false`. Снять отметку → `transparent===false`, `depthTest===true`.
  - **2.2** Клавиша `x` переключает галочку. С фокусом в `#dH` клавиша `x` галочку не трогает. С Ctrl+X — тоже не трогает.
  - **2.3** Прозрачность включена, клик по плите → `ST.sel>=0`, цвет вершин этой детали — оранжевый (`0xd0561f`). Клик по другой плите — после `renderAll` прозрачность на месте.
  - **2.4** `/workshop-m3k8w/#f=shepherd7_orig`: оригинал в режиме обводки, `#xrayRow` не виден.

- [ ] **Step 2: Прогнать — тесты падают.** `npx playwright test tests/e2e/workshop-view.spec.js --project=desktop -g "Прозрачн"` → FAIL, `#xrayRow` не найден.

- [ ] **Step 3: Сделать.**
  - Строка в `index.html` и правило в `style.css`.
  - `ui.js`: `ST.xray` по умолчанию `false`, браузер её не помнит. `change` у `#cXray` → `ST.xray=c.checked; renderAll();`.
  - Клавиша: `keydown` на `window`. `e.key` равно `x`, `X`, `ч` или `Ч`, без Ctrl, Meta и Alt, фокус не в `input`, `textarea`, `select`, и `#xrayRow` виден → переключить галочку и вызвать её `change`.
  - `view3d.js`: материал плит и рёбер по `o.xray`, как в Interfaces.
  - Поднять `?v=`.

- [ ] **Step 4: Прогнать — всё зелёное.** Тесты 2.1–2.4 → PASS, `npm test` → PASS, e2e мастерской целиком — без новых падений.

- [ ] **Step 5: Показать Виталию** на `#f=horsep12`. Коммит — после «работает»:

```bash
git add workshop-m3k8w/index.html workshop-m3k8w/css/style.css workshop-m3k8w/js/ui.js workshop-m3k8w/js/view3d.js tests/e2e/workshop-view.spec.js
git commit -m "Мастерская: галочка «Прозрачность» — плиты просвечивают, рёбра поверх (#N)"
```

## Допущения

- Вращение без инерции: отпустил мышь — камера стоит. С инерцией фигуру труднее остановить под нужным углом.
- Наклон камеры не запоминается: при открытии фигуры и по кнопкам вида фигура встаёт ровно.
- «Прозрачность» не запоминается между заходами, по умолчанию выключена.
- Прозрачность — только у плит. У оригинала с разметкой (режим обводки) галочки нет.
