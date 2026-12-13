// Редактор: главная (editor/) и общее для всех изделий. Тесты те же, что были в editor.spec.js (разбито, #132); общие помощники — в editor-helpers.js
const {test, expect} = require('@playwright/test');
const fs = require('fs'), path = require('path');
const {openEditor} = require('./editor-helpers');

test('home: открывается без ошибок и без сторонних запросов', async ({page}) => {
  const r = await openEditor(page, '/editor/');
  expect(r.external).toEqual([]);
  expect(r.failed).toEqual([]);
  expect(r.errors).toEqual([]);
});

test('home: две карточки ведут на мангал и рысь', async ({page}) => {
  await openEditor(page, '/editor/');
  const m = page.locator('a.card[href="mangal/"]'), l = page.locator('a.card[href="lynx/"]');
  await expect(m).toContainText('Мангал и печь под казан');
  await expect(l).toContainText('Рысь');
  for (const c of [m, l]) {
    const loaded = await c.locator('img').evaluate(i => i.complete && i.naturalWidth > 0);
    expect(loaded).toBe(true);
  }
  await m.click();
  await expect(page).toHaveURL(/\/editor\/mangal\/$/);
  await page.goBack();
  await l.click();
  await expect(page).toHaveURL(/\/editor\/lynx\/$/);
});

test('home: блока «Пришлите фото» нет, кнопка Telegram в шапке', async ({page}) => {
  await openEditor(page, '/editor/');
  await expect(page.getByText('Пришлите фото и пожелания')).toHaveCount(0);
  await expect(page.locator('.cta')).toHaveCount(0);
  const tg = page.locator('a.top-tg[href="https://t.me/SHVA_1984"]');
  await expect(tg).toBeVisible();
  await expect(tg).toHaveAttribute('target', '_blank');
});

test('home: нет перехода на лендинг', async ({page}) => {
  await openEditor(page, '/editor/');
  const hrefs = await page.locator('a').evaluateAll(as => as.map(a => a.getAttribute('href')));
  expect(hrefs.filter(h => h === '../' || h === '../index.html' || h === '/')).toEqual([]);
});

for (const p of ['mangal', 'lynx']) test(`${p}: кнопка «Все изделия» заметная, не ниже 44 px`, async ({page}) => {
  await openEditor(page, `/editor/${p}/`);
  const back = page.locator('.edbar-back');
  await expect(back).toBeVisible();
  const [h, bg] = await back.evaluate(e => [e.getBoundingClientRect().height, getComputedStyle(e).backgroundColor]);
  expect(h).toBeGreaterThanOrEqual(44);
  expect(bg).toBe('rgb(196, 72, 12)');
  await back.click();
  await expect(page).toHaveURL(/\/editor\/$/);
});

test('home: на телефоне без горизонтальной прокрутки', async ({page}, info) => {
  test.skip(info.project.name !== 'phone');
  await openEditor(page, '/editor/');
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(sw).toBeLessThanOrEqual(iw);
});

// Пасхалка (#197): 2 быстрых клика (тапа) по надписи — меню скрытых страниц
const HIDDEN = [['Доберман', 'dog-k7q2m'], ['Мастерская', 'workshop-m3k8w'], ['Эскизы', 'eskizy-t8w2k'], ['Конь', 'horse-r4t9p'], ['Каркас', 'karkas-w5n8x'], ['Дровокол', 'drovokol-q7m4z']];

async function tapBrand(page, info, times) {
  const brand = page.locator('.home .top .brand');
  for (let i = 0; i < times; i++) await (info.project.name === 'phone' ? brand.tap() : brand.click());
}

test('home: 2 быстрых клика по надписи открывают меню из 6 ссылок', async ({page}, info) => {
  await openEditor(page, '/editor/');
  const menu = page.locator('.egg');
  await expect(menu).toBeHidden();
  await tapBrand(page, info, 2);
  await expect(menu).toBeVisible();
  const links = await menu.locator('a').evaluateAll(as => as.map(a => [a.textContent.trim(), a.getAttribute('href')]));
  expect(links).toEqual(HIDDEN.map(([name, dir]) => [name, `../${dir}/`]));
});

test('home: 1 клик или медленные клики меню не открывают', async ({page}, info) => {
  await openEditor(page, '/editor/');
  const menu = page.locator('.egg');
  await tapBrand(page, info, 1);
  await expect(menu).toBeHidden();
  await openEditor(page, '/editor/'); // счёт с нуля
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(800);
    await tapBrand(page, info, 1);
    // после каждого клика: иначе открывшееся и тут же закрытое меню не заметить
    expect(await menu.isVisible()).toBe(false);
  }
});

test('home: паузы по полсекунды ещё считаются быстрыми', async ({page}, info) => {
  await openEditor(page, '/editor/');
  for (let i = 0; i < 2; i++) {
    await page.waitForTimeout(500);
    await tapBrand(page, info, 1);
  }
  await expect(page.locator('.egg')).toBeVisible();
});

test('home: меню закрывают Esc, клик мимо и клик по надписи', async ({page}, info) => {
  await openEditor(page, '/editor/');
  const menu = page.locator('.egg');
  const ways = [
    () => page.keyboard.press('Escape'),
    // правый край заголовка: на телефоне середину закрывает само меню
    () => page.locator('h1').click({position: {x: 340, y: 10}}),
    () => tapBrand(page, info, 1),
  ];
  for (const close of ways) {
    await tapBrand(page, info, 2);
    await expect(menu).toBeVisible();
    await close();
    await expect(menu).toBeHidden();
  }
});

test('home: меню целиком на экране, надпись не выделяется и не зумит', async ({page}, info) => {
  await openEditor(page, '/editor/');
  await tapBrand(page, info, 2);
  const box = await page.locator('.egg').boundingBox();
  const [sw, iw] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(iw);
  expect(sw).toBeLessThanOrEqual(iw);
  const css = await page.locator('.home .top .brand').evaluate(e => [getComputedStyle(e).userSelect, getComputedStyle(e).touchAction]);
  expect(css).toEqual(['none', 'manipulation']);
});

test('home: скрытые страницы не ссылаются друг на друга', () => {
  const ALLOWED = {'workshop-m3k8w': ['eskizy-t8w2k']};       // только из мастерской в эскизы, обратно пути нет (#249)
  for (const [, dir] of HIDDEN) {
    const html = fs.readFileSync(path.join(__dirname, '../..', dir, 'index.html'), 'utf8');
    const hrefs = [...html.matchAll(/href="([^"]*)"/g)].map(m => m[1]);
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs.filter(h => HIDDEN.some(([, other]) => other !== dir && h.includes(other) && !(ALLOWED[dir] || []).includes(other))), dir).toEqual([]);
  }
});
