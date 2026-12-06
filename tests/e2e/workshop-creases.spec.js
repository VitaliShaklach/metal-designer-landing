// Мастерская (#193): галочка «Изломы» — рёбра модели под углом от «Угол от», голубой лентой; «Магнит» тянет к видимым изломам. Только desktop:
// npx playwright test tests/e2e/workshop-creases.spec.js --project=desktop
// Модель коня (workshop-m3k8w/models/horse/horse.glb, 53 МБ) в git не входит: без неё тесты с конём пропускаются.
const {test, expect} = require('@playwright/test');
const fs = require('fs'), path = require('path');
const HORSE_GLB = path.join(__dirname, '../../workshop-m3k8w/models/horse/horse.glb');

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'мастерская — только десктоп');
test.beforeEach(({page}) => page.addInitScript(() => addEventListener('DOMContentLoaded', () => document.querySelectorAll('#mkBox details').forEach(d => { d.open = true; }))));   // #218: секции-выпадашки разметки закрыты по умолчанию — тест открывает их, как Виталий руками

const DOG = '/workshop-m3k8w/#f=shepherd7_orig', HORSE = '/workshop-m3k8w/#f=horse_orig';
const dog7Ready = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.id === 'shepherd7_orig' && OW.o3 && OW.o3.mask && $('loading').hidden, null, {timeout: 120000});
const horseReady = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.fig === 'horse_orig' && ST.ver === 0 && OW.o3 && OW.o3.mask && $('loading').hidden, null, {timeout: 120000});
function watch(page) {
  const errs = [], logs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); if (/^изломы: \d+ рёбер, \d+ мс$/.test(m.text())) logs.push(m.text()); });
  return {errs, logs};
}
// чистый браузер, «Править фигуру», раздел «Редактор» раскрыт, инструменты разметки видны (MK.fine — у headless нет точного указателя)
async function open(page, url, ready, clear = true) {
  // тот же адрес с #f= — переход внутри страницы, без перезагрузки: перезагружаем сами
  if (clear) { await page.goto(url); await page.evaluate(() => localStorage.clear()); }
  await page.reload();
  await ready(page);
  await page.evaluate(() => { const c = $('cEdit'); c.checked = true; c.dispatchEvent(new Event('change')); MK.fine = true; $('controls').querySelector('[data-g="edit"]').classList.remove('shut'); renderAll(); });
}
const fill = async (page, id, v) => { await page.fill('#' + id, String(v)); await page.dispatchEvent('#' + id, 'change'); };
const creaseReady = page => page.waitForFunction(() => OW.crease && !OW.crease.busy && OW.crease.seg && OW.crease.g && $('loading').hidden, null, {timeout: 120000});
const segN = page => page.evaluate(() => OW.crease.seg.length / 6);
async function tipText(page, sel) {
  await page.hover(sel);
  await expect(page.locator('#tipBox')).toBeVisible();
  return page.locator('#tipBox').textContent();
}

test('Овчарка 7: «Изломы» выключены — полей нет; включить — поля, лента; угол 30 — меньше; перезагрузка — 30; углы не пересчитываются; «?»', async ({page}) => {
  test.slow();
  const {errs, logs} = watch(page);
  await open(page, DOG, dog7Ready);
  await expect(page.locator('#cCrease')).not.toBeChecked();
  await expect(page.locator('#thr-creaseAng')).toBeHidden();
  await expect(page.locator('#thr-creaseLen')).toBeHidden();
  await expect(page.locator('#cCreaseFree')).toBeHidden();
  expect(await page.evaluate(() => OW.crease)).toBe(null);
  await page.check('#cCrease');
  await creaseReady(page);
  await expect(page.locator('#thr-creaseAng')).toBeVisible();
  await expect(page.locator('#thr-creaseAng')).toHaveValue('10');
  await expect(page.locator('#thr-creaseLen')).toHaveValue('15');
  await expect(page.locator('#thrBox')).toContainText('Угол от, °');
  await expect(page.locator('#thrBox')).toContainText('Обрывки короче, мм');
  await expect(page.locator('#cCreaseFree')).toBeVisible();
  await expect(page.locator('#cCreaseFree')).not.toBeChecked();
  const n10 = await segN(page);
  expect(n10).toBeGreaterThan(0);
  expect(await page.evaluate(() => OW.crease.g.parent === root)).toBe(true);
  await expect(page.locator('#creaseNote')).toHaveText(/^Изломов: [\d\s ]+ отрез(ок|ка|ков)$/);
  await page.click('.vbar [data-v="front"]');
  await page.waitForTimeout(500);
  await page.locator('#stage').screenshot({path: 'test-results/creases-chest.png'});
  // угол 30 — отрезков меньше; обрывки 100 мм — меньше, чем 15
  await fill(page, 'thr-creaseAng', 30);
  const n30 = await segN(page);
  expect(n30).toBeLessThan(n10);
  await fill(page, 'thr-creaseLen', 100);
  expect(await segN(page)).toBeLessThan(n30);
  await fill(page, 'thr-creaseLen', 15);
  expect(await segN(page)).toBe(n30);
  await fill(page, 'thr-creaseAng', 50);
  await expect(page.locator('#thr-creaseAng')).toHaveValue('30');
  expect(logs.length).toBe(1);
  // галочка выключена — ленты нет, поля спрятаны
  await page.uncheck('#cCrease');
  expect(await page.evaluate(() => !OW.crease.g)).toBe(true);
  await expect(page.locator('#thr-creaseAng')).toBeHidden();
  await page.check('#cCrease');
  expect(await page.evaluate(() => !!OW.crease.g)).toBe(true);
  expect(logs.length).toBe(1);
  // «?» у галочек — тексты из тикета
  expect(await tipText(page, '#creaseGrp > label .tip')).toBe('Показывает голубым, где форма ломается под углом от „Угол от“ — даже где на текстуре шва нет. 5° — видно и слабые изломы, 25° — только резкие. Обрывки короче „Обрывки короче“ не показываются. „Магнит“ тянет точку линии к видимому излому.');
  expect(await tipText(page, '#creaseBox label .tip')).toBe('Прятать изломы, по которым уже проведена ваша линия (ближе „Линия дальше“) — видно, что осталось разметить.');
  // перезагрузка: угол помнится, галочка — снова выключена (по умолчанию)
  await open(page, DOG, dog7Ready, false);
  await expect(page.locator('#cCrease')).not.toBeChecked();
  await page.check('#cCrease');
  await creaseReady(page);
  await expect(page.locator('#thr-creaseAng')).toHaveValue('30');
  expect(await segN(page)).toBe(n30);
  expect(errs).toEqual([]);
});

