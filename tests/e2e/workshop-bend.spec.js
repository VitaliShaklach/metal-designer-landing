// #236 выпадашка «Гибка»: таблица сравнения, «советуем», подсказка с картинкой, предупреждение. Мастерская и страница коня — один движок.
// Только desktop: npx playwright test tests/e2e/workshop-bend.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

test.use({viewport: {width: 1440, height: 900}});
test.skip(({isMobile}) => isMobile, 'проверка на десктопе; ширину телефона тест ставит сам');

const PAGES = [['мастерская', '/workshop-m3k8w/#f=horsep37', 'horsep37'], ['страница коня', '/horse-r4t9p/', 'horse']];

async function open(page, url, fig) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(`typeof CUR!=="undefined"&&CUR&&ST.fig==="${fig}"&&$("loading").hidden`, null, {timeout: 120000});
  return errs;
}
const bendSec = page => page.click('.grp[data-g="bend"] .gt');   // #237: гибка — свой раздел после «Металла»
const pieces = page => page.evaluate('CUR.PC.length');
const row = (page, n) => page.locator(`#bendBox tr[data-n="${n}"]`);
async function calc(page) { await page.click('#bendRun'); await expect(page.locator('#bendBox tr[data-n]')).toHaveCount(7, {timeout: 90000}); }

for (const [name, url, fig] of PAGES) {
  // #236 часть Б: «без сирот» — кусков меньше (6: 52 → 46, 3: 63 → 59, 4: 50 → 49, 8: 47 → 43), «советуем» переехал с 4 на 6 (лучший 43, +10 % = 47,3, у 4 — 49)
  test(`${name}: вместо галочки выпадашка «Гибка», по умолчанию до 6; таблица по «Рассчитать», «советуем» на 6`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page);
    await expect(page.locator('#cBend')).toHaveCount(0);
    await expect(page.locator('#sBend')).toHaveValue('6');
    await expect(page.locator('#sBend option')).toHaveCount(7);
    expect(await pieces(page)).toBe(46);
    await expect(page.locator('#bendBox tr')).toHaveCount(0);
    await calc(page);
    await expect(row(page, 0).locator('td')).toHaveText(['Без гибки', '176', '0', '37,9']);
    await expect(row(page, 4).locator('td')).toHaveText(['До 4', '49', '0', '22,3']);
    await expect(row(page, 6).locator('td')).toHaveText(['До 6 советуем', '46', '14', '20,3']);
    await expect(page.locator('#bendBox .advice')).toHaveCount(1);
    await expect(page.locator('#sBend option[value="6"]')).toHaveText('До 6 сгибов — советуем');
    await expect(row(page, 6)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#bendBox')).toContainText('гнуть проще, брать первый раз');
    expect(errs).toEqual([]);
  });

  test(`${name}: клик по строке выбирает вариант и пересчитывает куски; предупреждение при больше 3 — один раз на браузер`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page); await calc(page);
    await row(page, 3).click();   // 3 сгиба — без предупреждения
    await expect.poll(() => pieces(page)).toBe(59);
    await expect(page.locator('#bendWarn')).toBeHidden();
    await row(page, 4).click();
    await expect(page.locator('#bendWarn')).toBeVisible();
    await expect(page.locator('#bendWarn')).toContainText('согнутое может упереться в стол');
    await expect.poll(() => page.locator('#bendWarn img').evaluate(i => i.naturalWidth)).toBe(900);
    await page.click('#bendWarnOk');
    await expect(page.locator('#bendWarn')).toBeHidden();
    await expect(page.locator('#sBend')).toHaveValue('4');
    await expect.poll(() => pieces(page)).toBe(49);
    await page.waitForTimeout(700);   // проверка ключей расчётов (0,5 с): выбор строки таблицу не сбрасывает
    await expect(page.locator('#bendBox tr[data-n]')).toHaveCount(7);
    await page.selectOption('#sBend', '0');
    await expect.poll(() => pieces(page)).toBe(176);
    await expect(row(page, 0)).toHaveAttribute('aria-selected', 'true');
    await page.selectOption('#sBend', '8');
    await expect.poll(() => pieces(page)).toBe(43);
    await expect(page.locator('#bendWarn')).toBeHidden();
    await page.reload(); await page.waitForFunction(`typeof CUR!=="undefined"&&CUR&&$("loading").hidden`, null, {timeout: 120000});
    await bendSec(page); await page.selectOption('#sBend', '5');
    await expect(page.locator('#bendWarn')).toBeHidden();
    expect(errs).toEqual([]);
  });

  test(`${name}: «?» у «Гибки» — простыми словами и с картинкой, картинка на экране`, async ({page}) => {
    const errs = await open(page, url, fig); await bendSec(page);
    await page.locator('label:has(#sBend) .tip').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);   // любая прокрутка прячет подсказку — наводим, когда панель уже встала
    await page.locator('label:has(#sBend) .tip').hover();
    await expect(page.locator('#tipBox')).toContainText('это потолок на один кусок');
    await expect.poll(() => page.locator('#tipBox img').evaluate(i => i.naturalWidth)).toBe(900);
    const b = await page.locator('#tipBox').boundingBox();
    expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(900);
    expect(errs).toEqual([]);
  });
}

