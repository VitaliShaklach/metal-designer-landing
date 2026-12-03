// Разметка (#191): «Зачеркнуть» убирает сторону линии, галочка «Точки», шпаргалка клавиш. Мастерская (Овчарка 7) и обычная фигура (Овчарка 6).
// Только desktop: npx playwright test tests/e2e/shepherd-markup.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

// 158 тыс. треугольников: SwiftShader из playwright.config.js слишком медленный — видеокарта, окно 1440 × 1400 (холст целиком на экране)
test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'мастерская — только десктоп');

const ready = page => page.waitForFunction(() => (typeof OW !== 'undefined' && OW.on && OW.o3 && OW.o3.mask) || (typeof CUR !== 'undefined' && CUR && !OW.on && ST.fig === 'shepherd7p1'), null, {timeout: 120000});
const set = (page, id, on) => page.evaluate(([id, on]) => { const c = $(id); c.checked = on; c.dispatchEvent(new Event('change')); }, [id, on]);
// фигура с чистым браузером, «Править фигуру», раздел «Редактор» раскрыт, магнит и симметрия выключены, вид «Спереди»
async function open(page, f = 'shepherd7_orig') {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto('/workshop-m3k8w/#f=' + f);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await ready(page);
  await prepare(page);
  return errs;
}
async function prepare(page) {
  await page.evaluate(() => { const c = $('cEdit'); c.checked = true; c.dispatchEvent(new Event('change')); MK.fine = true; $('controls').querySelector('[data-g="edit"]').classList.remove('shut'); renderAll(); });
  await set(page, 'cMagnet', false);
  await set(page, 'cSym', false);
  await page.click('.vbar [data-v="front"]');
  await page.waitForFunction(() => !camAnim, null, {timeout: 10000});
  await page.waitForTimeout(150);
}
// точки кадра фигуры → px окна
const project = (page, P) => page.evaluate(P => { curCam().updateMatrixWorld(); return P.map(mkScr); }, P);
const click = async (page, p) => { const [[x, y]] = await project(page, [p]); await page.mouse.click(x, y); await page.waitForTimeout(60); };
const mk = page => page.evaluate(() => JSON.parse(mkSave(ST.mk)));
// точки поверхности на груди: луч спереди
const onFront = (page, P) => page.evaluate(P => P.map(([x, y]) => { const h = owRay(OW.G, [x, y, 5000], [0, 0, -1]); return [x, y, 5000 - h.t]; }), P);
const RECT = [[-45, 640], [45, 640], [45, 570], [-45, 570]];
// прямоугольник «Линией» мышью: 4 угла, снова первый, Enter
async function rect(page, xy = RECT) {
  const P = await onFront(page, xy);
  if (await page.evaluate(() => ST.tool !== 'line')) await page.click('#mk_line');
  for (const p of [...P, P[0]]) await click(page, p);
  await page.keyboard.press('Enter');
  return (await mk(page)).at(-1).pts;
}
// «Зачеркнуть» двумя кликами вокруг точки p: dx, dy px
async function crossAt(page, p, dx = 0, dy = 14) {
  if (await page.evaluate(() => ST.tool !== 'cross')) await page.click('#mk_cross');
  const [[x, y]] = await project(page, [p]);
  await page.mouse.click(x - dx, y - dy);
  await page.mouse.click(x + dx, y + dy);
  await page.waitForTimeout(100);
}
// середина стороны на поверхности
const mid = (page, a, b) => page.evaluate(([a, b]) => owNear(OW.G, a.map((x, k) => (x + b[k]) / 2), 40).p, [a, b]);
const same = (a, b) => Math.hypot(...a.map((x, k) => x - b[k]));

test('мастерская: «Зачеркнуть» поперёк стороны прямоугольника убирает только её — «П»; черты нет и в файле; Ctrl+Z возвращает', async ({page}) => {
  test.slow();
  const errs = await open(page);
  const pts = await rect(page);
  expect(pts.length).toBe(5);
  await crossAt(page, await mid(page, pts[0], pts[1]));
  let m = await mk(page);
  expect(m.map(s => s.k)).toEqual(['line']);
  expect(m[0].pts.length, 'три стороны на месте').toBe(4);
  [pts[1], pts[2], pts[3], pts[0]].forEach((p, i) => expect(same(m[0].pts[i], p), 'угол ' + i).toBeLessThan(1));
  expect(await page.evaluate(() => [ST.mkCur, JSON.stringify(owJSON()).includes('cross')])).toEqual([null, false]);
  await page.keyboard.press('Control+z');
  expect((await mk(page))[0].pts).toEqual(pts);
  await page.keyboard.press('Control+y');
  expect(await mk(page)).toEqual(m);
  // мимо линий — черта пропадает, разметка та же
  await crossAt(page, (await onFront(page, [[0, 605]]))[0]);
  expect(await mk(page)).toEqual(m);
  expect(await page.evaluate(() => $('msg').textContent)).toContain('не пересекла');
  // «Сохранить» → открыть файл: разметка та же
  const j = await page.evaluate(() => JSON.stringify(owJSON()));
  await page.evaluate(j => { mkSet([]); owFromJSON(JSON.parse(j)); }, j);
  await ready(page);
  await page.waitForFunction(n => ST.mk.length === n, m.length, {timeout: 120000});
  expect(await mk(page)).toEqual(m);
  expect(errs).toEqual([]);
});

