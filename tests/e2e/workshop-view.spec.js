// Мастерская: свободное вращение камеры (#220) и «Прозрачность» (#221), план docs/superpowers/plans/2026-12-07-ws-xray-free-rotate.md.
// Только desktop: npx playwright test tests/e2e/workshop-view.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'мастерская — только десктоп');

// плиты коня 9 лежат в git: horse.glb не нужен
const HORSE = '/workshop-m3k8w/#f=horsep9';
const horseReady = page => page.waitForFunction(() => typeof CUR !== 'undefined' && CUR && !OW.on && ST.fig === 'horsep9' && $('loading').hidden && !camAnim, null, {timeout: 120000});
// камера: «вверх», положение, цель, расстояние до цели
const cam = page => page.evaluate(() => { const o = controls.object; return {up: o.up.toArray(), pos: o.position.toArray(), tgt: controls.target.toArray(), dist: o.position.distanceTo(controls.target)}; });
const box = page => page.locator('#stage canvas').first().boundingBox();
// точка холста над плитой, ближе всего к центру (pickTri по сетке точек)
// avoid (#225) — ещё детали, которые пропустить (набор)
const plateAt = (page, skip = -1, avoid = []) => page.evaluate(([skip, avoid]) => { const r = renderer.domElement.getBoundingClientRect(); let best = null;
  for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) { const x = r.left + r.width * i / 30, y = r.top + r.height * j / 30, t = pickTri({clientX: x, clientY: y});
    if (t < 0 || CUR.R.partOf[t] === skip || avoid.includes(CUR.R.partOf[t])) continue; const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2); if (!best || d < best.d) best = {x, y, d, p: CUR.R.partOf[t]}; }
  return best; }, [skip, avoid]);
// #225: точка холста мимо фигуры (ни одной плиты под ней, сверху ничего не лежит)
const missAt = page => page.evaluate(() => { const r = renderer.domElement.getBoundingClientRect();
  for (let i = 2; i < 30; i++) for (let j = 2; j < 30; j++) { const x = r.left + r.width * i / 30, y = r.top + r.height * j / 30;
    if (pickTri({clientX: x, clientY: y}) < 0 && document.elementFromPoint(x, y) === renderer.domElement) return {x, y}; }
  return null; });
// набор, выбранная деталь, счётчик
const xs = page => page.evaluate(() => ({set: [...ST.xset], sel: ST.sel, n: $('xsetN').textContent}));
// цвет первой вершины первого треугольника детали p; оранжевый — как у выбранной (view3d sel)
const partColor = (page, p) => page.evaluate(p => { const m = root.children.find(o => o.userData.pick), col = m.geometry.getAttribute('color'), t = CUR.R.partOf.indexOf(p); return [col.getX(t * 3), col.getY(t * 3), col.getZ(t * 3)]; }, p);
const isOrange = c => [0xd0 / 255, 0x56 / 255, 0x1f / 255].every((v, i) => Math.abs(c[i] - v) < .01);
// что нарисовано: детали с треугольниками ненулевой площади, вершины швов (все LineSegments, кроме кальки renderOrder 2) и сколько их ждём по рёбрам набора, номера деталей
const shown = page => page.evaluate(() => { const m = root.children.find(o => o.userData.pick), P = m.geometry.getAttribute('position'), vis = new Set(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < P.count / 3; t++) { A.fromBufferAttribute(P, t * 3); B.fromBufferAttribute(P, t * 3 + 1).sub(A); C.fromBufferAttribute(P, t * 3 + 2).sub(A); if (B.cross(C).length() > 1e-9) vis.add(CUR.R.partOf[t]); }
  const segs = root.children.filter(o => o.isLineSegments && o.renderOrder !== 2).reduce((s, l) => s + l.geometry.getAttribute('position').count, 0);
  const XO = ST.xray && ST.xshow && ST.xset.size ? ST.xset : null, want = CUR.R.edges.filter(e => !XO || e.p.some(p => XO.has(p))).length * 2;
  return {vis: [...vis].sort((a, b) => a - b), segs, want, nums: LBL.filter(l => l.element && l.element.classList.contains('pno')).length}; });
const settle = page => page.waitForFunction(() => !camAnim);
const vdist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