test('предел, до которого фигура не дотягивает, неактивен: у куба нет заготовок на 6–8 сгибов', async ({page}) => {
  test.slow();
  const errs = await open(page, '/workshop-m3k8w/#f=horsep37', 'horsep37');
  await page.click('.grp[data-g="edit"] .gt');
  await page.click('#cEdit');
  await page.click('#bBlank');   // заготовка «Куб»
  await page.waitForFunction('CUR.R.parts.length===6');
  await bendSec(page); await calc(page);
  for (const n of [6, 7, 8]) {
    await expect(row(page, n)).toContainText('для этой фигуры не получается');
    await expect(page.locator(`#sBend option[value="${n}"]`)).toHaveJSProperty('disabled', true);
  }
  await row(page, 8).click({force: true});
  await expect(page.locator('#sBend')).toHaveValue('6');
  // другая фигура или лист — таблица убрана, пункты снова доступны
  await page.click('.grp[data-g="metal"] .gt');   // #237: толщина — в «Металле», он закрыт
  await page.selectOption('#sT', '3');
  await expect(page.locator('#bendBox tr')).toHaveCount(0);
  await expect(page.locator('#sBend option[value="8"]')).toHaveJSProperty('disabled', false);
  expect(errs).toEqual([]);
});

test('телефон 390: таблица и предупреждение без прокрутки вбок', async ({page}) => {
  test.slow();
  await page.setViewportSize({width: 390, height: 844});
  await open(page, '/horse-r4t9p/', 'horse');
  await page.click('#drawerBtn'); await bendSec(page); await calc(page);
  await page.locator('#bendBox tr[data-n="8"]').click();
  await expect(page.locator('#bendWarnOk')).toBeInViewport();
  expect(await page.evaluate('document.documentElement.scrollWidth')).toBeLessThanOrEqual(390);
  expect(await page.evaluate('$("controls").scrollWidth-$("controls").clientWidth')).toBeLessThanOrEqual(0);
});

test('телефон: «?» у «Гибки» открывается нажатием и закрывается вторым', async ({browser}) => {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  const page = await ctx.newPage();
  await open(page, '/horse-r4t9p/', 'horse');
  await page.tap('#drawerBtn'); await page.tap('.grp[data-g="bend"] .gt');   // только касания: мышь на телефоне не бывает
  const tip = page.locator('label:has(#sBend) .tip');
  await tip.evaluate(e => e.scrollIntoView({block: 'center'}));
  await page.waitForTimeout(800);
  await tip.tap();
  await expect(page.locator('#tipBox img')).toBeVisible();
  const b = await page.locator('#tipBox').boundingBox();
  expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(390);
  expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(844);
  await page.waitForTimeout(900);
  await tip.tap();
  await expect(page.locator('#tipBox')).toBeHidden();
  await ctx.close();
});

// #236 часть Б: «Гнуть вместе» — набранные кликом детали одной заготовкой; группы помнятся для фигуры, каждую можно убрать
const EYE = [34, 36, 49, 50, 51, 65];   // глаз коня 37: 50 сидит между 34 и 51
const pick = (page, nos) => page.evaluate(n => { $('cXray').checked = true; ST.xray = true; ST.xset.clear(); n.forEach(x => ST.xset.add(CUR.R.parts.find(p => p.no === x).id)); renderAll(); }, nos);
const grpParts = page => page.evaluate('CUR.BL.filter(b=>b.grp!=null).map(b=>b.parts.map(pi=>CUR.R.parts[pi].no).sort((a,b)=>a-b))');
async function pickLimit(page, n) { await page.selectOption('#sBend', String(n)); if (await page.locator('#bendWarn').isVisible()) await page.click('#bendWarnOk'); }

