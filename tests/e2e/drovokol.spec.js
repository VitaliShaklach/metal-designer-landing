// Дровокол (drovokol-q7m4z/): скрытая страница, раскладка под лазер и DXF (#168). Только desktop: телефон 390 — глазами (скриншоты)
const {test, expect} = require('@playwright/test');
const fs = require('fs');
const {openEditor} = require('./editor-helpers');

const URL = '/drovokol-q7m4z/';
// «Рассчитать» во вкладке «Лазер · DXF» и дождаться результата (кнопка не «Считаю…», в коробке что-то есть)
// перебор на контурах (#262) — малый бюджет: на странице расчёт мелкого заказа до минуты, а тестов с «Рассчитать» два десятка
const fastSearch = page => page.evaluate(() => { LIMIT.work = Math.min(LIMIT.work, 1e8); });
async function calc(page) {
  await fastSearch(page);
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
  await expect(page.locator('.tabbar [role=tab]')).toHaveText([/Заказ/, /Лазер · DXF/, /Чертежи/, /Варианты сборки/, /Что купить/]);
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-name', 'A1');
  await expect(page.locator('#asmB svg')).toHaveAttribute('data-name', 'B1');
  await expect(page.locator('#thumbs [data-thumb]')).toHaveCount(10);
  // при открытии — один комплект: 1 левая, 1 правая, 3 уха, ручка A1-60 без сужения, распорок нет
  await expect(page.locator('#hrows .hrow')).toHaveCount(1);
  const first = page.locator('#hrows .hrow').first();
  for (const [sel, v] of [['.hType', 'A'], ['.hProf', '1'], ['.hLen', '60'], ['.hForm', 's'], ['.hN', '1']]) await expect(first.locator(sel)).toHaveValue(v);
  for (const [id, v] of [['#oT', '5'], ['#oSheet', '1250x2500'], ['#oGap', '5'], ['#oMargin', '10'], ['#oPlatesL', '1'], ['#oPlatesR', '1'],
    ['#oLogo', 'all'], ['#oSide', 'both'], ['#oEars', '3'], ['#oStruts', '0'], ['#oPlay', '3']]) await expect(page.locator(id)).toHaveValue(v);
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
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-form', 's');
  await page.locator('#hrows .hrow').first().locator('.hForm').selectOption('t');
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-form', 't');
  await page.locator('#hrows .hrow').first().locator('.hForm').selectOption('s');
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-form', 's');
  await expect(page.locator('#asmA .pad')).toHaveCount(1);
  await expect(page.locator('#asmB svg')).toHaveAttribute('data-form', 's');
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
  for (const part of ['Пл × 1', 'Пп × 1', 'A1-60п × 1', 'У × 3']) await expect(page.locator('#nestBox .stats')).toContainText(part);
  await expect(page.locator('#bDxf')).toBeEnabled();
  for (const t of ['Текст лого', 'Лого', 'Гравировка «ЛЕЗВИЕ»', 'Всего']) await expect(page.locator('#nestBox .cuts')).toContainText(t);
  const size = page.viewportSize();
  await page.setViewportSize({width: 390, height: 844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.setViewportSize(size);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bDxf')]);
  expect(dl.suggestedFilename()).toMatch(/^drovokol-5mm-\d{4}-\d{2}-\d{2}\.dxf$/);
  const txt = fs.readFileSync(await dl.path(), 'utf8');
  expect(txt.startsWith('0\r\nSECTION')).toBe(true);
  for (const lay of ['SHEET', 'CUT', 'ENGRAVE']) expect(txt).toContain('\r\n8\r\n' + lay + '\r\n');
  expect(txt).not.toMatch(/NaN|\r\nTEXT\r\n/);
  // 6 деталей и 6 пазов в ушах + прорези лого обеих пластин
  expect(cutPolys(txt)).toBe(12 + await logoN(page, 'L', 'all') + await logoN(page, 'R', 'all'));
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
  await expect(page.locator('#nestWait')).toContainText('Ищу плотнее');
  await expect(page.locator('#nestCnt')).toHaveText(/^· \d+ с/, {timeout: 30000});
  // страница не висит: вкладки переключаются, поле правится — расчёт бросается
  await page.click('#t-order');
  await page.fill('#oPlatesL', '99');
  await page.click('#t-nest');
  await expect(page.locator('#nestWait')).toBeHidden();
  await expect(page.locator('#nestRun')).toHaveText('Рассчитать');
  await expect(page.locator('#nestBox')).toBeEmpty();
  await expect(page.locator('#bDxf')).toBeDisabled();
});

/* ---------- расчёт в отдельном потоке (#261) ---------- */
test('drovokol: расчёт идёт в отдельном потоке с той же меткой ?v=, что у страницы (#261)', async ({page}) => {
  const r = await openEditor(page, URL), ws = [];
  page.on('worker', w => ws.push(w.url()));
  await calc(page);
  const v = await page.evaluate(() => new URL(document.querySelector('script[src*="js/ui.js"]').src).search);
  expect(v).toMatch(/^\?v=\S+/);
  expect(ws.length).toBe(1);
  const u = new (require('url').URL)(ws[0]);
  expect(u.pathname + u.search).toBe('/drovokol-q7m4z/js/calc-worker.js' + v);
  expect(r.errors).toEqual([]);
});

test('drovokol: поток не загрузился или упал — «Расчёт не удался», кнопка снова «Рассчитать» (#261)', async ({page}) => {
  for (const [t, how] of [['не загрузился', q => q.abort()], ['упал', q => q.fulfill({contentType: 'text/javascript', body: 'self.onmessage=()=>{throw new Error("упал");};'})]]) {
    await page.unrouteAll();
    await page.route('**/js/calc-worker.js*', how);
    await openEditor(page, URL);
    await page.click('#t-nest');
    await page.click('#nestRun');
    await expect(page.locator('#nestBox'), t).toContainText('Расчёт не удался');
    await expect(page.locator('#nestRun'), t).toHaveText('Рассчитать');
    await expect(page.locator('#nestRun'), t).toBeEnabled();
    await expect(page.locator('#nestWait'), t).toBeHidden();
    await expect(page.locator('#bDxf'), t).toBeDisabled();
  }
  // поток снова на месте — тот же «Рассчитать» считает
  await page.unrouteAll();
  await calc(page);
  await expect(page.locator('#nestBox .stats')).toContainText('Пл × 1');
});

test('drovokol: правка посреди расчёта его бросает, новый «Рассчитать» показывает только новый заказ (#261)', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL), ws = [];
  page.on('worker', w => { const q = {closed: false}; w.on('close', () => { q.closed = true; }); ws.push(q); });
  await page.fill('#oPlatesL', '100');
  await page.fill('#oPlatesR', '100');
  await page.locator('#hrows .hrow').first().locator('.hN').fill('100');
  await page.click('#t-nest');
  await page.click('#nestRun');
  await expect(page.locator('#nestRun')).toHaveText('Считаю…');
  await page.click('#t-order');
  await page.fill('#oPlatesL', '1');
  await page.fill('#oPlatesR', '1');
  await page.locator('#hrows .hrow').first().locator('.hN').fill('1');
  // поток брошенного расчёта остановлен сразу, а не досчитывает 200 + 100 в фоне
  await expect.poll(() => ws.length && ws[0].closed, {timeout: 3000}).toBe(true);
  await calc(page);
  const stats = page.locator('#nestBox .stats');
  for (const part of ['Пл × 1', 'Пп × 1', 'A1-60п × 1', '1 · 1250 × 2500 мм']) await expect(stats).toContainText(part);
  await page.waitForTimeout(3000);   // ответ брошенного расчёта сюда уже не придёт
  for (const part of ['Пл × 1', 'Пп × 1', 'A1-60п × 1', '1 · 1250 × 2500 мм']) await expect(stats).toContainText(part);
  await expect(page.locator('#nestBox figure.sheet')).toHaveCount(1);
  expect(r.errors).toEqual([]);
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
  expect(cutPolys(await dxf(page))).toBe(12 + n);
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
    ['уши', () => page.fill('#oEars', '4')], ['распорки', () => page.fill('#oStruts', '3')], ['металл', () => page.selectOption('#oT', '4')],
    ['размещение', async () => { await page.click('#t-nest'); await page.selectOption('#oPlace', 'bottom'); }]];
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
    ['Накладка', '200 мм', '2'], ['Болт M6', 'M6 / Ø6', '3'], ['Анкер M8', 'под Ø10', '6'], ['Саморез', 'до 5,5 мм, под Ø6', '6']])
    await expect(row(name).locator('td')).toHaveText([new RegExp(name), size, n]);
  await expect(buy).not.toContainText('M10');
  await expect(buy).not.toContainText('Труба');
  await page.click('#t-order');
  await page.locator('#hrows .hrow').first().locator('.hForm').selectOption('t');
  await page.click('#t-buy');
  await expect(row('Труба').locator('td').last()).toHaveText('1');
  await expect(buy).not.toContainText('Накладка');
});

