// Дровокол усиленный (drovokol-usil-v5r8n/): две толщины, два листа, два DXF, боковины (#298); размеры на картинках, «Чертежи», «Заточка» (#299); полоски числом и блок «Заточка ножа» (#301); «С распоркой / Без распорки» (#300); «Нож с боковинами» по шагам (#302); 3D с ползунком по шагам (#304); заказ блоками и приёмка (#303). Только desktop: телефон 390 — глазами (скриншоты)
const {test, expect} = require('@playwright/test');
const fs = require('fs');
const {openEditor: openClosed} = require('./editor-helpers');

const URL = '/drovokol-usil-v5r8n/';
// страница с раскрытыми блоками заказа: при открытии они свёрнуты, поля не видны (openClosed — как есть)
async function openEditor(page, url) {
  const r = await openClosed(page, url);
  await page.evaluate(() => document.querySelectorAll('#panel details').forEach(d => { d.open = true; }));
  return r;
}
const ob = (page, k) => page.locator(`#panel .ob[data-block=${k}]`);
// перебор на контурах — малый бюджет: на странице расчёт по умолчанию до минуты
const fastSearch = page => page.evaluate(() => { LIMIT.work = Math.min(LIMIT.work, 1e8); });
async function calc(page) {
  await fastSearch(page);
  await page.click('#t-nest');
  await page.click('#nestRun');
  await expect(page.locator('#nestRun')).toHaveText('Рассчитать', {timeout: 120000});
  await expect(page.locator('#nestBox')).not.toBeEmpty();
}
const grp = (page, id) => page.locator(`#nestBox [data-grp=${id}]`);
// нажать кнопку скачивания: имя файла и текст
async function dxf(page, btn) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click(btn)]);
  return {name: dl.suggestedFilename(), txt: fs.readFileSync(await dl.path(), 'utf8')};
}
const cutPolys = txt => (txt.match(/POLYLINE\r\n8\r\nCUT/g) || []).length;
// вписать и уйти с поля
async function put(page, sel, v) {
  await page.fill(sel, v);
  await page.locator(sel).dispatchEvent('change');
}
// вариант заточки по углу
const pick = (page, a) => page.click(`#edgePicks [data-angle="${a}"]`);

test('дровокол усиленный: открывается без ошибок и сторонних запросов, поля по умолчанию', async ({page}) => {
  const r = await openEditor(page, URL);
  await expect(page.locator('h1')).toHaveText('Дровокол усиленный');
  await expect(page.locator('#hrows .hrow')).toHaveCount(1);
  const row = page.locator('#hrows .hrow').first();
  for (const [sel, v] of [['.hType', 'B'], ['.hProf', '1'], ['.hLen', '60'], ['.hForm', 's'], ['.hN', '1']]) await expect(row.locator(sel)).toHaveValue(v);
  for (const s of ['.hBar', '#barsAuto', '#oEdge', '#oAngle']) await expect(page.locator(s), s).toHaveCount(0);
  await expect(page.locator('#barsNow')).toHaveText('2 на один нож, он станет 20 мм');
  for (const [id, v] of [['#oT', '5'], ['#oK', '10'], ['#oSheet', '1250x2500'], ['#oKSheet', '1250x2500'], ['#oGap', '5'], ['#oMargin', '10'], ['#oPlatesL', '1'], ['#oPlatesR', '1'],
    ['#oLogo', 'all'], ['#oSide', 'both'], ['#oEars', '3'], ['#oStruts', '1'], ['#oStrutL', '405'], ['#oStrutW', ''], ['#oBars', '0'], ['#oPlay', '3']]) await expect(page.locator(id), id).toHaveValue(v);
  await expect(page.locator('#gapNow')).toHaveText('щель 13 мм');
  for (const id of ['#logoWarn', '#strutWarn', '#handWarn', '#barsWarn', '#barFig']) await expect(page.locator(id), id).toBeHidden();
  for (const id of ['#bDxfP', '#bDxfK']) await expect(page.locator(id), id).toBeDisabled();
  for (const t of ['nest', 'draw', 'sharp', 'joint', 'buy', 'order']) {
    await page.click('#t-' + t);
    await expect(page.locator('#tab-' + t)).toBeVisible();
    await expect(page.locator('#tab-' + t)).not.toContainText(/NaN|undefined/);
    if (t === 'joint') await expect(page.locator('#jBox canvas')).toBeVisible({timeout: 30000});
  }
  expect(r.failed).toEqual([]);
  expect(r.errors).toEqual([]);
  expect(r.external).toEqual([]);
});

test('дровокол усиленный: два листа и два файла, вместе — весь заказ', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await calc(page);
  for (const id of ['plates', 'knife']) for (const t of ['.stats', '.cuts', 'figure.sheet']) await expect(grp(page, id).locator(t), id + t).toHaveCount(1);
  for (const part of ['Пл × 1', 'Пп × 1', 'У × 3', 'Р × 1']) await expect(grp(page, 'plates').locator('.stats')).toContainText(part);
  await expect(grp(page, 'plates')).not.toContainText('B1-60п');
  await expect(grp(page, 'knife').locator('.stats')).toContainText('B1-60п × 1');
  await expect(grp(page, 'knife').locator('.cuts')).toContainText('Гравировка ножа');
  await expect(page.locator('#nestBox .total')).toContainText('Всего');
  const p = await dxf(page, '#bDxfP'), k = await dxf(page, '#bDxfK');
  expect(p.name).toMatch(/^drovokol-usil-plastiny-5mm-\d{4}-\d\d-\d\d\.dxf$/);
  expect(k.name).toMatch(/^drovokol-usil-nozh-10mm-\d{4}-\d\d-\d\d\.dxf$/);
  // пластины: 6 деталей, 6 пазов и прорези лого обеих; нож: один контур и гравировка
  const logo = await page.evaluate(() => logoCuts('L', 'all').length + logoCuts('R', 'all').length);
  expect(cutPolys(p.txt)).toBe(12 + logo);
  expect(p.txt).not.toContain('\r\nENGRAVE\r\n62');
  expect(cutPolys(k.txt)).toBe(1);
  expect(k.txt).toContain('LINE\r\n8\r\nENGRAVE');
  for (const d of [p, k]) expect(d.txt).not.toMatch(/NaN|undefined/);
  await page.click('#t-order');
  await page.fill('#oPlatesL', '2');
  await expect(page.locator('#nestBox')).toBeEmpty();
  for (const id of ['#bDxfP', '#bDxfK']) await expect(page.locator(id), id).toBeDisabled();
  expect(r.errors).toEqual([]);
});

test('дровокол усиленный: нож 10 → 5 → 10 — один DXF при равных, лист ножа не теряется', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await page.selectOption('#oKSheet', '1000x2000');
  await page.selectOption('#oK', '5');
  await expect(page.locator('#oKSheet')).toBeDisabled();
  await expect(page.locator('#gapNow')).toHaveText('щель 8 мм');
  await calc(page);
  await expect(page.locator('#bDxfK')).toBeHidden();
  await expect(page.locator('#bDxfP')).toHaveText('Все детали, 5 мм');
  await expect(page.locator('#nestBox [data-grp]')).toHaveCount(1);
  await expect(grp(page, 'all').locator('.stats')).toContainText('1250 × 2500');
  const all = await dxf(page, '#bDxfP');
  expect(all.name).toMatch(/^drovokol-usil-vse-5mm-/);
  await page.click('#t-order');
  await page.selectOption('#oK', '10');
  await expect(page.locator('#oKSheet')).toBeEnabled();
  await expect(page.locator('#oKSheet')).toHaveValue('1000x2000');
  await calc(page);
  await expect(page.locator('#bDxfK')).toBeVisible();
  await expect(grp(page, 'knife').locator('.stats')).toContainText('1000 × 2000');
  await expect(grp(page, 'plates').locator('.stats')).toContainText('1250 × 2500');
});

test('дровокол усиленный: пустая группа не мешает второй', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await put(page, '#hrows .hN', '0');
  await calc(page);
  await expect(page.locator('#bDxfP')).toBeEnabled();
  await expect(page.locator('#bDxfK')).toBeDisabled();
  await expect(grp(page, 'knife')).toContainText('Нечего резать');
  await page.click('#t-order');
  for (const id of ['#oPlatesL', '#oPlatesR', '#oEars', '#oStruts']) await put(page, id, '0');
  await put(page, '#hrows .hN', '1');
  await calc(page);
  await expect(page.locator('#bDxfP')).toBeDisabled();
  await expect(page.locator('#bDxfK')).toBeEnabled();
  await page.click('#t-order');
  await put(page, '#hrows .hN', '0');
  await calc(page);
  await expect(page.locator('#nestBox')).toContainText('во вкладке «Заказ» все количества — 0');
  for (const id of ['#bDxfP', '#bDxfK']) await expect(page.locator(id), id).toBeDisabled();
});