async function open(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(HORSE); await horseReady(page);
  return errs;
}
// протяжка кнопкой button от (x0, y0) на (dx, dy) за steps шагов; after — после каждого шага
async function drag(page, x0, y0, dx, dy, steps, button = 'left', after) {
  await page.mouse.move(x0, y0); await page.mouse.down({button});
  for (let i = 1; i <= steps; i++) { await page.mouse.move(x0 + dx * i / steps, y0 + dy * i / steps); if (after) await after(i); }
  await page.mouse.up({button});
}

test('1.1–1.3 вращение: вверх через полюс без упора, расстояние то же; вбок — «вверх» на месте; кнопка «Спереди» ставит ровно', async ({page}) => {
  const errs = await open(page), b = await box(page), c0 = await cam(page);
  // 1.1 вверх на 1,5 высоты холста, 30 шагов: камера прошла под фигурой (up.y < −0,5), расстояние ±1 %
  let minUp = 1;
  await drag(page, b.x + b.width / 2, b.y + b.height / 2, 0, -b.height * 1.5, 30, 'left', async () => {
    const c = await cam(page); minUp = Math.min(minUp, c.up[1]);
    expect(Math.abs(c.dist - c0.dist) / c0.dist).toBeLessThan(.01); });
  expect(minUp).toBeLessThan(-.5);
  // 1.2 с ровной камеры («3D», взгляд сверху под углом) влево-вправо на 0,25 ширины: фигура не заваливается — экранный «вверх» камеры
  // (из её поворота; сам camera.up после fitBox = (0, 1, 0) не перпендикулярен взгляду, rotFree его ортогонализует — вид от этого не меняется) почти тот же,
  // правая ось экрана горизонтальна, высота камеры над целью та же
  await page.click('.vbar [data-v="iso"]'); await settle(page);
  const scr = () => page.evaluate(() => { const q = controls.object.quaternion; return {u: new THREE.Vector3(0, 1, 0).applyQuaternion(q).toArray(), r: new THREE.Vector3(1, 0, 0).applyQuaternion(q).toArray()}; });
  const c1 = await cam(page), s1 = await scr();
  await drag(page, b.x + b.width / 2, b.y + b.height / 2, b.width * .25, 0, 10);
  const sm = await scr(), cm = await cam(page); expect(vdist(cm.pos, c1.pos)).toBeGreaterThan(200); expect(Math.abs(sm.r[1])).toBeLessThan(.02); expect(Math.abs(sm.u[1] - s1.u[1])).toBeLessThan(.02);
  await drag(page, b.x + b.width * .75, b.y + b.height / 2, -b.width * .25, 0, 10);
  const c2 = await cam(page), s2 = await scr();
  expect(vdist(s2.u, s1.u)).toBeLessThan(.02); expect(Math.abs(s2.r[1])).toBeLessThan(.02);
  expect(Math.abs((c2.pos[1] - c2.tgt[1]) - (c1.pos[1] - c1.tgt[1]))).toBeLessThan(1);
  // 1.3 перевернули — «Спереди»: посреди перелёта up единичный, в конце (0, 1, 0), взгляд горизонтальный
  await drag(page, b.x + b.width / 2, b.y + b.height / 2, 0, -b.height * .6, 12);
  expect((await cam(page)).up[1]).toBeLessThan(0);
  await page.click('.vbar [data-v="front"]');
  // и без рывка: «вверх» между соседними замерами (~25 мс) поворачивается меньше чем на 1 рад (раньше переворот был за один кадр — π)
  let prev = (await cam(page)).up, maxStep = 0;
  for (let i = 0; i < 60; i++) { const s = await page.evaluate(() => ({a: !!camAnim, u: camera.up.toArray(), l: camera.up.length(), n: camera.up.toArray().some(x => !isFinite(x))}));
    expect(s.n).toBe(false); expect(Math.abs(s.l - 1)).toBeLessThan(1e-6); maxStep = Math.max(maxStep, Math.acos(Math.max(-1, Math.min(1, s.u[0] * prev[0] + s.u[1] * prev[1] + s.u[2] * prev[2])))); prev = s.u;
    if (!s.a) break; await page.waitForTimeout(25); }
  expect(maxStep).toBeLessThan(1);
  await settle(page);
  const c3 = await cam(page);
  c3.up.forEach((x, i) => expect(Math.abs(x - [0, 1, 0][i])).toBeLessThan(1e-3));
  expect(Math.abs(c3.pos[1] - c3.tgt[1])).toBeLessThan(1);
  expect(errs).toEqual([]);
});