test('штрих «Карандаша» → «Зачеркнуть» поперёк: убран целиком', async ({page}) => {
  test.slow();
  const errs = await open(page);
  const [a, b] = await onFront(page, [[-45, 605], [45, 605]]);
  await page.click('#mk_pen');
  const [A, B] = await project(page, [a, b]);
  await page.mouse.move(...A);
  await page.mouse.down();
  await page.mouse.move(...B, {steps: 20});
  await page.mouse.up();
  let m = await mk(page);
  expect(m.map(s => s.k)).toEqual(['pen']);
  await crossAt(page, m[0].pts[Math.floor(m[0].pts.length / 2)]);
  expect(await mk(page)).toEqual([]);
  await page.keyboard.press('Control+z');
  expect(await mk(page)).toEqual(m);
  expect(errs).toEqual([]);
});

test('симметрия: черта по зеркальной стороне убирает сторону своей линии', async ({page}) => {
  test.slow();
  const errs = await open(page);
  const pts = await rect(page, [[30, 640], [75, 640], [75, 580], [30, 580]]);
  await set(page, 'cSym', true);
  const p = await mid(page, pts[0], pts[1]);
  await crossAt(page, await page.evaluate(p => owNear(OW.G, [-p[0], p[1], p[2]], 40).p, p));
  const m = await mk(page);
  expect(m.map(s => [s.k, s.pts.length])).toEqual([['line', 4]]);
  expect(m[0].pts.every(q => q[0] > 0), 'линия осталась на своей стороне').toBe(true);
  expect(errs).toEqual([]);
});

const dots = page => page.evaluate(() => ({i: MK.hover ? MK.hover.i : -1, mir: !!(MK.hover && MK.hover.mir), n: MK.dots ? MK.dots.geometry.attributes.position.count : 0}));
const hover = async (page, p) => { const [[x, y]] = await project(page, [p]); await page.mouse.move(x, y, {steps: 3}); await page.waitForTimeout(80); };
async function drag(page, from, to) {
  const [A, B] = await project(page, [from, to]);
  await page.mouse.move(...A);
  await page.mouse.down();
  await page.mouse.move(...B, {steps: 8});
  await page.mouse.up();
  await page.waitForTimeout(100);
}

test('«Точки»: кружки у линии под курсором, кружок тянется по модели, Alt + клик — новая точка, Ctrl+Z возвращает; выключены — не тянется; помнится', async ({page}) => {
  test.slow();
  const errs = await open(page);
  const a = await rect(page), b = await rect(page, [[-45, 540], [45, 540], [45, 500], [-45, 500]]);
  await page.click('#mk_line');   // инструмент выключен
  await set(page, 'cPoints', true);
  await hover(page, await mid(page, a[0], a[1]));
  expect(await dots(page), 'кружки только у первой линии, четыре (замыкающая точка — одна)').toEqual({i: 0, mir: false, n: 4});
  await hover(page, await mid(page, b[0], b[1]));
  expect(await dots(page)).toEqual({i: 1, mir: false, n: 4});
  await hover(page, (await onFront(page, [[0, 605]]))[0]);
  expect(await dots(page), 'мимо линий — кружков нет').toEqual({i: -1, mir: false, n: 0});
  // тянем угол: точка на модели, соседние не тронуты
  const [to] = await onFront(page, [[65, 660]]);
  await drag(page, a[1], to);
  let m = await mk(page);
  expect(same(m[0].pts[1], to), 'точка под курсором').toBeLessThan(3);
  expect(await page.evaluate(p => !!owNear(OW.G, p, 1), m[0].pts[1]), 'на поверхности').toBe(true);
  expect([m[0].pts[0], m[0].pts[2], m[1].pts]).toEqual([a[0], a[2], b]);
  await page.keyboard.press('Control+z');
  expect((await mk(page))[0].pts).toEqual(a);
  await page.keyboard.press('Control+y');
  expect(await mk(page)).toEqual(m);
  await page.keyboard.press('Control+z');
  // замыкающий угол: оба конца едут вместе
  const [to0] = await onFront(page, [[-65, 660]]);
  await drag(page, a[0], to0);
  m = await mk(page);
  expect(m[0].pts[0]).toEqual(m[0].pts[4]);
  await page.keyboard.press('Control+z');
  // Alt + клик по стороне — новая точка; Alt + потянуть — добавить и сразу увести, одним шагом
  const s = await mid(page, a[1], a[2]);
  await page.keyboard.down('Alt');
  await click(page, s);
  await page.keyboard.up('Alt');
  m = await mk(page);
  expect(m[0].pts.length).toBe(6);
  expect(same(m[0].pts[2], s)).toBeLessThan(5);
  await page.keyboard.press('Control+z');
  expect((await mk(page))[0].pts).toEqual(a);
  const [out] = await onFront(page, [[70, 605]]);
  await page.keyboard.down('Alt');
  await drag(page, s, out);
  await page.keyboard.up('Alt');
  m = await mk(page);
  expect(m[0].pts.length).toBe(6);
  expect(same(m[0].pts[2], out)).toBeLessThan(3);
  await page.keyboard.press('Control+z');
  expect((await mk(page))[0].pts).toEqual(a);
  // «Линия» при «Точках»: простой клик по кружку и по стороне начинает и заканчивает новую линию там, старые не тронуты
  await page.click('#mk_line');
  await hover(page, a[3]);
  await click(page, a[3]);
  expect(await page.evaluate(p => ST.mkCur ? ST.mkCur.pts.map(q => Math.hypot(...q.map((x, k) => x - p[k]))) : null, a[3]).then(d => d && d.length === 1 && d[0] < .02), 'ровно в точке кружка').toBe(true);
  await click(page, await mid(page, b[0], b[1]));
  await page.keyboard.press('Enter');
  m = await mk(page);
  expect(m.length).toBe(3);
  expect([m[0].pts, m[1].pts]).toEqual([a, b]);
  await page.keyboard.press('Control+z');
  // выключены: правки на месте, кружков нет, тянуть нельзя
  await page.click('#mk_line');
  await set(page, 'cPoints', false);
  await hover(page, a[1]);
  expect((await dots(page)).n).toBe(0);
  const before = await mk(page);
  await drag(page, a[1], to);
  expect(await mk(page)).toEqual(before);
  await set(page, 'cPoints', true);
  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => [$('cPoints').checked, ST.points])).toEqual([true, true]);
  expect(errs).toEqual([]);
});

