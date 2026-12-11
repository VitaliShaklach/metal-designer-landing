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
async function calc(page) { await page.click('#bendRun'); await expect(page.locator('#bendBox tr[data-n]')).toHaveCount(5, {timeout: 90000}); }

for (const [name, url, fig] of PAGES) {
  // #238: предел в деталях — «до 5 деталей» = 4 сгиба (было «до 4» — 49 кусков), «до 4» = 3 сгиба (59); старые 5…8 сгибов убраны
  test(`${name}: выпадашка «Гибка» — без гибки и до 2…5 деталей, по умолчанию до 5; таблица по «Рассчитать», «советуем» на 5`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page);
    await expect(page.locator('#cBend')).toHaveCount(0);
    await expect(page.locator('#sBend')).toHaveValue('4');
    await expect(page.locator('#sBend option')).toHaveText(['Без гибки', 'до 2 деталей в узле', 'до 3 деталей в узле', 'до 4 деталей в узле', 'до 5 деталей в узле']);
    expect(await pieces(page)).toBe(49);
    await expect(page.locator('#bendBox tr')).toHaveCount(0);
    await calc(page);
    await expect(row(page, 0).locator('td')).toHaveText(['Без гибки', '176', '0', '37,9']);
    await expect(row(page, 1).locator('td')).toHaveText(['по 2 детали', '103', '0', '28,0']);
    await expect(row(page, 3).locator('td')).toHaveText(['по 4 детали', '59', '0', '23,1']);
    await expect(row(page, 4).locator('td')).toHaveText(['по 5 деталей советуем', '49', '13', '22,3']);
    await expect(page.locator('#bendBox th').nth(2)).toContainText('из них крупных');
    await expect(page.locator('#bendBox th').nth(2)).toContainText('5 деталей');
    await expect(page.locator('#bendBox .advice')).toHaveCount(1);
    await expect(page.locator('#sBend option[value="4"]')).toHaveText('до 5 деталей в узле — советуем');
    await expect(row(page, 4)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#bendBox')).toContainText('гнуть проще, брать первый раз');
    expect(errs).toEqual([]);
  });

  test(`${name}: клик по строке выбирает вариант и пересчитывает куски; всплывающего окна нет`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page); await calc(page);
    await expect(page.locator('#bendWarn')).toHaveCount(0);
    await row(page, 3).click();
    await expect.poll(() => pieces(page)).toBe(59);
    await row(page, 4).click();
    await expect(page.locator('#sBend')).toHaveValue('4');
    await expect.poll(() => pieces(page)).toBe(49);
    await page.waitForTimeout(700);   // проверка ключей расчётов (0,5 с): выбор строки таблицу не сбрасывает
    await expect(page.locator('#bendBox tr[data-n]')).toHaveCount(5);
    await page.selectOption('#sBend', '0');
    await expect.poll(() => pieces(page)).toBe(176);
    await expect(row(page, 0)).toHaveAttribute('aria-selected', 'true');
    await page.selectOption('#sBend', '1');
    await expect.poll(() => pieces(page)).toBe(103);
    await page.selectOption('#sBend', '4');
    await expect.poll(() => pieces(page)).toBe(49);
    await expect(page.locator('#bendWarn')).toHaveCount(0);
    expect(errs).toEqual([]);
  });

  // #238: файл со старым пределом (до 8 сгибов) открывается на «до 5 деталей» с сообщением; файл сохраняет предел сгибами
  test(`${name}: файл с пределом больше 5 деталей открывается на «до 5» и пишет, что было`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig);
    const saved = await page.evaluate('(()=>{const j=figJSON();return {bendN:j.bendN,json:JSON.stringify(j)};})()');
    expect(saved.bendN).toBe(4);
    const old = JSON.parse(saved.json); old.bendN = 8; old.bend = true;   // до 8 сгибов — так сохраняли в #236
    await page.evaluate(j => { const f = new File([JSON.stringify(j)], 'old.json', {type: 'application/json'}); openFile([f]); }, old);
    await expect(page.locator('#msg')).toContainText('В файле было до 9 деталей — сейчас максимум 5', {timeout: 60000});
    await expect(page.locator('#sBend')).toHaveValue('4');
    expect(await page.evaluate('ST.bendN')).toBe(4);
    old.bendN = 2;
    await page.evaluate(j => { const f = new File([JSON.stringify(j)], 'old.json', {type: 'application/json'}); openFile([f]); }, old);
    await expect(page.locator('#sBend')).toHaveValue('2');
    await expect(page.locator('#msg')).not.toContainText('максимум 5');
    expect(errs).toEqual([]);
  });

  test(`${name}: «?» у «Гибки» — простыми словами и с картинкой, картинка на экране`, async ({page}) => {
    const errs = await open(page, url, fig); await bendSec(page);
    await page.locator('label:has(#sBend) .tip').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);   // любая прокрутка прячет подсказку — наводим, когда панель уже встала
    await page.locator('label:has(#sBend) .tip').hover();
    await expect(page.locator('#tipBox')).toContainText('Сколько деталей гнуть одним куском');
    await expect(page.locator('#tipBox')).toContainText('это потолок на один кусок');
    await expect(page.locator('#tipBox')).toContainText('согнутая часть может упереться в стол');
    await expect.poll(() => page.locator('#tipBox img').evaluate(i => i.naturalWidth)).toBe(900);
    const b = await page.locator('#tipBox').boundingBox();
    expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(900);
    expect(errs).toEqual([]);
  });
}

