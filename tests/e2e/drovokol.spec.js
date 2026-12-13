// Дровокол (drovokol-q7m4z/): скрытая страница, раскладка под лазер и DXF (#168). Только desktop: телефон 390 — глазами (скриншоты)
const {test, expect} = require('@playwright/test');
const fs = require('fs');
const {openEditor} = require('./editor-helpers');

const URL = '/drovokol-q7m4z/';
// «Рассчитать» во вкладке «Лазер · DXF» и дождаться результата (кнопка не «Считаю…», в коробке что-то есть)
async function calc(page) {
  await page.click('#t-nest');
  await page.click('#nestRun');
  await expect(page.locator('#nestRun')).toHaveText('Рассчитать', {timeout: 120000});
  await expect(page.locator('#nestBox')).not.toBeEmpty();
}
// удалить все строки ручек и добавить одну: тип, профиль, длина
async function oneHandle(page, type, prof, len) {
  while (await page.locator('#hrows .hrow').count()) await page.locator('#hrows .hrow .hDel').first().click();
  await page.click('#hAdd');
  const r = page.locator('#hrows .hrow').first();
  await r.locator('.hType').selectOption(type);
  await r.locator('.hProf').selectOption(String(prof));
  await r.locator('.hLen').selectOption(String(len));
}

// «Скачать DXF» и вернуть текст файла
async function dxf(page) {
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bDxf')]);
  return fs.readFileSync(await dl.path(), 'utf8');
}
const cutPolys = txt => (txt.match(/POLYLINE\r\n8\r\nCUT/g) || []).length;
// сколько прорезей лого у стороны side при составе logo
const logoN = (page, side, logo) => page.evaluate(([s, l]) => logoCuts(s, l).length, [side, logo]);

test('drovokol: открывается без ошибок и без сторонних запросов', async ({page}) => {
  const r = await openEditor(page, URL);
  await expect(page.locator('.tabbar [role=tab]')).toHaveText([/Заказ/, /Лазер · DXF/, /Чертежи/, /Что купить/]);
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-name', 'A1');
  await expect(page.locator('#asmB svg')).toHaveAttribute('data-name', 'B1');
  await expect(page.locator('#thumbs [data-thumb]')).toHaveCount(10);
  // при открытии — один комплект: 1 левая, 1 правая, 3 уха, 2 распорки, ручка A1-60
  await expect(page.locator('#hrows .hrow')).toHaveCount(1);
  const first = page.locator('#hrows .hrow').first();
  for (const [sel, v] of [['.hType', 'A'], ['.hProf', '1'], ['.hLen', '60'], ['.hForm', 't'], ['.hN', '1']]) await expect(first.locator(sel)).toHaveValue(v);
  for (const [id, v] of [['#oT', '5'], ['#oSheet', '1250x2500'], ['#oGap', '5'], ['#oMargin', '10'], ['#oPlatesL', '1'], ['#oPlatesR', '1'],
    ['#oLogo', 'all'], ['#oSide', 'both'], ['#oEars', '3'], ['#oStruts', '2'], ['#oPlay', '3']]) await expect(page.locator(id)).toHaveValue(v);
  await expect(page.locator('#gapNow')).toHaveText('щель 8 мм');
  await expect(page.locator('#plateL polygon.hole')).toHaveCount(await logoN(page, 'L', 'all'));
  await expect(page.locator('#plateR polygon.hole')).toHaveCount(await logoN(page, 'R', 'all'));
  await expect(page.locator('#earSvg polygon.hole')).toHaveCount(2);
  await expect(page.locator('#bDxf')).toBeDisabled();
  expect(r.failed).toEqual([]);
  expect(r.errors).toEqual([]);
  expect(r.external).toEqual([]);
});

test('drovokol: клик по миниатюре B4 меняет правую картинку, левая — прежняя', async ({page}) => {
  await openEditor(page, URL);
  await page.click('[data-thumb="B4"]');
  await expect(page.locator('#asmB')).toContainText('B4');
  await expect(page.locator('#asmB')).toContainText('175°');
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-name', 'A1');
  await expect(page.locator('[data-thumb="B4"]')).toHaveAttribute('aria-pressed', 'true');
});