// четырёхугольники CUT из DXF: стороны (короткая, длинная) и середина — по ним видно пазы и распорки, как бы их ни повернула раскладка
function cutQuads(txt) {
  return txt.split('\r\n0\r\nPOLYLINE\r\n8\r\nCUT\r\n').slice(1).map(s => [...s.split('SEQEND')[0].matchAll(/VERTEX\r\n8\r\nCUT\r\n10\r\n(\S+)\r\n20\r\n(\S+)/g)].map(m => [+m[1], +m[2]]))
    .filter(P => P.length === 4).map(P => {
      const side = [0, 1].map(i => Math.round(Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) * 10) / 10).sort((a, b) => a - b);
      return {size: side.join(' × '), c: [0, 1].map(k => P.reduce((a, q) => a + q[k], 0) / 4)};
    });
}
// расстояния от каждого паза до ближайшего другого (пара пазов одного уха), мм
const slotSteps = quads => { const S = quads.filter(q => q.size === '5.4 × 24.4'); return S.map(a => Math.round(Math.min(...S.filter(b => b !== a).map(b => Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]))) * 10) / 10); };

/* ---------- приёмка (#256) ---------- */
test('drovokol: «без лого» — в DXF ровно 12 контуров на CUT, подписей нет (#256)', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.selectOption('#oLogo', 'none');
  await calc(page);
  const txt = await dxf(page);
  expect(cutPolys(txt)).toBe(12);
  expect(txt).toContain('\r\n8\r\nENGRAVE\r\n');   // «ЛЕЗВИЕ» на ручке без лого не пропадает
  expect(txt).not.toMatch(/NaN|\r\nM?TEXT\r\n/);
  expect(r.errors).toEqual([]);
});

