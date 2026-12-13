// Мастерская, «Овчарка плюс» (#232): оригинал Meshy и плиты из его граней. Только desktop: npx playwright test tests/e2e/shepherd-plus.spec.js --project=desktop
// #248: «Овчарка плюс 2» — две модели без цвета (хвост вытянут, хвост саблей).
// Нужна модель workshop-m3k8w/models/shepherdplus/shepherd-plus.glb (в git не входит). Нет файла — тесты ПАДАЮТ, не пропускаются.
const {test, expect} = require('@playwright/test');
const fs = require('fs'), path = require('path');
const WS = path.join(__dirname, '../../workshop-m3k8w');
const GLB = path.join(WS, 'models/shepherdplus/shepherd-plus.glb');

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'мастерская — только десктоп; узкий экран — отдельным тестом ниже');
const needModel = () => expect(fs.existsSync(GLB), 'положить shepherd-plus.glb в workshop-m3k8w/models/shepherdplus/').toBe(true);

function watch(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}
const origReady = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.fig === 'shepherdplus_orig' && OW.o3 && $('loading').hidden, null, {timeout: 120000});
const platesReady = (page, id) => page.waitForFunction(id => typeof CUR !== 'undefined' && CUR && !OW.on && ST.fig === id && $('loading').hidden, id, {timeout: 120000});
const dog7Ready = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.id === 'shepherd7_orig' && OW.o3 && $('loading').hidden, null, {timeout: 120000});
const options = page => page.locator('#figSel option').allTextContents();
const DOG = '/workshop-m3k8w/#f=shepherd7_orig';
const ITEMS = ['Овчарка плюс — оригинал', 'Овчарка плюс — оригинал (без цвета)', 'Плиты 1', 'Плиты 2', 'Плиты 3', 'Плиты 4',
  'Овчарка плюс 2 — хвост вытянут', 'Овчарка плюс 2 — хвост саблей'];

test('выбор «Овчарка плюс»: в списке оригинал и плиты, открыт оригинал с текстурой, про линии не жалуется', async ({page}) => {
  test.slow();
  needModel();
  const errs = watch(page), asked = [];
  page.on('request', r => asked.push(r.url()));
  await page.goto(DOG);
  await dog7Ready(page);
  await page.selectOption('#modelSel', 'shepherdplus');
  await origReady(page);
  expect(await options(page)).toEqual(ITEMS);
  await expect(page.locator('#figSel')).toHaveValue('shepherdplus_orig');
  await expect(page.locator('#ttl')).toHaveText('Овчарка плюс');   // заголовок — по имени файла модели, как у коня
  // текстура — на модели, а не только галочка
  await page.waitForFunction(() => OW.o3.tex && OW.mesh.material === OW.o3.basic, null, {timeout: 60000});
  await expect(page.locator('#cOrigTex')).toBeChecked();
  await expect(page.locator('#msg')).not.toContainText('Линии не загрузились');
  expect(asked.filter(u => /shepherdplus\/(lines|removed)\.json/.test(u))).toEqual([]);
  expect(await page.evaluate(() => [OW.F.length / 3, localStorage.getItem('shepherd-fig'), localStorage.getItem('shepherd-dog')])).toEqual([2628, 'shepherdplus_orig', 'shepherd7_orig']);
  expect(errs).toEqual([]);
});

test('«оригинал (без цвета)»: гипс гранями с рёбрами; «Текстура» возвращает цвет и прячет рёбра; у цветного рёбер нет', async ({page}) => {
  test.slow();
  needModel();
  const errs = watch(page);
  await page.goto('/workshop-m3k8w/#f=shepherdplus_orig');
  await origReady(page);
  expect(await page.evaluate(() => !!OW.o3.edges)).toBe(false);
  await page.selectOption('#figSel', 'shepherdplus_gray');
  await page.waitForFunction(() => OW.on && OW.fig === 'shepherdplus_gray' && OW.o3 && OW.o3.tex && $('loading').hidden, null, {timeout: 120000});
  await expect(page.locator('#modelSel')).toHaveValue('shepherdplus');
  await expect(page.locator('#cOrigTex')).not.toBeChecked();
  // гранями: у каждого треугольника свои вершины; рёбра видны; материал — гипс
  const look = () => page.evaluate(() => [!!OW.o3.geo.index, OW.o3.geo.attributes.position.count, OW.o3.edges.visible, OW.mesh.material === OW.o3.plaster]);
  expect(await look()).toEqual([false, 2628 * 3, true, true]);
  await page.locator('#cOrigTex').check();
  expect(await look()).toEqual([false, 2628 * 3, false, false]);
  await page.locator('#cOrigTex').uncheck();
  expect(await look()).toEqual([false, 2628 * 3, true, true]);
  await page.selectOption('#figSel', 'shepherdplusp1');
  await platesReady(page, 'shepherdplusp1');
  expect(errs).toEqual([]);
});