test('drovokol: смена профиля в строке ручки меняет картинку её типа', async ({page}) => {
  await openEditor(page, URL);
  await page.click('#hAdd');
  await page.locator('#hrows .hrow').nth(1).locator('.hType').selectOption('B');
  await page.locator('#hrows .hrow').nth(1).locator('.hProf').selectOption('3');
  await expect(page.locator('#asmB svg')).toHaveAttribute('data-name', 'B3');
  await page.locator('#hrows .hrow').nth(0).locator('.hN').click();
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-name', 'A1');
});

test('drovokol: ручка без сужения — накладка на сборке, «A1-60п» в раскладке', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-form', 't');
  await page.locator('#hrows .hrow').first().locator('.hForm').selectOption('s');
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-form', 's');
  await expect(page.locator('#asmA .pad')).toHaveCount(1);
  await expect(page.locator('#asmB svg')).toHaveAttribute('data-form', 't');
  await page.click('[data-thumb="A3"]');   // миниатюра меняет профиль, сужение остаётся
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-form', 's');
  await calc(page);
  await expect(page.locator('#nestBox .stats')).toContainText('A1-60п × 1');
  await expect(page.locator('#nestBox .stats')).not.toContainText('A3-60 × 1');   // миниатюра строку заказа не меняет
  expect(r.errors).toEqual([]);
});

test('drovokol: «Рассчитать» по умолчанию — лист, DXF с CUT и ENGRAVE', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await calc(page);
  await expect(page.locator('#nestBox figure.sheet')).toHaveCount(1);
  for (const part of ['Пл × 1', 'Пп × 1', 'A1-60 × 1', 'У × 3', 'Р × 2']) await expect(page.locator('#nestBox .stats')).toContainText(part);
  await expect(page.locator('#bDxf')).toBeEnabled();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bDxf')]);
  expect(dl.suggestedFilename()).toMatch(/^drovokol-5mm-\d{4}-\d{2}-\d{2}\.dxf$/);
  const txt = fs.readFileSync(await dl.path(), 'utf8');
  expect(txt.startsWith('0\r\nSECTION')).toBe(true);
  for (const lay of ['SHEET', 'CUT', 'ENGRAVE']) expect(txt).toContain('\r\n8\r\n' + lay + '\r\n');
  expect(txt).not.toMatch(/NaN|\r\nTEXT\r\n/);
  // 8 деталей и 6 пазов в ушах + прорези лого обеих пластин
  expect(cutPolys(txt)).toBe(14 + await logoN(page, 'L', 'all') + await logoN(page, 'R', 'all'));
  expect(r.errors).toEqual([]);
});

test('drovokol: изменение количества пластин убирает результат', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await calc(page);
  await expect(page.locator('#nestRun')).toBeDisabled();
  await page.click('#t-order');
  await page.fill('#oPlatesL', '8');
  await page.click('#t-nest');
  await expect(page.locator('#nestBox')).toBeEmpty();
  await expect(page.locator('#nestRun')).toBeEnabled();
  await expect(page.locator('#nestRun')).toHaveText('Рассчитать');
  await expect(page.locator('#bDxf')).toBeDisabled();
});

/* ---------- крайние случаи (Review Focus 1–4) ---------- */
test('drovokol: все нули → «Нечего резать», DXF неактивна; «Что купить» пусто', async ({page}) => {
  await openEditor(page, URL);
  for (const id of ['#oPlatesL', '#oPlatesR', '#oEars']) await page.fill(id, '0');
  await page.fill('#oStruts', '');
  await page.locator('#oStruts').dispatchEvent('change');
  await expect(page.locator('#oStruts')).toHaveValue('0');
  await page.locator('#hrows .hrow').first().locator('.hN').fill('');
  await page.locator('#hrows .hrow').first().locator('.hN').dispatchEvent('change');
  await expect(page.locator('#hrows .hrow').first().locator('.hN')).toHaveValue('0');
  await calc(page);
  await expect(page.locator('#nestBox')).toContainText('Нечего резать');
  await expect(page.locator('#bDxf')).toBeDisabled();
  await page.click('#t-buy');
  await expect(page.locator('#buyBox')).toContainText('Покупать нечего');
});

test('drovokol: свой лист 500 × 500 + ручка 80 → «не помещается: A3-80», пластины разложены', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await page.selectOption('#oSheet', 'own');
  await page.fill('#oSW', '500');
  await page.fill('#oSL', '500');
  await oneHandle(page, 'A', 3, 80);
  await calc(page);
  await expect(page.locator('#nestBox .too')).toContainText('Не помещается');
  await expect(page.locator('#nestBox .too')).toContainText('A3-80');
  await expect(page.locator('#nestBox .stats')).toContainText('Пл × 1');
  await expect(page.locator('#nestBox .stats')).toContainText('Пп × 1');
  await expect(page.locator('#bDxf')).toBeEnabled();
});