test('drovokol: ход ножа 3 → 2 — щель 7, расчёт устарел, в DXF пазы ближе на 1 мм и распорки шириной 7 (#256)', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.fill('#oStruts', '2');
  await calc(page);
  const at3 = cutQuads(await dxf(page));
  expect(slotSteps(at3)).toEqual(Array(6).fill(13));
  expect(at3.filter(q => q.size === '8 × 148')).toHaveLength(2);
  await page.click('#t-order');
  await page.fill('#oPlay', '2');
  await expect(page.locator('#gapNow')).toHaveText('щель 7 мм');
  await page.click('#t-nest');
  await expect(page.locator('#nestBox')).toBeEmpty();
  await expect(page.locator('#bDxf')).toBeDisabled();
  await calc(page);
  const at2 = cutQuads(await dxf(page));
  expect(slotSteps(at2)).toEqual(Array(6).fill(12));
  expect(at2.filter(q => q.size === '7 × 148')).toHaveLength(2);
  expect(r.errors).toEqual([]);
});

// распорок в заказе нет — их нет на видах и чертёж распорки скрыт; поставили — всё вернулось (#257)
test('drovokol: «Чертежи» — распорки только если они есть в заказе (#257)', async ({page}) => {
  const r = await openEditor(page, URL);
  await page.click('#t-draw');
  await expect(page.locator('#dStrutFig')).toBeHidden();
  for (const id of ['#dFront', '#dTop']) expect((await page.locator(id + ' svg text').allTextContents()).join('|')).not.toContain('распорка');
  await expect(page.locator('#dFront svg polygon.r')).toHaveCount(0);
  await expect(page.locator('#dTop svg polygon.r')).toHaveCount(0);
  await page.click('#t-order');
  await page.fill('#oStruts', '2');
  await page.click('#t-draw');
  await expect(page.locator('#dStrutFig')).toBeVisible();
  for (const id of ['#dFront', '#dTop']) expect((await page.locator(id + ' svg text').allTextContents()).join('|')).toContain('распорка');
  expect(await page.locator('#dFront svg polygon.r').count()).toBeGreaterThan(0);
  expect(r.errors).toEqual([]);
});

// все подписи чертежа в коробке
const labels = (page, sel) => page.locator(sel + ' svg text').allTextContents();

