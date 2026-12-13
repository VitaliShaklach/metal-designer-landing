// Страница коня /horse-r4t9p/ (#226, движок мастерской): набор деталей и выпадашка «Прозрачность» (#225) — то же, что tests/e2e/workshop-view.spec.js 2.x–3.x.
// Только desktop: npx playwright test tests/e2e/horse-page.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'страница коня — проверка на десктопе');

const HORSE = '/horse-r4t9p/';
const horseReady = page => page.waitForFunction(() => typeof CUR !== 'undefined' && CUR && ST.fig === 'horse' && $('loading').hidden && !camAnim, null, {timeout: 120000});
// точка холста над плитой, ближе всего к центру; skip и avoid — детали, которые пропустить
const plateAt = (page, skip = -1, avoid = []) => page.evaluate(([skip, avoid]) => { const r = renderer.domElement.getBoundingClientRect(); let best = null;
  for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) { const x = r.left + r.width * i / 30, y = r.top + r.height * j / 30, t = pickTri({clientX: x, clientY: y});
    if (t < 0 || CUR.R.partOf[t] === skip || avoid.includes(CUR.R.partOf[t])) continue; const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2); if (!best || d < best.d) best = {x, y, d, p: CUR.R.partOf[t]}; }
  return best; }, [skip, avoid]);
// точка холста мимо фигуры
const missAt = page => page.evaluate(() => { const r = renderer.domElement.getBoundingClientRect();
  for (let i = 2; i < 30; i++) for (let j = 2; j < 30; j++) { const x = r.left + r.width * i / 30, y = r.top + r.height * j / 30;
    if (pickTri({clientX: x, clientY: y}) < 0 && document.elementFromPoint(x, y) === renderer.domElement) return {x, y}; }
  return null; });
const xs = page => page.evaluate(() => ({set: [...ST.xset].sort((a, b) => a - b), sel: ST.sel}));
const partColor = (page, p) => page.evaluate(p => { const m = root.children.find(o => o.userData.pick), col = m.geometry.getAttribute('color'), t = CUR.R.partOf.indexOf(p); return [col.getX(t * 3), col.getY(t * 3), col.getZ(t * 3)]; }, p);
const isOrange = c => [0xd0 / 255, 0x56 / 255, 0x1f / 255].every((v, i) => Math.abs(c[i] - v) < .01);
const xray = page => page.evaluate(() => { const m = root.children.find(o => o.userData.pick).material; return {checked: $('cXray').checked, tr: m.transparent, op: m.opacity}; });
// что нарисовано: детали с треугольниками ненулевой площади, вершины швов и сколько их ждём по рёбрам набора, номера деталей
const shown = page => page.evaluate(() => { const m = root.children.find(o => o.userData.pick), P = m.geometry.getAttribute('position'), vis = new Set(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < P.count / 3; t++) { A.fromBufferAttribute(P, t * 3); B.fromBufferAttribute(P, t * 3 + 1).sub(A); C.fromBufferAttribute(P, t * 3 + 2).sub(A); if (B.cross(C).length() > 1e-9) vis.add(CUR.R.partOf[t]); }
  const segs = root.children.filter(o => o.isLineSegments && o.renderOrder !== 2).reduce((s, l) => s + l.geometry.getAttribute('position').count, 0);
  const XO = ST.xray && ST.xshow && ST.xset.size ? ST.xset : null, want = CUR.R.edges.filter(e => !XO || e.p.some(p => XO.has(p))).length * 2;
  return {vis: [...vis].sort((a, b) => a - b), segs, want, nums: LBL.filter(l => l.element && l.element.classList.contains('pno')).length}; });

// #245: умолчание — полуавтомат и зазор 1 мм; числа этих тестов — для «TIG, зазор 0,5», ставим их явно в начале
const pinTig = page => page.evaluate(() => { $('sWeld').value = 'tig'; $('sWeld').dispatchEvent(new Event('change')); return new Promise(r => setTimeout(r, 400)); });
async function open(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(HORSE); await horseReady(page); await pinTig(page);
  return errs;
}

