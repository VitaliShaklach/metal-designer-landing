// Мастерская (#200): выбор «Конь / Овчарка», конь внутри мастерской, версии. Только desktop: npx playwright test tests/e2e/model-switch.spec.js --project=desktop
// Модель коня (workshop-m3k8w/models/horse/horse.glb, 53 МБ) в git не входит: без неё тесты с конём пропускаются. Разметка — только в чистом профиле теста.
const {test, expect} = require('@playwright/test');
const fs = require('fs'), path = require('path');
const HORSE = path.join(__dirname, '../../workshop-m3k8w/models/horse');
const LINES = JSON.parse(fs.readFileSync(path.join(HORSE, 'lines.json'), 'utf8')).mk;
const REMOVED = JSON.parse(fs.readFileSync(path.join(HORSE, 'removed.json'), 'utf8'));
const KEY = 'shepherd-mk-file:Конь на стену.glb';   // прежний ключ: под ним разметка Виталия

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'мастерская — только десктоп; узкий экран — отдельным тестом ниже');

function watch(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}
const horseReady = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.fig === 'horse_orig' && ST.ver === 0 && OW.o3 && OW.o3.mask && $('loading').hidden, null, {timeout: 120000});
const dogReady = (page, id) => page.waitForFunction(id => typeof CUR !== 'undefined' && CUR && !OW.on && ST.fig === id && $('loading').hidden, id, {timeout: 120000});
// Овчарка 7 — оригинал открывается в режиме обводки (OW), не как обычная фигура
const dog7Ready = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.id === 'shepherd7_orig' && OW.o3 && $('loading').hidden, null, {timeout: 120000});
const DOG = '/workshop-m3k8w/#f=shepherd7_orig';
// #213: версии — файлы markup/horse (.1–.21); круги плит подписаны по markup/horse/plates.json (у 5 и 6 записи нет — подписи нет)
const MARKS = Array.from({length: 28}, (_, i) => 'Разметка ' + (i + 1) + (i === 21 ? ' (из плит 9)' : i === 25 ? ' (лобик из .18, без кончика уха)' : i === 26 ? ' (узел 5, за ухом, кончик уха)' : i === 27 ? ' (узел 5, за ухом, слияния)' : ''));   // #217: у .22, .26–.28 пометка из файла
const PLATES = ['Плиты 1. Из разметки (10)', 'Плиты 2. Из разметки (10)', 'Плиты 3. Из разметки 15', 'Плиты 4. Из разметки 15', 'Плиты 5', 'Плиты 6', 'Плиты 7. Из разметки 18', 'Плиты 8. Из разметки 21', 'Плиты 9. Из разметки 21', 'Плиты 10. Из разметки 26', 'Плиты 11. Из разметки 27', 'Плиты 12. Из разметки 28',
  // круги 21–37 (#206) добавлены в мастерскую позже, список здесь отставал
  ...Array.from({length: 17}, (_, i) => 'Плиты ' + (i + 21) + '. Из разметки 26')];
const MARK21 = JSON.parse(fs.readFileSync(path.join(__dirname, '../../workshop-m3k8w/markup/horse/Конь на стену.21.json'), 'utf8')).mk;
const MARK15 = JSON.parse(fs.readFileSync(path.join(__dirname, '../../workshop-m3k8w/markup/horse/Конь на стену.15.json'), 'utf8')).mk;
// «Сохранить» в тестах не должен писать в настоящий каталог markup/: сервер «не отвечает» (404, как на опубликованном сайте) — файл скачивается
const noServer = page => page.route('**/api/save', r => r.fulfill({status: 404, body: ''}));
const options = page => page.locator('#figSel option').allTextContents();
const count = page => page.evaluate(() => ST.mk.length);
const stored = (page, key = KEY) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const pick = (page, sel, v) => page.selectOption(sel, v);