test('drovokol: «Чертежи» — размеры по заказу, ручка на выбор, «без лого» убирает вид лого (#254)', async ({page}) => {
  const r = await openEditor(page, URL);
  await oneHandle(page, 'B', 2, 70);
  await page.click('#t-draw');
  // по умолчанию — первая ручка заказа
  for (const [id, v] of [['#dType', 'B'], ['#dProf', '2'], ['#dLen', '70'], ['#dForm', 's']]) await expect(page.locator(id)).toHaveValue(v);
  expect(await labels(page, '#dHandle')).toContain('165°');
  await page.selectOption('#dProf', '3');
  expect(await labels(page, '#dHandle')).toContain('170°');
  expect(await labels(page, '#dPlate')).toContain('3 шипа 4 × 24');
  await expect(page.locator('#dLogo svg')).toHaveCount(2);
  // смена металла и хода ножа меняет чертёж без «Рассчитать»; выбранная во вкладке ручка остаётся
  await page.click('#t-order');
  await page.selectOption('#oT', '6');
  await page.fill('#oPlay', '2');
  await page.fill('#oStruts', '2');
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

/* ---------- «Варианты сборки» (#255) ---------- */
// пути всех запросов страницы к библиотеке 3D и рисункам
const jointReqs = page => { const L = []; page.on('request', q => { const p = new (require('url').URL)(q.url()).pathname; if (/vendor\/three|img\/joint/.test(p)) L.push(p); }); return L; };
const shots = page => page.locator('#jPics img').evaluateAll(L => L.map(e => e.getAttribute('src').replace(/\?.*/, '')));
const names = v => [0, 1, 2, 3, 4, 5, 6, 7].map(i => `img/joint/${v}${i}.png`);
const canvas = page => page.locator('#jBox canvas').evaluate(c => c.toDataURL());

test('drovokol: «Варианты сборки» — 3D и рисунки грузятся при открытии, выбран Г, смена варианта меняет всё (#255)', async ({page}) => {
  test.slow();
  const reqs = jointReqs(page);
  const r = await openEditor(page, URL);
  for (const tab of ['#t-nest', '#t-draw', '#t-buy', '#t-order']) await page.click(tab);
  expect(reqs).toEqual([]);
  await page.click('#t-joint');
  await expect(page.locator('#jBox canvas')).toBeVisible();
  await expect(page.locator('#jVar')).toHaveValue('D');
  await expect(page.locator('#jVar option')).toHaveText([/^Г\. /, /^А\. /, /^Б\. /, /^В\. /]);
  await expect(page.locator('#jNote')).toContainText('распорки');
  expect(await shots(page)).toEqual(names('D'));
  await expect.poll(() => page.locator('#jPics img').evaluateAll(L => L.filter(e => e.naturalWidth === 1200).length)).toBe(8);
  expect(reqs.filter(p => p.includes('vendor/three')).length).toBe(2);
  const d = await canvas(page);
  await page.selectOption('#jVar', 'B');
  await expect(page.locator('#jNote')).toContainText('вставки');
  expect(await shots(page)).toEqual(names('B'));
  expect(await canvas(page)).not.toBe(d);
  // повторное открытие ничего не грузит заново и выбор не сбрасывает
  await page.click('#t-order');
  await page.click('#t-joint');
  await expect(page.locator('#jVar')).toHaveValue('B');
  expect(reqs.filter(p => p.includes('vendor/three')).length).toBe(2);
  expect(r.errors).toEqual([]);
  expect(r.failed).toEqual([]);
});

test('drovokol: «Варианты сборки» — ползунок, «Нож», «Швы»; ракурс при смене варианта не сбрасывается (#255)', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.click('#t-joint');
  await expect(page.locator('#jBox canvas')).toBeVisible();
  const start = await canvas(page);
  await page.locator('#jWeld').check();
  const welded = await canvas(page);
  expect(welded).not.toBe(start);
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
  const b = await page.locator('#jBox canvas').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 160, b.y + b.height / 2 + 30, {steps: 5});
  await page.mouse.up();
  const turned = await canvas(page);
  expect(turned).not.toBe(start);
  await page.selectOption('#jVar', 'A');
  await page.selectOption('#jVar', 'D');
  expect(await canvas(page)).toBe(turned);
  expect(r.errors).toEqual([]);
});

test('drovokol: «Варианты сборки» — рисунок крупно, листается, закрывается; заказ и расчёт не меняются (#255)', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await calc(page);
  const before = await page.evaluate(() => [orderKey(ORDER), $('nestBox').innerHTML, $('buyBox').innerHTML]);
  await page.click('#t-joint');
  await page.selectOption('#jVar', 'C');
  const big = page.locator('#jBig'), title = page.locator('#jTitle'), last = page.locator('#jPics button').nth(7);
  await last.click();
  await expect(big).toBeVisible();
  await expect(title).toContainText('8 из 8');
  await page.keyboard.press('ArrowRight');
  await expect(title).toContainText('1 из 8');
  await page.keyboard.press('ArrowLeft');
  await expect(title).toContainText('8 из 8');
  await page.click('#jPrev');
  await expect(title).toContainText('7 из 8');
  await expect(page.locator('#jImg')).toHaveAttribute('src', /img\/joint\/C6\.png/);
  await page.click('#jNext');
  await expect(title).toContainText('8 из 8');
  await page.keyboard.press('Escape');
  await expect(big).toBeHidden();
  await last.click();
  await page.click('#jClose');
  await expect(big).toBeHidden();
  await last.click();
  await page.locator('#jImg').click();   // по самому рисунку — не закрывает
  await expect(big).toBeVisible();
  await page.mouse.click(5, 5);          // мимо окна
  await expect(big).toBeHidden();
  expect(await page.evaluate(() => [orderKey(ORDER), $('nestBox').innerHTML, $('buyBox').innerHTML])).toEqual(before);
  await page.click('#t-nest');
  await expect(page.locator('#nestBox figure.sheet')).toHaveCount(1);
  await expect(page.locator('#bDxf')).toBeEnabled();
  expect(r.errors).toEqual([]);
});