test('1.4 клик по плите без движения выбирает деталь, камера на месте', async ({page}) => {
  const errs = await open(page), p = await plateAt(page);
  expect(p).not.toBeNull();
  const c0 = await cam(page);
  await page.mouse.click(p.x, p.y);
  await page.waitForFunction(() => ST.sel >= 0);
  expect(await page.evaluate(() => ST.sel)).toBe(p.p);
  const c1 = await cam(page);
  expect(vdist(c1.pos, c0.pos)).toBeLessThan(1e-6); expect(vdist(c1.up, c0.up)).toBeLessThan(1e-9);
  expect(errs).toEqual([]);
});

test('1.5 controls.enabled=false — не крутит; вращение на правой кнопке — левая не крутит, правая крутит', async ({page}) => {
  const errs = await open(page), b = await box(page), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.evaluate(() => { controls.enabled = false; });
  const c0 = await cam(page);
  await drag(page, x, y, 200, -200, 10);
  expect(vdist((await cam(page)).pos, c0.pos)).toBeLessThan(1e-6);
  // как ui.js, когда тянут точку: флаг выключают уже после нажатия — вращение проверяет его на каждом движении
  await page.evaluate(() => { controls.enabled = true; });
  await page.mouse.move(x, y); await page.mouse.down();
  await page.evaluate(() => { controls.enabled = false; });
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + 20 * i, y - 20 * i);
  await page.mouse.up();
  expect(vdist((await cam(page)).pos, c0.pos)).toBeLessThan(1e-6);
  await page.evaluate(() => { controls.enabled = true; controls.mouseButtons = {...controls.mouseButtons, LEFT: -1, RIGHT: THREE.MOUSE.ROTATE}; });
  await drag(page, x, y, 200, -200, 10);
  expect(vdist((await cam(page)).pos, c0.pos)).toBeLessThan(1e-6);
  await drag(page, x, y, 200, -200, 10, 'right');
  const c1 = await cam(page);
  expect(vdist(c1.pos, c0.pos)).toBeGreaterThan(50);
  expect(Math.abs(c1.dist - c0.dist) / c0.dist).toBeLessThan(.01);
  expect(errs).toEqual([]);
});

test('1.6 сдвиг правой кнопкой (по умолчанию RIGHT: PAN): цель сдвинулась, «вверх» тот же', async ({page}) => {
  const errs = await open(page), b = await box(page);
  const c0 = await cam(page);
  await drag(page, b.x + b.width / 2, b.y + b.height / 2, 150, 80, 10, 'right');
  await page.waitForTimeout(300);
  const c1 = await cam(page);
  expect(vdist(c1.tgt, c0.tgt)).toBeGreaterThan(10);
  expect(vdist(c1.up, c0.up)).toBeLessThan(1e-9);
  expect(errs).toEqual([]);
});

test('1.7 перелёт к детали с наклонной камеры (вид сверху) — без крена: правая ось экрана горизонтальна', async ({page}) => {
  const errs = await open(page), b = await box(page);
  await page.click('.vbar [data-v="front"]'); await settle(page);
  // вниз на четверть высоты — камера сверху, «вверх» лёг горизонтально
  await drag(page, b.x + b.width / 2, b.y + b.height / 2, 0, b.height * .25, 10);
  expect(Math.abs((await cam(page)).up[1])).toBeLessThan(.3);
  for (const k of [0, 7]) {
    await page.evaluate(k => focusPart(CUR.R.parts[k % CUR.R.parts.length], meshBox(CUR.M3.V)), k); await settle(page);
    const r = await page.evaluate(() => new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).toArray());
    expect(Math.abs(r[1])).toBeLessThan(.02);
  }
  expect(errs).toEqual([]);
});