test('«Точки» в ортовиде «Сбоку» и в 3D: точка тянется по поверхности; зеркальную линию правят с той же стороны', async ({page}) => {
  test.slow();
  const errs = await open(page);
  const pts = await rect(page, [[30, 640], [75, 640], [75, 580], [30, 580]]);
  await page.click('#mk_line');
  await set(page, 'cPoints', true);
  await set(page, 'cSym', true);
  // зеркальная сторона: тянем отражение угла — свой угол уезжает зеркально
  const m1 = await page.evaluate(p => owNear(OW.G, [-p[0], p[1], p[2]], 40).p, pts[1]);
  const [to] = await onFront(page, [[-95, 660]]);
  await drag(page, m1, to);
  let m = await mk(page);
  expect(same(m[0].pts[1], [-to[0], to[1], to[2]])).toBeLessThan(5);
  await page.keyboard.press('Control+z');
  await set(page, 'cSym', false);
  for (const v of ['side', 'iso']) {
    await page.click(`.vbar [data-v="${v}"]`);
    await page.waitForFunction(() => !camAnim, null, {timeout: 10000});
    await page.waitForTimeout(150);
    await hover(page, pts[1]);
    expect((await dots(page)).n, v + ': кружки').toBeGreaterThan(0);
    const [[x, y]] = await project(page, [pts[1]]);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 12, y - 8, {steps: 6});
    await page.mouse.up();
    m = await mk(page);
    expect(same(m[0].pts[1], pts[1]), v + ': точка уехала').toBeGreaterThan(2);
    expect(await page.evaluate(p => !!owNear(OW.G, p, 1), m[0].pts[1]), v + ': на поверхности').toBe(true);
    await page.keyboard.press('Control+z');
    expect((await mk(page))[0].pts).toEqual(pts);
  }
  expect(errs).toEqual([]);
});

test('шпаргалка и подсказка — из одного списка; подсказка называет «Shift + правая — сдвиг»', async ({page}) => {
  test.slow();
  const errs = await open(page);
  expect(await page.locator('#keysBox').isVisible()).toBe(false);
  await page.click('#bKeys');
  const keys = await page.evaluate(() => MK_KEYS.map(k => k.t));
  expect(await page.locator('#keysBox li').allTextContents()).toEqual(keys);
  expect(await page.locator('#bKeys').getAttribute('title')).toBe(keys.join('\n'));
  expect(keys).toContain('Ластик: клик — стереть линию, протяжка — всё по пути');
  for (const t of ['pen', 'line', 'cross', 'erase']) {
    await page.click('#mk_' + t);
    expect(await page.locator('#hint').textContent(), t).toContain('Shift + правая — сдвиг');
    expect(await page.locator('#hint').textContent(), t).toContain(t === 'erase' ? 'левая кнопка — стирать' : 'левая кнопка — рисовать');
    await page.click('#mk_' + t);
  }
  await page.click('#bKeys');
  expect(await page.locator('#keysBox').isVisible()).toBe(false);
  expect(errs).toEqual([]);
});

test('«Белые швы» — справа от выбора кальки; видна только при выбранной «Текстуре»', async ({page}) => {
  test.slow();
  const errs = await open(page);
  await page.waitForFunction(() => OW.photos.length === 2, null, {timeout: 60000});
  const seen = () => page.locator('#seamWRow').isVisible();
  expect(await seen()).toBe(true);
  const [s, w] = [await page.locator('#traceSel').boundingBox(), await page.locator('#seamWRow').boundingBox()];
  expect(w.x, 'справа от выпадашки').toBeGreaterThanOrEqual(s.x + s.width);
  expect(w.y, 'на той же строке').toBeLessThan(s.y + s.height);
  expect(w.y + w.height).toBeGreaterThan(s.y);
  expect(await page.evaluate(() => !$('origBox').contains($('cSeamW'))), 'из-под «Тон гипса» убрана').toBe(true);
  for (const k of ['front', 'side', 'tex']) {
    await page.evaluate(k => { const s = $('traceSel'); s.value = k; s.dispatchEvent(new Event('change')); }, k);
    expect(await seen(), k).toBe(k === 'tex');
  }
  await set(page, 'cTrace', false);
  expect(await seen(), '«Калька» снята').toBe(false);
  expect(errs).toEqual([]);
});

