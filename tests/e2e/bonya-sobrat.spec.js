// Мастерская, «Боня — собрать» (#288): любая голова на любом теле, «Что было», «Номера граней», рисование поверх. Только desktop: npx playwright test tests/e2e/bonya-sobrat.spec.js --project=desktop
const {test, expect} = require('@playwright/test');
const fs = require('fs');

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'мастерская — только десктоп; узкий экран — отдельным тестом ниже');

const URL_ = '/workshop-m3k8w/', ID = 'bonya_sobrat';
function watch(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}
const ready = (page, g, t) => page.waitForFunction(([id, g, t]) => typeof OW !== 'undefined' && OW.on && OW.fig === id && OW.o3 && $('loading').hidden && (!g || SB.golova === g && SB.telo === t), [ID, g || 0, t || 0], {timeout: 60000});
const lists = page => page.evaluate(() => ['sbGolova', 'sbTelo'].map(id => [...$(id).options].map(o => +o.value)));
const camera = page => page.evaluate(() => [curCam().position.toArray(), controls.target.toArray(), VIEW.ortho].flat(9).map(x => typeof x === 'number' ? Math.round(x * 100) / 100 : x));
const was = page => page.waitForFunction(() => SB.old && SB.old.visible, null, {timeout: 30000});
const pen = page => page.evaluate(() => { MK.fine = true; $('controls').querySelector('[data-g="edit"]').classList.remove('shut'); renderAll(); });

test('голова и тело меняются по отдельности: счёт граней, адрес, ракурс на месте, после обновления — та же пара', async ({page}) => {
  test.slow();
  const errs = watch(page);
  await page.goto(URL_ + '#f=' + ID);
  await ready(page);
  await expect(page.locator('#figSel')).toHaveValue(ID);
  await expect(page.locator('#modelSel')).toHaveValue('bonya');
  await expect(page.locator('#ttl')).toHaveText('Боня — собрать');
  const [G, T] = await lists(page), g = G[G.length - 1], t = T[T.length - 1];
  expect(await page.evaluate(() => location.hash)).toBe(`#f=${ID}&g=${G[0]}&t=${T[0]}`);
  await page.click('[data-v=side]');
  await page.waitForFunction(() => VIEW.ortho && !camAnim);
  const cam = await camera(page);
  await page.selectOption('#sbGolova', String(g));
  await ready(page, g, T[0]);
  await page.selectOption('#sbTelo', String(t));
  await ready(page, g, t);
  expect(await camera(page)).toEqual(cam);
  expect(await page.evaluate(() => location.hash)).toBe(`#f=${ID}&g=${g}&t=${t}`);
  const n = await page.evaluate(() => [SB.n[0], SB.n[1], SB.P.length]);
  expect(n[0]).toBeLessThanOrEqual(g);
  expect(n[1]).toBeLessThanOrEqual(t);
  expect(n[2]).toBe(n[0] + n[1]);
  await expect(page.locator('#sbSum')).toHaveText(new RegExp(`^${n[0]} \\+ ${n[1]} = ${n[2]} гран`));
  await page.reload();
  await ready(page, g, t);
  // ушли на другую фигуру: списков нет, адрес пары не держит страницу; вернулись — та же пара
  await page.selectOption('#figSel', 'bonya4');
  await page.waitForFunction(() => OW.on && OW.fig === 'bonya4' && OW.o3 && $('loading').hidden);
  for (const id of ['#sbBox', '#wasRow', '#numRow']) await expect(page.locator(id)).toBeHidden();
  expect(await page.evaluate(() => location.hash)).toBe('');
  await page.selectOption('#figSel', ID);
  await ready(page, g, t);
  expect(errs).toEqual([]);
});