// ---------- #221 «Прозрачность»: плиты просвечивают, рёбра поверх ----------
// состояние материалов: сетка плит (userData.pick) и все LineSegments в root
const xrayState = page => page.evaluate(() => { const m = root.children.find(o => o.userData.pick).material, L = root.children.filter(o => o.isLineSegments);
  return {tr: m.transparent, op: m.opacity, dw: m.depthWrite, lines: L.length, ldt: L.map(l => l.material.depthTest), ldw: L.map(l => l.material.depthWrite), lro: L.map(l => l.renderOrder), checked: $('cXray').checked}; });

// #227 (правило поменял Виталий 09.12): галочка «Прозрачность» — режим набора: фигура обычная, клик набирает детали (оранжевые);
// кнопка «Оставить только выбранные» (#bXshow) — видны только детали набора, прозрачные, рёбра поверх; сняли галочку — набор и показ сброшены.
// Без галочки клик выбирает одну деталь, как до #225. Тесты 2.1, 2.3, 3.1–3.4 переписаны под это
const xOn = async page => { await page.click('#xrayGrp .gt'); await page.click('#cXray'); };
test('2.1 Прозрачность: галочка в выпадашке после «Вида», по умолчанию выключена; галочка — фигура обычная; «Оставить только выбранные» — прозрачные, рёбра поверх; снять галочку — как было', async ({page}) => {
  const errs = await open(page);
  expect(await page.evaluate(() => { const g = $('xrayRow').closest('.grp'); return g && g.id + '|' + (g.previousElementSibling && g.previousElementSibling.dataset.g); })).toBe('xrayGrp|view');
  await page.click('#xrayGrp .gt');
  await expect(page.locator('#xrayRow')).toBeVisible();
  let s = await xrayState(page);
  expect(s.checked).toBe(false); expect(s.tr).toBe(false); expect(s.dw).toBe(true); expect(s.ldt.every(x => x === true)).toBe(true);
  await expect(page.locator('#bXshow')).toBeDisabled();
  await page.click('#cXray');
  s = await xrayState(page);
  expect(s.checked).toBe(true); expect(s.tr).toBe(false); expect(s.dw).toBe(true);
  await expect(page.locator('#bXshow')).toBeDisabled();
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  await expect(page.locator('#bXshow')).toBeEnabled(); await expect(page.locator('#bXshow')).toHaveText('Оставить только выбранные');
  await page.click('#bXshow');
  s = await xrayState(page);
  expect(s.tr).toBe(true); expect(s.op).toBeLessThanOrEqual(.4); expect(s.dw).toBe(false);
  expect(s.lines).toBeGreaterThan(0); expect(s.ldt.every(x => x === false)).toBe(true);
  // швы глубину не пишут и рисуются после плит, но до кальки (renderOrder 2) и разметки (3–5) — ревью #221
  expect(s.ldw.every(x => x === false)).toBe(true); expect(s.lro.every(x => x === 1)).toBe(true);
  await expect(page.locator('#bXshow')).toHaveText('Показать всю фигуру');
  await page.click('#cXray');
  s = await xrayState(page);
  expect(s.tr).toBe(false); expect(s.dw).toBe(true); expect(s.ldt.every(x => x === true)).toBe(true);
  expect((await xs(page)).set).toEqual([]); await expect(page.locator('#bXshow')).toBeDisabled();
  expect(errs).toEqual([]);
});

test('2.2 Прозрачность: клавиша X (и Ч) переключает; в поле ввода и с Ctrl — нет', async ({page}) => {
  const errs = await open(page);
  await page.locator('#stage canvas').first().hover();
  await page.keyboard.press('x'); expect((await xrayState(page)).checked).toBe(true);
  await page.keyboard.press('x'); expect((await xrayState(page)).checked).toBe(false);
  // русская раскладка: Playwright не знает клавишу «ч» — событие keydown с key 'ч', как его шлёт браузер
  await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', {key: 'ч', code: 'KeyX', bubbles: true}))); expect((await xrayState(page)).checked).toBe(true);
  await page.keyboard.press('Shift+X'); expect((await xrayState(page)).checked).toBe(false);
  await page.keyboard.press('Control+x'); expect((await xrayState(page)).checked).toBe(false);
  await page.evaluate(() => { const g = $('controls').querySelector('[data-g="size"]'); if (g) g.classList.remove('shut'); });
  await page.focus('#dH'); await page.keyboard.press('x');
  expect((await xrayState(page)).checked).toBe(false);
  expect(errs).toEqual([]);
});