test('дровокол усиленный: нож не лезет на обрезок 300 × 300 — DXF пластин доступен', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await page.selectOption('#oKSheet', 'own');
  await put(page, '#oKSW', '300');
  await put(page, '#oKSL', '300');
  await calc(page);
  await expect(grp(page, 'knife').locator('.too')).toContainText('B1-60п');
  await expect(grp(page, 'plates').locator('.too')).toHaveCount(0);
  await expect(page.locator('#bDxfP')).toBeEnabled();
  await expect(page.locator('#bDxfK')).toBeDisabled();
});

test('дровокол усиленный: поток ножа упал — сообщение, второй поток остановлен, кнопка снова «Рассчитать»', async ({page}) => {
  await page.route('**/js/calc-worker.js*', q => q.fulfill({contentType: 'text/javascript', body: 'self.onmessage=e=>{if(e.data.id==="knife")throw new Error("упал");};'}));
  await openEditor(page, URL);
  await page.click('#t-nest');
  await page.click('#nestRun');
  await expect(page.locator('#nestBox')).toContainText('Расчёт не удался');
  await expect(page.locator('#nestRun')).toHaveText('Рассчитать');
  await expect(page.locator('#nestRun')).toBeEnabled();
  await expect(page.locator('#nestWait')).toBeHidden();
  await expect.poll(() => page.workers().length).toBe(0);
  for (const id of ['#bDxfP', '#bDxfK']) await expect(page.locator(id), id).toBeDisabled();
  await page.unrouteAll();
  await calc(page);
  await expect(page.locator('#bDxfK')).toBeEnabled();
});

test('дровокол усиленный: полоски — картинки сразу, в расчёт ровно сколько вписано', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  const bars = page.locator('#oBars'), warn = page.locator('#barsWarn'), fig = page.locator('#barFig'), strips = page.locator('.asmbox .strip');
  await expect(strips).toHaveCount(0);
  await bars.fill('2');
  await expect(strips).toHaveCount(2);
  for (const s of ['#asmA', '#asmB']) await expect(page.locator(s)).toContainText('боковина 260 × 12');
  await expect(fig).toBeVisible();
  await expect(fig).toContainText('Нож с боковинами, вид с торца');
  await expect(fig.locator('svg')).toHaveAttribute('aria-label', /общая ширина 20 мм/);
  await expect(warn).toBeHidden();
  // в 3/4 — целиком и в разрезе, ручка из заказа
  const v3 = page.locator('#bar3dFig');
  await expect(v3).toBeVisible();
  await expect(v3.locator('svg')).toHaveCount(2);
  await expect(v3.locator('svg.bar3d')).toHaveAttribute('aria-label', /ручка B1-60п/);
  await page.locator('#hrows .hLen').selectOption('80');
  await expect(v3.locator('svg.bar3d')).toHaveAttribute('aria-label', /ручка B1-80п/);
  await page.locator('#hrows .hLen').selectOption('60');
  // ширина — от обеих толщин
  await page.selectOption('#oT', '6');
  await page.selectOption('#oK', '8');
  await expect(fig.locator('svg')).toHaveAttribute('aria-label', /общая ширина 20 мм, нож 8, полоски 12 × 6/);
  await page.selectOption('#oT', '4');
  await expect(fig.locator('svg')).toHaveAttribute('aria-label', /общая ширина 16 мм/);
  await expect(page.locator('#barsNow')).toHaveText('2 на один нож, он станет 16 мм');
  // число ножей полоски не трогает; нечётное — подсказка, считать даёт
  await put(page, '#oBars', '3');
  await put(page, '#hrows .hN', '4');
  await expect(bars).toHaveValue('3');
  await expect(warn).toContainText('две');
  await calc(page);
  await expect(grp(page, 'plates').locator('.stats')).toContainText('Бк × 3');
  await expect(grp(page, 'knife').locator('.stats')).toContainText('B1-60п × 4');
  await page.click('#t-order');
  await bars.fill('');
  await expect(strips).toHaveCount(0);
  await expect(fig).toBeHidden();
  await expect(v3).toBeHidden();
  await bars.blur();
  await expect(bars).toHaveValue('0');
  await expect(warn).toBeHidden();
});

test('дровокол усиленный: размеры полоски в её блоке, толщина — по металлу пластин (#306)', async ({page}) => {
  await openEditor(page, URL);
  const s = ob(page, 'bars').locator('#barSize'), is = t => expect(s).toHaveText(`Полоска: длина 260, ширина 12, толщина ${t} мм`);
  await expect(page.locator('#oBars')).toHaveValue('0');
  await expect(s).toBeVisible();
  await is(5);
  await page.selectOption('#oT', '8');
  await is(8);
  await page.selectOption('#oK', '6');
  await put(page, '#oBars', '2');
  await is(8);
  await page.setViewportSize({width: 390, height: 844});
  await noSideScroll(page);
});

test('дровокол усиленный: «+ ручка» сразу под ручками', async ({page}) => {
  await openEditor(page, URL);
  await page.click('#hAdd');
  const at = s => page.locator(s).last().boundingBox();
  const row = await at('#hrows .hrow'), add = await at('#hAdd');
  expect(add.y - row.y - row.height).toBeLessThan(12);
  expect(await page.locator('#hrows .hrow').last().evaluate(e => getComputedStyle(e).borderBottomWidth)).toBe('0px');
});

test('дровокол усиленный: блок «Заточка ножа» — итог, варианты, угол держится при смене ножа', async ({page}) => {
  await openEditor(page, URL);
  const sum = page.locator('#edgeSum'), on = page.locator('#edgePicks [aria-pressed=true]');
  await expect(sum).toContainText('Нож 10 мм · точить на 16 мм от кромки · угол 35°');
  await expect(sum).toContainText('хорошо');
  // полей с числами в заточке нет, большой разрез — только в выбранном варианте
  await expect(page.locator('#edgeSum svg')).toHaveCount(0);
  await expect(page.locator('#edgeBlock input')).toHaveCount(0);
  // свой угол держится при смене ножа: 9,5 мм — это 29,5°, и обратно снова 18,5 и 30
  await pick(page, 30);
  await expect(sum).toContainText('точить на 18,5 мм от кромки · угол 30°');
  await expect(sum).toContainText('острее, но слабее');
  await page.selectOption('#oK', '5');
  await expect(sum).toContainText('точить на 9,5 мм от кромки · угол 29°');
  await expect(on).toHaveAttribute('data-angle', '30');
  await page.selectOption('#oK', '10');
  await expect(sum).toContainText('точить на 18,5 мм от кромки · угол 30°');
  // 60° ножу 3 не выйдет: ближе 4 мм линию не ставим, такого варианта нет, но угол не забыт
  await pick(page, 60);
  await expect(sum).toContainText('тупо, мнёт дерево');
  await page.selectOption('#oK', '3');
  await expect(sum).toContainText('точить на 4 мм от кромки · угол 41°');
  await expect(on).toHaveCount(0);
  await page.selectOption('#oK', '10');
  await expect(on).toHaveAttribute('data-angle', '60');
  // 35° — снова по расчёту у любого ножа
  await pick(page, 35);
  await page.selectOption('#oK', '6');
  await expect(sum).toContainText('точить на 10 мм от кромки');
});

test('дровокол усиленный: вариант заточки меняет разрез, сборки, чертёж и линию в DXF', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  const btn = a => page.locator(`#edgePicks [data-angle="${a}"]`), red = s => page.locator(s).getAttribute('y1');
  await expect(page.locator('#edgePicks button')).toHaveCount(5);
  await expect(btn(35)).toHaveAttribute('aria-pressed', 'true');
  const y0 = await red('#asmB .edgel');
  await btn(45).click();
  await expect(btn(45)).toHaveAttribute('aria-pressed', 'true');
  await expect(btn(45)).toBeFocused();
  await expect(btn(35)).toHaveAttribute('aria-pressed', 'false');
  await expect(btn(45).locator('svg')).toHaveAttribute('aria-label', /кромка 12 мм, угол 45°/);
  expect(await red('#asmB .edgel')).not.toBe(y0);
  await page.click('#t-draw');
  await expect(page.locator('#dHandleCap')).toContainText('12 мм от кромки, угол 45°');
  await calc(page);
  // линия заточки — самая длинная линия гравировки (260 мм), до кромки лезвия 12 мм
  const k = await dxf(page, '#bDxfK');
  const L = [...k.txt.matchAll(/LINE\r\n8\r\nENGRAVE\r\n62\r\n1\r\n10\r\n([-\d.]+)\r\n20\r\n([-\d.]+)\r\n30\r\n0\r\n11\r\n([-\d.]+)\r\n21\r\n([-\d.]+)/g)].map(m => m.slice(1).map(Number));
  const [x1, y1, x2, y2] = L.find(q => Math.abs(Math.hypot(q[2] - q[0], q[3] - q[1]) - 260) < 0.05);
  const V = [...k.txt.split('CUT').slice(1).join('CUT').matchAll(/VERTEX\r\n8\r\nCUT\r\n10\r\n([-\d.]+)\r\n20\r\n([-\d.]+)/g)].map(m => m.slice(1).map(Number));
  const far = V.map(([x, y]) => ((x - x1) * (y2 - y1) - (y - y1) * (x2 - x1)) / 260);
  expect(far.some(d => Math.abs(Math.abs(d) - 12) < 0.05)).toBe(true);
  await page.click('#t-order');
  // тонкому ножу тупые углы не показываем: линия вышла бы ближе 4 мм
  await page.selectOption('#oK', '3');
  await expect(page.locator('#edgePicks button')).toHaveCount(3);
});

