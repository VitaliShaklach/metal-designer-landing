# Конь на стену: резы гнутых плит (#206) — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** «Конь — плиты 4», в которой рёбра плит лежат на линиях Виталия (угол от линии в среднем ≤ 3 мм). Резы гнутых кусков предлагает отдельный скрипт и пишет их в разметку как обычные линии.

**Architecture:** Новый модуль `tools/lp-cuts.js`, только чистые функции. Он берёт плиты сборщика до выравнивания (`lpPlates`) и выбирает диагонали между углами гнутых плит, а потом кладёт эти диагонали на модель как штрихи `pen`. CLI `tools/line-cuts.js` пишет файл разметки «линии Виталия + резы» и собирает его обычным `tools/line-plates.js`. Если после выравнивания рез дал деталь уже 8 мм, такой рез запрещается и сборка повторяется, не больше 3 кругов. Сборщик (`lp-core.js`, `line-plates.js`) не меняется: правило спеки Р1 «плита = кусок между линиями» остаётся.

**Tech Stack:** Node (CommonJS), `node:test`, vm-контекст движка (`js/mesh.js`, `js/edit.js`, `js/ow-core.js`), Playwright (только для снимка).

**Spec:** тикет #206 со всеми комментариями (`gh issue view 206 --json body,comments`) и спека сборщика `docs/superpowers/specs/2026-11-29-shepherd7-line-plates-design.md` (Р1, Р2, Г6). Проба, по которой написан план: `.superpowers/night-30-plates/lp-split-probe.js` (функция `SPLIT`). Её в git нет. Читать её можно, копировать целиком нельзя.

## Global Constraints

