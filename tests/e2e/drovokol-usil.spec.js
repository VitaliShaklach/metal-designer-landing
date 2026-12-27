// Дровокол усиленный (drovokol-usil-v5r8n/): две толщины, два листа, два DXF, боковины (#298); размеры на картинках, «Чертежи», «Заточка» (#299). Только desktop: телефон 390 — глазами (скриншоты)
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

// пары подписей SVG, которые налезли друг на друга (общая площадь больше 1 px по каждой стороне)
const overlaps = (page, sel) => page.locator(sel).evaluate(svg => {
  const T = [...svg.querySelectorAll('text')].filter(t => t.textContent).map(t => ({s: t.textContent, b: t.getBoundingClientRect()})), out = [];
  T.forEach((a, i) => T.slice(i + 1).forEach(q => {
    if (Math.min(a.b.right, q.b.right) - Math.max(a.b.left, q.b.left) > 1 && Math.min(a.b.bottom, q.b.bottom) - Math.max(a.b.top, q.b.top) > 1) out.push(a.s + ' | ' + q.s);
  }));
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
  // своя кромка двигает красную линию на обеих картинках
  const y = () => B.locator('.edgel').getAttribute('y1'), y0 = await y();
  await put(page, '#oEdge', '24');
  expect(await y()).not.toBe(y0);
});

test('дровокол усиленный: у каждого нового поля подсказка с текстом и рисунком', async ({page}) => {
  await openEditor(page, URL);
  await page.selectOption('#oKSheet', 'own');
  for (const [near, k] of [['label[for=oK]', 'knife'], ['label[for=oKSheet]', 'ksheet'], ['label[for=oKSW]', 'kown'], ['label[for=oStrutL]', 'strutL'], ['label[for=oStrutW]', 'strutW'], ['label[for=oEdge]', 'edge'], ['label[for=oBars]', 'bars'], ['#hrows .hBarL', 'bars']]) {
    await page.click(`${near} .qm`);
    await expect(page.locator('#tip'), k).toBeVisible();
    await expect(page.locator(`${near} .qm`)).toHaveAttribute('data-tip', k);
    await expect(page.locator('#tip .tiptext'), k).not.toBeEmpty();
    await expect(page.locator('#tip .tipfig svg'), k).toHaveCount(1);
    await page.keyboard.press('Escape');
  }
  await expect(page.locator('#hrows .hBar')).not.toBeChecked();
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

test('дровокол усиленный: «Заточка» — кромка из заказа меняет только «Ваш нож»; 390 px столбцом', async ({page}) => {
  await openEditor(page, URL);
  const angles = () => page.locator('#sharpBox figure').evaluateAll(L => L.map(f => f.dataset.angle).join());
  await page.click('#t-sharp');
  await expect(page.locator('#sharpBox figure')).toHaveCount(6);
  await expect(page.locator('#sharpBox figure').first()).toContainText('Ваш нож');
  expect(await angles()).toBe('35,39,71,39,35,29');
  await page.click('#t-order');
  await put(page, '#oEdge', '24');
  await page.click('#t-sharp');
  expect(await angles()).toBe('24,39,71,39,35,29');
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
  await page.click('label[for=oBars] .qm');
  await expect(page.locator('#tip')).toContainText('4. Наточить');
  const b = await page.locator('#tip').boundingBox();
  expect(b.x).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width).toBeLessThanOrEqual(390);
  await noSideScroll(page);
  await page.keyboard.press('Escape');
  await page.click('#t-draw');
  await noSideScroll(page);
});