// обычная фигура: плоская грань, видимая спереди, и шов между двумя гранями
const faces = page => page.evaluate(() => {
  const B = ST.base, seen = p => { const [x, y] = mkScr(p), h = pickHit({clientX: x, clientY: y}); return h && Math.hypot(...h.map((q, k) => q - p[k])) < 2; };
  const info = B.P.map((Q, i) => { const c = Q.reduce((a, v) => a.map((x, k) => x + B.V[v][k] / Q.length), [0, 0, 0]), n = polyNorm(B.V, Q), r = Math.min(...Q.map((v, j) => { const a = B.V[v], d = V3.sub(B.V[Q[(j + 1) % Q.length]], a), t = V3.dot(V3.sub(c, a), d) / V3.dot(d, d); return V3.len(V3.sub(c, V3.add(a, V3.mul(d, t)))); })); return {i, c, n, r}; })
    .filter(f => f.n[2] > .8 && f.c[0] > 5 && seen(f.c)).sort((a, b) => b.r - a.r);
  const f = info[0], u = V3.norm(V3.sub([1, 0, 0], V3.mul(f.n, f.n[0]))), v = V3.cross(f.n, u), d = Math.min(25, f.r * .7), at = (w, k) => V3.add(f.c, V3.mul(w, k));
  let seam = null;
  for (const g of info) { for (const h of info) { if (g.i >= h.i || !polysAdjacent(B, g.i, h.i) || g.i === f.i || h.i === f.i) continue; if (seen(g.c) && seen(h.c)) { seam = [g.c, h.c]; break; } } if (seam) break; }
  return {line: [at(u, -d), at(u, d)], across: f.c, up: at(v, d), seam};
});

test('обычная фигура: «Зачеркнуть» поперёк линии убирает её; поперёк шва без линии — пометка для «Нарезать»; «Точки» и Ctrl+Z без инструмента', async ({page}) => {
  test.slow();
  const errs = await open(page, 'shepherd7p1');
  const F = await faces(page);
  expect(F.seam, 'видимый спереди шов').not.toBeNull();
  await page.click('#mk_line');
  for (const p of F.line) await click(page, p);
  await page.keyboard.press('Enter');
  const line = await mk(page);
  expect(line.map(s => [s.k, s.pts.length])).toEqual([['line', 2]]);
  await crossAt(page, F.across);
  expect(await mk(page), 'единственная сторона убрана, черты нет').toEqual([]);
  await page.keyboard.press('Control+z');
  expect(await mk(page)).toEqual(line);
  // поперёк шва без линии
  await click(page, F.seam[0]);
  await click(page, F.seam[1]);
  expect((await mk(page)).map(s => s.k)).toEqual(['line', 'cross']);
  await page.keyboard.press('Control+z');
  // «Точки» без инструмента: тянем конец, Ctrl+Z возвращает линию, а не форму
  await page.click('#mk_cross');
  await set(page, 'cPoints', true);
  const V0 = await page.evaluate(() => JSON.stringify(ST.base.V));
  await drag(page, line[0].pts[1], F.up);
  const moved = await mk(page);
  expect(same(moved[0].pts[1], line[0].pts[1])).toBeGreaterThan(2);
  await page.keyboard.press('Control+z');
  expect(await mk(page)).toEqual(line);
  expect(await page.evaluate(() => JSON.stringify(ST.base.V))).toBe(V0);
  // правки точек кончились — следующий Ctrl+Z уже форме: линию он не стирает; Ctrl+Y после него — тоже форме
  await page.keyboard.press('Control+z');
  expect(await mk(page), 'второй Ctrl+Z линию не трогает').toEqual(line);
  expect(errs).toEqual([]);
});

test('«Точки»: Ctrl+Z, пока тянут кружок, ничего не ломает; без инструмента правая кнопка крутит', async ({page}) => {
  test.slow();
  const errs = await open(page);
  const a = await rect(page), b = await rect(page, [[-45, 540], [45, 540], [45, 500], [-45, 500]]);
  await page.click('#mk_line');
  await set(page, 'cPoints', true);
  const [to] = await onFront(page, [[65, 660]]), [A, B] = await project(page, [a[1], to]);
  await page.mouse.move(...A);
  await page.mouse.down();
  await page.mouse.move(...B, {steps: 8});
  await page.waitForTimeout(100);
  await page.keyboard.press('Control+z');
  await page.mouse.up();
  await page.waitForTimeout(100);
  let m = await mk(page);
  expect(m.length, 'вторая линия на месте').toBe(2);
  expect(same(m[0].pts[1], to)).toBeLessThan(3);
  await page.keyboard.press('Control+z');
  expect((await mk(page)).map(s => s.pts), 'сдвиг — обычный шаг отмены').toEqual([a, b]);
  // правая кнопка крутит (камера вокруг цели), а не сдвигает
  const cam = () => page.evaluate(() => ({t: controls.target.toArray(), d: curCam().position.clone().sub(controls.target).normalize().toArray()}));
  const c0 = await cam(), bb = await (await page.$('#stage canvas')).boundingBox(), cx = bb.x + 60, cy = bb.y + bb.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down({button: 'right'});
  await page.mouse.move(cx + 90, cy, {steps: 8});
  await page.mouse.up({button: 'right'});
  await page.waitForTimeout(500);
  const c1 = await cam();
  expect(same(c1.d, c0.d), 'направление взгляда повернулось').toBeGreaterThan(.1);
  expect(same(c1.t, c0.t), 'цель на месте').toBeLessThan(1);
  expect(errs).toEqual([]);
});