test('drovokol: свой лист с пустой шириной — расчёт без NaN', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await page.selectOption('#oSheet', 'own');
  await page.fill('#oSW', '');
  await page.locator('#oSW').dispatchEvent('change');
  await expect(page.locator('#oSW')).toHaveValue('1250');
  await calc(page);
  await expect(page.locator('#nestBox')).not.toContainText('NaN');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bDxf')]);
  expect(fs.readFileSync(await dl.path(), 'utf8')).not.toMatch(/NaN|undefined/);
});

test('drovokol: 200 пластин + 100 ручек — считается с индикатором, изменение заказа прерывает', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await page.fill('#oPlatesL', '100');
  await page.fill('#oPlatesR', '100');
  await page.locator('#hrows .hrow').first().locator('.hN').fill('50');
  await page.click('#hAdd');
  await page.locator('#hrows .hrow').nth(1).locator('.hType').selectOption('B');
  await page.locator('#hrows .hrow').nth(1).locator('.hN').fill('50');
  await page.click('#t-nest');
  await page.click('#nestRun');
  await expect(page.locator('#nestWait')).toBeVisible();
  await expect(page.locator('#nestRun')).toHaveText('Считаю…');
  await expect(page.locator('#nestCnt')).toContainText('из 305', {timeout: 30000});
  // страница не висит: вкладки переключаются, поле правится — расчёт бросается
  await page.click('#t-order');
  await page.fill('#oPlatesL', '99');
  await page.click('#t-nest');
  await expect(page.locator('#nestWait')).toBeHidden();
  await expect(page.locator('#nestRun')).toHaveText('Рассчитать');
  await expect(page.locator('#nestBox')).toBeEmpty();
  await expect(page.locator('#bDxf')).toBeDisabled();
});

/* ---------- настройки заказа (#252) ---------- */
test('drovokol: лого — состав и сторона видны на пластинах и в DXF, «без лого» сторону не сбрасывает', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  const cuts = id => page.locator(id + ' polygon.hole');
  await page.selectOption('#oLogo', 'text');
  await page.selectOption('#oSide', 'L');
  const n = await logoN(page, 'L', 'text');
  await expect(cuts('#plateL')).toHaveCount(n);
  await expect(cuts('#plateR')).toHaveCount(0);
  await expect(cuts('#asmA')).toHaveCount(0);   // на картинке сборки — правая пластина, она чистая
  await calc(page);
  expect(cutPolys(await dxf(page))).toBe(14 + n);
  await page.click('#t-order');
  await page.selectOption('#oLogo', 'none');
  await expect(page.locator('#oSide')).toBeDisabled();
  await expect(page.locator('#oSide')).toHaveValue('L');
  await expect(cuts('#plateL')).toHaveCount(0);
  await page.selectOption('#oLogo', 'all');
  await expect(page.locator('#oSide')).toBeEnabled();
  await expect(page.locator('#oSide')).toHaveValue('L');
  await expect(cuts('#plateL')).toHaveCount(await logoN(page, 'L', 'all'));
  await expect(cuts('#plateR')).toHaveCount(0);
  await page.selectOption('#oSide', 'R');
  await expect(cuts('#plateL')).toHaveCount(0);
  await expect(cuts('#asmA')).toHaveCount(await logoN(page, 'R', 'all'));
  expect(r.errors).toEqual([]);
});

test('drovokol: ход ножа — щель рядом, пустое и вне 1–6 не ломают заказ, пазы в ушах меняются', async ({page}) => {
  const r = await openEditor(page, URL);
  const gap = page.locator('#gapNow'), play = page.locator('#oPlay'), ear = () => page.locator('#earSvg').innerHTML();
  const at3 = await ear();
  await play.fill('2');
  await expect(gap).toHaveText('щель 7 мм');
  expect(await ear()).not.toBe(at3);
  await play.fill('');
  await play.dispatchEvent('change');
  await expect(play).toHaveValue('2');
  await expect(gap).toHaveText('щель 7 мм');
  for (const [typed, shown, text] of [['9', '6', 'щель 11 мм'], ['0', '1', 'щель 6 мм'], ['2.5', '2.5', 'щель 7,5 мм']]) {
    await play.fill(typed);
    await play.dispatchEvent('change');
    await expect(play).toHaveValue(shown);
    await expect(gap).toHaveText(text);
  }
  await expect(page.locator('body')).not.toContainText('NaN');
  expect(r.errors).toEqual([]);
});