test('2.3 без галочки клик выбирает одну деталь: по другой — прежняя снята, повторный по той же — снят выбор; набор пуст', async ({page}) => {
  const errs = await open(page);
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  await page.waitForFunction(() => ST.sel >= 0);
  expect(isOrange(await partColor(page, p.p))).toBe(true);
  const q = await plateAt(page, p.p); await page.mouse.click(q.x, q.y);
  let s = await xs(page);
  expect(s.sel).toBe(q.p); expect(s.set).toEqual([]);
  expect(isOrange(await partColor(page, p.p))).toBe(false); expect(isOrange(await partColor(page, q.p))).toBe(true);
  await page.mouse.click(q.x, q.y);
  s = await xs(page); expect(s.sel).toBe(-1); expect(s.set).toEqual([]);
  expect(errs).toEqual([]);
});

// #225: галочка живёт в выпадашке #xrayGrp — у оригинала нет всей выпадашки
test('2.4 у оригинала в режиме обводки (Овчарка 7) выпадашки «Прозрачность» нет', async ({page}) => {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto('/workshop-m3k8w/#f=shepherd7_orig');
  await page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.id === 'shepherd7_orig' && OW.o3 && $('loading').hidden, null, {timeout: 120000});
  expect(await page.locator('#xrayGrp').count()).toBe(1);
  await expect(page.locator('#xrayGrp')).toBeHidden();
  await page.keyboard.press('x');
  expect(await page.evaluate(() => $('cXray').checked)).toBe(false);
  expect(errs).toEqual([]);
});

// ---------- #225/#227 набор деталей: с галочкой клик набирает, «Оставить только выбранные» показывает только набор ----------
test('3.1 набор с галочкой: два клика — две детали, обе оранжевые, фигура не прозрачная, выбрана последняя; повторный клик убирает; клик мимо фигуры снимает набор', async ({page}) => {
  const errs = await open(page);
  await xOn(page);
  await expect(page.locator('#xsetN')).toHaveText('выбрано: 0');
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  const q = await plateAt(page, p.p); await page.mouse.click(q.x, q.y);
  let s = await xs(page);
  await expect(page.locator('[data-g="view"]')).toHaveClass(/shut/);   // клик по детали «Вид» не раскрывает
  expect(s.set.sort((a, b) => a - b)).toEqual([p.p, q.p].sort((a, b) => a - b)); expect(s.sel).toBe(q.p);
  await expect(page.locator('#xsetN')).toHaveText('выбрано: 2');
  expect((await xrayState(page)).tr).toBe(false);
  expect(isOrange(await partColor(page, p.p))).toBe(true); expect(isOrange(await partColor(page, q.p))).toBe(true);
  await expect(page.locator('#selBox')).toContainText(String(await page.evaluate(i => CUR.R.parts[i].no, q.p)));
  await page.mouse.click(p.x, p.y);
  s = await xs(page);
  expect(s.set).toEqual([q.p]); expect(s.sel).toBe(q.p); expect(isOrange(await partColor(page, p.p))).toBe(false);
  await page.mouse.click(p.x, p.y);
  const m = await missAt(page); expect(m).not.toBeNull();
  await page.mouse.click(m.x, m.y);
  s = await xs(page);
  expect(s.set).toEqual([]); expect(s.sel).toBe(-1);
  await expect(page.locator('#xsetN')).toHaveText('выбрано: 0');
  expect(errs).toEqual([]);
});