// #227 (правило поменял Виталий 09.12): без галочки «Прозрачность» клик выбирает одну деталь; с галочкой — фигура обычная, клик набирает детали;
// «Оставить только выбранные» — видны только они, прозрачные; сняли галочку — набор сброшен. Оба теста переписаны под это
test('конь: без галочки клик выбирает одну деталь; с галочкой клик набирает детали (обе оранжевые, фигура не прозрачная, выбрана последняя), повторный убирает, мимо фигуры — набор пуст', async ({page}) => {
  const errs = await open(page);
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  await expect(page.locator('[data-g="view"]')).toHaveClass(/shut/);   // клик по детали «Вид» не раскрывает
  const q = await plateAt(page, p.p); await page.mouse.click(q.x, q.y);
  let s = await xs(page);
  expect(s.set).toEqual([]); expect(s.sel).toBe(q.p); expect(isOrange(await partColor(page, p.p))).toBe(false);
  await page.mouse.click(q.x, q.y);
  expect((await xs(page)).sel).toBe(-1);
  await page.click('#xrayGrp .gt'); await page.click('#cXray');
  await expect(page.locator('#xsetN')).toHaveText('выбрано: 0');
  await page.mouse.click(p.x, p.y); await page.mouse.click(q.x, q.y);
  s = await xs(page);
  expect(s.set).toEqual([p.p, q.p].sort((a, b) => a - b)); expect(s.sel).toBe(q.p);
  await expect(page.locator('#xsetN')).toHaveText('выбрано: 2');
  expect((await xray(page)).tr).toBe(false);
  expect(isOrange(await partColor(page, p.p))).toBe(true); expect(isOrange(await partColor(page, q.p))).toBe(true);
  await expect(page.locator('#selBox')).toContainText(String(await page.evaluate(i => CUR.R.parts[i].no, q.p)));
  await page.mouse.click(p.x, p.y);
  s = await xs(page);
  expect(s.set).toEqual([q.p]); expect(isOrange(await partColor(page, p.p))).toBe(false);
  const m = await missAt(page); expect(m).not.toBeNull();
  await page.mouse.click(m.x, m.y);
  s = await xs(page);
  expect(s.set).toEqual([]); expect(s.sel).toBe(-1);
  expect(errs).toEqual([]);
});

test('конь: «Прозрачность» — выпадашка после «Вида», клавиша X; «Оставить только выбранные» — видны только детали набора, прозрачные, чужую не выбрать; «Показать всю фигуру» — набор на месте; снять галочку — набор пуст', async ({page}) => {
  const errs = await open(page);
  expect(await page.evaluate(() => { const g = $('xrayRow').closest('.grp'); return g && g.id + '|' + (g.previousElementSibling && g.previousElementSibling.dataset.g); })).toBe('xrayGrp|view');
  await page.evaluate(() => { const c = $('cNums'); c.checked = true; c.dispatchEvent(new Event('change')); });
  const all = (await shown(page)).vis.length, parts = await page.evaluate(() => CUR.R.parts.length);
  await page.locator('#stage canvas').first().hover();
  await page.keyboard.press('x');
  let st = await xray(page), v = await shown(page);
  expect(st.checked).toBe(true); expect(st.tr).toBe(false); expect(v.vis.length).toBe(all);
  await page.click('#xrayGrp .gt');
  await expect(page.locator('#bXshow')).toBeDisabled();
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  const q = await plateAt(page, p.p); await page.mouse.click(q.x, q.y);
  const set = [p.p, q.p].sort((a, b) => a - b), r = await plateAt(page, -1, set);
  expect(r).not.toBeNull();
  await page.click('#bXshow');
  v = await shown(page); st = await xray(page);
  expect(st.tr).toBe(true); expect(st.op).toBeLessThanOrEqual(.4); expect(v.vis).toEqual(set); expect(v.segs).toBe(v.want); expect(v.nums).toBe(2);
  await expect(page.locator('#bXshow')).toHaveText('Показать всю фигуру');
  await page.mouse.click(r.x, r.y);
  expect((await xs(page)).set).toEqual(set);
  await page.click('#bXshow');
  v = await shown(page);
  expect((await xray(page)).tr).toBe(false); expect(v.vis.length).toBe(all); expect(v.nums).toBe(parts);
  expect((await xs(page)).set).toEqual(set);
  // снять галочку — набор пуст; «Сбросить набор» и перезагрузка — тоже
  await page.keyboard.press('x');
  expect((await xray(page)).checked).toBe(false); expect((await xs(page)).set).toEqual([]);
  await page.keyboard.press('x');
  await page.mouse.click(p.x, p.y);
  expect((await xs(page)).set).toEqual([p.p]);
  await page.click('#bXsetClr');
  expect((await xs(page)).set).toEqual([]);
  await page.mouse.click(p.x, p.y);
  await page.reload(); await horseReady(page);
  expect((await xs(page)).set).toEqual([]);
  expect(errs).toEqual([]);
});