test('drovokol: любая смена настройки убирает прежний расчёт', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  const changes = [
    ['лого', () => page.selectOption('#oLogo', 'text')], ['где', () => page.selectOption('#oSide', 'R')],
    ['ход ножа', () => page.fill('#oPlay', '2')], ['правые', () => page.fill('#oPlatesR', '2')],
    ['уши', () => page.fill('#oEars', '4')], ['распорки', () => page.fill('#oStruts', '3')], ['металл', () => page.selectOption('#oT', '4')]];
  for (const [name, change] of changes) {
    await calc(page);
    await page.click('#t-order');
    await change();
    await expect(page.locator('#nestBox'), name).toBeEmpty();
    await expect(page.locator('#bDxf'), name).toBeDisabled();
  }
});

test('drovokol: «Что купить» — новый комплект; накладки только без сужения, M10 нет', async ({page}) => {
  await openEditor(page, URL);
  const buy = page.locator('#buyBox'), row = name => buy.locator('tbody tr', {hasText: name});
  await page.click('#t-buy');
  await expect(buy.locator('tbody tr')).toHaveCount(8);
  for (const [name, size, n] of [['Болт M12', 'M12 × 40', '1'], ['Гайка M12', 'M12', '1'], ['Шайба M12 наружная', 'M12', '2'], ['Шайба M12 тонкая', 'до 1,5 мм', '2'],
    ['Труба', '200 мм', '1'], ['Болт M6', 'M6 / Ø6', '3'], ['Анкер M8', 'под Ø10', '6'], ['Саморез', 'до 5,5 мм, под Ø6', '6']])
    await expect(row(name).locator('td')).toHaveText([new RegExp(name), size, n]);
  await expect(buy).not.toContainText('M10');
  await expect(buy).not.toContainText('Накладка');
  await page.click('#t-order');
  await page.locator('#hrows .hrow').first().locator('.hForm').selectOption('s');
  await page.click('#t-buy');
  await expect(row('Накладка').locator('td').last()).toHaveText('2');
  await expect(buy).not.toContainText('Труба');
});

// все подписи чертежа в коробке
const labels = (page, sel) => page.locator(sel + ' svg text').allTextContents();

test('drovokol: «Чертежи» — размеры по заказу, ручка на выбор, «без лого» убирает вид лого (#254)', async ({page}) => {
  const r = await openEditor(page, URL);
  await oneHandle(page, 'B', 2, 70);
  await page.click('#t-draw');
  // по умолчанию — первая ручка заказа
  for (const [id, v] of [['#dType', 'B'], ['#dProf', '2'], ['#dLen', '70'], ['#dForm', 't']]) await expect(page.locator(id)).toHaveValue(v);
  expect(await labels(page, '#dHandle')).toContain('165°');
  await page.selectOption('#dProf', '3');
  expect(await labels(page, '#dHandle')).toContain('170°');
  expect(await labels(page, '#dPlate')).toContain('3 шипа 4 × 24');
  await expect(page.locator('#dLogo svg')).toHaveCount(2);
  // смена металла и хода ножа меняет чертёж без «Рассчитать»; выбранная во вкладке ручка остаётся
  await page.click('#t-order');
  await page.selectOption('#oT', '6');
  await page.fill('#oPlay', '2');
  await page.selectOption('#oLogo', 'none');
  await page.click('#t-draw');
  expect(await labels(page, '#dPlate')).toContain('3 шипа 5 × 24');
  expect(await labels(page, '#dStrut')).toContain('8');
  expect(await labels(page, '#dEar')).toContain('14');
  expect(await labels(page, '#dHandle')).toContain('170°');
  await expect(page.locator('#dLogoFig')).toBeHidden();
  // широкий чертёж прокручивается в своей рамке, страница вбок не едет
  await page.setViewportSize({width: 390, height: 844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  expect(await page.locator('#dHandle').evaluate(e => e.scrollWidth > e.clientWidth)).toBe(true);
  expect(r.errors).toEqual([]);
  expect(r.failed).toEqual([]);
});