test('Овчарка 7: «Только без линии» прячет излом под линией; переключение калек — без ошибок, разметка на месте', async ({page}) => {
  test.slow();
  const {errs} = watch(page);
  await open(page, DOG, dog7Ready);
  await page.check('#cCrease');
  await creaseReady(page);
  const n = await segN(page);
  // линия по первому отрезку излома
  await page.evaluate(() => { const S = OW.crease.seg; mkDo(mkPush, [{k: 'line', pts: [[S[0], S[1], S[2]], [S[3], S[4], S[5]]].map(p => p.map(v => +v.toFixed(2)))}]); renderAll(); });
  await page.check('#cCreaseFree');
  const nf = await segN(page);
  expect(nf).toBeLessThan(n);
  await page.uncheck('#cCreaseFree');
  expect(await segN(page)).toBe(n);
  const mk0 = await page.evaluate(() => mkSave(ST.mk));
  // калька: «Текстура» ↔ фото ↔ выключена — лента и разметка на месте
  const opts = await page.locator('#traceSel option').evaluateAll(o => o.map(x => x.value));
  for (const v of opts) { await page.selectOption('#traceSel', v); await page.waitForTimeout(300); expect(await page.evaluate(() => !!OW.crease.g && OW.crease.g.parent === root)).toBe(true); }
  await page.uncheck('#cTrace');
  expect(await page.evaluate(() => !!OW.crease.g)).toBe(true);
  await page.check('#cTrace');
  expect(await page.evaluate(() => mkSave(ST.mk))).toBe(mk0);
  expect(errs).toEqual([]);
});

// точка в 2 мм от видимого излома (поперёк ребра, по поверхности) — на экране; находит отрезок, к которому смотрит камера и до которого луч доходит
const nearCrease = page => page.evaluate(() => {
  const S = OW.crease.seg, N = S.nrm, cam = curCam().position;
  for (let o = 0; o < S.length; o += 6 * 7) {
    const a = [S[o], S[o+1], S[o+2]], b = [S[o+3], S[o+4], S[o+5]], u = b.map((x, k) => x - a[k]), L = Math.hypot(...u); if (L < 3) continue;
    const n = [N[o], N[o+1], N[o+2]], m = a.map((x, k) => (x + b[k]) / 2), v = [cam.x - m[0], cam.y - m[1], cam.z - m[2]], vl = Math.hypot(...v);
    if ((n[0]*v[0] + n[1]*v[1] + n[2]*v[2]) / vl < .7) continue;
    let t = [n[1]*u[2] - n[2]*u[1], n[2]*u[0] - n[0]*u[2], n[0]*u[1] - n[1]*u[0]]; const tl = Math.hypot(...t); t = t.map(x => x / tl);
    const p = m.map((x, k) => x + t[k] * 2), [x, y] = mkScr(p), r = renderer.domElement.getBoundingClientRect(); if (x < r.left + 20 || x > r.right - 20 || y < r.top + 20 || y > r.bottom - 20) continue;
    const h = owPick({clientX: x, clientY: y}); if (!h || Math.hypot(h.p[0] - p[0], h.p[1] - p[1], h.p[2] - p[2]) > 1) continue;
    return {x, y, a, b};
  }
  return null;
});
const distSeg = (p, a, b) => { const u = b.map((x, k) => x - a[k]), w = p.map((x, k) => x - a[k]), t = Math.max(0, Math.min(1, (w[0]*u[0] + w[1]*u[1] + w[2]*u[2]) / (u[0]**2 + u[1]**2 + u[2]**2))); return Math.hypot(...w.map((x, k) => x - u[k] * t)); };