test('конь: «Габариты на модели» — три подписи = поля размера, меняются с высотой, вид «Сбоку» — три подписи на месте', async ({page}) => {
  const errs = await open(page);
  await page.click('[data-g="size"] .gt');
  await expect(page.locator('#cGab')).not.toBeChecked();
  await expect(page.locator('#stage .d3')).toHaveCount(0);
  await page.locator('#cGab').check();
  // подпись каждой линии (data-dim: w — ширина, h — высота, d — глубина) = своё поле
  const nums = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#stage .d3')].map(e => [e.dataset.dim, +e.textContent])));
  const fields = () => page.evaluate(() => ({w: +$('dW').value, h: +$('dH').value, d: +$('dD').value}));
  await expect.poll(nums).toEqual(await fields());
  await page.locator('#cProp').uncheck();
  await page.locator('#dH').fill('800'); await page.locator('#dH').press('Enter');
  await expect.poll(async () => (await nums()).h).toBe(800);
  await expect.poll(nums).toEqual(await fields());
  await page.click('.vbar [data-v="side"]');
  await page.waitForFunction(() => !camAnim);
  await expect(page.locator('#stage .d3')).toHaveCount(3);
  await expect.poll(nums).toEqual(await fields());
  await page.locator('#cGab').uncheck();
  await expect(page.locator('#stage .d3')).toHaveCount(0);
  expect(errs).toEqual([]);
});

// #223 список «Вид»: отделка только для просмотра; рабочие действия возвращают «Рабочий»
const look = page => page.evaluate(() => ({val: $('look').value, st: ST.look, fin: !!FIN, root: root.visible, env: !!scene.environment}));
const finH = page => page.evaluate(() => Math.round(new THREE.Box3().setFromObject(FIN).getSize(new THREE.Vector3()).y));

test('конь: «Вид» — шесть отделок включаются без ошибок и сторонних запросов, «Итого» не меняется, номера спрятаны, клик по грани — «Рабочий»', async ({page}) => {
  const ext = []; page.on('request', q => { if (!/^(data|blob):/.test(q.url()) && new URL(q.url()).host !== 'localhost:8000') ext.push(q.url()); });
  const errs = await open(page);
  expect(await page.locator('#look option').evaluateAll(o => o.map(x => x.value + '|' + x.textContent))).toEqual(['work|Рабочий', 'white|Белая порошковая краска', 'black|Чёрная порошковая краска', 'mirror|Нержавейка зеркальная', 'gold|Под золото (нитрид титана)', 'brushed|Нержавейка шлифованная, швы', 'steel|Сталь, сварные швы']);
  expect(await look(page)).toEqual({val: 'work', st: 'work', fin: false, root: true, env: false});
  await page.evaluate(() => { const c = $('cNums'); c.checked = true; c.dispatchEvent(new Event('change')); });
  await expect(page.locator('#stage .pno').first()).toBeVisible();
  const sum = () => page.locator('#sum').textContent(), before = await sum();
  expect(before.length).toBeGreaterThan(0);
  for (const id of ['white', 'black', 'mirror', 'gold', 'brushed', 'steel']) {
    await page.locator('#look').selectOption(id);
    expect(await look(page)).toEqual({val: id, st: id, fin: true, root: false, env: true});
    await expect(page.locator('#stage .pno:visible')).toHaveCount(0);
  }
  expect(await sum()).toBe(before);
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  expect(await look(page)).toEqual({val: 'work', st: 'work', fin: false, root: true, env: false});
  await expect(page.locator('#stage .pno').first()).toBeVisible();
  expect(await sum()).toBe(before);
  expect(errs).toEqual([]); expect(ext).toEqual([]);
});

test('конь: «Вид» — золото с габаритами: три подписи; поменял высоту — отделка той же высоты, список остался «золото»', async ({page}) => {
  const errs = await open(page);
  await page.click('[data-g="size"] .gt');
  await page.locator('#cGab').check();
  await page.locator('#look').selectOption('gold');
  await expect(page.locator('#stage .d3:visible')).toHaveCount(3);
  const h0 = await finH(page), h1 = Math.round(h0 * 1.3 / 10) * 10;
  await page.locator('#cProp').uncheck();
  await page.locator('#dH').fill(String(h1)); await page.locator('#dH').press('Enter');
  await expect.poll(() => finH(page)).toBe(h1);
  expect(await look(page)).toEqual({val: 'gold', st: 'gold', fin: true, root: false, env: true});
  await expect(page.locator('#stage .d3:visible')).toHaveCount(3);
  await expect.poll(() => page.evaluate(() => +document.querySelector('#stage .d3[data-dim="h"]').textContent)).toBe(h1);
  expect(errs).toEqual([]);
});