test('«Линии граней», «Что было», «Номера граней»: включаются, снимаются и помнятся; прежняя Боня стоит ровно под новой', async ({page}) => {
  test.slow();
  const errs = watch(page), see = () => page.evaluate(() => ({thin: OW.o3.edges.visible, old: !!(SB.old && SB.old.visible), glass: OW.mesh.material.transparent, bold: !!(SB.o3 && SB.o3.g.visible && SB.o3.bold.visible)}));
  await page.goto(URL_ + '#f=' + ID);
  await ready(page);
  expect(await see()).toEqual({thin: true, old: false, glass: false, bold: false});
  await page.locator('#cWas').check();
  await was(page);
  expect(await see()).toEqual({thin: false, old: true, glass: true, bold: true});
  // кончики ушей и веки держатся за точки самой Бони: шесть самых точных углов у новой и прежней — в одном месте
  const same = await page.evaluate(() => { const near = p => Math.min(...SB.oldPts.map(q => mkDist(p, q)));
    return SB.pts.filter(p => p[1] > 780).map(near).sort((a, b) => a - b).slice(0, 6); });
  expect(Math.max(...same)).toBeLessThan(2);
  await page.locator('#cFacet').uncheck();
  expect((await see()).bold).toBe(false);
  await page.locator('#cFacet').check();
  await page.locator('#cFNums').check();
  await page.waitForFunction(() => SB.shown.some(x => x[0] === 'г') && SB.shown.some(x => x[0] === 'т'));
  const few = await page.evaluate(() => SB.shown.length);
  await page.evaluate(() => { const s = SB.spots[SB.N.indexOf('т100')] || SB.spots[SB.spots.length - 1]; focusPart({c: s.p, n: s.n, L: 60}, {size: [280, 1000, 1500]}); });   // приблизили лапку — номера появились и на пальцах
  await page.waitForFunction(() => !camAnim);
  expect(few).toBeLessThan(await page.evaluate(() => SB.P.length / 2));
  await page.reload();
  await ready(page);
  await was(page);
  await expect(page.locator('#cFNums')).toBeChecked();
  await page.locator('#cWas').uncheck();
  await page.locator('#cFNums').uncheck();
  expect(await see()).toEqual({thin: true, old: false, glass: false, bold: false});
  await page.waitForFunction(() => !SB.shown.length && SB.cv.style.display === 'none');
  expect(errs).toEqual([]);
});

test('рисуем при «Что было»: линия липнет к углам, сохраняется с головой и телом, живёт после обновления, файл открывается обратно', async ({page}) => {
  test.slow();
  const errs = watch(page), sent = [];
  await page.route('**/api/save', r => { sent.push(r.request().postDataJSON()); return r.fulfill({json: {file: 'markup/bonya/x.1.json', n: 1}}); });
  await page.goto(URL_ + '#f=' + ID);
  await ready(page);
  await page.locator('#cWas').check();
  await was(page);
  await pen(page);
  await page.click('[data-v=side]');
  await page.waitForFunction(() => VIEW.ortho && !camAnim);
  await page.click('#mk_line');
  // от угла к углу самой большой грани бока: щёлкаем в 5 px от угла — «Магнит» сажает ровно в него
  const P = await page.evaluate(() => { let best = null; SB.P.forEach((p, f) => { if (SB.nr[f][0] < .8) return; const L = p.map(i => SB.pts[i]), d = mkDist(L[0], L[2]); if (!best || d > best.d) best = {d, a: L[0], b: L[2]}; }); return {...best, sa: mkScr(best.a), sb: mkScr(best.b)}; });
  await page.mouse.click(P.sa[0] + 4, P.sa[1] + 3);
  await page.mouse.click(P.sb[0] - 4, P.sb[1] + 3);
  await page.keyboard.press('Enter');
  const line = await page.evaluate(() => ST.mk);
  expect(line).toHaveLength(1);
  expect(Math.hypot(...line[0].pts[0].map((x, k) => x - P.a[k]))).toBeLessThan(.5);
  expect(Math.hypot(...line[0].pts[line[0].pts.length - 1].map((x, k) => x - P.b[k]))).toBeLessThan(.5);
  // обновили страницу — линия на месте
  await page.reload();
  await ready(page);
  expect(await page.evaluate(() => ST.mk.length)).toBe(1);
  await page.click('#bSave');
  await expect.poll(() => sent.length).toBe(1);
  const {dir, base, data} = sent[0], s = await page.evaluate(() => [SB.golova, SB.telo]);
  expect([dir, base]).toEqual(['bonya', ID]);
  expect(data.sobrat).toEqual({fig: ID, golova: s[0], telo: s[1]});
  expect(data.mk).toHaveLength(1);
  // файл — в чистый браузер: открылась та же пара с рисунком
  const file = test.info().outputPath('bonya.json');
  fs.writeFileSync(file, JSON.stringify(data));
  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank');
  await page.goto(URL_ + '#f=bonya4');
  await page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.fig === 'bonya4' && $('loading').hidden);
  await page.setInputFiles('#fileIn', file);
  await ready(page, s[0], s[1]);
  await page.waitForFunction(() => ST.mk.length === 1);
  expect(errs).toEqual([]);
});

test('телефон 390 px: списки и галочки под фигурой, прокрутки вбок нет', async ({page}) => {
  const errs = watch(page);
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(URL_ + '#f=' + ID);
  await ready(page);
  const open = page.locator('#drawerBtn');
  if (await open.isVisible()) await open.click();
  for (const id of ['#sbGolova', '#sbTelo', '#sbSum', '#cWas', '#cFNums']) await expect(page.locator(id)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.locator('#cWas').check();
  await was(page);
  expect(errs).toEqual([]);
});
