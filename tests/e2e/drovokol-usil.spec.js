// Дровокол усиленный (drovokol-usil-v5r8n/): две толщины, два листа, два DXF, боковины (#298). Только desktop: телефон 390 — глазами (скриншоты)
const {test, expect} = require('@playwright/test');
const fs = require('fs');
const {openEditor} = require('./editor-helpers');

const URL = '/drovokol-usil-v5r8n/';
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

test('дровокол усиленный: открывается без ошибок и сторонних запросов, поля по умолчанию', async ({page}) => {
  const r = await openEditor(page, URL);
  await expect(page.locator('h1')).toHaveText('Дровокол усиленный');
  await expect(page.locator('#hrows .hrow')).toHaveCount(1);
  const row = page.locator('#hrows .hrow').first();
  for (const [sel, v] of [['.hType', 'B'], ['.hProf', '1'], ['.hLen', '60'], ['.hForm', 's'], ['.hN', '1']]) await expect(row.locator(sel)).toHaveValue(v);
  await expect(row.locator('.hBar')).not.toBeChecked();
  await expect(row.locator('.hWide')).toContainText('20 мм');
  for (const [id, v] of [['#oT', '5'], ['#oK', '10'], ['#oSheet', '1250x2500'], ['#oKSheet', '1250x2500'], ['#oGap', '5'], ['#oMargin', '10'], ['#oPlatesL', '1'], ['#oPlatesR', '1'],
    ['#oLogo', 'all'], ['#oSide', 'both'], ['#oEars', '3'], ['#oStruts', '1'], ['#oStrutL', '405'], ['#oStrutW', ''], ['#oEdge', ''], ['#oBars', '0'], ['#oPlay', '3']]) await expect(page.locator(id), id).toHaveValue(v);
  await expect(page.locator('#gapNow')).toHaveText('щель 13 мм');
  await expect(page.locator('#edgeNow')).toHaveText('угол 35°');
  for (const id of ['#logoWarn', '#strutWarn', '#handWarn', '#barsWarn', '#barsAuto']) await expect(page.locator(id), id).toBeHidden();
  for (const id of ['#bDxfP', '#bDxfK']) await expect(page.locator(id), id).toBeDisabled();
  for (const t of ['nest', 'draw', 'joint', 'buy', 'order']) {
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

test('дровокол усиленный: боковины — полоски считаются сами, вписанное число держится', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  const bars = page.locator('#oBars'), auto = page.locator('#barsAuto'), warn = page.locator('#barsWarn');
  await page.check('#hrows .hBar');
  await expect(bars).toHaveValue('2');
  await put(page, '#hrows .hN', '3');
  await expect(bars).toHaveValue('6');
  await put(page, '#oBars', '5');
  await expect(warn).toContainText('нужно 6');
  await put(page, '#hrows .hN', '4');
  await expect(bars).toHaveValue('5');
  await expect(warn).toContainText('нужно 8');
  await calc(page);
  await expect(grp(page, 'plates').locator('.stats')).toContainText('Бк × 5');
  await expect(grp(page, 'knife').locator('.stats')).toContainText('B1-60п+б × 4');
  await page.click('#t-order');
  await auto.click();
  await expect(bars).toHaveValue('8');
  await expect(warn).toBeHidden();
  await expect(auto).toBeHidden();
  // очистили поле — снова по ножам, но пока курсор в поле, число само не подставляется
  await put(page, '#oBars', '1');
  await bars.fill('');
  await expect(bars).toHaveValue('');
  await bars.blur();
  await expect(bars).toHaveValue('8');
});

test('дровокол усиленный: своя ширина распорки и кромка, пустые — по расчёту, в DXF нет NaN', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await put(page, '#oStrutW', '12');
  await expect(page.locator('#strutWarn')).toContainText('щель 13');
  await put(page, '#oEdge', '24');
  await expect(page.locator('#edgeNow')).toHaveText('угол 24°');
  await calc(page);
  await expect(page.locator('#bDxfP')).toBeEnabled();
  await page.click('#t-order');
  await put(page, '#oStrutW', '');
  await put(page, '#oEdge', '');
  await put(page, '#oStrutL', '');
  await expect(page.locator('#oStrutL')).toHaveValue('405');
  await expect(page.locator('#oStrutW')).toHaveAttribute('placeholder', '13');
  await expect(page.locator('#oEdge')).toHaveAttribute('placeholder', '16');
  await expect(page.locator('#strutWarn')).toBeHidden();
  await expect(page.locator('#edgeNow')).toHaveText('угол 35°');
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