for (const [name, url, fig] of PAGES) {
  test(`${name}: «Гнуть вместе» — глаз коня одной заготовкой даже при «до 4», с пометкой; группа переживает перезагрузку и убирается`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page); await pickLimit(page, 4);
    await expect(page.locator('#bTogether')).toBeDisabled();
    await pick(page, EYE);
    await expect(page.locator('#bTogether')).toBeEnabled();
    await page.click('#bTogether');
    await expect(page.locator('#bendGrpList li')).toHaveCount(1);
    await expect(page.locator('#bendGrpList li')).toContainText('Детали 34, 36, 49, 50, 51, 65');
    await expect(page.locator('#bendGrpList li')).toContainText('5 сгибов');
    await expect(page.locator('#bendGrpList li')).toContainText('больше предела');
    await expect(page.locator('#bendGrpMsg')).toContainText('одна заготовка');
    await expect.poll(() => grpParts(page)).toEqual([EYE]);
    expect(await page.evaluate('ST.xset.size')).toBe(0);
    await page.reload(); await page.waitForFunction(`typeof CUR!=="undefined"&&CUR&&$("loading").hidden`, null, {timeout: 120000});
    await bendSec(page); await pickLimit(page, 4);
    await expect(page.locator('#bendGrpList li')).toHaveCount(1);
    await expect.poll(() => grpParts(page)).toEqual([EYE]);
    await page.locator('#bendGrpList li button').click();
    await expect(page.locator('#bendGrpList li')).toHaveCount(0);
    await expect.poll(() => grpParts(page)).toEqual([]);
    expect(errs).toEqual([]);
  });

  test(`${name}: «Гнуть вместе» отказывает простыми словами; при «без гибки» неактивно`, async ({page}) => {
    const errs = await open(page, url, fig); await bendSec(page);
    await pick(page, [34, 65]);
    await page.click('#bTogether');
    await expect(page.locator('#bendGrpMsg')).toContainText('нет общей стороны');
    await expect(page.locator('#bendGrpList li')).toHaveCount(0);
    await pick(page, [36, 50]);
    await page.click('#bTogether');
    await expect(page.locator('#bendGrpMsg')).toContainText('грань у сгиба уже 20 мм');
    await page.selectOption('#sBend', '0');
    await expect(page.locator('#bTogether')).toBeDisabled();
    await expect(page.locator('#bendGrp')).toContainText('Без гибки');
    expect(errs).toEqual([]);
  });
}

// #234 «Гибка на столе»: порядок без помех, номера линий по нему, лист в «Картах деталей» сразу после карты заготовки
const G5 = '8,14,20,31,32,35,46';
const tableSheets = (page, nos) => page.evaluate(nos => {
  const bi = CUR.BL.findIndex(b => b.parts.map(pi => CUR.R.parts[pi].no).sort((a, b) => a - b).join() === nos), B = CUR.BL[bi];
  const {L} = asmUnits(), x = L.find(u => u.bi === bi), A = cardsOf(x, x.tw >= 0 ? L[x.tw] : null, cardPiece(x, x.tw >= 0 ? L[x.tw] : null));
  const nm = pi => CUR.R.parts[pi].no, J = CUR.BP.J;
  return {ok: B.seq.ok, ks: B.lines.map(l => l.k), same: B.order.join() === B.seq.steps.map(s => s.id).join(),
    order: B.seq.steps.map(s => [nm(J[s.id].p), nm(J[s.id].q)].sort((a, b) => a - b).join('-')),
    titles: A.map(a => a.title), body: A[1] && A[1].body, imgs: A[1] ? (A[1].body.match(/class="tsh"/g) || []).length : 0,
    req: JSON.stringify(techReq(true))};
}, nos);

for (const [name, url, fig] of PAGES) {
  test(`${name}: Г5 (8, 14, 20, 31, 32, 35, 46) — порядок без помех: сначала 35-46 и 32-46 (в прототипе 5 → 6, тут 6 → 5 — свисает меньше), потом 31-35 → 20-31 → 14-20 → 8-14, лист «Гибка на столе» после карты заготовки`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig);
    const r = await tableSheets(page, G5);
    expect(r.ok).toBe(true);
    expect(r.ks).toEqual([1, 2, 3, 4, 5, 6]);
    expect(r.same).toBe(true);
    expect(r.order.slice(0, 2).sort()).toEqual(['32-46', '35-46']);
    expect(r.order.slice(2)).toEqual(['31-35', '20-31', '14-20', '8-14']);
    expect(r.titles[0]).toBe('Карта заготовки со сгибами');
    expect(r.titles[1]).toBe('Гибка на столе');
    expect(r.titles[2]).toBe('Гибка по шагам');   // #235
    expect(r.titles.slice(3).every(t => /^Гибка — проверка/.test(t))).toBe(true);
    for (let k = 1; k <= 6; k++) expect(r.body).toContain(`Шаг ${k}: гнём линию №${k}`);
    expect(r.body).toContain('1. Как вышла из лазера');
    expect(r.body).toContain('2. Линии сгиба');
    expect(r.body).not.toContain('Порядка без помех нет');
    expect(r.imgs).toBe(6);
    expect(r.req).not.toContain('тиск');
    expect(errs).toEqual([]);
  });
}

