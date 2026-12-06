// Мастерская (#207): раздел «Пороги» и кнопка «Где нет линии». Только desktop: npx playwright test tests/e2e/workshop-miss.spec.js --project=desktop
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
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}
// чистый браузер, «Править фигуру», раздел «Редактор» раскрыт, инструменты разметки видны (MK.fine — у headless нет точного указателя)
async function open(page, url, ready) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await ready(page);
  await prepare(page);
}
async function prepare(page) {
  await page.evaluate(() => { const c = $('cEdit'); c.checked = true; c.dispatchEvent(new Event('change')); MK.fine = true; $('controls').querySelector('[data-g="edit"]').classList.remove('shut'); renderAll(); });
}
const fill = async (page, id, v) => { await page.fill('#' + id, String(v)); await page.dispatchEvent('#' + id, 'change'); };
// «?» элемента: при наведении — текст подсказки
async function tipText(page, sel) {
  await page.hover(sel);
  await expect(page.locator('#tipBox')).toBeVisible();
  return page.locator('#tipBox').textContent();
}

test('«Пороги»: поля из OW_THR, ерунда откатывается к допустимому, значение помнится после перезагрузки; у раздела «?»', async ({page}) => {
  const errs = watch(page);
  await open(page, DOG, dog7Ready);
  await expect(page.locator('#thr-missLen')).toBeVisible();
  await expect(page.locator('#thr-missLen')).toHaveValue('15');
  await expect(page.locator('#thr-missGap')).toHaveValue('3');
  await expect(page.locator('#thrBox')).toContainText('Кусок шва от, мм');
  await expect(page.locator('#thrBox')).toContainText('Линия дальше, мм');
  await fill(page, 'thr-missLen', -5);
  await expect(page.locator('#thr-missLen')).toHaveValue('5');
  await fill(page, 'thr-missGap', 1000);
  await expect(page.locator('#thr-missGap')).toHaveValue('10');
  await fill(page, 'thr-missLen', 40);
  await page.reload();
  await dog7Ready(page);
  await prepare(page);
  await expect(page.locator('#thr-missLen')).toHaveValue('40');
  await expect(page.locator('#thr-missGap')).toHaveValue('10');
  expect(await tipText(page, '#thrGrp .tip')).toBe('Числа для кнопок разметки: миллиметры и градусы. Введите своё — запомнится и после перезагрузки. Ерунда в поле — вернётся ближайшее допустимое число.');
  expect(errs).toEqual([]);
});

// ---------- «Где нет линии» ----------
const missN = page => page.evaluate(() => OW.miss && OW.miss.on ? OW.miss.pieces.length : -1);
async function runMiss(page) {
  await page.click('#bMiss');
  await page.waitForFunction(() => OW.miss && OW.miss.on && $('loading').hidden, null, {timeout: 120000});
}
// «провели линию» по куску: штрих карандаша по точкам куска (через 2 мм вдоль его длины) — тем же путём, что разметка из файла (mkDo(mkPush), owMkPut)
const drawAlong = (page, i) => page.evaluate(i => {
  const q = OW.miss.pieces[i], P = q.pts, n = P.length / 3, far = j => { let b = j, bd = -1; for (let k = 0; k < n; k++) { const d = (P[k*3]-P[j*3])**2 + (P[k*3+1]-P[j*3+1])**2 + (P[k*3+2]-P[j*3+2])**2; if (d > bd) { bd = d; b = k; } } return b; };
  const A = far(0), B = far(A), a = [P[A*3], P[A*3+1], P[A*3+2]], u = [P[B*3]-a[0], P[B*3+1]-a[1], P[B*3+2]-a[2]], L = Math.hypot(...u), t = k => ((P[k*3]-a[0])*u[0] + (P[k*3+1]-a[1])*u[1] + (P[k*3+2]-a[2])*u[2]) / L;
  const bins = new Map(); for (let k = 0; k < n; k++) { const b = Math.round(t(k) / 2); if (!bins.has(b)) bins.set(b, [P[k*3], P[k*3+1], P[k*3+2]]); }
  const pts = [...bins.keys()].sort((x, y) => x - y).map(b => bins.get(b).map(v => +v.toFixed(2)));
  mkDo(mkPush, [{k: 'pen', pts}]); renderAll(); return {at: q.at, len: q.len};
}, i);