/* ---------- #192 «Магнит» к своей разметке и камера без доворота ---------- */
// курсор в точку p со сдвигом d (px)
async function at(page, p, d = [0, 0], doClick = true) {
  const [[x, y]] = await project(page, [p]);
  await page.mouse.move(x + d[0], y + d[1], {steps: 2});
  await page.waitForTimeout(60);
  if (doClick) { await page.mouse.click(x + d[0], y + d[1]); await page.waitForTimeout(60); }
}
const aimKind = page => page.evaluate(() => $('mkAim').hidden ? '' : $('mkAim').dataset.kind);
// расстояние от точки до штриха i, как он нарисован на модели
const toDrawn = (page, i, p) => page.evaluate(([i, p]) => mkNearSeg(p, mkUnlift(owDrapeOf(ST.mk[i], false))), [i, p]);

test('«Магнит»: в 7 px от угла — ровно в угол, от стороны — на линию (и крупно); метка до клика; свободных концов 0; выключен — как кликнули', async ({page}) => {
  test.slow();
  const errs = await open(page);
  const a = await rect(page);
  await set(page, 'cMagnet', true);
  const side = await mid(page, a[1], a[2]);
  await at(page, a[0], [-6, -4], false);
  expect(await aimKind(page), 'у угла — квадратик').toBe('point');
  await at(page, side, [7, 0], false);
  expect(await aimKind(page), 'у стороны — кружок').toBe('line');
  // вторая линия: «довёл чуть мимо» до стороны первой и до угла
  await at(page, side, [7, 0]);
  await at(page, (await onFront(page, [[70, 540]]))[0]);
  await page.keyboard.press('Enter');
  await at(page, (await onFront(page, [[70, 540]]))[0], [5, 5]);
  await at(page, a[2], [6, 4]);
  await page.keyboard.press('Enter');
  let m = await mk(page);
  expect(m.length).toBe(3);
  expect(await toDrawn(page, 0, m[1].pts[0]), 'начало — на стороне').toBeLessThanOrEqual(.5);
  expect(same(m[2].pts[0], m[1].pts[1]), 'в конец второй линии').toBe(0);
  expect(same(m[2].pts[1], a[2]), 'в угол прямоугольника').toBe(0);
  expect(await page.evaluate(() => OW.free.length), 'красных концов нет').toBe(0);
  // крупно: те же 7 px — это уже доли мм
  await page.evaluate(() => { camO.zoom = 5; camO.updateProjectionMatrix(); req3D(); });
  await page.waitForTimeout(150);
  const top = await mid(page, a[0], a[1]);
  const seen = await page.evaluate(p => { const [x, y] = mkScr(p), r = renderer.domElement.getBoundingClientRect(); return x > r.left + 20 && x < r.right - 20 && y > r.top + 20 && y < r.bottom - 20; }, top);
  expect(seen, 'сторона на экране при увеличении').toBe(true);
  await at(page, top, [0, -7]);
  expect(await page.evaluate(() => ST.mkCur && ST.mkCur.pts.length)).toBe(1);
  expect(await toDrawn(page, 0, await page.evaluate(() => ST.mkCur.pts[0]))).toBeLessThanOrEqual(.5);
  await page.keyboard.press('Escape');
  // двойной клик после короткой стороны: второй клик не прилипает к прежней точке «шпорой»
  await page.evaluate(() => { camO.zoom = 1; camO.updateProjectionMatrix(); req3D(); });
  await page.waitForTimeout(600);
  const [s0] = await onFront(page, [[-90, 600]]), [[qx, qy]] = await project(page, [s0]);
  await page.mouse.click(qx, qy);
  await page.waitForTimeout(600);
  await page.mouse.dblclick(qx + 8, qy);
  await page.waitForTimeout(150);
  expect((await mk(page)).at(-1).pts.length, 'две точки, без «шпоры»').toBeLessThanOrEqual(2);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { camO.zoom = 5; camO.updateProjectionMatrix(); req3D(); });
  await page.waitForTimeout(150);
  // «Магнит» выключен
  await set(page, 'cMagnet', false);
  await at(page, top, [0, -7]);
  expect(await aimKind(page)).toBe('');
  expect(await toDrawn(page, 0, await page.evaluate(() => ST.mkCur.pts[0]))).toBeGreaterThan(1);
  expect(errs).toEqual([]);
});