test('drovokol: «Варианты сборки» без three.js — сообщение вместо 3D, рисунки и страница работают; 390 px (#255)', async ({page}) => {
  await page.route('**/vendor/three/**', q => q.abort());
  const r = await openEditor(page, URL);
  await page.setViewportSize({width: 390, height: 844});
  await page.click('#t-joint');
  await expect(page.locator('#jBox')).toContainText('3D в этом браузере не запустилось, смотрите рисунки');
  await expect(page.locator('#jEx')).toBeDisabled();
  await page.selectOption('#jVar', 'A');
  expect(await shots(page)).toEqual(names('A'));
  await page.locator('#jPics button').first().click();
  await expect(page.locator('#jTitle')).toContainText('1 из 8');
  await page.keyboard.press('Escape');
  // 3D сверху, рисунки под ним, страница вбок не едет
  const box = await page.locator('#jBox').boundingBox(), pics = await page.locator('#jPics').boundingBox();
  expect(pics.y).toBeGreaterThan(box.y + box.height - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.click('#t-buy');
  await expect(page.locator('#buyBox')).toContainText('Болт M12');
  expect(r.errors.filter(e => !/Failed to load resource/.test(e))).toEqual([]);
});

// ---------- подсказки «?» (#258) ----------
const TIP_KEYS = ['metal', 'sheet', 'own', 'gap', 'margin', 'platesL', 'platesR', 'logo', 'side', 'ears', 'struts', 'play', 'handles', 'placement'];
// «Размещение» стоит рядом с «Рассчитать», остальные поля — в панели заказа
const tipTab = (page, k) => page.click(k === 'placement' ? '#t-nest' : '#t-order');
// расстояние между серединами пазов на экране и в данных рисунка
const slotGap = async loc => (await loc.locator('polygon.slot').evaluateAll(L => L.map(e => { const b = e.getBoundingClientRect(); return b.left + b.width / 2; }))).reduce((a, b) => b - a);

test('drovokol: «?» у каждого поля и у ручек — в каждой подсказке текст и рисунок (#258)', async ({page}) => {
  const r = await openEditor(page, URL);
  await page.selectOption('#oSheet', 'own');
  for (const k of TIP_KEYS) {
    await tipTab(page, k);
    const b = page.locator(`.qm[data-tip="${k}"]`).first();
    await expect(b).toBeVisible();
    await b.focus();
    await expect(page.locator('#tip')).toBeVisible();
    expect((await page.locator('#tip .tiptext').innerText()).length).toBeGreaterThan(20);
    await expect(page.locator('#tip .tipfig svg polygon').first()).toBeAttached();
    await page.keyboard.press('Escape');
    await expect(page.locator('#tip')).toBeHidden();
  }
  await expect(page.locator('.qm[data-tip="handles"]')).toHaveCount(1);
  await expect(page.locator('#panel .qm')).toHaveCount(14);
  await expect(page.locator('.qm')).toHaveCount(15);   // в панели и у «Размещения» (#259)
  expect(r.errors).toEqual([]);
});

test('drovokol: подсказка — наведение, нажатие, Esc и нажатие мимо; «?» не меняет поле и расчёт (#258)', async ({page}) => {
  const r = await openEditor(page, URL);
  await calc(page);
  await page.click('#t-order');
  const tip = page.locator('#tip'), b = page.locator('.qm[data-tip="gap"]'), field = page.locator('#oGap');
  await b.hover();
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('Расстояние между соседними деталями');
  await page.mouse.move(5, 5);
  await expect(tip).toBeHidden();
  await b.click();
  await page.mouse.move(5, 5);
  await expect(tip).toBeVisible();
  await expect(field).not.toBeFocused();
  await expect(field).toHaveValue('5');
  await page.keyboard.press('Escape');
  await expect(tip).toBeHidden();
  await b.click();
  await expect(tip).toBeVisible();
  await page.mouse.click(5, 300);
  await expect(tip).toBeHidden();
  await page.click('#t-nest');
  await expect(page.locator('#nestBox')).not.toBeEmpty();
  await expect(page.locator('#bDxf')).toBeEnabled();
  expect(r.errors).toEqual([]);
});

test('drovokol: ход ножа 3 → 4 — пазы в ухе и в подсказке подсвечены и разошлись на 1 мм, потом подсветка гаснет (#258)', async ({page}) => {
  const r = await openEditor(page, URL);
  const big = page.locator('#earSvg svg.ear'), play = page.locator('#oPlay'), bigG = () => slotGap(page.locator('#earSvg'));
  await expect(big).not.toHaveClass(/hl/);
  await page.locator('.qm[data-tip="play"]').click();
  const tipEar = page.locator('#tipfig svg.ear');
  await expect(tipEar).not.toHaveClass(/hl/);
  await expect(page.locator('#tip')).toContainText('Двигает пазы в ухе');
  await play.focus();
  await expect(big).toHaveClass(/hl/);
  await expect(tipEar).toHaveClass(/hl/);
  await expect(big).toHaveAttribute('data-gap', '13');
  await page.waitForTimeout(600);
  const g3 = await bigG(), t3 = await slotGap(page.locator('#tipfig'));
  await play.fill('4');
  await expect(big).toHaveAttribute('data-gap', '14');
  await expect(tipEar).toHaveAttribute('data-gap', '14');
  await expect(page.locator('#earSvg .dt')).toHaveText('14 мм');
  await expect.poll(async () => (await bigG()) - g3).toBeGreaterThan(0);
  expect((await slotGap(page.locator('#tipfig'))) - t3).toBeGreaterThan(0);
  // физический сдвиг: 1 мм на рисунке в пикселях (две стороны по 0,5 мм)
  const mmPx = (await page.locator('#earSvg svg').boundingBox()).width / 148;
  await expect.poll(async () => Math.abs((await bigG()) - g3 - mmPx)).toBeLessThan(mmPx * 0.2);
  await play.blur();
  await expect(big).toHaveClass(/hl/);
  await expect(big).not.toHaveClass(/hl/, {timeout: 4000});
  await expect(tipEar).not.toHaveClass(/hl/);
  expect(r.errors).toEqual([]);
});

test('drovokol: смена другого поля пазы не подсвечивает (#258)', async ({page}) => {
  const r = await openEditor(page, URL);
  await page.locator('.qm[data-tip="play"]').click();
  for (const [id, v] of [['#oGap', '6'], ['#oEars', '4'], ['#oMargin', '12']]) {
    await page.fill(id, v);
    await page.waitForTimeout(150);
    await expect(page.locator('#earSvg svg.ear')).not.toHaveClass(/hl/);
    await expect(page.locator('#tipfig svg.ear')).not.toHaveClass(/hl/);
  }
  await page.selectOption('#oT', '6');
  await expect(page.locator('#earSvg svg.ear')).not.toHaveClass(/hl/);
  await expect(page.locator('#earSvg svg.ear')).toHaveAttribute('data-gap', '15');
  expect(r.errors).toEqual([]);
});

test('drovokol: на 390 px подсказка целиком на экране, страница вбок не едет (#258)', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  const r = await openEditor(page, URL);
  for (const k of TIP_KEYS) {
    await tipTab(page, k);
    const b = page.locator(`.qm[data-tip="${k}"]`).first();
    if (k === 'own') await page.selectOption('#oSheet', 'own');
    await b.scrollIntoViewIfNeeded();
    await b.click();
    const box = await page.locator('#tip').boundingBox();
    expect(box.x, k).toBeGreaterThanOrEqual(0);
    expect(box.y, k).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, k).toBeLessThanOrEqual(390);
    expect(box.y + box.height, k).toBeLessThanOrEqual(844);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), k).toBe(390);
    await page.keyboard.press('Escape');
  }
  expect(r.errors).toEqual([]);
});