// треугольников в файле GLB — по его же описанию (accessors)
const trisIn = f => { const b = fs.readFileSync(f), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
  return j.meshes.flatMap(m => m.primitives).reduce((n, p) => n + j.accessors[p.indices].count / 3, 0); };
const PLUS2 = [['shepherdplus2_zara', 'Овчарка плюс 2 — хвост вытянут', 'shepherd-plus-2-zara.glb'], ['shepherdplus2_sabre', 'Овчарка плюс 2 — хвост саблей', 'shepherd-plus-2-sabre.glb']];
const fileReady = (page, id) => page.waitForFunction(id => typeof OW !== 'undefined' && OW.on && OW.fig === id && OW.o3 && $('loading').hidden, id, {timeout: 120000});

for (const [id, name, file] of PLUS2) test(`«${name}» (#248): открывается из списка гранями без цвета, треугольников столько же, сколько в файле`, async ({page}) => {
  test.slow();
  needModel();
  const errs = watch(page), n = trisIn(path.join(WS, 'models/shepherdplus', file));
  await page.goto('/workshop-m3k8w/#f=shepherdplus_gray');
  await fileReady(page, 'shepherdplus_gray');
  await page.selectOption('#figSel', {label: name});
  await fileReady(page, id);
  await expect(page.locator('#modelSel')).toHaveValue('shepherdplus');
  await expect(page.locator('#figSel')).toHaveValue(id);
  await expect(page.locator('#ttl')).toHaveText(name);
  expect(n).toBeGreaterThan(2000);
  // гранями, с рёбрами, в гипсе; ни одного треугольника не потеряно
  expect(await page.evaluate(() => [OW.F.length / 3, !!OW.o3.geo.index, OW.o3.geo.attributes.position.count, OW.o3.edges.visible, OW.mesh.material === OW.o3.plaster])).toEqual([n, false, n * 3, true, true]);
  // прежняя модель после новой — как была
  await page.selectOption('#figSel', 'shepherdplus_gray');
  await fileReady(page, 'shepherdplus_gray');
  expect(await page.evaluate(() => OW.F.length / 3)).toBe(2628);
  expect(errs).toEqual([]);
});

test('файла «Овчарки плюс 2» нет: сообщение, на экране остаётся прежняя фигура, а не плиты старой модели (#248)', async ({page}) => {
  test.slow();
  await page.route('**/shepherd-plus-2-*.glb', r => r.fulfill({status: 404, body: ''}));
  await page.goto('/workshop-m3k8w/#f=shepherdplusp2');
  await platesReady(page, 'shepherdplusp2');
  await page.selectOption('#figSel', 'shepherdplus2_sabre');
  await expect(page.locator('#msg')).toContainText('«Овчарка плюс 2 — хвост саблей» не загрузился');
  await platesReady(page, 'shepherdplusp2');
  await expect(page.locator('#figSel')).toHaveValue('shepherdplusp2');
});

test('«Плиты 1»: фигура целиком, высота в размерах 810', async ({page}) => {
  test.slow();
  needModel();
  const errs = watch(page);
  await page.goto('/workshop-m3k8w/#f=shepherdplus_orig');
  await origReady(page);
  await page.selectOption('#figSel', 'shepherdplusp1');
  await platesReady(page, 'shepherdplusp1');
  await expect(page.locator('#modelSel')).toHaveValue('shepherdplus');
  await expect(page.locator('#dH')).toHaveValue('810');
  expect(await page.evaluate(() => [ST.dims.H, ST.base.P.length, Math.round(meshBox(CUR.M3.V).size[1])])).toEqual([810, 2628, 810]);
  expect(errs).toEqual([]);
});