test('конь: «Вид» — строка таблицы, «Номера деталей», «Прозрачность» и «Углы» возвращают «Рабочий»', async ({page}) => {
  const errs = await open(page), work = {val: 'work', st: 'work', fin: false, root: true, env: false};
  // #246: «Править фигуру» и «Начать с заготовки» на странице коня нет; нажатие по холсту при правке (возврат «Рабочего») осталось в коде, но недостижимо
  // выбор не запоминается: открыли заново — «Рабочий»
  await page.locator('#look').selectOption('gold');
  await page.reload(); await horseReady(page);
  expect(await look(page)).toEqual(work);
  await expect(page.locator('#look')).toHaveValue('work');
  await page.locator('#look').selectOption('black');
  await page.locator('#parts tr[data-p]').first().click();
  expect(await look(page)).toEqual(work);
  await page.click('[data-g="view"] .gt').catch(() => {});
  await page.locator('#look').selectOption('white');
  await page.evaluate(() => { const c = $('cNums'); c.checked = !c.checked; c.dispatchEvent(new Event('change')); });
  expect(await look(page)).toEqual(work);
  await page.locator('#look').selectOption('gold');
  await page.evaluate(() => { const c = $('cXray'); c.checked = true; c.dispatchEvent(new Event('change')); });
  expect(await look(page)).toEqual(work);
  await page.locator('#look').selectOption('gold');
  await page.click('#bAng');
  expect(await look(page)).toEqual(work);
  // «Углы» включены — выбор отделки их выключает: градусы и карточка не висят поверх отделки
  expect(await page.evaluate(() => ANG.on)).toBe(true);
  await page.locator('#look').selectOption('mirror');
  expect(await page.evaluate(() => ({on: ANG.on, card: $('angCard').hidden, angl: [...document.querySelectorAll('#stage .angl')].filter(e => e.offsetParent).length}))).toEqual({on: false, card: true, angl: 0});
  expect((await look(page)).fin).toBe(true);
  expect(errs).toEqual([]);
});

test('конь: «Вид» — «Открыть модель» в отделке возвращает «Рабочий»; в обводке модели список не действует', async ({page}) => {
  const errs = await open(page);
  await page.locator('#look').selectOption('gold');
  const obj = 'v -50 0 -50\nv 50 0 -50\nv 50 0 50\nv -50 0 50\nv -50 100 -50\nv 50 100 -50\nv 50 100 50\nv -50 100 50\nf 1 2 3\nf 1 3 4\nf 5 7 6\nf 5 8 7\nf 1 5 6\nf 1 6 2\nf 2 6 7\nf 2 7 3\nf 3 7 8\nf 3 8 4\nf 4 8 5\nf 4 5 1\n';
  await page.locator('#fileIn').setInputFiles({name: 'cube.obj', mimeType: 'text/plain', buffer: Buffer.from(obj)});
  await expect.poll(() => page.evaluate(() => $('look').value)).toBe('work');
  expect(await page.evaluate(() => ({st: ST.look, fin: !!FIN, root: root.visible, env: !!scene.environment}))).toEqual({st: 'work', fin: false, root: true, env: false});
  await page.waitForFunction(() => OW.on && $('loading').hidden, null, {timeout: 60000});
  await page.locator('#look').selectOption('gold');
  expect(await page.evaluate(() => ({val: $('look').value, st: ST.look, fin: !!FIN, env: !!scene.environment}))).toEqual({val: 'work', st: 'work', fin: false, env: false});
  expect(errs).toEqual([]);
});

test('конь: «Вид» — телефон 390: список виден, прокрутки вбок нет; отделка включается', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  const errs = await open(page);
  await expect(page.locator('#look')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.locator('#look').selectOption('gold');
  expect((await look(page)).fin).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errs).toEqual([]);
});

// #224 шлифованная нержавейка и сталь со сварными швами: швы — один InstancedMesh по рёбрам между деталями, без гнутых
const seams = page => page.evaluate(() => { const ims = []; FIN.traverse(o => { if (o.isInstancedMesh) ims.push(o.count); });
  const bk = CUR.bentKey && CUR.bentKey.size ? CUR.bentKey : null, want = CUR.R.edges.filter(e => e.p.length === 2 && !(bk && bk.has(bendKey(e.p[0], e.p[1])))).length;
  const m = FIN.children[0]; return {ims, want, uv: !!m.geometry.getAttribute('uv'), map: !!m.material.map, tone: !!m.geometry.getAttribute('color')}; });