- Работа только в `C:\Work\StartUp\landing`. Перед первой правкой записать `206` в `.claude/ticket`, хук не обходить.
- Ветка `night-cuts-206` от `night-horse-plates-30` (на ней #203: `lp-core.js` с `lpWallCut`, `line-plates.js` с моделью коня). Без `master`, `--force`, `reset --hard`, `merge`, `rebase`.
- Вход только `from-dev/art/tools/plates/src/horse-wall/horse-wall-lines-0112-15.json` («Конь на стену.15.json» Виталия). Линии Виталия не править, не удалять, не стягивать.
- Модель `horse-h8m2q/horse.glb` только читается. Её нет в git, и коммитить её нельзя.
- Срез задней стенки остаётся как в #203: плоскость z = −392 мм, срез — одна плита (`lpWallCut` в `line-plates.js`, его не трогать).
- Пороги: резать плиту, если углы не в одной плоскости больше **t = 3 мм** (`polyDev`). Часть уже **w = 8 мм** (2·площадь/периметр) недопустима и до, и после выравнивания. Кругов перезапуска не больше **3**.
- Овчарки не меняются: `shepherd7p1` пересобирается байт в байт (проверять на копии входа с исходным именем «Овчарка 7 — оригинал.14.json», как в #203).
- TDD. Перед коммитом зелёные `NODE_OPTIONS=--use-system-ca npm test` и `npm run test:editor` (он долгий, гонять фоном). Новая `?v=` во всех тегах `shepherd-v6j3w/index.html`, если менялся js.
- Ревью `mattpocock-skills:code-review`, один ревьюер, обе оси. Коммиты с `(#206)` и строкой соавтора, `git add` только своих путей, push. Тикет не закрывать, только комментарий.
- Не входит: цвет резов в мастерской, Овчарка 7, сгиб вместо шва, правка `lp-core.js`.

## Review Focus

1. **Рез лёг не туда.** На сильно гнутой плите диагональ, положенная на модель, может уйти в соседний кусок, и куски выйдут не те, что задумано. Ожидание: CLI считает, сколько резов стали рёбрами плит, и печатает «резов легло N из M». Если не легло, место идёт в отчёт с номером. Тест в Task 3.
2. **Рез поперёк оси.** Рез плиты на оси идёт от (x, y, z) до (−x, y, z). `lpStrokes` отразит его, `lpMergeDup` сольёт, и должна остаться одна линия, а фигура остаться симметричной. Тест в Task 2.
3. **Конец реза у чужого узла.** Если конец реза ближе 6 мм (`snap`) к другому узлу, его может притянуть не туда. Ожидание: концы резов ставятся ровно в исходные точки линий (`lineP` угла), и сеть берёт их как те же узлы. Тест в Task 2.
4. **Перезапуски не сходятся.** Ожидание: после 3 кругов CLI останавливается, собирает последний вариант и печатает оставшиеся узкие детали с местами. Тест в Task 3, на подставном сборщике.
5. **Гнутых плит нет.** Ожидание: резов 0, файл разметки равен входу (только `mk`), плиты те же, что у `line-plates.js` по входу. Тест в Task 3.

---

### Task 0: Ветка, план и пробы Виталия в git

Пробы 30.11–01.12 Виталий хочет сравнить с новой сборкой: их **не удалять и не пересобирать**. «Конь — плиты 2» — проба по (10), «Конь — плиты 3» — проба по .15 (скрипт `.superpowers/night-30-plates/lp-split-probe.js`, в подписи плит стоит «ПРОБА»). Новая сборка этой ночи — **«Конь — плиты 4»**.

**Files:**
- Commit as is: `shepherd-v6j3w/js/figures.js` (`const HP=[1,2,3];`), `shepherd-v6j3w/js/plates-horsep2.js`, `plates-horsep3.js`, `shepherd-v6j3w/tools/lineplates/horsep2.json`, `horsep2-xf.json`, `horsep3.json`, `horsep3-xf.json`, `marks/horsep2.json`, `marks/horsep3.json`, `tools/report-horsep2.md`, `report-horsep3.md`, `tools/img/horsep2_*.png`, `horsep3_*.png`, `docs/superpowers/plans/2026-12-01-horse-cuts.md`

- [ ] **Step 1:** Проверить `git status --short`. Ждём: `M CLAUDE.md` (это не наше, не трогать), `M shepherd-v6j3w/js/figures.js`, `?? horse-h8m2q/horse.glb`, файлы проб из списка и план. Есть что-то другое — остановиться, записать в журнал.
- [ ] **Step 2:** `git switch -c night-cuts-206` (от текущей `night-horse-plates-30`). Новая `?v=` в `shepherd-v6j3w/index.html` (`figures.js` уже изменён). Прогнать smoke (`npm run test:editor`, фоном): блок «Конь — плиты N» сам проверит пробы 2 и 3. Красный — не чинить пробы, записать в журнал и тикет, коммитить без них (`HP=[1]`).
- [ ] **Step 3:** Коммит `Конь — плиты 2 и 3: пробы резов гнутых плит, план (#206)` — только файлы из списка.

### Task 1: Выбор резов — `lpCutPlan`

**Files:**
- Create: `shepherd-v6j3w/tools/lp-cuts.js`
- Test: `shepherd-v6j3w/tools/lp-cuts.test.js`

**Interfaces:**
- Consumes: результат `lpPlates` из `lp-core.js`: `{V, P, lineP, src}`, где `V[i]` — `[x,y,z]` мм, `P[k]` — контур (индексы `V`), `lineP[i]` — исходная точка линии угла `i`; `polyDev(V,Q)` из `js/edit.js` передаётся параметром.
- Produces: `lpCutPlan(pl, o) → {cuts: [{a, b, plate}], left: [plate], stat: {plates, cut, cuts, left, axis}}`, где `pl = {V, P}`, `o = {t=3, w=8, polyDev, ban: Set<'a_b'>, keep: Set<plate>}`. `a`, `b` — индексы `V` (`a < b`), концы диагонали. В `cuts` только правая сторона (`x ≥ 0`) и резы на оси: зеркальные резы сюда не идут, их зеркалит `lpStrokes`. `left` — гнутые плиты, которые резать не стали (нет годной диагонали, плита в `keep` или плита с мостиком). Результат детерминированный.

Как выбирать (решения пробы, проверены на коне 30.11–01.12):
- Плита гнутая, если `polyDev > t`. Её режут рекурсивно лучшей диагональю, пока все части не станут `≤ t`. Лучшая — с наименьшим `max(polyDev(A), polyDev(B))`; при равенстве — с меньшим `i`, потом `j` (по порядку контура).
- Диагональ годится, если:
  - концы не соседние и это не одна вершина;
  - в проекции на плоскость плиты (нормаль Ньюэлла) середина внутри контура;
  - она не пересекает рёбер контура, а другие вершины не ближе 0,5 мм;
  - **такого ребра ещё нет ни в одной плите** (`ban` по ключу `a_b` + все рёбра `P`);
  - обе части не уже `w`.
- Зеркало: вершина ↔ вершина с `(−x, y, z)` (ключ ×1000). Правую плиту режут, левая получает то же зеркально. Плита на оси — та, что переходит в себя. Её режут только диагоналями, которые переходят в себя: `(i, mirror(i))` или обе вершины на оси.
- Плита с повтором вершин (мостик у островка) и плиты из `o.keep` не режутся.

- [ ] **Step 1: Тесты** в `lp-cuts.test.js`. Модели строятся прямо в тесте, без файлов:
  - `planar polygon → no cuts`: плоский шестиугольник → `cuts.length===0`, `left.length===0`;
  - `bent quad → one cut, pieces flat`: четырёхугольник, сложенный по диагонали на 20 мм → один рез; обе части `polyDev ≤ 3`; новых вершин нет (`V` не меняется);
  - `diagonal equal to existing edge is not used`: две плиты, у которых диагональ одной — ребро другой → этот рез не выбран, плита в `left`;
  - `thin piece is rejected`: гнутая полоса, у которой единственная диагональ даёт часть шириной 5 мм → резов нет, плита в `left`;
  - `mirror pair cut once on the right`: пара плит x>0 / x<0 → в `cuts` один рез, оба конца с `x ≥ 0`;
  - `axis plate cut symmetric`: гнутая плита на оси → у каждого реза `{V[a], V[b]}` переходит в себя при `x → −x`;
  - `bridge plate untouched`: контур `a,b,c,b,a,d` → `left` её содержит, резов нет;
  - `keep plate untouched`: гнутая плита из `o.keep` → резов нет, она в `left`;
  - `deterministic`: два вызова дают одинаковый `JSON.stringify`.
- [ ] **Step 2:** `node --test shepherd-v6j3w/tools/lp-cuts.test.js` → FAIL (`lpCutPlan is not a function`).
- [ ] **Step 3:** Реализовать `lpCutPlan(pl, o)` в `lp-cuts.js`, `module.exports={lpCutPlan}`. Геометрию 2D (проекция, точка в многоугольнике, пересечение отрезков) держать внутри модуля.
- [ ] **Step 4:** Тесты → PASS.
- [ ] **Step 5:** Коммит `Резы гнутых плит: выбор диагоналей (#206)` (`git add` двух файлов).

### Task 2: Резы на модели — `lpCutStrokes`

**Files:**
- Modify: `shepherd-v6j3w/tools/lp-cuts.js`
- Test: `shepherd-v6j3w/tools/lp-cuts.test.js`

**Interfaces:**
- Consumes: `lpCutPlan(...).cuts`, `pl.lineP`, `near(p) → {p} | null` (как в `line-plates.js`: `owNear(G,p,8)||owNear(G,p,40)`).
- Produces: `lpCutStrokes(cuts, lineP, near, o={step:3}) → [{k:'pen', pts:[[x,y,z],…]}]`, по одному штриху на рез. Первая и последняя точки ровно `lineP[a]` и `lineP[b]`, без округления. Промежуточные — точки хорды с шагом `step` мм, каждая перенесена на модель (`near`), а если `near` вернул `null`, остаётся точкой хорды.

- [ ] **Step 1: Тесты**:
  - `endpoints are line points`: `pts[0]` и `pts.at(-1)` строго равны `lineP[a]`, `lineP[b]`;
  - `middle points on surface`: на подставной поверхности (`near` — проекция на сферу R = 100) все промежуточные точки на сфере с точностью 1e-6;
  - `axis cut survives mirror once`: рез от (10,0,50) до (−10,0,50) → `lpStrokes([...])` из `lp-core` → `lpMergeDup` → ровно один штрих;
  - `cut joins existing nodes`: два штриха-линии, сходящиеся в углах квадрата, плюс рез по диагонали → `lpNetwork` даёт узел в каждом конце реза, а не новый узел рядом (число узлов не растёт).
- [ ] **Step 2:** FAIL. **Step 3:** реализовать и экспортировать `lpCutStrokes`. **Step 4:** PASS.
- [ ] **Step 5:** Коммит `Резы гнутых плит: резы на модели (#206)`.

### Task 3: CLI `line-cuts.js` — разметка с резами, сборка, перезапуск

**Files:**
- Create: `shepherd-v6j3w/tools/line-cuts.js`
- Test: `shepherd-v6j3w/tools/line-cuts.test.js`
- Modify: `shepherd-v6j3w/js/figures.js` (`const HP=[1,2,3,4];`), `shepherd-v6j3w/index.html` (новая `?v=`)

**Interfaces:**
- Consumes: `lpCutPlan`, `lpCutStrokes`; из `lp-core.js` тот же конвейер, что в `line-plates.js`, до `lpPlates` включительно, с теми же параметрами (`snap 6, ext 25, sliver 300, simp 3, dup 4`). Загрузку коня (GLB → `owMesh` → `lpWeldMesh`) повторить как в `line-plates.js` (`MODELS.horse.load`).
- Produces:
  - `node shepherd-v6j3w/tools/line-cuts.js <N> "<разметка.json>" [t=3 w=8 keep=<файл.json>]` → файл разметки `shepherd-v6j3w/tools/lineplates/marks/horsep<N>-cuts-in.json`: вход как есть плюс резы в конце `mk`;
  - `tools/lineplates/marks/horsep<N>-cuts.json` — `[{no, a:[x,y,z], b:[x,y,z], plate:[x,y,z] (центр), round}]`, номера резов для снимка;
  - затем `line-plates.js <N> <…-cuts-in.json>` → `horsep<N>` (плиты, `make-shepherd`, отчёт). Имя входа попадёт в подпись плит, так и задумано.
- `keep=<файл>` — список «не резать» `[{at:[x,y,z], why}]`: плита, в которой лежит ближайшая к `at` точка, идёт в `o.keep`. По умолчанию файл `shepherd-v6j3w/tools/lineplates/nocut-horse.json`, на старте `[]`. Пополняет Виталий по номерам со снимка.

Порядок работы CLI:
1. Сборка до `lpPlates`, затем `lpCutPlan`, затем `lpCutStrokes`, запись `-cuts-in.json`.
2. Запуск `line-plates.js` (через `child_process`, как `make-shepherd`).
3. Проверка выхода `tools/lineplates/horsep<N>.json`:
   - деталь уже `w` после выравнивания — плита, у которой 2·площадь/периметр < `w`;
   - если у такой плиты есть ребро, оба конца которого ближе 3 мм к концам реза, этот рез идёт в `ban`, и сборка повторяется, не больше 3 кругов;
   - если ребро не от реза, узкая деталь идёт в печать «из линий — раздвинуть до 10 мм».
4. Печать:
   - `резов M (легло N)`;
   - `гнутых без реза K`;
   - `узких: от резов X (запрещено, круг R), из линий Y` с местами;
   - `углы от линии: медиана, p90, > 3 мм`.

   «Легло» значит, что у плит выхода есть ребро, оба конца которого ближе 3 мм к концам реза.

- [ ] **Step 1: Тесты** `line-cuts.test.js`: логику проверки и перезапуска вынести в функцию `cutRounds(build, plan, o) → {rounds, ban, narrowFromLines}`, где `build(ban)` — подставной сборщик:
  - `narrow piece from cut is banned and rebuilt`: первый `build` даёт узкую плиту с ребром реза №2 → второй круг с `ban` = {№2}, `rounds===2`;
  - `stops after 3 rounds`: `build` всегда даёт узкую от нового реза → `rounds===3`, остаток в результате;
  - `narrow from lines is reported, not banned`: узкая без рёбер резов → `ban` пуст, в `narrowFromLines`;
  - `no curved plates → input unchanged`: план без резов → `-cuts-in.json` по `mk` равен входу.
- [ ] **Step 2:** FAIL. **Step 3:** реализовать `line-cuts.js` (CLI и экспорт `cutRounds` для теста). **Step 4:** PASS.
- [ ] **Step 5:** Запуск на коне: `node shepherd-v6j3w/tools/line-cuts.js 4 from-dev/art/tools/plates/src/horse-wall/horse-wall-lines-0112-15.json`. Порог (проба на .15 дала 275 плит, медиана 2,4 мм):
  - угол от линии в среднем ≤ 3 мм;
  - рёбер у одной плиты 0, у трёх и больше 0;
  - симметрия да;
  - «легло» = все резы;
  - узких от резов 0.

  Не сходится — записать цифры в журнал и в тикет, не подгонять пороги молча.
- [ ] **Step 6:** `HP=[1,2,3,4]` в `figures.js`, новая `?v=` в `index.html`. `node --test shepherd-v6j3w/tools/*.test.js`, smoke (`npm run test:editor`) — блок «Конь — плиты N» сам берёт `HP`. Овчарка `shepherd7p1` байт в байт (см. Global Constraints).
- [ ] **Step 7:** Коммит `Конь — плиты 4: резы гнутых плит по линиям Виталия (#206)`. В `git add` идут: `line-cuts*.js`, `figures.js`, `index.html`, `js/plates-horsep4.js`, `tools/lineplates/horsep4*.json`, `marks/horsep4*.json`, `nocut-horse.json`, `report-horsep4.md`, `img/horsep4_*`.

### Task 4: Снимок с номерами и отчёт для Виталия

**Files:**
- Create: `shepherd-v6j3w/tools/cuts-shot.js` (только для разработки, на сайт не влияет)
- Output (не в git): `.superpowers/night-01-cuts/206-*.png`, `.superpowers/night-report-01-cuts.md`

**Interfaces:**
- Consumes: `tools/lineplates/horsep4.json`, `horsep1.json`, `marks/horsep4-cuts.json`, вход `.15`.
- Produces: `node shepherd-v6j3w/tools/cuts-shot.js 4 <out-dir>` → PNG. SVG рисуется так же, как в `.superpowers/night-30-plates/shots.js`, потом Playwright.
  - Плиты с заливкой по свету, грани только лицом к камере, от дальних к ближним.
  - Линии Виталия зелёные, только на видимой стороне (x ≥ 0).
  - Резы оранжевые с номерами из `-cuts.json`.
  - Узкие детали, иголки, самопересечения и протыкания (`check.js`) — красные круги с номерами.

- [ ] **Step 1:** Ракурсы:
  - `like-input` — как `horse-wall-input.png`, рядом сама картинка;
  - спереди;
  - ухо спереди-сбоку;
  - морда снизу;
  - сзади (плита среза);
  - лист «плиты 1 | плиты 4» с одного ракурса.
- [ ] **Step 2:** Отдельными номерами места из комментариев #206:
  - защип за ухом;
  - три плиты шеи «сгладить»;
  - «карман» вдоль гривы;
  - ложбина у клина лба;
  - красные полосы у основания уха.

  Ставить по описанию в комментариях; если место не находится, так и написать. Резали там или нет — подписать.
- [ ] **Step 3:** Отчёт `.superpowers/night-report-01-cuts.md`:
  - таблица «плиты 1 / плиты 4»: плит, угол от линии (медиана, p90, > 3 мм), узких, иголок, самопересечений, протыканий, деталей → позиций, масса, швы;
  - список резов (номер, место), который Виталий правит по номерам;
  - «из линий — раздвинуть до 10 мм»;
  - ссылка http://localhost:8000/shepherd-v6j3w/#f=horsep4;
  - решения без Виталия.
- [ ] **Step 4:** Коммит `cuts-shot.js (#206)`, push. Комментарий в #206 (цифры и путь к отчёту), тикет не закрывать.

## Правила разметки для Виталия (не код, в отчёт)

- **Торец уха** (ухо из двух листов): две линии торца идут снизу вверх, пока торец не уже 10 мм. Там они сходятся в одну линию, и она идёт до макушки: выше передняя и задняя грани сходятся ребром, без плоскости между ними (решение Виталия 01.12).
- **Ложбины** (шея вдоль гривы, клин лба): линия по самому дну, тогда выйдет желоб, сгиб вместо шва.