test('дровокол усиленный: своя ширина распорки и кромка, пустые — по расчёту, в DXF нет NaN', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await put(page, '#oStrutW', '12');
  await expect(page.locator('#strutWarn')).toContainText('щель 13');
  await pick(page, 25);
  await calc(page);
  await expect(page.locator('#bDxfP')).toBeEnabled();
  await page.click('#t-order');
  await put(page, '#oStrutW', '');
  await pick(page, 35);
  await put(page, '#oStrutL', '');
  await expect(page.locator('#oStrutL')).toHaveValue('405');
  await expect(page.locator('#oStrutW')).toHaveAttribute('placeholder', '13');
  await expect(page.locator('#strutWarn')).toBeHidden();
  await expect(page.locator('#edgeSum')).toContainText('16 мм от кромки · угол 35°');
  // стираем по символу: «38» и «3» по дороге прижимаются к границе, но пустое поле — снова полная длина, а не 50
  await page.click('#oStrutL');
  await page.keyboard.press('End');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace');
  await page.locator('#oStrutL').blur();
  await expect(page.locator('#oStrutL')).toHaveValue('405');
  await put(page, '#oStrutL', '999');
  await expect(page.locator('#oStrutL')).toHaveValue('405');
  await calc(page);
  for (const b of ['#bDxfP', '#bDxfK']) expect((await dxf(page, b)).txt).not.toMatch(/NaN|undefined|null/);
});

test('дровокол усиленный: сменили металл ножа — ширина распорки сразу по новой щели, и своя тоже (#305)', async ({page}) => {
  await openEditor(page, URL);
  const w = page.locator('#oStrutW'), sum = ob(page, 'plates').locator('.obs');
  const is = async (v, hint, s) => { await expect(w).toHaveValue(v); await expect(w).toHaveAttribute('placeholder', hint); await expect(sum).toContainText('405 × ' + s); };
  await is('', '13', '13');
  await page.selectOption('#oK', '8');
  await is('', '11', '11');
  await put(page, '#oStrutW', '12');
  await is('12', '11', '12');
  await expect(page.locator('#strutWarn')).toBeVisible();
  await page.selectOption('#oK', '6');
  await is('', '9', '9');
  await expect(page.locator('#strutWarn')).toBeHidden();
  // остальные поля свою ширину не трогают
  await put(page, '#oStrutW', '8.5');
  await page.selectOption('#oT', '6');
  await put(page, '#oStrutL', '300');
  await expect(w).toHaveValue('8.5');
  await page.click('#t-draw');
  await expect(page.locator('#dStrut')).toContainText('8,5');
});

test('дровокол усиленный: предупреждения про лого и ручку A; «+ ручка» добавляет B', async ({page}) => {
  await openEditor(page, URL);
  await page.selectOption('#oT', '8');
  await expect(page.locator('#logoWarn')).toContainText('оплавиться');
  await page.selectOption('#oLogo', 'none');
  await expect(page.locator('#logoWarn')).toBeHidden();
  await page.click('#hAdd');
  await expect(page.locator('#hrows .hType').nth(1)).toHaveValue('B');
  await expect(page.locator('#handWarn')).toBeHidden();
  await page.locator('#hrows .hType').nth(1).selectOption('A');
  await expect(page.locator('#handWarn')).toContainText('берегите пальцы');
});

test('дровокол усиленный: край листа помнится отдельно от старой страницы', async ({page}) => {
  await openEditor(page, URL);
  await page.click('#t-nest');
  await page.selectOption('#oPlace', 'right');
  expect(await page.evaluate(() => localStorage.getItem('md-drv-place'))).toBeNull();
  await page.reload();
  await expect(page.locator('#oPlace')).toHaveValue('right');
});

// пары подписей SVG, которые налезли друг на друга больше чем на 1 px. Рамка подписи повёрнута вместе с ней: у наклонных прямые рамки перекрылись бы и без наложения
const overlaps = (page, sel) => page.locator(sel).evaluate(svg => {
  const T = [...svg.querySelectorAll('text')].filter(t => t.textContent).map(t => {
    const r = t.getBBox(), m = t.getScreenCTM();
    return {s: t.textContent, b: t.getBoundingClientRect(), c: [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => new DOMPoint(r.x + u * r.width, r.y + v * r.height).matrixTransform(m))};
  }), out = [];
  // разделяющая ось: по каждой стороне обеих рамок — насколько перекрылись их тени
  const over = (a, q) => Math.min(...[a, q].flatMap(({c}) => [[c[0], c[1]], [c[1], c[2]]]).map(([p, r]) => {
    const L = Math.hypot(r.x - p.x, r.y - p.y) || 1, sh = R => R.c.map(k => (k.x * (r.x - p.x) + k.y * (r.y - p.y)) / L), A = sh(a), Q = sh(q);
    return Math.min(Math.max(...A), Math.max(...Q)) - Math.max(Math.min(...A), Math.min(...Q));
  }));
  T.forEach((a, i) => T.slice(i + 1).forEach(q => { if (over(a, q) > 1) out.push(a.s + ' | ' + q.s); }));
  const f = svg.getBoundingClientRect();
  T.forEach(({s, b}) => { if (b.left < f.left - 1 || b.right > f.right + 1 || b.top < f.top - 1 || b.bottom > f.bottom + 1) out.push('за краем: ' + s); });
  return out;
});
const noSideScroll = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

test('дровокол усиленный: размеры на ухе меняются сразу, подписи не налезают', async ({page}) => {
  await openEditor(page, URL);
  const ear = page.locator('#earSvg svg.ear');
  const is = async (a, b, len) => {
    await expect(ear).toHaveAttribute('data-in', a);
    await expect(ear).toHaveAttribute('data-out', b);
    await expect(ear).toHaveAttribute('data-len', len);
    await expect(ear).toContainText('ВНУТРИ ' + a);
    await expect(ear).toContainText('СНАРУЖИ ' + b);
    await expect(page.locator('#earSize')).toHaveText(len + ' × 40');
    expect(await overlaps(page, '#earSvg svg.ear')).toEqual([]);
  };
  await is('13', '23', '120');
  await page.fill('#oPlay', '2');
  await is('12', '22', '120');
  await expect(ear).toContainText('прокладка 1');
  await page.selectOption('#oT', '10');
  await page.fill('#oPlay', '6');
  await is('16', '36', '130');
  await page.selectOption('#oT', '3');
  await page.selectOption('#oK', '3');
  await page.fill('#oPlay', '1');
  await is('4', '10', '120');
  await expect(ear).toContainText('НОЖ 3');
  await expect(page.locator('#nestBox')).toBeEmpty();
});