test('3.2 «Оставить только выбранные»: видны только детали набора, без чужих швов и номеров; чужую не выбрать; «Показать всю фигуру» — фигура целиком, набор на месте; снять галочку — набор пуст', async ({page}) => {
  const errs = await open(page);
  await page.evaluate(() => { const c = $('cNums'); c.checked = true; c.dispatchEvent(new Event('change')); });
  const all = (await shown(page)).vis.length;
  await xOn(page);
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  const q = await plateAt(page, p.p); await page.mouse.click(q.x, q.y);
  const set = [p.p, q.p].sort((a, b) => a - b);
  const r = await plateAt(page, -1, set);   // чужая деталь — её место на холсте
  expect(r).not.toBeNull();
  expect((await shown(page)).vis.length).toBe(all);
  await page.click('#bXshow');
  let v = await shown(page), st = await xrayState(page);
  expect(st.checked).toBe(true); expect(st.tr).toBe(true);
  expect(v.vis).toEqual(set); expect(v.segs).toBe(v.want); expect(v.nums).toBe(2);
  await page.mouse.click(r.x, r.y);
  let s = await xs(page);
  expect(s.set.sort((a, b) => a - b)).toEqual(set); expect(s.sel).toBe(q.p);
  await page.click('#bXshow');
  v = await shown(page); st = await xrayState(page);
  expect(st.checked).toBe(true); expect(st.tr).toBe(false); expect(v.vis.length).toBe(all); expect(v.nums).toBe(await page.evaluate(() => CUR.R.parts.length));
  s = await xs(page);
  expect(s.set.sort((a, b) => a - b)).toEqual(set);
  await page.keyboard.press('x');
  s = await xs(page); st = await xrayState(page);
  expect(st.checked).toBe(false); expect(st.tr).toBe(false); expect(s.set).toEqual([]);
  expect(errs).toEqual([]);
});

test('3.3 «Сбросить набор» при показе только выбранных — набор пуст, фигура целиком и не прозрачная, кнопка показа неактивна', async ({page}) => {
  const errs = await open(page);
  const all = (await shown(page)).vis.length;
  await xOn(page);
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  await page.click('#bXshow');
  expect((await shown(page)).vis).toEqual([p.p]);
  await page.click('#bXsetClr');
  expect((await xs(page)).set).toEqual([]);
  await expect(page.locator('#xsetN')).toHaveText('выбрано: 0');
  const v = await shown(page);
  expect((await xrayState(page)).tr).toBe(false); expect(v.vis.length).toBe(all);
  await expect(page.locator('#bXshow')).toBeDisabled(); await expect(page.locator('#bXshow')).toHaveText('Оставить только выбранные');
  expect(errs).toEqual([]);
});

test('3.4 смена фигуры и перезагрузка — набор пуст', async ({page}) => {
  const errs = await open(page);
  await xOn(page);
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  expect((await xs(page)).set).toEqual([p.p]);
  await page.selectOption('#figSel', 'horsep8');
  await page.waitForFunction(() => CUR && ST.fig === 'horsep8' && $('loading').hidden, null, {timeout: 120000});
  expect((await xs(page)).set).toEqual([]);
  await page.selectOption('#figSel', 'horsep9');
  await page.waitForFunction(() => CUR && ST.fig === 'horsep9' && $('loading').hidden, null, {timeout: 120000});
  await settle(page);
  const q = await plateAt(page); await page.mouse.click(q.x, q.y);
  expect((await xs(page)).set).toEqual([q.p]);
  await page.reload(); await horseReady(page);
  expect((await xs(page)).set).toEqual([]);
  expect(errs).toEqual([]);
});

// #246: в мастерской «Редактор» на месте и правка включается; «Заготовки» (куб, шар, «Начать с заготовки») нет
test('4.1 мастерская: «Редактор» на месте, «Править фигуру» включает правку, «Заготовки» нет', async ({page}) => {
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(HORSE); await horseReady(page);
  await expect(page.locator('.grp[data-g="edit"]')).toBeVisible();
  await page.click('.grp[data-g="edit"] .gt');
  await expect(page.locator('#blank')).toHaveCount(0);
  await expect(page.locator('#bBlank')).toHaveCount(0);
  await expect(page.locator('text=Начать с заготовки')).toHaveCount(0);
  await page.locator('#cEdit').check();
  expect(await page.evaluate(() => [ST.edit, $('edBox').hidden])).toEqual([true, false]);
  await page.locator('#cEdit').uncheck();
  expect(await page.evaluate(() => ST.edit)).toBe(false);
  // со ссылкой на фигуру и edit правка включается, как раньше
  await page.goto(HORSE + '&edit'); await page.reload(); await horseReady(page);
  expect(await page.evaluate(() => ST.edit)).toBe(true);
  expect(errs).toEqual([]);
});