for (const n of [2, 3, 4]) test(`«Плиты ${n}» (слитые грани) открываются: фигура целиком, высота 810 (#233)`, async ({page}) => {
  test.slow();
  const errs = watch(page), id = 'shepherdplusp' + n;
  await page.goto('/workshop-m3k8w/#f=' + id);
  await platesReady(page, id);
  await expect(page.locator('#modelSel')).toHaveValue('shepherdplus');
  await expect(page.locator('#figSel')).toHaveValue(id);
  const [h, plates, built] = await page.evaluate(() => [ST.dims.H, ST.base.P.length, Math.round(meshBox(CUR.M3.V).size[1])]);
  expect(h).toBe(810);
  expect(built).toBe(810);
  expect(plates).toBeLessThan(2628);
  expect(errs).toEqual([]);
});

test('#f=shepherdplusp1 после перезагрузки открывает «Плиты 1»; без ссылки — запомненное', async ({page}) => {
  test.slow();
  await page.goto('/workshop-m3k8w/#f=shepherdplusp1');
  await platesReady(page, 'shepherdplusp1');
  await page.reload();
  await platesReady(page, 'shepherdplusp1');
  await expect(page.locator('#modelSel')).toHaveValue('shepherdplus');
  await expect(page.locator('#figSel')).toHaveValue('shepherdplusp1');
  expect(await options(page)).toEqual(ITEMS);
  await page.goto('about:blank');
  await page.goto('/workshop-m3k8w/');
  await platesReady(page, 'shepherdplusp1');
});

test('назад «Овчарка» — последняя овчарка, «Конь» — конь; снова «Овчарка плюс» — оригинал', async ({page}) => {
  test.slow();
  needModel();
  await page.goto(DOG);
  await dog7Ready(page);
  await page.selectOption('#figSel', 'shepherd7p1');
  await platesReady(page, 'shepherd7p1');
  await page.selectOption('#modelSel', 'shepherdplus');
  await origReady(page);
  await page.selectOption('#figSel', 'shepherdplusp1');
  await platesReady(page, 'shepherdplusp1');
  await page.selectOption('#modelSel', 'shepherd');
  await platesReady(page, 'shepherd7p1');
  await expect(page.locator('#figSel')).toHaveValue('shepherd7p1');
  await page.selectOption('#modelSel', 'shepherdplus');
  await origReady(page);
  expect(await options(page)).toEqual(ITEMS);
  // модели коня в git нет; без неё проверяем только, что выбран конь и список — его
  await page.selectOption('#modelSel', 'horse');
  if (fs.existsSync(path.join(WS, 'models/horse/horse.glb'))) {
    await page.waitForFunction(() => OW.on && OW.fig === 'horse_orig' && $('loading').hidden, null, {timeout: 120000});
    await expect(page.locator('#figSel')).toHaveValue('horse_orig');
    expect((await options(page))[0]).toBe('Конь на стену');
  }
});

test('модели «Овчарки плюс» на сервере нет: сообщение «не загрузился», открываются «Плиты 1»', async ({page}) => {
  test.slow();
  await page.route('**/shepherd-plus.glb', r => r.fulfill({status: 404, body: ''}));
  await page.goto(DOG);
  await dog7Ready(page);
  await page.selectOption('#modelSel', 'shepherdplus');
  await platesReady(page, 'shepherdplusp1');
  await expect(page.locator('#msg')).toContainText('не загрузился');
  await expect(page.locator('#modelSel')).toHaveValue('shepherdplus');
  await expect(page.locator('#figSel')).toHaveValue('shepherdplusp1');
  // и выбрать оригинал ещё раз — снова сообщение, плиты на месте
  await page.selectOption('#figSel', 'shepherdplus_orig');
  await expect(page.locator('#msg')).toContainText('не загрузился');
  await platesReady(page, 'shepherdplusp1');
});

test('модели нет, прямая ссылка на оригинал — не пустой экран', async ({page}) => {
  test.slow();
  await page.route('**/shepherd-plus.glb', r => r.fulfill({status: 404, body: ''}));
  await page.goto('/workshop-m3k8w/#f=shepherdplus_orig');
  await platesReady(page, 'shepherdplusp1');
  await expect(page.locator('#msg')).toContainText('не загрузился');
});

test('узкий экран 390: «Овчарка плюс» открывается, прокрутки вбок нет', async ({page}) => {
  test.slow();
  needModel();
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/workshop-m3k8w/#f=shepherdplus_orig');
  await origReady(page);
  await expect(page.locator('#modelSel')).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.selectOption('#figSel', 'shepherdplusp1');
  await platesReady(page, 'shepherdplusp1');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