test('дровокол усиленный: блок «Уши к стене» — внутри, снаружи и паз в итоге и на рисунке, меняются сразу (#305)', async ({page}) => {
  await openEditor(page, URL);
  const b = ob(page, 'ears'), pic = b.locator('#earCut svg'), sum = b.locator('.obs');
  const is = async (a, c, len, slot, edge) => {
    await expect(sum).toHaveText(`3 шт · ${len} × 40 · внутри ${a}, снаружи ${c}`);
    for (const s of ['ВНУТРИ ' + a, 'СНАРУЖИ ' + c, `паз ${slot} × 24,4`]) await expect(pic).toContainText(s);
    await expect(b).toContainText(`между краями пазов ${edge}, а не ${a}.`);
    expect(await overlaps(page, '#earCut svg')).toEqual([]);
    // линии размеров не идут сквозь чужие подписи
    expect(await pic.evaluate(svg => { const G = [...svg.querySelectorAll('.dm')]; return G.flatMap(a => G.filter(q => q !== a).flatMap(q => { const t = q.querySelector('text'), b = t.getBoundingClientRect(); return [...a.querySelectorAll('line')].filter(l => { const m = l.getScreenCTM(), [p, r] = [1, 2].map(i => new DOMPoint(l['x' + i].baseVal.value, l['y' + i].baseVal.value).matrixTransform(m)); return Array.from({length: 41}, (_, n) => n / 40).some(v => { const x = p.x + (r.x - p.x) * v, y = p.y + (r.y - p.y) * v; return x > b.left && x < b.right && y > b.top + 3 && y < b.bottom - 3; }); }).map(() => a.textContent + ' → ' + t.textContent); })); })).toEqual([]);
  };
  await is('13', '23', 120, '5,4', '12,6');
  await expect(b).toContainText('Сменили нож, пластины или ход — нажмите «Рассчитать» и скачайте DXF с ушами заново');
  await expect(b).not.toContainText('серединами');
  await page.selectOption('#oK', '8');
  await is('11', '21', 120, '5,4', '10,6');
  await page.fill('#oPlay', '2.5');
  await is('10,5', '20,5', 120, '5,4', '10,1');
  // края: пластины и нож 3 и 10, ход 1 и 6 — и на телефоне
  for (const width of [1440, 390]) {
    await page.setViewportSize({width, height: 900});
    for (const [t, k, p, a, c, len, slot, edge] of [['3', '3', '1', '4', '10', 120, '3,4', '3,6'], ['3', '10', '3', '13', '19', 120, '3,4', '12,6'], ['10', '3', '1', '4', '24', 120, '10,4', '3,6'], ['10', '10', '6', '16', '36', 130, '10,4', '15,6']]) {
      await page.selectOption('#oT', t);
      await page.selectOption('#oK', k);
      await page.fill('#oPlay', p);
      await is(a, c, len, slot, edge);
    }
    await noSideScroll(page);
  }
});

test('дровокол усиленный: ход ножа в фокусе подсвечивает пластины на ухе, рисунок не пересоздаётся', async ({page}) => {
  await openEditor(page, URL);
  const ear = page.locator('#earSvg svg.ear');
  await expect(ear).not.toHaveClass(/hl/);
  await ear.evaluate(e => { e.dataset.same = '1'; });
  await page.focus('#oPlay');
  await expect(ear).toHaveClass(/hl/);
  await page.fill('#oPlay', '5');
  await expect(ear).toHaveAttribute('data-in', '15');
  await expect(ear).toHaveAttribute('data-same', '1');
  await expect(ear.locator('.slot')).toHaveCount(2);
  await page.locator('#oPlay').blur();
  await expect(ear).not.toHaveClass(/hl/, {timeout: 5000});
});

test('дровокол усиленный: сборки — длина ручки меняет картинку, масштаб один', async ({page}) => {
  await openEditor(page, URL);
  const A = page.locator('#asmA svg'), B = page.locator('#asmB svg'), vb = l => l.getAttribute('viewBox');
  const v60 = await vb(A);
  await expect(A).toContainText('240');
  await expect(B).toContainText('240');
  expect(await vb(B)).toBe(v60);
  await page.locator('#hrows .hLen').selectOption('80');
  await expect(B).toContainText('440');
  await expect(A).toContainText('240');
  expect(await vb(B)).not.toBe(v60);
  expect(await vb(A)).toBe(await vb(B));
  await page.locator('#hrows .hType').selectOption('A');
  await expect(A).toContainText('440');
  for (const s of ['#asmA svg', '#asmB svg']) expect(await overlaps(page, s), s).toEqual([]);
  // удалили длинную ручку — её картинка и масштаб обеих снова по 60 см
  await page.click('#hrows .hDel');
  await expect(A).toContainText('240');
  expect(await vb(A)).toBe(v60);
  expect(await vb(B)).toBe(v60);
  await expect(B.locator('.strutline')).toHaveCount(1);
  await put(page, '#oStruts', '0');
  await expect(B.locator('.strutline')).toHaveCount(0);
  // другая заточка двигает красную линию на обеих картинках
  const y = () => B.locator('.edgel').getAttribute('y1'), y0 = await y();
  await pick(page, 25);
  expect(await y()).not.toBe(y0);
});

test('дровокол усиленный: полоски на сборках и нож с торца — подписи не налезают при любой длине и толщине', async ({page}) => {
  await openEditor(page, URL);
  await put(page, '#oBars', '2');
  for (const type of ['B', 'A']) for (const len of ['60', '70', '80']) {
    await page.locator('#hrows .hType').selectOption(type);
    await page.locator('#hrows .hLen').selectOption(len);
    for (const s of ['#asmA svg', '#asmB svg']) expect(await overlaps(page, s), `${s} ${type} ${len}`).toEqual([]);
  }
  for (const [t, k, e] of [['5', '10', 35], ['3', '3', 25], ['10', '10', 25], ['10', '3', 35], ['3', '10', 60]]) {
    await page.selectOption('#oT', t);
    await page.selectOption('#oK', k);
    await pick(page, e);
    expect(await overlaps(page, '#barBox svg'), `${t} / ${k} / ${e}`).toEqual([]);
    for (const s of ['#bar3dBox svg.bar3d', '#bar3dBox svg.barcut']) expect(await overlaps(page, s), `${s} ${t} / ${k} / ${e}`).toEqual([]);
  }
  // столбиком: ухо, рисунки в 3/4, пояснение, нож с торца — на любой ширине
  for (const width of [1777, 1440, 1024, 768, 390]) {
    await page.setViewportSize({width, height: 900});
    await page.evaluate(() => scrollTo(0, 0));   // форма высокая: выбор поля прокрутил страницу
    let end = 0;
    for (const s of ['#earFig', '#bar3dFig', '#pics > .note', '#barFig']) {
      const r = await page.locator(s).boundingBox();
      expect(r.y, `${s} ${width}`).toBeGreaterThan(end);
      end = r.y + r.height - 1;
    }
  }
  await noSideScroll(page);
});

test('дровокол усиленный: у блока одна подсказка — тексты всех его полей; в блоке она не закрывается', async ({page}) => {
  await openEditor(page, URL);
  const tip = page.locator('#tip');
  await expect(page.locator('#panel .qm')).toHaveCount(5);
  for (const [k, n, words] of [['sheet', 6, ['Лист для пластин', 'Свой лист для ножа', 'От края листа']], ['plates', 8, ['Толщина пластин', 'Пластин правых', 'Лого, где', 'Ширина распорки']],
    ['knife', 4, ['Толщина ножа', 'Ручки', 'Заточка ножа', 'Ход ножа']], ['bars', 1, ['болгаркой']], ['ears', 1, ['шипами']]]) {
    await ob(page, k).locator('.qm').click();
    await expect(tip, k).toBeVisible();
    await expect(tip.locator('.tiptext'), k).toHaveCount(n);
    for (const w of words) await expect(tip, k).toContainText(w);
    await expect(tip.locator('.tipfig:empty'), k).toHaveCount(0);
    const b = await tip.boundingBox(), v = page.viewportSize();
    expect(b.y).toBeGreaterThanOrEqual(0);
    expect(b.y + b.height).toBeLessThanOrEqual(v.height);
    await page.keyboard.press('Escape');
    await expect(tip).toBeHidden();
  }
  // поле своего блока — подсказка открыта и перерисовывается; чужого — закрывается
  await ob(page, 'knife').locator('.qm').click();
  await page.click('#oPlay');
  await page.fill('#oPlay', '5');
  await expect(tip.locator('svg.ear')).toHaveAttribute('data-in', '15');
  await page.click('#oGap');
  await expect(tip).toBeHidden();
  // «?» блок не раскрывает и не сворачивает
  const open = () => ob(page, 'ears').locator('details').evaluate(d => d.open);
  await ob(page, 'ears').locator('.qm').click();
  expect(await open()).toBe(true);
});

/* ---------- заказ блоками (#303) ---------- */
const BLOCKS = {
  sheet: ['oSheet', 'oKSheet', 'oGap', 'oMargin'],
  plates: ['oT', 'oPlatesL', 'oPlatesR', 'oLogo', 'oSide', 'oStruts', 'oStrutL', 'oStrutW'],
  knife: ['oK', 'hrows', 'hAdd', 'edgePicks', 'oPlay'],
  bars: ['oBars'],
  ears: ['oEars'],
};