test('«Магнит»: перетаскивание «Точками» и конец «Карандаша» прилипают к углу', async ({page}) => {
  test.slow();
  const errs = await open(page);
  const a = await rect(page), b = await rect(page, [[-45, 540], [45, 540], [45, 500], [-45, 500]]);
  await set(page, 'cMagnet', true);
  await page.click('#mk_pen');
  const [A, B] = await project(page, [a[3], b[0]]);
  await page.mouse.move(A[0] - 6, A[1] + 4);
  await page.mouse.down();
  await page.mouse.move(B[0] - 6, B[1] - 4, {steps: 20});
  await page.mouse.up();
  await page.waitForTimeout(100);
  let m = await mk(page);
  expect(m[2].k).toBe('pen');
  expect(same(m[2].pts[0], a[3]), 'начало штриха — в угол').toBeLessThan(.02);
  expect(same(m[2].pts.at(-1), b[0]), 'конец штриха — в угол').toBeLessThan(.02);
  await page.click('#mk_pen');   // инструмент выключен
  await set(page, 'cPoints', true);
  const [[x, y]] = await project(page, [b[1]]), [[u, v]] = await project(page, [a[2]]);
  await page.mouse.move(x, y, {steps: 3});
  await page.waitForTimeout(80);
  await page.mouse.down();
  await page.mouse.move(u + 5, v + 5, {steps: 8});
  await page.waitForTimeout(150);
  expect(await aimKind(page), 'метка во время перетаскивания').toBe('point');
  await page.mouse.up();
  await page.waitForTimeout(100);
  m = await mk(page);
  expect(same(m[1].pts[1], a[2])).toBeLessThan(.02);
  // открытую линию замыкаем на саму себя: конец — в её же начало
  await set(page, 'cPoints', false);
  await page.click('#mk_line');
  const P = await onFront(page, [[60, 640], [100, 640], [100, 590]]);
  for (const p of P) await click(page, p);
  await page.keyboard.press('Enter');
  await page.click('#mk_line');
  await set(page, 'cPoints', true);
  const [[sx, sy], [ex, ey]] = await project(page, [P[0], P[2]]);
  await page.mouse.move(ex, ey, {steps: 3});
  await page.waitForTimeout(80);
  await page.mouse.down();
  await page.mouse.move(sx - 5, sy + 4, {steps: 8});
  await page.mouse.up();
  await page.waitForTimeout(100);
  m = await mk(page);
  expect(same(m.at(-1).pts[2], m.at(-1).pts[0]), 'замкнута на себя').toBe(0);
  expect(errs).toEqual([]);
});

test('обычная фигура: «Магнит» — в конец своей линии ровно', async ({page}) => {
  test.slow();
  const errs = await open(page, 'shepherd7p1');
  const F = await faces(page);
  await page.click('#mk_line');
  for (const p of F.line) await click(page, p);
  await page.keyboard.press('Enter');
  const [a] = await mk(page);
  await set(page, 'cMagnet', true);
  await at(page, a.pts[1], [5, -4]);
  expect(await page.evaluate(() => ST.mkCur.pts[0])).toEqual(await page.evaluate(() => ST.mk[0].pts[1]));
  expect(errs).toEqual([]);
});

// поворот или сдвиг правой кнопкой: камера сразу после отпускания и через несколько кадров
async function release(page, shift) {
  const bb = await (await page.$('#stage canvas')).boundingBox(), x = bb.x + 60, y = bb.y + bb.height / 2;
  if (shift) await page.keyboard.down('Shift');
  await page.mouse.move(x, y);
  await page.mouse.down({button: 'right'});
  await page.mouse.move(x + 90, y + 20, {steps: 8});
  await page.mouse.up({button: 'right'});
  if (shift) await page.keyboard.up('Shift');
  return page.evaluate(async () => {
    const get = () => [...curCam().position.toArray(), ...controls.target.toArray()], a = get();
    for (let i = 0; i < 5; i++) await new Promise(r => requestAnimationFrame(r));
    return {moved: Math.max(...get().map((v, i) => Math.abs(v - a[i]))), ortho: VIEW.ortho, damping: controls.enableDamping};
  });
}

for (const f of ['shepherd7_orig', 'shepherd7p1']) {
  test(`камера без доворота при «Править фигуру», без неё — с доворотом (${f})`, async ({page}) => {
    test.slow();
    const errs = await open(page, f);
    if (f === 'shepherd7_orig') {
      const pan = await release(page, false);   // правая без инструмента — сдвиг
      expect(pan.ortho, '«Спереди» после сдвига — орто остаётся').toBe(true);
      expect(pan.moved).toBeLessThan(1e-6);
    }
    await page.click('#mk_line');
    const turn = await release(page, false);   // с инструментом правая крутит
    expect(turn.damping).toBe(false);
    expect(turn.moved).toBeLessThan(1e-6);
    await set(page, 'cEdit', false);
    const free = await release(page, false);
    expect(free.damping).toBe(true);
    expect(free.moved, 'доворот как раньше').toBeGreaterThan(.01);
    expect(errs).toEqual([]);
  });
}

/* ---------- #202 «Ластик»: клик — стереть линию, протяжка — всё по пути ---------- */
const undoLen = page => page.evaluate(() => MK.und.length);
const red = page => page.evaluate(() => MK.hi ? MK.hi.n : 0);   // сколько сторон подсвечено красным
const eraser = async page => { if (await page.evaluate(() => ST.tool !== 'erase')) await page.click('#mk_erase'); };
// «Линия» мышью по точкам поверхности
async function line(page, P) {
  if (await page.evaluate(() => ST.tool !== 'line')) await page.click('#mk_line');
  for (const p of P) await click(page, p);
  await page.keyboard.press('Enter');
}
// три параллельных штриха и протяжка поперёк них: {lines, from, to}
async function three(page, f) {
  if (f === 'shepherd7_orig') {
    const lines = [];
    for (const y of [640, 605, 570]) lines.push(await onFront(page, [[-45, y], [45, y]]));
    const [from, to] = await onFront(page, [[0, 665], [0, 545]]);
    return {lines, from, to};
  }
  const F = await faces(page), v = F.up.map((x, k) => x - F.across[k]), shift = (p, t) => p.map((x, k) => x + v[k] * t);
  return {lines: [-.6, 0, .6].map(t => F.line.map(p => shift(p, t))), from: shift(F.across, -.95), to: shift(F.across, .95)};
}
// левую нажали в from и ведут к to — не отпуская
async function hold(page, from, to, steps = 8) {
  const [A, B] = await project(page, [from, to]);
  await page.mouse.move(...A);
  await page.mouse.down();
  await page.mouse.move(...B, {steps});
  await page.waitForTimeout(100);
}
const lift = async page => { await page.mouse.up(); await page.waitForTimeout(100); };