test('drovokol: подпись поля с «?» привязана к полю: щелчок по тексту ставит фокус в поле (#258)', async ({page}) => {
  await openEditor(page, URL);
  expect(await page.evaluate(() => document.getElementById('oGap').labels.length)).toBe(1);
  await page.locator('label[for="oGap"] .lt').click({position: {x: 5, y: 5}});
  await expect(page.locator('#oGap')).toBeFocused();
  await expect(page.locator('#tip')).toBeHidden();
});

/* ---------- два размещения и «Занято» (#259) ---------- */
// «Занято» из таблицы: [ширина, высота], мм
const usedBox = async page => (await page.locator('#nestBox .stats tr', {hasText: 'Занято'}).locator('td').last().innerText()).match(/\d+/g).map(Number);
// габарит деталей и листа в DXF: [ширина, высота]
const dxfSize = (txt, lay) => {
  const P = [...txt.matchAll(new RegExp(`VERTEX\\r\\n8\\r\\n${lay}\\r\\n10\\r\\n(\\S+)\\r\\n20\\r\\n(\\S+)`, 'g'))].map(m => [+m[1], +m[2]]);
  return [0, 1].map(a => Math.max(...P.map(p => p[a])) - (lay === 'SHEET' ? Math.min(...P.map(p => p[a])) : 0));
};