test('дровокол усиленный: при открытии пять свёрнутых блоков на одном экране, до любого поля одно нажатие', async ({page}) => {
  const r = await openClosed(page, URL);
  expect(await page.locator('#panel .ob').evaluateAll(L => L.map(e => e.dataset.block))).toEqual(Object.keys(BLOCKS));
  const p = await page.locator('#panel').boundingBox();
  expect(p.height).toBeLessThan(700);
  expect(p.y + p.height).toBeLessThanOrEqual(900);
  for (const [k, t] of [['sheet', '1250 × 2500 · между 5, от края 10 мм'], ['plates', '1 левая + 1 правая · 5 мм · лого на всех · распорка 1 шт, 405 × 13'], ['knife', '1 шт · 10 мм · B1, 60 см · заточка 35° · ход 3'], ['bars', '0 шт · нож обычный, 10 мм'], ['ears', '3 шт · 120 × 40 · внутри 13, снаружи 23']]) {
    await expect(ob(page, k).locator('.obs'), k).toHaveText(t);
    await expect(ob(page, k).locator('.obpic svg'), k).toHaveCount(1);
    await expect(ob(page, k).locator('.obw'), k).toBeHidden();
  }
  for (const [k, ids] of Object.entries(BLOCKS)) {
    for (const id of ids) await expect(page.locator('#' + id), id).toBeHidden();
    await ob(page, k).locator('summary').click();
    for (const id of ids) await expect(page.locator('#' + id), id).toBeVisible();
  }
  expect(r.errors).toEqual([]);
});

test('дровокол усиленный: блоки открываются и закрываются с клавиатуры', async ({page}) => {
  await openClosed(page, URL);
  await page.locator('#thumbs button').last().focus();
  for (const k of Object.keys(BLOCKS)) {
    await page.keyboard.press('Tab');
    await expect(ob(page, k).locator('.qm'), k).toBeFocused();
    await expect(page.locator('#tip')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(page.locator('#tip')).toBeHidden();
    await expect(ob(page, k).locator('summary'), k).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#' + BLOCKS[k][0]), k).toBeVisible();
    await page.keyboard.press('Space');
    await expect(page.locator('#' + BLOCKS[k][0]), k).toBeHidden();
  }
});

test('дровокол усиленный: выбор лого меняет рисунки пластин и строку-итог', async ({page}) => {
  await openEditor(page, URL);
  const sum = ob(page, 'plates').locator('.obs'), cuts = s => page.locator(`#plate${s} svg polygon.hole`).count();
  const all = await cuts('L');
  await page.selectOption('#oLogo', 'icon');
  await expect(sum).toContainText('значок на всех');
  const icon = await cuts('L');
  expect(icon).toBeGreaterThan(0);
  expect(icon).toBeLessThan(all);
  await page.selectOption('#oSide', 'R');
  await expect(sum).toContainText('значок на правых');
  expect([await cuts('L'), await cuts('R')]).toEqual([0, icon]);
  await page.selectOption('#oLogo', 'none');
  await expect(sum).toContainText('без лого');
  expect(await cuts('R')).toBe(0);
  // распорка — своим рисунком: сбоку и между пластинами
  await expect(page.locator('#strutPics svg')).toHaveCount(2);
  await put(page, '#oStrutL', '200');
  await expect(page.locator('#strutPics')).toContainText('200 мм');
  await expect(sum).toContainText('распорка 1 шт, 200 × 13');
});

test('дровокол усиленный: предупреждение раскрывает свой закрытый блок и видно в строке-итоге', async ({page}) => {
  await openClosed(page, URL);
  const open = () => page.locator('#panel .ob:has(details[open])').evaluateAll(L => L.map(e => e.dataset.block));
  const head = k => ob(page, k).locator('summary').click(), warn = k => ob(page, k).locator('.obw');
  // своя ширина распорки, блок свёрнут; ход ножа другой — распорка уже не по щели
  await head('plates');
  await put(page, '#oStrutW', '13');
  await head('plates');
  await head('knife');
  expect(await open()).toEqual(['knife']);
  // блок выше раскрылся — поле, в котором работают, на экране не сдвинулось
  await page.focus('#oPlay');
  const y = async () => (await page.locator('#oPlay').boundingBox()).y, y0 = await y();
  await put(page, '#oPlay', '4');
  expect(await open()).toEqual(['plates', 'knife']);
  await page.waitForTimeout(100);
  expect(Math.abs(await y() - y0)).toBeLessThan(2);
  await expect(page.locator('#strutWarn')).toBeVisible();
  await expect(warn('plates')).toContainText('распорка 13, а щель 14');
  // свернули сами — не раскрывается, но в строке видно
  await head('plates');
  await put(page, '#oPlay', '5');
  expect(await open()).toEqual(['knife']);
  await expect(warn('plates')).toContainText('распорка 13, а щель 15');
  await put(page, '#oPlay', '3');
  await expect(warn('plates')).toBeHidden();
  await put(page, '#oPlay', '4');
  expect(await open()).toEqual(['plates', 'knife']);
});

test('дровокол усиленный: подписи узких деталей на листе — вдоль детали (что они внутри своей детали, сверяет smoke); «Пластины» и «Нож» в рамках', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await put(page, '#oStruts', '4');
  await put(page, '#oBars', '4');
  await put(page, '#hrows .hN', '2');
  await calc(page);
  for (const [id, n] of [['plates', 8], ['knife', 2]]) {
    await expect(grp(page, id).locator('svg .lab.along'), id).toHaveCount(n);
    expect(await grp(page, id).evaluate(e => parseFloat(getComputedStyle(e).borderTopWidth)), id).toBeGreaterThan(0);
  }
  // подписи — только на картинке
  expect((await dxf(page, '#bDxfP')).txt).not.toMatch(/TEXT|Бк/);
});

test('дровокол усиленный: «Чертежи» — в две колонки на широком экране, на 1024 в своих пикселях', async ({page}) => {
  await openEditor(page, URL);
  await page.click('#t-draw');
  const at = s => page.locator('.dfig', {has: page.locator(s)}).boundingBox();
  for (const [l, q] of [['#dFront', '#dTop'], ['#dPlate', '#dLogo']]) {
    const a = await at(l), b = await at(q);
    expect(b.x).toBeGreaterThan(a.x + a.width);
    expect(Math.abs(b.y - a.y)).toBeLessThan(2);
  }
  expect(await page.locator('.drows .frame').evaluateAll(L => L.filter(e => e.offsetParent && e.scrollWidth > e.clientWidth).map(e => e.id))).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThan(5000);
  await noSideScroll(page);
  await page.setViewportSize({width: 1024, height: 900});
  expect((await page.locator('#dFront svg').boundingBox()).width).toBeGreaterThan(660);
  await noSideScroll(page);
});

test('дровокол усиленный: 390 px — длинная подсказка блока не закрывает свой «?», второе нажатие её закрывает', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await openClosed(page, URL);
  for (const k of Object.keys(BLOCKS)) {
    const q = ob(page, k).locator('.qm');
    await q.click();
    await expect(page.locator('#tip'), k).toBeVisible();
    const t = await page.locator('#tip').boundingBox(), b = await q.boundingBox();
    expect(t.y >= b.y + b.height || t.y + t.height <= b.y, k).toBe(true);
    expect(t.height, k).toBeGreaterThan(200);
    await q.click();
    await expect(page.locator('#tip'), k).toBeHidden();
  }
  // заголовок ушёл с экрана или открыли другую вкладку — подсказки нет
  await ob(page, 'plates').locator('.qm').click();
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.locator('#tip')).toBeHidden();
  await ob(page, 'plates').locator('.qm').click();
  await page.evaluate(() => showTab('buy'));
  await expect(page.locator('#tip')).toBeHidden();
});

test('дровокол усиленный: 390 px — на всех шести вкладках без прокрутки вбок, расчёт сделан', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.setViewportSize({width: 390, height: 844});
  await put(page, '#oBars', '2');
  await page.selectOption('#oKSheet', 'own');
  await calc(page);
  for (const t of ['nest', 'order', 'draw', 'sharp', 'joint', 'buy']) {
    await page.click('#t-' + t);
    if (t === 'joint') await expect(page.locator('#jBox canvas')).toBeVisible({timeout: 30000});
    await noSideScroll(page);
  }
  expect(r.errors).toEqual([]);
});

test('дровокол усиленный: чертежи по заказу — щель, линия заточки, без распорки', async ({page}) => {
  await openEditor(page, URL);
  await page.click('#t-draw');
  await expect(page.locator('#dGap')).toHaveText('щель 13 = нож 10 + ход 3');
  await expect(page.locator('#dHandleCap')).toContainText('16 мм от кромки');
  await expect(page.locator('#dStrutFig')).toBeVisible();
  await page.click('#t-order');
  await page.selectOption('#oK', '8');
  await put(page, '#oStruts', '0');
  await page.click('#t-draw');
  await expect(page.locator('#dGap')).toHaveText('щель 11 = нож 8 + ход 3');
  await expect(page.locator('#dHandle')).toContainText('13');
  await expect(page.locator('#dHandleCap')).toContainText('13 мм от кромки');
  await expect(page.locator('#dStrutFig')).toBeHidden();
  for (const id of ['#dFront', '#dTop']) await expect(page.locator(id)).not.toContainText('распорка');
});