test('мастерская по умолчанию открывает Овчарку 7 — оригинал по ссылке; список — только Овчарки; «Название» спрятано, на его месте выбор модели', async ({page}) => {
  const errs = watch(page);
  await page.goto(DOG);
  await dog7Ready(page);
  await expect(page.locator('#modelSel')).toBeVisible();
  await expect(page.locator('#modelSel')).toHaveValue('shepherd');
  await expect(page.locator('#modelSel option')).toHaveText(['Конь', 'Овчарка', 'Овчарка плюс', 'Боня']);   // #232: третья модель, #287: четвёртая
  await expect(page.locator('#mName')).toBeHidden();
  await expect(page.locator('#figSel')).toHaveValue('shepherd7_orig');
  expect(await options(page)).toEqual(['Овчарка 7 — оригинал', 'Разметка 14', 'Плиты 1. Из разметки 14']);
  expect(errs).toEqual([]);
});

test('узкий экран 390: выбор модели виден, прокрутки вбок нет', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(DOG);
  await dog7Ready(page);
  await expect(page.locator('#modelSel')).toBeInViewport();
  await expect(page.locator('#mName')).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('модели коня на сервере нет: сообщение, прежняя фигура на месте; прямая ссылка — не пустой экран', async ({page}) => {
  await page.route('**/horse.glb', r => r.fulfill({status: 404, body: ''}));
  await page.goto(DOG);
  await dog7Ready(page);
  await pick(page, '#modelSel', 'horse');
  await expect(page.locator('#msg')).toContainText('не загрузил');
  await expect(page.locator('#modelSel')).toHaveValue('shepherd');
  await expect(page.locator('#figSel')).toHaveValue('shepherd7_orig');
  await expect(page.locator('#loading')).toBeHidden();
  await page.goto('about:blank');
  await page.goto('/workshop-m3k8w/#f=horse_orig');
  await page.waitForFunction(() => $('loading').hidden, null, {timeout: 120000});
  await expect(page.locator('#msg')).toContainText('не загрузил');
});

test('пока качается модель коня, выбрали овчарку — конь поверх не ложится', async ({page}) => {
  let release;
  const gate = new Promise(r => { release = r; });
  await page.route('**/horse.glb', async r => { await gate; await r.fulfill({status: 200, body: fs.existsSync(path.join(HORSE, 'horse.glb')) ? fs.readFileSync(path.join(HORSE, 'horse.glb')) : ''}); });
  await page.goto(DOG);
  await dog7Ready(page);
  await pick(page, '#modelSel', 'horse');
  await expect(page.locator('#figSel')).toHaveValue('horse_orig');
  await pick(page, '#modelSel', 'shepherd');
  await dog7Ready(page);
  const done = page.waitForResponse('**/horse.glb', {timeout: 60000});
  release();
  await done;
  await page.waitForTimeout(4000);
  expect(await page.evaluate(() => [OW.on, OW.id, $('figSel').value, $('modelSel').value, $('loading').hidden])).toEqual([true, 'shepherd7_orig', 'shepherd7_orig', 'shepherd', true]);
});

test.describe('конь', () => {
  test.skip(!fs.existsSync(path.join(HORSE, 'horse.glb')), 'нет workshop-m3k8w/models/horse/horse.glb — модель в git не входит');

  // клик «Ластиком» по первому штриху, чья сторона видна на холсте
  async function eraseOne(page) {
    const at = await page.evaluate(() => {
      curCam().updateMatrixWorld();
      for (const s of ST.mk) for (let i = 1; i < s.pts.length; i++) {
        const p = s.pts[i - 1].map((x, k) => (x + s.pts[i][k]) / 2), [x, y] = mkScr(p);
        if (document.elementFromPoint(x, y) !== renderer.domElement) continue;
        const h = owPick({clientX: x, clientY: y});
        if (h && Math.hypot(...h.p.map((v, k) => v - p[k])) < 2) return [x, y];
      }
      return null;
    });
    expect(at, 'видимая линия').not.toBeNull();
    await page.evaluate(() => { MK.fine = true; $('controls').querySelector('[data-g="edit"]').classList.remove('shut'); renderAll(); });
    await page.click('#mk_erase');
    await page.mouse.click(at[0], at[1]);
  }

  test('мастерская без ссылки и с чистым браузером открывает «Конь на стену»', async ({page}) => {
    test.slow();
    const errs = watch(page);
    await page.goto('/workshop-m3k8w/');
    await horseReady(page);
    await expect(page.locator('#modelSel')).toHaveValue('horse');
    await expect(page.locator('#figSel')).toHaveValue('horse_orig');
    expect(errs).toEqual([]);
  });

  test('мастерская открывает коня из models/horse; чистый браузер — линии из lines.json; «Конь» → «Овчарка» → «Конь»', async ({page}) => {
    test.slow();
    const errs = watch(page);
    let glb = 0;
    page.on('request', r => { if (r.url().endsWith('/horse.glb')) glb++; });
    await page.goto('/workshop-m3k8w/#f=horse_orig');
    await horseReady(page);
    await expect(page.locator('#modelSel')).toHaveValue('horse');
    await expect(page.locator('#figSel')).toHaveValue('horse_orig');
    expect(await options(page)).toEqual(['Конь на стену', ...MARKS, ...PLATES]);
    await expect(page.locator('#ttl')).toHaveText('Конь на стену');
    expect(await page.evaluate(() => [ST.edit, $('cEdit').checked, OW.calkaOn, localStorage.getItem('shepherd-fig'), mkKey(mkFig())])).toEqual([true, true, false, 'horse_orig', KEY]);
    expect(await count(page)).toBe(LINES.length);
    expect((await stored(page)).length).toBe(LINES.length);
    // #201: галочка «Сетка пола» на коне
    await page.uncheck('#cGrid');
    expect(await page.evaluate(() => GRID.visible)).toBe(false);
    await page.check('#cGrid');
    expect(await page.evaluate(() => GRID.visible)).toBe(true);
    await pick(page, '#modelSel', 'shepherd');
    await dog7Ready(page);
    expect(await options(page)).toEqual(['Овчарка 7 — оригинал', 'Разметка 14', 'Плиты 1. Из разметки 14']);
    expect(await count(page), 'разметка коня не переехала на овчарку').toBe(0);
    await pick(page, '#modelSel', 'horse');
    await horseReady(page);
    expect(await count(page)).toBe(LINES.length);
    expect(glb, 'модель качается один раз').toBe(1);
    expect(errs).toEqual([]);
  });

  test('разметка уже в браузере открывается как есть: стёртое не возвращается, удалённые кривые уходят; очищенная остаётся пустой', async ({page}) => {
    test.slow();
    const own = {k: 'line', pts: [[10, 100, 100], [20, 130, 100]]}, mine = LINES.slice(5).concat([own]);
    await page.goto(DOG);
    await dog7Ready(page);
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(mine.concat([{k: 'line', pts: REMOVED[0].pts}]))]);
    await page.goto('/workshop-m3k8w/#f=horse_orig');
    await page.reload();
    await horseReady(page);
    expect(await count(page)).toBe(mine.length);
    expect((await stored(page)).at(-1)).toEqual(own);
    await page.evaluate(() => { mkSet([]); });
    await page.reload();
    await horseReady(page);
    expect(await count(page)).toBe(0);
    expect(await stored(page)).toEqual([]);
  });

  test('овчарка, выбранная последней, возвращается по «Овчарка» — и после захода на коня', async ({page}) => {
    test.slow();
    await page.goto(DOG);
    await dog7Ready(page);
    await pick(page, '#figSel', 'shepherd7p1');
    await dogReady(page, 'shepherd7p1');
    await page.goto('/workshop-m3k8w/#f=horse_orig');
    await page.reload();
    await horseReady(page);
    await pick(page, '#modelSel', 'shepherd');
    await dogReady(page, 'shepherd7p1');
    await expect(page.locator('#figSel')).toHaveValue('shepherd7p1');
  });

  test('сразу после «Сохранить» «Очистить разметку» чистит новую версию, а не основную', async ({page}) => {
    test.slow();
    await noServer(page);
    await page.goto('/workshop-m3k8w/#f=horse_orig');
    await horseReady(page);
    const n = await count(page);
    await page.evaluate(() => { $('controls').querySelector('[data-g="edit"]').classList.remove('shut'); MK.fine = true; renderAll(); });
    await Promise.all([page.waitForEvent('download'), page.click('#bSave')]);
    await page.click('#bMkClear');
    expect((await stored(page)).length, 'основная разметка цела').toBe(n);
    expect(await stored(page, 'shepherd-mk-horse_orig.29')).toEqual([]);
  });

  test('«Овчарка» возвращает и к «Овчарка 7 — оригинал»', async ({page}) => {
    test.slow();
    await page.goto(DOG);
    const dog7 = () => dog7Ready(page);
    await dog7();
    await pick(page, '#modelSel', 'horse');
    await horseReady(page);
    await pick(page, '#modelSel', 'shepherd');
    await dog7();
    await expect(page.locator('#figSel')).toHaveValue('shepherd7_orig');
  });

  test('«Разметка 15» открывается с теми же линиями, что в файле Конь на стену.15.json', async ({page}) => {
    test.slow();
    const errs = watch(page);
    await page.goto('/workshop-m3k8w/#f=horse_orig');
    await horseReady(page);
    await pick(page, '#figSel', 'ver:horse_orig:15');
    await page.waitForFunction(() => ST.ver === 15 && OW.on && $('loading').hidden, null, {timeout: 120000});
    expect(await count(page)).toBe(MARK15.length);
    expect(await page.evaluate(() => owJSON().mk), 'линии те же, что в файле').toEqual(MARK15);
    expect(errs).toEqual([]);
  });

  test('версии: «Сохранить» без сервера → «Разметка 29» и скачанный файл; стёртое в версии — в основной на месте; F5; «Разметка 29» после F5 нет', async ({page}) => {
    test.slow();
    await noServer(page);
    const errs = watch(page);
    await page.goto('/workshop-m3k8w/#f=horse_orig');
    await horseReady(page);
    const n = await count(page);
    let [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bSave')]);
    expect(dl.suggestedFilename()).toBe('Конь на стену.29.json');
    await expect(page.locator('#msg')).toContainText('файл только скачан');
    const j = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    expect([j.ow.src, j.ow.id, j.mk.length]).toEqual(['file', 'Конь на стену.glb', n]);
    await expect(page.locator('#figSel')).toHaveValue('ver:horse_orig:29');
    expect(await options(page)).toEqual(['Конь на стену', ...MARKS, 'Разметка 29', ...PLATES]);
    // #202: «Ластик» в версии
    await eraseOne(page);
    const left = await count(page);
    expect(left).toBeLessThan(n);
    await pick(page, '#figSel', 'horse_orig');
    await horseReady(page);
    expect(await count(page), 'в основной штрих на месте').toBe(n);
    await pick(page, '#figSel', 'ver:horse_orig:29');
    await page.waitForFunction(() => ST.ver === 29 && OW.on && $('loading').hidden, null, {timeout: 120000});
    expect(await count(page)).toBe(left);
    await page.reload();
    await horseReady(page);
    await expect(page.locator('#figSel')).toHaveValue('horse_orig');
    expect(await count(page)).toBe(n);
    // версия, которую сервер не записал, живёт до перезагрузки: после F5 её нет, файлы на месте
    expect(await options(page)).toEqual(['Конь на стену', ...MARKS, ...PLATES]);
    await pick(page, '#figSel', 'ver:horse_orig:21');
    await page.waitForFunction(() => ST.ver === 21 && OW.on && $('loading').hidden, null, {timeout: 120000});
    expect(await count(page)).toBe(MARK21.length);
    await expect(page.locator('#ttl')).toHaveText('Конь на стену');
    [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bSave')]);
    expect(dl.suggestedFilename()).toBe('Конь на стену.29.json');
    expect(await options(page)).toEqual(['Конь на стену', ...MARKS, 'Разметка 29', ...PLATES]);
    await pick(page, '#modelSel', 'shepherd');
    await dog7Ready(page);
    expect((await options(page)).some(t => t.startsWith('Конь'))).toBe(false);
    expect(errs, 'только два подставных 404 от «Сохранить» (по одному на сохранение)').toEqual(Array(2).fill('Failed to load resource: the server responded with a status of 404 (Not Found)'));
  });
});