test('drovokol: поля в паре стоят на одной высоте, «?» их не сдвигает (#258)', async ({page}) => {
  await openEditor(page, URL);
  await page.selectOption('#oSheet', 'own');
  for (const width of [1440, 390, 360]) {
    await page.setViewportSize({width, height: 900});
    const rows = await page.locator('.panel .row2').evaluateAll(rs => rs.map(r => [...r.querySelectorAll('label')].map(l => ({id: l.htmlFor, top: Math.round(l.querySelector('input,select').getBoundingClientRect().top)}))));
    for (const r of rows) for (const f of r) expect(f.top, `${width}: ${f.id}`).toBe(r[0].top);
  }
});

test('drovokol: сборки A и B в одном масштабе при любых профилях (#257)', async ({page}) => {
  await openEditor(page, URL);
  const box = id => page.locator(`${id} svg polygon.metal:not(.hdl)`).evaluate(e => { const r = e.getBoundingClientRect(); return [r.width, r.height, r.top]; });
  const same = async () => { const a = await box('#asmA'), b = await box('#asmB'); a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThan(0.5)); return a; };
  const first = await same();
  await page.locator('#hrows .hrow').first().locator('.hProf').selectOption('5');
  await expect(page.locator('#asmA svg')).toHaveAttribute('data-name', 'A5');
  expect(await same()).toEqual(first);
});

test('drovokol: размещение — вверх узко, вдоль низа низко; смена убирает расчёт (#259)', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.click('#t-nest');
  await expect(page.locator('#oPlace')).toHaveValue('left');
  await expect(page.locator('#oPlace option')).toHaveText(['Вверх по левому краю', 'Вверх по правому краю', 'Вдоль нижнего края', 'Вдоль верхнего края']);
  await calc(page);
  const up = await usedBox(page), cutUp = dxfSize(await dxf(page), 'CUT');
  expect(up[0]).toBeLessThan(200);
  await page.selectOption('#oPlace', 'bottom');
  await expect(page.locator('#nestBox')).toBeEmpty();
  await expect(page.locator('#bDxf')).toBeDisabled();
  await calc(page);
  const low = await usedBox(page), cutLow = dxfSize(await dxf(page), 'CUT');
  expect(low[1]).toBeLessThan(220);   // детали лежат набок (#262); запасная раскладка — 613
  expect(low[0]).toBeGreaterThan(up[0]);
  // «Занято» = край деталей в DXF + отступ 10, вверх до целого
  for (const [box, cut] of [[up, cutUp], [low, cutLow]]) for (const a of [0, 1]) expect(Math.abs(box[a] - cut[a] - 10 - 0.5)).toBeLessThanOrEqual(0.52);
  expect(r.errors).toEqual([]);
});

test('drovokol: обрезок размером с «Занято» принимает заказ; узкий лист — стоймя на картинке и в DXF (#259)', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await calc(page);
  const box = await usedBox(page);
  await page.click('#t-order');
  await page.selectOption('#oSheet', 'own');
  await page.fill('#oSW', String(box[0]));
  await page.fill('#oSL', String(box[1]));
  await calc(page);
  await expect(page.locator('#nestBox figure.sheet')).toHaveCount(1);
  await expect(page.locator('#nestBox .too')).toHaveCount(0);
  for (const part of ['Пл × 1', 'Пп × 1', 'A1-60п × 1', 'У × 3']) await expect(page.locator('#nestBox .stats')).toContainText(part);
  await expect(page.locator('#nestBox .stats')).toContainText(`1 · ${box[0]} × ${box[1]} мм`);
  expect(dxfSize(await dxf(page), 'SHEET')).toEqual(box);
  const pic = await page.locator('#nestBox figure.sheet svg').boundingBox();
  expect(pic.height).toBeGreaterThan(pic.width);
  expect(pic.height).toBeLessThanOrEqual(page.viewportSize().height);   // узкий лист виден целиком, а не во всю ширину страницы
  expect(r.errors).toEqual([]);
});

test('drovokol: несколько листов — «Занято на последнем листе» (#259)', async ({page}) => {
  test.slow();
  await openEditor(page, URL);
  await page.selectOption('#oSheet', '1000x2000');
  for (const id of ['#oPlatesL', '#oPlatesR']) await page.fill(id, '40');
  await calc(page);
  expect(await page.locator('#nestBox figure.sheet').count()).toBeGreaterThan(1);
  await expect(page.locator('#nestBox .stats')).toContainText('Занято на последнем листе');
});

/* ---------- четыре края листа (#260) ---------- */
// крайние точки деталей в DXF: [x0, y0, x1, y1]
const cutBox = txt => {
  const P = [...txt.matchAll(/VERTEX\r\n8\r\nCUT\r\n10\r\n(\S+)\r\n20\r\n(\S+)/g)].map(m => [+m[1], +m[2]]);
  return [0, 1].map(a => Math.min(...P.map(p => p[a]))).concat([0, 1].map(a => Math.max(...P.map(p => p[a]))));
};