test('дровокол усиленный: «Заточка» — заточка из заказа меняет только «Ваш нож»; 390 px столбцом', async ({page}) => {
  await openEditor(page, URL);
  const angles = () => page.locator('#sharpBox figure').evaluateAll(L => L.map(f => f.dataset.angle).join());
  await page.click('#t-sharp');
  await expect(page.locator('#sharpBox figure')).toHaveCount(5);
  await expect(page.locator('#sharpBox figure').first()).toContainText('Ваш нож');
  // 10 мм, кромка 16 — это и есть «Ваш нож», второй раз не показывается
  expect(await angles()).toBe('35,39,71,39,29');
  await expect(page.locator('#sharpBox figure').first()).toContainText('выбрано');
  await page.click('#t-order');
  await pick(page, 25);
  await page.click('#t-sharp');
  expect(await angles()).toBe('25,39,71,39,35,29');
  // нож с боковинами — и при 0 полосок в заказе, со своей линией
  await expect(page.locator('#sharpEnd svg')).toContainText('22,5');
  await expect(page.locator('#sharp3d svg')).toHaveCount(2);
  await page.setViewportSize({width: 390, height: 844});
  const xs = await page.locator('#sharpBox figure').evaluateAll(L => L.map(f => Math.round(f.getBoundingClientRect().left)));
  expect(new Set(xs).size).toBe(1);
  await noSideScroll(page);
});

test('дровокол усиленный: 390 px — «Заказ», «Чертежи» и подсказка боковин без прокрутки вбок', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await openEditor(page, URL);
  await noSideScroll(page);
  expect(await overlaps(page, '#earSvg svg.ear')).toEqual([]);
  await ob(page, 'bars').locator('.qm').click();
  await expect(page.locator('#tip')).toContainText('4. Наточить');
  const b = await page.locator('#tip').boundingBox();
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(390);
  await noSideScroll(page);
  await page.keyboard.press('Escape');
  await page.click('#t-draw');
  await noSideScroll(page);
});

/* ---------- «Варианты сборки»: с распоркой и без (#300) ---------- */
// пути всех запросов страницы к библиотеке 3D и рисункам
const jointReqs = page => { const L = []; page.on('request', q => { const p = new (require('url').URL)(q.url()).pathname; if (/vendor\/three|img\/joint/.test(p)) L.push(p); }); return L; };
const PICS = {R: 10, N: 8};
const names = v => Array.from({length: PICS[v]}, (_, i) => `img/joint/${v}${i}.png`);
const shots = page => page.locator('#jPics img').evaluateAll(L => L.map(e => e.getAttribute('src').replace(/\?.*/, '')));
const canvas = page => page.locator('#jBox canvas').evaluate(c => c.toDataURL());
// сколько точек на картинке или холсте: зелёных (распорка) и не белых (рисунок не пустой)
const dots = loc => loc.evaluate(async e => {
  if (e.decode) await e.decode();
  const c = document.createElement('canvas');
  c.width = e.naturalWidth || e.width;
  c.height = e.naturalHeight || e.height;
  const g = c.getContext('2d');
  g.drawImage(e, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let green = 0, drawn = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 1] > 60 && d[i + 1] > 1.3 * d[i] && d[i + 1] > 1.2 * d[i + 2]) green++;
    if (Math.min(d[i], d[i + 1], d[i + 2]) < 240) drawn++;
  }
  return {green, drawn};
});
// поставить ползунок по шагам
const go = (page, v) => page.locator('#jLine').evaluate((e, q) => { e.value = q; e.dispatchEvent(new Event('input')); }, v);
const noStrut = async (loc, name) => {
  const {green, drawn} = await dots(loc);
  expect(green, name).toBe(0);
  expect(drawn, name + ' не пустой').toBeGreaterThan(5000);
};

test('дровокол усиленный: «Варианты сборки» — грузятся при открытии, «С распоркой» первый, выбор держится', async ({page}) => {
  test.slow();
  const reqs = jointReqs(page);
  const r = await openEditor(page, URL);
  for (const tab of ['#t-nest', '#t-draw', '#t-sharp', '#t-buy', '#t-order']) await page.click(tab);
  expect(reqs).toEqual([]);
  await page.click('#t-joint');
  await expect(page.locator('#jBox canvas')).toBeVisible();
  await expect(page.locator('#jVar')).toHaveValue('R');
  await expect(page.locator('#jVar option')).toHaveText(['С распоркой', 'Без распорки', 'Нож с боковинами']);
  expect(await shots(page)).toEqual(names('R'));
  await expect.poll(() => page.locator('#jPics img').evaluateAll(L => L.filter(e => e.naturalWidth === 1200).length)).toBe(10);
  expect(reqs.filter(p => p.includes('vendor/three')).length).toBe(2);
  await page.selectOption('#jVar', 'N');
  expect(await shots(page)).toEqual(names('N'));
  // повторное открытие ничего не грузит заново и выбор не сбрасывает
  await page.click('#t-order');
  await page.click('#t-joint');
  await expect(page.locator('#jVar')).toHaveValue('N');
  expect(reqs.filter(p => p.includes('vendor/three')).length).toBe(2);
  expect(r.errors).toEqual([]);
  expect(r.failed).toEqual([]);
});

test('дровокол усиленный: «Без распорки» — её нет ни в 3D, ни на рисунках', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await page.click('#t-joint');
  const box = page.locator('#jBox canvas'), pic = i => page.locator('#jPics img').nth(i);
  await expect(box).toBeVisible();
  for (const v of [0, 4.5, 9]) {
    await go(page, v);
    expect((await dots(box)).green, 'R, 3D, ползунок ' + v).toBeGreaterThan(200);
  }
  for (const i of [0, 1, 2, 3, 4, 7, 8]) expect((await dots(pic(i))).green, 'R' + i).toBeGreaterThan(200);
  await page.selectOption('#jVar', 'N');
  for (const k of ['0', '1']) {
    await page.locator('#jEx').fill(k);
    await noStrut(box, 'N, 3D, ползунок ' + k);
  }
  for (let i = 0; i < 8; i++) await noStrut(pic(i), 'N' + i);
});

test('дровокол усиленный: рисунки «варим вторую пластину» — её швы видны спереди и сзади, пластина их не закрывает', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await page.click('#t-joint');
  await expect(page.locator('#jBox canvas')).toBeVisible();
  // в ракурсе рисунка — только швы второй пластины с этой стороны; швов нет — оранжевого нет
  const orange = await page.evaluate(() => {
    const s = jointScene(), c = document.createElement('canvas'), g = c.getContext('2d');
    s.rd.setSize(1200, 900);
    c.width = 1200;
    c.height = 900;
    return [[/к распорке спереди/, true], [/к распорке сзади/, false]].map(([name, front]) => {
      const view = JOINTS[0].shots.find(x => name.test(x.title)).view;
      s.cam.position.set(...view[0]);
      s.cam.lookAt(...view[1]);
      return [{seams: [], ears: []}, {seams: JWELDS.R.seams.filter(q => q[0] === 1 && q[1] === front), ears: []}].map(welds => {
        s.draw('R', {welds});
        g.drawImage(s.rd.domElement, 0, 0);
        const d = g.getImageData(0, 0, 1200, 900).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i] > 1.5 * d[i + 1] && d[i + 1] > 1.5 * d[i + 2]) n++;
        return n;
      });
    });
  });
  for (const [none, some] of orange) {
    expect(none).toBe(0);
    expect(some).toBeGreaterThan(1000);
  }
});

test('дровокол усиленный: «Без распорки» — «Собрано – Разобрано», «Нож», «Швы»; свой ракурс при смене варианта не сбрасывается', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.click('#t-joint');
  await expect(page.locator('#jBox canvas')).toBeVisible();
  for (const id of ['#jEx', '#jKnife', '#jWeld']) await expect(page.locator(id), id).toBeHidden();
  await page.selectOption('#jVar', 'N');
  for (const id of ['#jLine', '#jRun', '#jView', '#jStep']) await expect(page.locator(id), id).toBeHidden();
  const start = await settled(page);
  await page.locator('#jWeld').check();
  expect(await canvas(page)).not.toBe(start);
  await page.locator('#jWeld').uncheck();
  expect(await canvas(page)).toBe(start);
  await page.locator('#jKnife').uncheck();
  expect(await canvas(page)).not.toBe(start);
  await page.locator('#jKnife').check();
  await page.locator('#jEx').fill('1');
  await expect(page.locator('#jKnife')).toBeDisabled();
  await expect(page.locator('#jWeld')).toBeDisabled();
  expect(await canvas(page)).not.toBe(start);
  await page.locator('#jEx').fill('0');
  await expect(page.locator('#jKnife')).toBeEnabled();
  expect(await canvas(page)).toBe(start);
  // повернуть мышью, сменить вариант и вернуться — картинка та же, что после поворота
  await turn(page);
  const turned = await canvas(page);
  expect(turned).not.toBe(start);
  await page.selectOption('#jVar', 'R');
  expect(await settled(page)).not.toBe(turned);
  await page.selectOption('#jVar', 'N');
  expect(await settled(page)).toBe(turned);
  expect(r.errors).toEqual([]);
});