test('конь (тёмные швы): «Где нет линии» → счётчик, ◀ ▶, порог без нового облака, проведённая линия гасит кусок', async ({page}) => {
  test.skip(!fs.existsSync(HORSE_GLB), 'нет модели коня (horse.glb не в git)');
  test.slow();
  const errs = watch(page), clouds = [];
  page.on('console', m => { if (/^«Где нет линии»: облако швов/.test(m.text())) clouds.push(m.text()); });
  await open(page, HORSE, horseReady);
  await expect(page.locator('#bMiss')).toBeEnabled();
  await expect(page.locator('#cSeamDark')).toBeChecked();
  await runMiss(page);
  const n = await missN(page);
  expect(n).toBeGreaterThan(0);
  expect(await page.evaluate(() => OW.miss.dark)).toBe(true);
  await expect(page.locator('#missNote')).toHaveText(new RegExp('^Без линии: ' + n + ' кус(ок|ка|ков), \\d+,\\d\\d м$'));
  await expect(page.locator('#missNo')).toHaveText('П1 из ' + n);
  await page.click('#bMissNext');
  await expect(page.locator('#missNo')).toHaveText('П2 из ' + n);
  await page.click('#bMissPrev');
  await page.click('#bMissPrev');
  await expect(page.locator('#missNo')).toHaveText('П' + n + ' из ' + n);
  expect(await page.evaluate(() => !!OW.miss.g && OW.miss.g.parent === root)).toBe(true);
  // разметка не изменилась от кнопки
  const mk0 = await page.evaluate(() => mkSave(ST.mk));
  await fill(page, 'thr-missLen', 100);
  const n100 = await missN(page);
  expect(n100).toBeLessThan(n);
  await fill(page, 'thr-missLen', 15);
  expect(await missN(page)).toBe(n);
  expect(clouds.length).toBe(1);
  expect(await page.evaluate(() => mkSave(ST.mk))).toBe(mk0);
  // провели линию по самому длинному куску — он гаснет, остальные на месте
  const P0 = await page.evaluate(() => OW.miss.pieces.map(q => q.at));
  const gone = await drawAlong(page, 0);
  const n2 = await missN(page);
  expect(n2).toBe(n - 1);
  expect(await page.evaluate(a => OW.miss.pieces.some(q => Math.hypot(q.at[0]-a[0], q.at[1]-a[1], q.at[2]-a[2]) < 3), gone.at)).toBe(false);
  // Ctrl+Z (отмена шага) — кусок снова подсвечен
  await page.evaluate(() => { mkDo(mkUndo); renderAll(); });
  expect(await missN(page)).toBe(n);
  expect(clouds.length).toBe(1);
  expect(P0.length).toBe(n);
  // «Тёмные швы» сняли — светлые швы (облако кальки, без нового расчёта по пикселям); галочка помнится у коня
  await page.locator('#cSeamDark').uncheck();
  await page.waitForFunction(() => OW.miss && !OW.miss.dark && OW.miss.clouds.l && $('loading').hidden);
  expect(clouds.length).toBe(2);
  expect(clouds[1]).toContain('из кальки');
  expect(await page.evaluate(() => localStorage.getItem('ow-seam-dark:horse_orig'))).toBe('0');
  expect(errs).toEqual([]);
});

test('Овчарка 7 (светлые швы): облако — из кальки «Текстура», куски есть; галочка «Тёмные швы» снята', async ({page}) => {
  test.slow();
  const errs = watch(page);
  await open(page, DOG, dog7Ready);
  await expect(page.locator('#cSeamDark')).not.toBeChecked();
  await runMiss(page);
  expect(await page.evaluate(() => OW.miss.dark)).toBe(false);
  expect(await missN(page)).toBeGreaterThan(0);
  await expect(page.locator('#missNote')).toContainText('Без линии: ');
  await expect(page.locator('#missBar')).toBeVisible();
  expect(errs).toEqual([]);
});

test('модель без текстуры: кнопка неактивна, «у модели нет текстуры»', async ({page}) => {
  const errs = watch(page);
  await open(page, DOG, dog7Ready);
  const cube = 'v 0 0 0\nv 100 0 0\nv 100 100 0\nv 0 100 0\nv 0 0 100\nv 100 0 100\nv 100 100 100\nv 0 100 100\nf 1 4 3 2\nf 5 6 7 8\nf 1 2 6 5\nf 2 3 7 6\nf 3 4 8 7\nf 4 1 5 8\n';
  await page.locator('#fileIn').setInputFiles({name: 'cube207.obj', mimeType: 'text/plain', buffer: Buffer.from(cube)});
  await page.waitForFunction(() => OW.on && OW.id === 'cube207.obj' && $('loading').hidden, null, {timeout: 60000});
  await prepare(page);
  await expect(page.locator('#bMiss')).toBeDisabled();
  await expect(page.locator('#missNote')).toContainText('у модели нет текстуры');
  expect(await page.evaluate(() => OW.miss)).toBe(null);
  expect(errs).toEqual([]);
});

test('смена модели при открытом счётчике: Конь → Овчарка — подсветки коня нет, счётчик скрыт', async ({page}) => {
  test.skip(!fs.existsSync(HORSE_GLB), 'нет модели коня (horse.glb не в git)');
  test.slow();
  const errs = watch(page);
  await open(page, HORSE, horseReady);
  await runMiss(page);
  expect(await missN(page)).toBeGreaterThan(0);
  await page.selectOption('#modelSel', 'shepherd');
  await dog7Ready(page);
  await prepare(page);
  expect(await page.evaluate(() => OW.miss)).toBe(null);
  expect(await page.evaluate(() => { let k = 0; root.traverse(o => { if (o.element && o.element.classList && o.element.classList.contains('missno')) k++; }); return k + document.querySelectorAll('.missno').length; })).toBe(0);
  await expect(page.locator('#missBar')).toBeHidden();
  await expect(page.locator('#missNote')).toHaveText('');
  await expect(page.locator('#cSeamDark')).not.toBeChecked();
  expect(errs).toEqual([]);
});

test('подсказки «?»: «Где нет линии» и «Тёмные швы» — текст из тикета', async ({page}) => {
  await open(page, DOG, dog7Ready);
  expect(await tipText(page, '#bMiss .tip')).toBe('Ищет швы на текстуре (у коня тёмные, у овчарки светлые) и подсвечивает малиновым куски длиннее „Кусок шва от“, рядом с которыми нет вашей линии ближе „Линия дальше“. ◀ ▶ — к следующему куску. Провели линию — кусок гаснет. Разметку кнопка не меняет.');
  expect(await tipText(page, '#missGrp label.chk .tip')).toBe('Какие швы искать: тёмные или светлые. Обычно выбирается само по модели; поставьте или снимите, если подсветилось не то.');
});