test('«Магнит»: клик «Линией» в 2 мм от видимого излома — точка на изломе; галочка выключена — где кликнули', async ({page}) => {
  test.slow();
  const {errs} = watch(page);
  await open(page, DOG, dog7Ready);
  await page.uncheck('#cTrace');
  await page.check('#cCrease');
  await creaseReady(page);
  await page.click('#mk_line');
  const q = await nearCrease(page);
  expect(q).not.toBe(null);
  await page.mouse.click(q.x, q.y);
  const p1 = await page.evaluate(() => ST.mkCur.pts[0]);
  expect(distSeg(p1, q.a, q.b)).toBeLessThan(0.5);
  await page.keyboard.press('Escape');
  await page.evaluate(() => { ST.mkCur = null; MK.ver++; renderAll(); });
  await page.uncheck('#cCrease');
  await page.mouse.click(q.x, q.y);
  const p2 = await page.evaluate(() => ST.mkCur.pts[0]);
  expect(distSeg(p2, q.a, q.b)).toBeGreaterThan(1.5);
  expect(errs).toEqual([]);
});

test('смена модели: лента прошлой уходит, углы — заново для новой', async ({page}) => {
  test.slow();
  const {errs, logs} = watch(page);
  await open(page, DOG, dog7Ready);
  await page.check('#cCrease');
  await creaseReady(page);
  await page.evaluate(() => { window.__g = OW.crease.g; });
  await page.selectOption('#figSel', 'shepherd7p1');
  await page.waitForFunction(() => !OW.on && $('loading').hidden, null, {timeout: 120000});
  expect(await page.evaluate(() => [OW.crease, window.__g.parent])).toEqual([null, null]);
  await expect(page.locator('#creaseGrp')).toBeHidden();
  await page.selectOption('#figSel', 'shepherd7_orig');
  await dog7Ready(page);
  await page.evaluate(() => { const c = $('cEdit'); c.checked = true; c.dispatchEvent(new Event('change')); renderAll(); });
  await creaseReady(page);
  expect(await page.evaluate(() => OW.crease.o3 === OW.o3 && OW.crease.g !== window.__g && OW.crease.g.parent === root)).toBe(true);
  expect(logs.length).toBe(2);
  expect(errs).toEqual([]);
});

test('конь, 10°: изломы уха и лба есть; первый расчёт ≤ 5 с', async ({page}) => {
  test.skip(!fs.existsSync(HORSE_GLB), 'нет модели коня (horse.glb не в git)');
  test.slow();
  const {errs, logs} = watch(page);
  await open(page, HORSE, horseReady);
  await page.check('#cCrease');
  await creaseReady(page);
  const r = await page.evaluate(() => { const S = OW.crease.seg, B = OW.box; let top = 0, brow = 0; for (let i = 0; i < S.length; i += 3) { const y = (S[i+1] - B.min[1]) / B.size[1]; if (y > .9) top++; else if (y > .7) brow++; } return {ms: OW.crease.ms, n: S.length / 6, top, brow}; });
  test.info().annotations.push({type: 'изломы коня', description: `${r.n} отрезков, первый расчёт ${r.ms} мс`});
  if (r.ms > 5000) test.info().annotations.push({type: 'warning', description: `первый расчёт ${r.ms} мс > 5000`});
  expect(r.top).toBeGreaterThan(0);
  expect(r.brow).toBeGreaterThan(0);
  expect(r.ms).toBeLessThanOrEqual(5000);
  expect(logs.length).toBe(1);
  // смена угла на коне — только отбор и лента, углы не пересчитываются (план, Review Focus 4: не дольше 200 мс)
  const dt = await page.evaluate(() => { const i = $('thr-creaseAng'), t = performance.now(); i.value = 20; i.dispatchEvent(new Event('change')); return performance.now() - t; });
  test.info().annotations.push({type: 'изломы коня', description: `смена угла: ${Math.round(dt)} мс`});
  expect(dt).toBeLessThanOrEqual(200);
  expect(logs.length).toBe(1);
  await fill(page, 'thr-creaseAng', 10);
  await page.click('.vbar [data-v="front"]');
  await page.waitForTimeout(500);
  await page.locator('#stage').screenshot({path: 'test-results/creases-horse.png'});
  expect(errs).toEqual([]);
});