test('конь: «Вид» со швами — все швы одним объектом, по числу рёбер между деталями; шлифовка с полосами, сталь разнотоном', async ({page}) => {
  const errs = await open(page);
  await page.locator('#look').selectOption('brushed');
  const b = await seams(page);
  expect(b.ims.length).toBe(1); expect(b.ims[0]).toBe(b.want); expect(b.want).toBeGreaterThan(200);   // #229: гнётся больше — швов меньше (было > 300, стало ~240)
  expect({uv: b.uv, map: b.map, tone: b.tone}).toEqual({uv: true, map: true, tone: false});
  await page.locator('#look').selectOption('steel');
  const s = await seams(page);
  expect(s.ims.length).toBe(1); expect(s.ims[0]).toBe(s.want);
  expect({uv: s.uv, map: s.map, tone: s.tone}).toEqual({uv: false, map: false, tone: true});
  const r = await page.evaluate(() => { let k = 0; FIN.traverse(o => { if (o.isInstancedMesh) k = o.geometry.parameters.radiusTop; }); return k; });
  expect(r).toBeGreaterThan(1);
  // ревью #224: швы не пропадают, когда начало координат вне кадра (r128 отсекает InstancedMesh по сфере одного цилиндра); при смене вида буфер матриц освобождается
  const gone = await page.evaluate(() => { let im = null; FIN.traverse(o => { if (o.isInstancedMesh) im = o; }); const res = {culled: im.frustumCulled, disposed: false}; im.addEventListener('dispose', () => { res.disposed = true; });
    const s = $('look'); s.value = 'work'; s.dispatchEvent(new Event('change')); return res; });
  expect(gone).toEqual({culled: false, disposed: true});
  expect(errs).toEqual([]);
});

// #237: раздел «Гибка» сразу после «Металла»; «Граней» и «Пропорций как в модели» нет; в «Размере фигуры» — «Многоугольников: N»
test('конь: раздел «Гибка» после «Металла», «Граней» и «Пропорций как в модели» нет', async ({page}) => {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(HORSE); await horseReady(page); await pinTig(page);
  const g = await page.$$eval('.grp[data-g]', a => a.map(e => e.dataset.g));
  expect(g.indexOf('bend')).toBe(g.indexOf('metal') + 1);
  expect(g).not.toContain('faces');
  await expect(page.locator('#bReset,#fRng,#dRng,#minW,#cSmall')).toHaveCount(0);
  await expect(page.locator('.grp[data-g="metal"] #bendBox')).toHaveCount(0);
  await expect(page.locator('.grp[data-g="bend"] #bendBox')).toHaveCount(1);
  await expect(page.locator('#cProp')).toHaveCount(1);
  await expect(page.locator('.grp[data-g="size"] #polyN')).toHaveText(/^Многоугольников: \d+$/);
  expect(errs).toEqual([]);
});

// #246: правка фигуры — только в мастерской; на странице коня раздел «Редактор» спрятан, разметка кода осталась (на ней держатся ui.js и owork.js)
test('конь: раздела «Редактор» не видно, «Заготовки» нет, правка не включается ни ссылкой с edit, ни при открытии файла', async ({page}) => {
  const errs = await open(page);
  await expect(page.locator('[data-g="edit"]')).toBeHidden();
  await page.setViewportSize({width: 390, height: 844});
  await expect(page.locator('[data-g="edit"]')).toBeHidden();
  await page.setViewportSize({width: 1440, height: 1400});
  await expect(page.locator('#blank')).toHaveCount(0);
  await expect(page.locator('#bBlank')).toHaveCount(0);
  await expect(page.locator('text=Начать с заготовки')).toHaveCount(0);
  expect(await page.evaluate(() => ST.edit)).toBe(false);
  // ссылка с edit: фигура открывается, правка нет
  await page.goto(HORSE + '#edit'); await page.reload(); await horseReady(page);
  expect(await page.evaluate(() => ({edit: ST.edit, box: $('edBox').hidden, ed: document.querySelector('#stage').classList.contains('editing')}))).toEqual({edit: false, box: true, ed: false});
  // открытие файла с просьбой включить правку (finishOpen, как «Открыть модель» у мастерской) её не включает
  expect(await page.evaluate(() => { const b = blankBox(300, 400, 260); finishOpen(polyBase(b.V, b.P), {name: 'куб'}, null, true); return [ST.edit, $('edBox').hidden]; })).toEqual([false, true]);
  // «Открыть модель» и «Сохранить» на месте
  await expect(page.locator('#bOpen')).toBeVisible();
  await expect(page.locator('#bSave')).toBeVisible();
  expect(errs).toEqual([]);
});