for (const f of ['shepherd7_orig', 'shepherd7p1']) {
  test(`«Ластик»: клик стирает одну сторону линии, перед этим она красная; Ctrl+Z возвращает (${f})`, async ({page}) => {
    test.slow();
    const errs = await open(page, f);
    let P;
    if (f === 'shepherd7_orig') P = await onFront(page, [[-45, 640], [45, 640], [45, 570]]);
    else { const F = await faces(page); P = [F.line[0], F.up, F.line[1]]; }
    await line(page, P);
    const was = await mk(page);
    expect(was[0].pts.length).toBe(3);
    await eraser(page);
    expect(await page.locator('#mkNote').textContent()).toContain('Ластик: клик — стереть линию, протяжка — всё по пути');
    const avg = was[0].pts[0].map((x, k) => (x + was[0].pts[1][k]) / 2);
    const s = f === 'shepherd7_orig' ? await mid(page, was[0].pts[0], was[0].pts[1]) : avg;
    await hover(page, s);
    expect(await red(page), 'под курсором — красным').toBe(1);
    expect(await mk(page), 'наведение ничего не стирает').toEqual(was);
    await click(page, s);
    const m = await mk(page);
    expect(m.map(x => [x.k, x.pts.length])).toEqual([['line', 2]]);
    expect(m[0].pts, 'осталась вторая сторона').toEqual(was[0].pts.slice(1));
    expect(await red(page)).toBe(0);
    expect(await page.evaluate(() => [$('msg').textContent, ST.mkCur])).toEqual(['Стёрто: 1 — Ctrl+Z вернёт', null]);
    await page.keyboard.press('Control+z');
    expect(await mk(page)).toEqual(was);
    await page.keyboard.press('Control+y');
    expect(await mk(page)).toEqual(m);
    expect(errs).toEqual([]);
  });

  test(`«Ластик»: протяжка поперёк трёх штрихов стирает все три при отпускании, одно Ctrl+Z возвращает все (${f})`, async ({page}) => {
    test.slow();
    const errs = await open(page, f);
    const T = await three(page, f);
    for (const l of T.lines) await line(page, l);
    const was = await mk(page);
    expect(was.length).toBe(3);
    await eraser(page);
    await hold(page, T.from, T.to);
    expect(await red(page), 'всё задетое — красным').toBe(3);
    expect(await mk(page), 'пока не отпустили — всё на месте').toEqual(was);
    await lift(page);
    expect(await mk(page)).toEqual([]);
    expect(await page.evaluate(() => $('msg').textContent)).toBe('Стёрто: 3 — Ctrl+Z вернёт');
    await page.keyboard.press('Control+z');
    expect(await mk(page)).toEqual(was);
    expect(errs).toEqual([]);
  });

  test(`«Ластик»: быстрая протяжка (один mouse.move через линию) всё равно стирает (${f})`, async ({page}) => {
    test.slow();
    const errs = await open(page, f);
    const T = await three(page, f);
    await line(page, T.lines[1]);
    await eraser(page);
    await hold(page, T.from, T.to, 1);
    await lift(page);
    expect(await mk(page)).toEqual([]);
    expect(errs).toEqual([]);
  });

  test(`«Ластик»: клик мимо — ни изменений, ни шага отмены; Esc, pointercancel, отпускание мимо холста — ничего не стёрто (${f})`, async ({page}) => {
    test.slow();
    const errs = await open(page, f);
    const T = await three(page, f);
    await line(page, T.lines[1]);
    const was = await mk(page), n = await undoLen(page);
    const same0 = async why => { expect(await mk(page), why).toEqual(was); expect(await undoLen(page), why).toBe(n); expect(await red(page), why).toBe(0); };
    await eraser(page);
    await click(page, T.from);
    await same0('клик мимо');
    await hold(page, T.from, T.to);
    expect(await red(page)).toBe(1);
    await page.keyboard.press('Escape');
    await same0('Esc');
    await lift(page);
    await same0('отпустили после Esc');
    await hold(page, T.from, T.to);
    await page.evaluate(() => renderer.domElement.dispatchEvent(new PointerEvent('pointercancel', {pointerId: 1})));
    await lift(page);
    await same0('pointercancel');
    await hold(page, T.from, T.to);
    await page.mouse.move(5, 5);
    await lift(page);
    await same0('отпустили мимо холста');
    // после всего этого клик по линии стирает как обычно
    await click(page, was[0].pts[0].map((x, k) => (x + was[0].pts[1][k]) / 2));
    expect(await undoLen(page)).toBe(n + 1);
    expect(errs).toEqual([]);
  });
}