test('предел, до которого фигура не дотягивает, неактивен: у куба нет заготовок на 5 деталей', async ({page}) => {
  test.slow();
  const errs = await open(page, '/workshop-m3k8w/#f=horsep37', 'horsep37');
  await page.click('.grp[data-g="edit"] .gt');
  await page.click('#cEdit');
  await page.click('#bBlank');   // заготовка «Куб»
  await page.waitForFunction('CUR.R.parts.length===6');
  await bendSec(page); await calc(page);
  await expect(row(page, 4)).toContainText('для этой фигуры не получается');
  await expect(page.locator('#sBend option[value="4"]')).toHaveJSProperty('disabled', true);
  await page.selectOption('#sBend', '3');
  await row(page, 4).click({force: true});
  await expect(page.locator('#sBend')).toHaveValue('3');
  // другая фигура или лист — таблица убрана, пункты снова доступны
  await page.click('.grp[data-g="metal"] .gt');   // #237: толщина — в «Металле», он закрыт
  await page.selectOption('#sT', '3');
  await expect(page.locator('#bendBox tr')).toHaveCount(0);
  await expect(page.locator('#sBend option[value="4"]')).toHaveJSProperty('disabled', false);
  expect(errs).toEqual([]);
});

test('телефон 390: таблица без прокрутки вбок, всплывающего окна нет', async ({page}) => {
  test.slow();
  await page.setViewportSize({width: 390, height: 844});
  await open(page, '/horse-r4t9p/', 'horse');
  await page.click('#drawerBtn'); await bendSec(page); await calc(page);
  await page.locator('#bendBox tr[data-n="3"]').click();
  await expect(page.locator('#sBend')).toHaveValue('3');
  await expect(page.locator('#bendWarn')).toHaveCount(0);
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
async function pickLimit(page, n) { await page.selectOption('#sBend', String(n)); }

for (const [name, url, fig] of PAGES) {
  test(`${name}: «Гнуть вместе» — глаз коня одной заготовкой даже при «до 5 деталей», с пометкой; группа переживает перезагрузку и убирается`, async ({page}) => {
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
// #238: предел «до 5 деталей» — 4 сгиба, заготовка Г5 (7 деталей, 6 сгибов) набирается только вручную («Гнуть вместе», больше предела)
const g5 = async page => { await bendSec(page); await pick(page, G5.split(',').map(Number)); await page.click('#bTogether'); await expect(page.locator('#bendGrpList li')).toHaveCount(1); };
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
    const errs = await open(page, url, fig); await g5(page);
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

test('мастерская: ручная группа глаза при «до 5 деталей» (6 деталей — 5 сгибов) — тоже лист «Гибка на столе», шаги 1–5', async ({page}) => {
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
    const errs = await open(page, url, fig); await g5(page);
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