/* ---------- ползунок по шагам: «С распоркой» и «Нож с боковинами» (#304) ---------- */
// холст после смены размера: два кадра подряд одинаковые
async function settled(page) {
  let was = '';
  await expect.poll(async () => { const now = await canvas(page), same = now === was; was = now; return same; }, {intervals: [150]}).toBe(true);
  return was;
}
async function turn(page) {
  const b = await page.locator('#jBox canvas').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 160, b.y + b.height / 2 + 30, {steps: 5});
  await page.mouse.up();
}
const lineV = page => page.locator('#jLine').evaluate(e => +e.value);
const nowPic = page => page.locator('#jPics button').evaluateAll(L => L.map((b, i) => b.getAttribute('aria-current') ? i + 1 : 0).filter(Boolean));

for (const [id, name, marks, mid] of [['R', 'С распоркой', 10, 1.6], ['K', 'Нож с боковинами', 7, 1.4]]) {
  test(`дровокол усиленный: «${name}» — ползунок: отметки, назад та же картинка, кнопки, подпись и рисунок шага`, async ({page}) => {
    test.slow();
    const r = await openEditor(page, URL);
    await page.click('#t-joint');
    await expect(page.locator('#jBox canvas')).toBeVisible();
    await page.selectOption('#jVar', id);
    await expect(page.locator('#jTicks button')).toHaveCount(marks);
    await expect(page.locator('#jPics button')).toHaveCount(marks);
    const step = page.locator('#jStep'), titles = await page.locator('#jPics button > span').allTextContents();
    const seen = [await settled(page)];
    // «→» по отметкам: каждый раз другая картинка, подпись та же, что под рисунком, и этот рисунок выделен
    for (let i = 1; i < marks; i++) {
      await page.click('#jFwd');
      expect(await lineV(page)).toBe(i);
      await expect(step).toHaveText(titles[i]);
      expect(await nowPic(page)).toEqual([i + 1]);
      seen.push(await canvas(page));
    }
    expect(new Set(seen).size).toBe(marks);
    await page.click('#jFwd');
    expect(await lineV(page)).toBe(marks - 1);
    // назад — те же положения
    for (let i = marks - 2; i >= 0; i--) {
      await page.click('#jBack');
      expect(await canvas(page), 'назад, отметка ' + (i + 1)).toBe(seen[i]);
    }
    // между отметками — то, что делают на следующем шаге
    await go(page, mid);
    await expect(step).toHaveText(titles[2]);
    const half = await canvas(page);
    expect(seen).not.toContain(half);
    await go(page, mid + .2);
    expect(await canvas(page)).not.toBe(half);
    await go(page, mid);
    expect(await canvas(page)).toBe(half);
    // цифра под ползунком и клавиши
    await page.locator('#jTicks button').nth(3).click();
    expect(await lineV(page)).toBe(3);
    await page.locator('#jLine').focus();
    await page.keyboard.press('ArrowRight');
    expect(await lineV(page)).toBe(3.1);
    await page.keyboard.press('PageUp');
    expect(await lineV(page)).toBe(4);
    await page.keyboard.press('PageDown');
    expect(await lineV(page)).toBe(3);
    await expect(page.locator('#jLine')).toHaveAttribute('aria-valuetext', titles[3]);
    // повернули мышью — камера больше не ездит, «Вернуть вид» возвращает
    await expect(page.locator('#jView')).toBeDisabled();
    await turn(page);
    await expect(page.locator('#jView')).toBeEnabled();
    expect(await canvas(page)).not.toBe(seen[3]);
    await page.click('#jFwd');
    expect(await canvas(page)).not.toBe(seen[4]);
    await page.click('#jView');
    expect(await canvas(page)).toBe(seen[4]);
    await expect(page.locator('#jView')).toBeDisabled();
    expect(r.errors).toEqual([]);
  });
}

test('дровокол усиленный: «▶» — едет, пауза, стоит после ухода с вкладки и смены варианта; у каждого варианта своё место', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL), run = page.locator('#jRun');
  await page.click('#t-joint');
  await expect(page.locator('#jBox canvas')).toBeVisible();
  const stands = async name => { await expect(run, name).toHaveAttribute('aria-label', 'Проиграть'); const v = await lineV(page); await page.waitForTimeout(400); expect(await lineV(page), name).toBe(v); return v; };
  await run.click();
  await expect(run).toHaveAttribute('aria-label', 'Пауза');
  await expect.poll(() => lineV(page), {timeout: 20000}).toBeGreaterThan(.1);
  await run.click();
  await stands('пауза');
  await run.click();
  await page.click('#t-order');
  await page.click('#t-joint');
  const v = await stands('ушли с вкладки');
  await run.click();
  await page.selectOption('#jVar', 'K');
  expect(await stands('сменили вариант')).toBe(0);
  await go(page, 2);
  await page.selectOption('#jVar', 'R');
  expect(await lineV(page)).toBeGreaterThanOrEqual(v);
  await page.selectOption('#jVar', 'K');
  expect(await lineV(page)).toBe(2);
  // доиграли до конца — стоит; ещё раз — сначала
  await go(page, 5.97);
  await run.click();
  await expect.poll(() => lineV(page), {timeout: 20000}).toBe(6);
  await stands('конец');
  await run.click();
  await expect.poll(() => lineV(page)).toBeLessThan(3);
  await run.click();
  // анимация в системе выключена — по отметкам
  await page.emulateMedia({reducedMotion: 'reduce'});
  await go(page, .5);
  await run.click();
  await expect.poll(() => lineV(page)).not.toBe(.5);
  expect(await lineV(page)).toBe(1);
  await run.click();
  await stands('пауза без анимации');
  expect(r.errors).toEqual([]);
});

test('дровокол усиленный: «Нож с боковинами» — 3D по заказу: толщина готового ножа та, что в подписи; ручка и заточка меняют картинку', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.click('#t-joint');
  await expect(page.locator('#jBox canvas')).toBeVisible();
  await page.selectOption('#jVar', 'K');
  await go(page, 6);
  let was = await settled(page);
  for (const [t, k, e, type] of [['5', '5', 35, 'B'], ['3', '3', 25, 'B'], ['10', '10', 25, 'A']]) {
    await page.click('#t-order');
    await page.selectOption('#oT', t);
    await page.selectOption('#oK', k);
    await pick(page, e);
    await page.locator('#hrows .hType').selectOption(type);
    await page.click('#t-joint');
    const name = [t, k, e, type].join(' / '), now = await settled(page);
    expect(await lineV(page), name).toBe(6);
    expect(now, name).not.toBe(was);
    was = now;
    // лучом с двух сторон по полоске: сколько металла между ними в готовой сцене
    const wide = await page.evaluate(() => {
      const K = jointStage(), s = barSizes(ORDER);
      let scene;
      K.rd.render = q => { scene = q; };
      barScene(K, ORDER).draw(barPlay(ORDER, 6));
      scene.updateMatrixWorld(true);
      const hit = z => {
        const ray = new THREE.Raycaster(new THREE.Vector3(-170, s.u1 - .5 - HANDLE.W / 2, z), new THREE.Vector3(0, 0, -Math.sign(z)));
        ray.camera = K.cam;   // без неё луч спотыкается об искру электрода
        return ray.intersectObject(scene, true).filter(h => h.object.isMesh)[0].point.z;
      };
      return hit(300) - hit(-300);
    });
    expect(wide, name).toBeCloseTo(+k + 2 * +t, 3);
    await expect(page.locator('#jStep'), name).toContainText(`нож ${+k + 2 * +t} мм`);
  }
  expect(r.errors).toEqual([]);
});

test('дровокол усиленный: ползунок на 390 px — ведётся, всё управление на экране, прокрутки вбок нет', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.setViewportSize({width: 390, height: 844});
  await page.click('#t-joint');
  await expect(page.locator('#jBox canvas')).toBeVisible();
  for (const [id, n] of [['R', 9], ['K', 6]]) {
    await page.selectOption('#jVar', id);
    await noSideScroll(page);
    await page.locator('#jLive').scrollIntoViewIfNeeded();
    const live = await page.locator('#jLive').boundingBox();
    expect(live.height).toBeLessThan(844);
    await page.evaluate(() => document.getElementById('jLive').scrollIntoView());
    const b = await page.locator('#jLine').boundingBox();
    await page.mouse.move(b.x + 13, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, {steps: 6});
    await page.mouse.up();
    expect(Math.abs(await lineV(page) - n / 2), id).toBeLessThan(.2);
    // цифры отметок не налезают
    const T = await page.locator('#jTicks button').evaluateAll(L => L.map(q => q.getBoundingClientRect()).map(q => [q.left, q.right]));
    for (let i = 1; i < T.length; i++) expect(T[i][0], `${id}, отметка ${i + 1}`).toBeGreaterThanOrEqual(T[i - 1][1] - 1);
  }
  expect(r.errors).toEqual([]);
});