test('drovokol: четыре края — полоса той же ширины у своего края, край в имени файла (#260)', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL), got = {};
  await page.click('#t-nest');
  for (const [p, tail] of [['left', ''], ['right', '-sprava'], ['bottom', '-snizu'], ['top', '-sverhu']]) {
    await page.selectOption('#oPlace', p);
    await expect(page.locator('#nestBox'), p).toBeEmpty();
    await expect(page.locator('#bDxf'), p).toBeDisabled();
    await calc(page);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bDxf')]);
    expect(dl.suggestedFilename(), p).toMatch(new RegExp(`^drovokol-5mm-\\d{4}-\\d{2}-\\d{2}${tail}\\.dxf$`));
    got[p] = {used: await usedBox(page), cut: cutBox(fs.readFileSync(await dl.path(), 'utf8'))};
  }
  expect(got.right.used).toEqual(got.left.used);
  expect(got.top.used).toEqual(got.bottom.used);
  // лист 2500 × 1250: у правого и верхнего края детали начинаются не ближе «сторона листа − Занято» от нуля и кончаются в 10 мм от края
  for (const p of ['right', 'top']) [2500, 1250].forEach((side, a) => {
    expect(got[p].cut[a], p).toBeGreaterThanOrEqual(side - got[p].used[a] - 0.01);
    expect(Math.abs(side - 10 - got[p].cut[a + 2]), p).toBeLessThan(0.2);
  });
  for (const p of ['left', 'bottom']) for (const a of [0, 1]) expect(Math.abs(got[p].cut[a] - 10), p).toBeLessThan(0.2);
  expect(r.errors).toEqual([]);
});

test('drovokol: выбранный край помнится после перезагрузки, остальной заказ — нет (#260)', async ({page}) => {
  const r = await openEditor(page, URL);
  await page.fill('#oPlatesL', '4');
  await page.click('#t-nest');
  await page.selectOption('#oPlace', 'top');
  await page.reload();
  await expect(page.locator('#oPlace')).toHaveValue('top');
  await expect(page.locator('#oPlatesL')).toHaveValue('1');
  await calc(page);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bDxf')]);
  expect(dl.suggestedFilename()).toContain('-sverhu.dxf');   // не только список, но и расчёт
  expect(r.errors).toEqual([]);
});

test('drovokol: мусор в памяти браузера или память закрыта — левый край, страница работает (#260)', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  for (const junk of ['{', '"up"', '42', 'null', '{"a":1}', '["top"]', '"toString"']) {
    await page.evaluate(v => localStorage.setItem('md-drv-place', v), junk);
    await page.reload();
    await expect(page.locator('#oPlace'), junk).toHaveValue('left');
  }
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {get() { throw new DOMException('закрыто', 'SecurityError'); }}));
  await page.reload();
  expect(await page.evaluate(() => { try { return !!localStorage; } catch (e) { return 'закрыто'; } })).toBe('закрыто');
  await page.click('#t-nest');
  await expect(page.locator('#oPlace')).toHaveValue('left');
  await page.selectOption('#oPlace', 'right');
  await calc(page);
  await expect(page.locator('#bDxf')).toBeEnabled();
  expect(r.errors).toEqual([]);
});

test('drovokol: подсказка «Размещение» — четыре схемы листа (#260)', async ({page}) => {
  await openEditor(page, URL);
  await page.click('#t-nest');
  await page.click('.qm[data-tip="placement"]');
  await expect(page.locator('#tipfig polygon.sheetbox')).toHaveCount(4);
  await expect(page.locator('#tipfig polygon.hl')).toHaveCount(4);
  await expect(page.locator('#tipfig text')).toHaveText(['слева', 'справа', 'снизу', 'сверху']);
  await expect(page.locator('#tip')).toContainText('С какого края занимать лист');
});

/* ---------- перебор на контурах (#262) ---------- */
test('drovokol: комплект — по ходу расчёта видна найденная полоса, результат не шире запасной (#262)', async ({page}) => {
  test.slow();
  const r = await openEditor(page, URL);
  await page.evaluate(() => { LIMIT.work = 1e9; });   // несколько секунд: строку хода видно
  await page.click('#t-nest');
  await page.click('#nestRun');
  await expect(page.locator('#nestCnt')).toHaveText(/^· \d+ с · полоса \d+ мм$/, {timeout: 20000});
  await expect(page.locator('#nestRun')).toHaveText('Рассчитать', {timeout: 120000});
  const box = await usedBox(page);
  expect(box[0]).toBeLessThanOrEqual(153);   // запасная раскладка комплекта на листе 1250 × 2500 — 153 мм
  expect(r.errors).toEqual([]);
});