test('«Ластик»: карандаш уходит целиком; симметрия — красным и стирается на обеих сторонах; «Точки» ему не мешают', async ({page}) => {
  test.slow();
  const errs = await open(page);
  const pts = await rect(page, [[30, 640], [75, 640], [75, 580], [30, 580]]);
  const [a, b] = await onFront(page, [[-45, 540], [45, 540]]);
  await page.click('#mk_pen');
  await hold(page, a, b, 20);
  await lift(page);
  const was = await mk(page);
  expect(was.map(s => s.k)).toEqual(['line', 'pen']);
  await set(page, 'cSym', true);
  await set(page, 'cPoints', true);
  await eraser(page);
  // зеркальная копия верхней стороны
  const p = await mid(page, pts[0], pts[1]), m1 = await page.evaluate(p => owNear(OW.G, [-p[0], p[1], p[2]], 40).p, p);
  await hover(page, m1);
  expect(await red(page)).toBe(1);
  const xs = await page.evaluate(() => { const a = MK.hi.m.geometry.attributes.position.array, x = []; for (let i = 0; i < a.length; i += 3) x.push(a[i]); return [Math.min(...x), Math.max(...x)]; });
  expect(xs[0], 'подсветка и слева').toBeLessThan(-20);
  expect(xs[1], 'и справа').toBeGreaterThan(20);
  expect((await dots(page)).n, 'кружков при «Ластике» нет').toBe(0);
  await click(page, m1);
  let m = await mk(page);
  expect(m.map(s => [s.k, s.pts.length])).toEqual([['line', 4], ['pen', was[1].pts.length]]);
  expect(m[0].pts.every(q => q[0] > 0)).toBe(true);
  // перо — целиком
  await click(page, was[1].pts[Math.floor(was[1].pts.length / 3)]);
  m = await mk(page);
  expect(m.map(s => s.k)).toEqual(['line']);
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  expect(await mk(page)).toEqual(was);
  // клик по углу линии при «Точках» — стирает, а не тянет точку
  await click(page, pts[1]);
  expect((await mk(page))[0].pts.length).toBe(4);
  await page.keyboard.press('Control+z');
  // выключили инструмент — подсветки нет
  await hover(page, p);
  expect(await red(page)).toBe(1);
  await page.click('#mk_erase');
  expect(await red(page)).toBe(0);
  expect(errs).toEqual([]);
});

test('«Ластик»: линия с обратной стороны тонкого места не подсвечивается и не стирается', async ({page}) => {
  test.slow();
  const errs = await open(page);
  // место, где модель тоньше 5 мм (спереди — насквозь — сзади), и короткая линия по его задней стороне
  const thin = await page.evaluate(() => {
    const back = (x, y) => { const h = owRay(OW.G, [x, y, -5000], [0, 0, 1]); return h ? h.t - 5000 : null; };
    const front = (x, y) => { const h = owRay(OW.G, [x, y, 5000], [0, 0, -1]); return h ? 5000 - h.t : null; };
    for (let y = 995; y > 100; y -= 2) for (let x = -200; x <= 200; x += 2) {
      const f = front(x, y), b = back(x, y), b2 = back(x + 3, y);
      if (f === null || b === null || b2 === null || f - b < .5 || f - b > 5 || Math.abs(b2 - b) > 3) continue;
      const [qx, qy] = mkScr([x, y, f]), h = owHit({clientX: qx, clientY: qy});
      if (!h || Math.hypot(h[0] - x, h[1] - y, h[2] - f) > 1) continue;
      return {front: [x, y, f], line: [[x, y, b], [x + 3, y, b2]]};
    }
    return null;
  });
  expect(thin, 'тонкое место нашлось').not.toBeNull();
  await page.evaluate(l => { mkSet([{k: 'line', pts: l}]); renderAll(); }, thin.line);
  const was = await mk(page);
  expect(await page.evaluate(l => mkDrapeFn()(l).length, thin.line), 'линия на модели нарисована').toBeGreaterThan(0);
  await eraser(page);
  await hover(page, thin.front);
  expect(await red(page)).toBe(0);
  await click(page, thin.front);
  expect(await mk(page)).toEqual(was);
  expect(errs).toEqual([]);
});

test('«Ластик»: правая кнопка крутит камеру', async ({page}) => {
  test.slow();
  const errs = await open(page);
  await rect(page);
  const was = await mk(page);
  await eraser(page);
  const dir = () => page.evaluate(() => curCam().position.clone().sub(controls.target).normalize().toArray());
  const d0 = await dir();
  await release(page, false);
  expect(same(await dir(), d0)).toBeGreaterThan(.1);
  expect(await mk(page)).toEqual(was);
  expect(errs).toEqual([]);
});

test('«Ластик»: клик у угла с дрожью мыши (меньше 3 px) стирает одно звено, а не два', async ({page}) => {
  test.slow();
  const errs = await open(page);
  const P = await onFront(page, [[-45, 640], [45, 640], [45, 570]]);
  await line(page, P);
  const [[x, y]] = await project(page, [P[1]]);
  await eraser(page);
  await page.mouse.move(x - 2, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 2);
  await page.mouse.up();
  await page.waitForTimeout(100);
  expect((await mk(page)).map(s => s.pts.length), 'одно звено ушло, второе на месте').toEqual([2]);
  expect(await page.evaluate(() => $('msg').textContent)).toBe('Стёрто: 1 — Ctrl+Z вернёт');
  expect(errs).toEqual([]);
});