test('дровокол усиленный: «Варианты сборки» — рисунок крупно, листается, закрывается; заказ и расчёт не меняются', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await calc(page);
  const state = () => page.evaluate(() => [JSON.stringify(ORDER), $('nestBox').innerHTML, $('buyBox').innerHTML]);
  const before = await state();
  await page.click('#t-joint');
  const big = page.locator('#jBig'), title = page.locator('#jTitle');
  await page.locator('#jPics button').nth(9).click();
  await expect(title).toContainText('10 из 10');
  await page.keyboard.press('ArrowRight');
  await expect(title).toContainText('1 из 10');
  await page.keyboard.press('Escape');
  await expect(big).toBeHidden();
  await page.selectOption('#jVar', 'N');
  const last = page.locator('#jPics button').nth(7);
  await last.click();
  await expect(title).toContainText('8 из 8');
  await page.click('#jPrev');
  await expect(title).toContainText('7 из 8');
  await expect(page.locator('#jImg')).toHaveAttribute('src', /img\/joint\/N6\.png/);
  await page.click('#jNext');
  await expect(title).toContainText('8 из 8');
  await page.click('#jClose');
  await expect(big).toBeHidden();
  await last.click();
  await page.locator('#jImg').click();   // по самому рисунку — не закрывает
  await expect(big).toBeVisible();
  await page.mouse.click(5, 5);          // мимо окна
  await expect(big).toBeHidden();
  expect(await state()).toEqual(before);
  for (const id of ['#bDxfP', '#bDxfK']) await expect(page.locator(id), id).toBeEnabled();
  expect(r.errors).toEqual([]);
});

test('дровокол усиленный: «Варианты сборки» без three.js — сообщение вместо 3D, рисунки работают; 390 px', async ({page}) => {
  await page.route('**/vendor/three/**', q => q.abort());
  const r = await openEditor(page, URL);
  await page.setViewportSize({width: 390, height: 844});
  await page.click('#t-joint');
  await expect(page.locator('#jBox')).toContainText('3D в этом браузере не запустилось, смотрите рисунки');
  for (const id of ['#jLine', '#jRun', '#jBack', '#jFwd', '#jView', '#jEx']) await expect(page.locator(id), id).toBeDisabled();
  await page.selectOption('#jVar', 'K');
  await expect(steps(page)).toHaveCount(7);
  for (const q of [page.locator('#jRun'), page.locator('#jTicks button').nth(3)]) await expect(q).toBeDisabled();
  await noSideScroll(page);
  for (const v of ['N', 'R']) {
    await page.selectOption('#jVar', v);
    expect(await shots(page)).toEqual(names(v));
    await noSideScroll(page);
  }
  await page.locator('#jPics button').first().click();
  await expect(page.locator('#jTitle')).toContainText('1 из 10');
  await page.keyboard.press('Escape');
  // 3D сверху, рисунки под ним
  const box = await page.locator('#jBox').boundingBox(), pics = await page.locator('#jPics').boundingBox();
  expect(pics.y).toBeGreaterThan(box.y + box.height - 1);
  await page.click('#t-buy');
  await expect(page.locator('#buyBox')).toContainText('Болт M12');
  expect(r.errors.filter(e => !/Failed to load resource/.test(e))).toEqual([]);
});

/* ---------- «Нож с боковинами» по шагам (#302) ---------- */
const steps = page => page.locator('#jPics svg.barstep');

test('дровокол усиленный: «Нож с боковинами» — 3D и семь рисунков; «Без распорки» после него как была', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.click('#t-joint');
  await expect(page.locator('#jBox canvas')).toBeVisible();
  await page.selectOption('#jVar', 'N');
  await page.locator('#jEx').fill('0.5');
  const before = await settled(page);
  await page.selectOption('#jVar', 'K');
  await expect(page.locator('#jBox canvas')).toBeVisible();
  await expect(page.locator('#jEx')).toBeHidden();
  await expect(steps(page)).toHaveCount(7);
  await expect(page.locator('#jPics img')).toHaveCount(0);
  await expect(page.locator('#jPics button').first()).toContainText('Вырезано: нож и две полоски 260 × 12');
  await expect(page.locator('#jPics button').last()).toContainText('Готово: нож 20 мм');
  await page.selectOption('#jVar', 'N');
  await expect(page.locator('#jEx')).toHaveValue('0.5');
  expect(await shots(page)).toEqual(names('N'));
  expect(await settled(page)).toBe(before);
  expect(r.errors).toEqual([]);
});

test('дровокол усиленный: «Нож с боковинами» — рисунок крупно, листается, закрывается; заказ не меняется', async ({page}) => {
  const r = await openEditor(page, URL);
  const order = () => page.evaluate(() => JSON.stringify(ORDER)), before = await order();
  await page.click('#t-joint');
  await page.selectOption('#jVar', 'K');
  const big = page.locator('#jBig'), title = page.locator('#jTitle'), pic = page.locator('#jBig svg.barstep');
  await page.locator('#jPics button').nth(6).click();
  await expect(title).toContainText('7 из 7. Наточить лезвие');
  await expect(pic).toBeVisible();
  await expect(page.locator('#jImg')).toBeHidden();
  await page.keyboard.press('ArrowRight');
  await expect(title).toContainText('1 из 7. Вырезано');
  await expect(pic).toHaveAttribute('aria-label', /^Шаг 1/);
  await page.click('#jPrev');
  await expect(title).toContainText('7 из 7');
  await page.click('#jNext');
  await expect(title).toContainText('1 из 7');
  // целиком на экране
  const b = await big.boundingBox();
  expect(b.y).toBeGreaterThanOrEqual(0);
  expect(b.y + b.height).toBeLessThanOrEqual(900);
  await page.click('#jClose');
  await expect(big).toBeHidden();
  await page.locator('#jPics button').first().click();
  await page.keyboard.press('Escape');
  await expect(big).toBeHidden();
  // у вариантов с картинками крупно — снова картинка
  await page.selectOption('#jVar', 'N');
  await page.locator('#jPics button').first().click();
  await expect(page.locator('#jImg')).toBeVisible();
  await expect(pic).toHaveCount(0);
  expect(await order()).toBe(before);
  expect(r.errors).toEqual([]);
});

test('дровокол усиленный: «Нож с боковинами» — рисунки по заказу, подписи не налезают; 390 px', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.click('#t-joint');
  await page.selectOption('#jVar', 'K');
  for (const [t, k, e, type, len] of [['5', '10', 35, 'B', '60'], ['3', '3', 25, 'A', '80'], ['10', '10', 25, 'A', '60'], ['10', '3', 35, 'B', '80'], ['3', '10', 60, 'B', '70']]) {
    const old = await steps(page).evaluateAll(L => L.map(s => s.outerHTML));
    await page.click('#t-order');
    await page.selectOption('#oT', t);
    await page.selectOption('#oK', k);
    await pick(page, e);
    await page.locator('#hrows .hType').selectOption(type);
    await page.locator('#hrows .hLen').selectOption(len);
    await page.click('#t-joint');
    const name = [t, k, e, type, len].join(' / ');
    await expect(page.locator('#jVar'), name).toHaveValue('K');
    await expect(page.locator('#jPics button').last(), name).toContainText(`нож ${+k + 2 * +t} мм`);
    if (name !== '5 / 10 / 35 / B / 60') expect((await steps(page).evaluateAll(L => L.map(s => s.outerHTML))).filter((h, i) => h === old[i]), name).toEqual([]);
    for (let i = 0; i < 7; i++) expect(await overlaps(page, `#jPics button:nth-child(${i + 1}) svg`), `${name}, шаг ${i + 1}`).toEqual([]);
  }
  await page.setViewportSize({width: 390, height: 844});
  await noSideScroll(page);
  // на телефоне — по одному в ряд, во всю ширину
  const [a, b] = await Promise.all([0, 1].map(i => page.locator('#jPics button').nth(i).boundingBox()));
  expect(a.width).toBeGreaterThan(330);
  expect(b.y).toBeGreaterThan(a.y + a.height - 1);
  for (let i = 0; i < 7; i++) expect(await overlaps(page, `#jPics button:nth-child(${i + 1}) svg`), `390, шаг ${i + 1}`).toEqual([]);
  await page.locator('#jPics button').first().click();
  await expect(page.locator('#jBig svg.barstep')).toBeVisible();
  await noSideScroll(page);
  expect(r.errors).toEqual([]);
});