test('мастерская: ручная группа глаза при «до 4» (5 сгибов) — тоже лист «Гибка на столе», шаги 1–5', async ({page}) => {
  test.slow();
  const errs = await open(page, '/workshop-m3k8w/#f=horsep37', 'horsep37'); await bendSec(page); await pickLimit(page, 4);
  await pick(page, EYE); await page.click('#bTogether');
  await expect(page.locator('#bendGrpList li')).toHaveCount(1);
  const r = await tableSheets(page, '34,36,49,50,51,65');
  expect(r.ks).toEqual([1, 2, 3, 4, 5]);
  expect(r.titles[1]).toBe('Гибка на столе');
  for (let k = 1; k <= 5; k++) expect(r.body).toContain(`Шаг ${k}: гнём линию №${k}`);
  await page.locator('#bendGrpList li button').click();
  expect(errs).toEqual([]);
});

// #235 «Гибка по шагам»: как меняется форма — плоский лист и по картинке после каждого сгиба; лист — после «Гибки на столе»
for (const [name, url, fig] of PAGES) {
  test(`${name}: Г5 — лист «Гибка по шагам» после «Гибки на столе»: старт и 6 картинок в одном масштабе, подписи «Сгиб N: загибаем …, на X°, на себя / от себя»`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig);
    const r = await page.evaluate(nos => {
      const bi = CUR.BL.findIndex(b => b.parts.map(pi => CUR.R.parts[pi].no).sort((a, b) => a - b).join() === nos);
      const {L} = asmUnits(), x = L.find(u => u.bi === bi), y = x.tw >= 0 ? L[x.tw] : null, A = cardsOf(x, y, cardPiece(x, y));
      const el = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${A[2].body}</svg>`, 'image/svg+xml');
      const all = s => [...el.querySelectorAll(s)];
      return {titles: A.map(a => a.title), head: A[2].head,
        caps: all('.shc').map(t => t.textContent.replace(/\s+/g, ' ').trim()),
        frames: all('.shf').map(g => ({orange: g.querySelectorAll('polygon.mv').length, faces: g.querySelectorAll('polygon').length,
          now: g.querySelectorAll('line.now').length, next: g.querySelectorAll('line.next').length})),
        sheets: buildCards().filter(c => c.svg.includes('class="shf"')).length, blanks: CUR.BL.filter((b, i) => asmUnits().L.some((u, k, U) => u.bi === i && (u.tw < 0 || u.tw > k))).length};
    }, G5);
    expect(r.titles.slice(0, 3)).toEqual(['Карта заготовки со сгибами', 'Гибка на столе', 'Гибка по шагам']);
    expect(r.head).toMatch(/^Гибка по шагам Г5/);
    expect(r.caps).toHaveLength(7);
    expect(r.caps[0]).toBe('Старт: плоский лист');
    r.caps.slice(1).forEach((c, i) => expect(c).toMatch(new RegExp(`^Сгиб ${i + 1}: загибаем детал[ьи] [\\d., ]+, на \\d+°, (на себя|от себя)$`)));
    expect(r.caps[1]).toBe('Сгиб 1: загибаем деталь 32, на 16°, от себя');
    expect(r.caps[6]).toBe('Сгиб 6: загибаем детали 14, 20, 31, 32, 35, 46, на 32°, от себя');
    expect(r.frames.map(f => f.faces)).toEqual([7, 7, 7, 7, 7, 7, 7]);
    expect(r.frames.map(f => f.orange)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(r.frames.map(f => f.now)).toEqual([0, 1, 1, 1, 1, 1, 1]);
    expect(r.frames.map(f => f.next)).toEqual([1, 1, 1, 1, 1, 1, 0]);
    expect(r.sheets).toBeGreaterThanOrEqual(r.blanks);
    expect(errs).toEqual([]);
  });
}
