// #236, #247 раздел «Гибка»: одна таблица вариантов (строка — выбор, числа сами), «советуем», подсказка с картинкой, предупреждение. Мастерская и страница коня — один движок.
// Только desktop: npx playwright test tests/e2e/workshop-bend.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

test.use({viewport: {width: 1440, height: 900}});
test.skip(({isMobile}) => isMobile, 'проверка на десктопе; ширину телефона тест ставит сам');

const P37 = require('fs').readFileSync(require('path').join(__dirname, '../../workshop-m3k8w/js/plates-horsep37.js'), 'utf8').replace('MODELS_POLY.horsep37=', 'MODELS_POLY.horse=');
const PAGES = [['мастерская', '/workshop-m3k8w/#f=horsep37', 'horsep37'], ['страница коня', '/horse-r4t9p/', 'horse']];

// #245: умолчание — полуавтомат и зазор 1 мм; числа этих тестов — для «TIG, зазор 0,5», ставим их явно в начале
const pinTig = page => page.evaluate(() => { $('sWeld').value = 'tig'; $('sWeld').dispatchEvent(new Event('change')); return new Promise(r => setTimeout(r, 400)); });
async function open(page, url, fig) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  // числа и номера деталей в этих тестах — плиты 37; на странице коня с 13.12 — плиты 38 (проверка — horse-page.spec.js)
  if (fig === 'horse') await page.route('**/plates-horse.js*', r => r.fulfill({contentType: 'text/javascript', body: P37}));
  await page.goto(url);
  await page.waitForFunction(`typeof CUR!=="undefined"&&CUR&&ST.fig==="${fig}"&&$("loading").hidden`, null, {timeout: 120000});
  await pinTig(page);
  return errs;
}
const bendSec = page => page.click('.grp[data-g="bend"] .gt');   // #237: гибка — свой раздел после «Металла»
const pieces = page => page.evaluate('CUR.PC.length');
const row = (page, n) => page.locator(`#bendBox tr[data-n="${n}"]`);
// #247: числа появляются сами, пока раздел открыт; «…» — ещё не посчитано
async function calc(page) { await expect(page.locator('#bendBox tr[data-n]')).toHaveCount(5); await expect(page.locator('#bendBox tbody')).not.toContainText('…', {timeout: 90000}); await expect(page.locator('#bendBox tbody')).not.toContainText('—'); }
const picked = (page, n) => expect(row(page, n)).toHaveAttribute('aria-selected', 'true');
async function pickLimit(page, n) { await row(page, n).click(); await picked(page, n); }
const cells = page => page.$$eval('#bendBox tr[data-n]', a => a.map(tr => [...tr.cells].map(c => c.textContent)));
// сколько раз страница считала строку таблицы
const countRows = page => page.evaluate(() => { const o = bendCompareRow; window.N_ROWS = 0; window.bendCompareRow = (...a) => { window.N_ROWS++; return o(...a); }; });

for (const [name, url, fig] of PAGES) {
  // #238: предел в деталях — «до 5 деталей» = 4 сгиба; старые 5…8 сгибов убраны. #242: «угол коробки» и две линии на детали с одной стороны запрещены — «до 5» 76 кусков (было 49), «до 4» 78 (было 59), «до 3» 83 (было 73), «до 2» 103; советуем теперь «до 3 деталей». #243: угол коробки — два гнутых соседа детали касаются друг друга (вершина не мешает), автосборка зеркальна — «до 5» 53, «до 4» 63, «до 3» 77, «до 2» 104; затем (змейка вокруг вершины — тоже угол коробки) «до 5» 63, «до 4» 64; советуем «до 4». #244: стенка и боковая полоса — разные детали (176 → 177): «до 5» 60, «до 4» 65, «до 3» 81, «до 2» 102
  test(`${name}: таблица «Гибка» — пять строк сразу, по умолчанию «до 4 деталей»; числа сами, «советуем» на 4`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page);
    await expect(page.locator('#cBend')).toHaveCount(0);
    await expect(page.locator('#sBend,#bendRun')).toHaveCount(0);   // #247: выпадашки и «Рассчитать» в разделе нет
    await expect(page.locator('#bendBox tr[data-n] td:first-child')).toContainText(['Без гибки', 'до 2 деталей в узле', 'до 3 деталей в узле', 'до 4 деталей в узле', 'до 5 деталей в узле']);
    await picked(page, 3);
    expect(await pieces(page)).toBe(65);   // #247: по умолчанию «до 4 деталей» (было «до 5» — 60)
    await calc(page);
    await expect(row(page, 0).locator('td')).toHaveText(['Без гибки', '177', '0', '38,3']);
    await expect(row(page, 1).locator('td')).toHaveText(['до 2 деталей в узле', '102', '0', '27,5']);
    await expect(row(page, 3).locator('td')).toHaveText(['до 4 деталей в узле советуем', '65', '0', '21,9']);
    await expect(row(page, 2).locator('td')).toHaveText(['до 3 деталей в узле', '81', '0', '24,7']);
    await expect(row(page, 4).locator('td')).toHaveText(['до 5 деталей в узле', '60', '7', '21,9']);
    await expect(page.locator('#bendBox th').nth(2)).toContainText('из них крупных');
    await expect(page.locator('#bendBox th').nth(2)).toContainText('5 деталей');
    await expect(page.locator('#bendBox .advice')).toHaveCount(1);
    await expect(row(page, 3).locator('.advice')).toHaveText('советуем');
    await expect(page.locator('#bendBox tr[aria-selected="true"]')).toHaveCount(1);
    await picked(page, 3);
    await expect(page.locator('#bendNote')).toContainText('гнуть проще, брать первый раз');
    expect(errs).toEqual([]);
  });

  test(`${name}: клик по строке выбирает вариант и пересчитывает куски; всплывающего окна нет`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page); await calc(page);
    await expect(page.locator('#bendWarn')).toHaveCount(0);
    await row(page, 4).click();
    await picked(page, 4);
    await expect.poll(() => pieces(page)).toBe(60);
    await row(page, 3).click();
    await expect.poll(() => pieces(page)).toBe(65);
    await page.waitForTimeout(700);   // проверка ключей расчётов (0,5 с): выбор строки таблицу не сбрасывает
    await expect(page.locator('#bendBox tbody')).not.toContainText('…');
    await pickLimit(page, 0);
    await expect.poll(() => pieces(page)).toBe(177);
    await expect(row(page, 0)).toHaveAttribute('aria-selected', 'true');
    await pickLimit(page, 1);
    await expect.poll(() => pieces(page)).toBe(102);
    await pickLimit(page, 4);
    await expect.poll(() => pieces(page)).toBe(60);
    await expect(page.locator('#bendWarn')).toHaveCount(0);
    expect(errs).toEqual([]);
  });

  // #238: файл со старым пределом (до 8 сгибов) открывается на «до 5 деталей» с сообщением; файл сохраняет предел сгибами
  test(`${name}: файл с пределом больше 5 деталей открывается на «до 5» и пишет, что было`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig);
    const saved = await page.evaluate('(()=>{const j=figJSON();return {bendN:j.bendN,json:JSON.stringify(j)};})()');
    expect(saved.bendN).toBe(3);   // #247: по умолчанию «до 4 деталей»
    const old = JSON.parse(saved.json); old.bendN = 8; old.bend = true;   // до 8 сгибов — так сохраняли в #236
    await page.evaluate(j => { const f = new File([JSON.stringify(j)], 'old.json', {type: 'application/json'}); openFile([f]); }, old);
    await expect(page.locator('#msg')).toContainText('В файле было до 9 деталей — сейчас максимум 5', {timeout: 60000});
    await picked(page, 4);
    expect(await page.evaluate('ST.bendN')).toBe(4);
    const reopen = async j => { await page.evaluate(j => { const f = new File([JSON.stringify(j)], 'old.json', {type: 'application/json'}); openFile([f]); }, j); };
    // #247: записанное в файле главнее «до 4»; файл совсем без предела — «до 5», как раньше
    old.bendN = 3; await reopen(old); await picked(page, 3);
    old.bendN = 4; await reopen(old); await picked(page, 4);
    old.bendN = 1; await reopen(old); await picked(page, 1);
    delete old.bendN; await reopen(old); await picked(page, 4);
    old.bend = false; await reopen(old); await picked(page, 0);
    old.bend = true;
    old.bendN = 2;
    await page.evaluate(j => { const f = new File([JSON.stringify(j)], 'old.json', {type: 'application/json'}); openFile([f]); }, old);
    await picked(page, 2);
    await expect(page.locator('#msg')).not.toContainText('максимум 5');
    expect(errs).toEqual([]);
  });

  test(`${name}: «?» у «Гибки» — простыми словами и с картинкой, картинка на экране`, async ({page}) => {
    const errs = await open(page, url, fig); await bendSec(page);
    await page.locator('#bendTtl .tip').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);   // любая прокрутка прячет подсказку — наводим, когда панель уже встала
    await page.locator('#bendTtl .tip').hover();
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
  // #246: кнопки «Начать с заготовки» больше нет — куб ставим так же, как ставила она (blankBox остаётся в edit.js)
  await page.evaluate(() => { const b = blankBox(300, 400, 260), m = polyBase(b.V, b.P); ST.fig = ''; $('figSel').value = ''; ST.verBase = ''; ST.ver = 0; setBase(m, {name: 'Заготовка — куб', dims: {W: 300, H: 400, D: 260}}); compute(); renderAll('instant'); });
  await page.waitForFunction('CUR.R.parts.length===6');
  await bendSec(page); await calc(page);
  await expect(row(page, 4)).toContainText('для этой фигуры не получается');
  await expect(row(page, 4)).toHaveClass('off');
  await expect(row(page, 4)).toHaveAttribute('aria-disabled', 'true');
  await picked(page, 3);
  await row(page, 4).click({force: true});
  await picked(page, 3);
  // другая толщина — варианты считаются заново, выбор остаётся
  await page.click('.grp[data-g="metal"] .gt');   // #237: толщина — в «Металле», он закрыт
  await page.selectOption('#sT', '3');
  await expect(page.locator('#bendBox tbody')).toContainText('…');
  await calc(page);
  await expect(row(page, 4)).toHaveClass('off');
  await picked(page, 3);
  expect(errs).toEqual([]);
});

test('телефон 390: таблица без прокрутки вбок, всплывающего окна нет', async ({page}) => {
  test.slow();
  await page.setViewportSize({width: 390, height: 844});
  await open(page, '/horse-r4t9p/', 'horse');
  await page.click('#drawerBtn'); await bendSec(page); await calc(page);
  for (let n = 0; n < 5; n++) expect((await row(page, n).boundingBox()).height, 'строка ' + n).toBeGreaterThanOrEqual(40);
  await pickLimit(page, 4);
  await expect(page.locator('#bendWarn')).toHaveCount(0);
  expect(await page.evaluate('document.documentElement.scrollWidth')).toBeLessThanOrEqual(390);
  expect(await page.evaluate('$("controls").scrollWidth-$("controls").clientWidth')).toBeLessThanOrEqual(0);
});

test('телефон: «?» у «Гибки» открывается нажатием и закрывается вторым', async ({browser}) => {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  const page = await ctx.newPage();
  await open(page, '/horse-r4t9p/', 'horse');
  await page.tap('#drawerBtn'); await page.tap('.grp[data-g="bend"] .gt');   // только касания: мышь на телефоне не бывает
  const tip = page.locator('#bendTtl .tip');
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

// #239 ручные узлы: «Выбрать детали для гибки самому» — клик по 3D идёт в узел (nodeTap), проверка на клике, всплывашка отказа; узлы помнятся для фигуры
const EYE = [47, 64, 77, 78, 89, 90];   // #242: цепочка коня 37 (прежний «глаз» 34…65 — угол коробки: 50 и 51 касаются): сосед с каждой стороны, 6 деталей, 5 сгибов
const idOf = (page, no) => page.evaluate(n => CUR.R.parts.find(p => p.no === n).id, no);
const tapNo = (page, no) => page.evaluate(n => nodeTapUI(CUR.R.parts.find(p => p.no === n).id), no);
const nodeNos = page => page.evaluate('ST.node?ST.node.parts.map(pi=>CUR.R.parts[pi].no).sort((a,b)=>a-b):null');
// узел целиком: клики по номерам, пока что-то добавляется (порядок не важен — соседство проверяет nodeTap), потом «Готово»
async function makeNode(page, nos) {
  await page.click('#bNodeNew');
  await page.evaluate(n => { const ids = n.map(x => CUR.R.parts.find(p => p.no === x).id); for (let k = 0; k < ids.length; k++) ids.forEach(pi => { if (!ST.node.parts.includes(pi)) { const r = nodeTap(CUR.R, CUR.M3.V, ST.node.parts, pi, nodeBusy(ST.node.i), ...nodeOpts()); if (r.ok) nodeTapUI(pi); } }); }, nos);
  expect(await nodeNos(page)).toEqual([...nos].sort((a, b) => a - b));
  await page.click('#bNodeOk');
}
// точка на экране, где луч попадает в деталь no (точка внутри одного из её треугольников, которую видно); null — деталь не видна
const screenOf = (page, no) => page.evaluate(n => {
  const pi = CUR.R.parts.find(p => p.no === n).id, r = renderer.domElement.getBoundingClientRect(), {V, F} = CUR.M3, cam = curCam();
  const W = [[1, 1, 1], [4, 1, 1], [1, 4, 1], [1, 1, 4], [2, 2, 1], [2, 1, 2], [1, 2, 2]];
  for (let fi = 0; fi < F.length; fi++) {
    if (CUR.R.partOf[fi] !== pi) continue;
    for (const w of W) {
      const s = w[0] + w[1] + w[2], c = [0, 1, 2].map(k => (V[F[fi][0]][k] * w[0] + V[F[fi][1]][k] * w[1] + V[F[fi][2]][k] * w[2]) / s), v = new THREE.Vector3(...c).project(cam);
      const x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height;
      if (x < r.left + 4 || x > r.right - 4 || y < r.top + 60 || y > r.bottom - 4) continue;
      const t = pickTri({clientX: x, clientY: y}); if (t >= 0 && CUR.R.partOf[t] === pi && document.elementFromPoint(x, y) === renderer.domElement) return {x, y};
    }
  }
  return null;
}, no);
// клик мышью по детали на 3D; не видна — поворачиваем вид (спереди, 3D, сбоку, сбоку с другой стороны) и ищем снова
async function clickPart(page, no) {
  let p = await screenOf(page, no);
  for (const v of ['front', 'iso', 'side', 'other']) {
    if (p) break;
    if (v === 'other') await page.evaluate(() => { camera.position.x = 2 * controls.target.x - camera.position.x; controls.update(); req3D(); });   // сбоку с другой стороны: у пары 36 / 36.1 видна одна
    else await page.click(`[data-v="${v}"]`);
    await page.waitForTimeout(900); p = await screenOf(page, no);
  }
  expect(p, `деталь ${no} видна на экране`).not.toBeNull(); await page.mouse.click(p.x, p.y);
}
const grpParts = page => page.evaluate('CUR.BL.filter(b=>b.grp!=null&&b.grp<BGRP.list.length).map(b=>b.parts.map(pi=>CUR.R.parts[pi].no).sort((a,b)=>a-b))');
const grpAll = page => page.evaluate('CUR.BL.filter(b=>b.grp!=null).sort((a,b)=>a.grp-b.grp).map(b=>b.parts.map(pi=>CUR.R.parts[pi].no).sort((a,b)=>a-b))');
const noDialogs = page => { const d = []; page.on('dialog', x => { d.push(x.message()); x.dismiss(); }); return d; };

for (const [name, url, fig] of PAGES) {
  test(`${name}: узел-цепочка коня — «Выбрать детали для гибки самому» → клики по 3D → «Готово» → «Узел 1: 6 деталей…»; переживает перезагрузку и убирается`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); const dlg = noDialogs(page); await bendSec(page); await pickLimit(page, 4);
    await expect(page.locator('#bTogether')).toHaveCount(0);   // «Гнуть вместе» убрана
    await expect(page.locator('#bNodeNew')).toContainText('Выбрать детали для гибки самому');
    await page.click('#bNodeNew');
    await expect(page.locator('#nodeBar')).toBeVisible();
    await expect(page.locator('#nodeBar')).toContainText('Кликайте детали, которые гнуть одним куском');
    await expect(page.locator('#nodeCnt')).toHaveText('выбрано: 0');
    await expect(page.locator('#bNodeOk')).toBeDisabled();
    await page.locator('#stage').scrollIntoViewIfNeeded();
    await page.click('[data-v="front"]'); await page.waitForTimeout(900);
    for (const no of EYE) await clickPart(page, no);
    expect(await nodeNos(page)).toEqual(EYE);
    await expect(page.locator('#nodeCnt')).toHaveText('выбрано: 6');
    await page.click('#bNodeOk');
    await expect(page.locator('#nodeBar')).toBeHidden();
    await expect(page.locator('#bendGrpList li')).toHaveCount(1);
    await expect(page.locator('#bendGrpList li')).toContainText('Узел 1: 6 деталей (47, 64, 77, 78, 89, 90), 5 сгибов');
    await expect(page.locator('#bendGrpList li')).toContainText('больше 5 деталей — гнуть сложнее');
    await expect(page.locator('#nodeMsg')).toContainText('одна заготовка');
    await expect.poll(() => grpParts(page)).toEqual([EYE]);
    expect(await page.evaluate('[...nodeBuildOpts().multi.keys()].length')).toBe(12);   // узел на фигуре своим бледным цветом, и зеркальный (#240): 6 + 6
    await page.reload(); await page.waitForFunction(`typeof CUR!=="undefined"&&CUR&&$("loading").hidden`, null, {timeout: 120000});
    await bendSec(page); await pickLimit(page, 4);
    await expect(page.locator('#bendGrpList li')).toHaveCount(1);
    await expect.poll(() => grpParts(page)).toEqual([EYE]);
    await page.locator('#bendGrpList li button[data-del]').click();
    await expect(page.locator('#bendGrpList li')).toHaveCount(0);
    await expect.poll(() => grpParts(page)).toEqual([]);
    expect(dlg).toEqual([]);
    expect(errs).toEqual([]);
  });

  test(`${name}: узел — отказ на клике: деталь не добавилась, мигает, всплывашка «Деталь N: …» гаснет сама, причина остаётся под кнопками`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); const dlg = noDialogs(page); await bendSec(page);
    await page.click('#bNodeNew'); await page.locator('#stage').scrollIntoViewIfNeeded();
    await page.click('[data-v="front"]'); await page.waitForTimeout(900);
    await clickPart(page, 47);
    await clickPart(page, 90);   // у 90 нет общей стороны с 47
    expect(await nodeNos(page)).toEqual([47]);
    await expect(page.locator('#nodeToast')).toBeVisible();
    await expect(page.locator('#nodeToast')).toHaveText('У детали 90 нет общей стороны с выбранными');
    await expect(page.locator('#nodeMsg')).toHaveText('У детали 90 нет общей стороны с выбранными');
    expect(await page.evaluate('ST.node.flash')).toBe(await idOf(page, 90));   // мигает красным
    await expect.poll(() => page.evaluate('ST.node.flash'), {timeout: 2000}).toBe(-1);
    await expect(page.locator('#nodeToast')).toBeHidden({timeout: 4000});
    await expect(page.locator('#nodeMsg')).toContainText('нет общей стороны');
    // кого можно добавить — подсвечены, и это соседи 47
    const near = await page.evaluate('[...nodeBuildOpts().near].map(pi=>CUR.R.parts[pi].no)');
    expect(near).toContain(64); expect(near).not.toContain(90);
    // стык, который не гнётся: 81 к 90
    await page.click('#bNodeCancel'); await page.click('#bNodeNew');
    await tapNo(page, 90); await tapNo(page, 81);
    await expect(page.locator('#nodeToast')).toContainText('грань у сгиба уже 20 мм');
    expect(await nodeNos(page)).toEqual([90]);
    // #243 угол коробки: у 34 гнутые соседи 36 и 50 касаются друг друга — 50 не берётся; линии, которые только сходятся в вершине (12 + 13 + 12.1, 30 + 18 + 28), гнутся
    await page.click('#bNodeCancel'); await page.click('#bNodeNew');
    await tapNo(page, 34); await tapNo(page, 36); await tapNo(page, 50);
    await expect(page.locator('#nodeToast')).toContainText('Детали 36 и 50 касаются друг друга — после гибки встанут кромка к кромке');
    expect(await nodeNos(page)).toEqual([34, 36]);
    await page.click('#bNodeCancel'); await page.click('#bNodeNew');
    await tapNo(page, 12); await tapNo(page, 13); await tapNo(page, 12.1);
    expect(await nodeNos(page)).toEqual([12, 12.1, 13]);
    await page.click('#bNodeCancel'); await page.click('#bNodeNew');
    await tapNo(page, 30); await tapNo(page, 18); await tapNo(page, 28);
    expect(await nodeNos(page)).toEqual([18, 28, 30]);
    // снятие, которое разрывает узел: 64 между 47 и 77
    await page.click('#bNodeCancel'); await page.click('#bNodeNew');
    for (const no of [47, 64, 77]) await tapNo(page, no);
    expect(await nodeNos(page)).toEqual([47, 64, 77]);
    await tapNo(page, 64);
    await expect(page.locator('#nodeToast')).toHaveText('Без детали 64 узел распадётся на два куска');
    expect(await nodeNos(page)).toEqual([47, 64, 77]);
    await page.click('#bNodeOk');
    // занятая деталь: 64 уже в узле 1
    await page.click('#bNodeNew'); await tapNo(page, 78); await tapNo(page, 64);
    await expect(page.locator('#nodeToast')).toHaveText('Деталь 64 уже в узле 1');
    expect(await nodeNos(page)).toEqual([78]);
    await page.click('#bNodeCancel');
    await page.locator('#bendGrpList li button[data-del]').click();
    expect(dlg).toEqual([]);
    expect(errs).toEqual([]);
  });

  test(`${name}: узел — «Отмена» оставляет как было, «Править» снимает деталь, «Убрать» — узла нет; при 6 деталях предупреждение`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page);
    await page.click('#bNodeNew');
    for (const no of [47, 64, 77, 78, 89]) await tapNo(page, no);
    await expect(page.locator('#nodeWarn')).toBeHidden();
    await tapNo(page, 90);
    await expect(page.locator('#nodeWarn')).toBeVisible();
    await expect(page.locator('#nodeWarn')).toHaveText('больше 5 деталей — гнуть сложнее: согнутое может упереться в стол или тиски, ошибка в одном угле перекосит весь кусок');
    await page.click('#bNodeCancel');   // новый узел — «Отмена»: ничего не сохранилось
    await expect(page.locator('#bendGrpList li')).toHaveCount(0);
    await makeNode(page, EYE);
    await expect(page.locator('#bendGrpList li')).toHaveCount(1);
    await page.locator('#bendGrpList li button[data-edit]').click();
    await expect(page.locator('#nodeCnt')).toHaveText('выбрано: 6');
    await tapNo(page, 90);
    await expect(page.locator('#nodeCnt')).toHaveText('выбрано: 5');
    await page.click('#bNodeCancel');
    await expect(page.locator('#bendGrpList li')).toContainText('Узел 1: 6 деталей');
    await page.locator('#bendGrpList li button[data-edit]').click();
    await tapNo(page, 90); await page.click('#bNodeOk');
    await expect(page.locator('#bendGrpList li')).toContainText('Узел 1: 5 деталей (47, 64, 77, 78, 89), 4 сгиба');
    await expect(page.locator('#bendGrpList li')).not.toContainText('больше 5 деталей');
    await expect.poll(() => grpParts(page)).toEqual([[47, 64, 77, 78, 89]]);
    await page.locator('#bendGrpList li button[data-del]').click();
    await expect(page.locator('#bendGrpList li')).toHaveCount(0);
    await expect.poll(() => grpParts(page)).toEqual([]);
    expect(errs).toEqual([]);
  });

  test(`${name}: узел — при «Без гибки» кнопка неактивна; «Прозрачность» работает как раньше и узлы не трогает`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page);
    await page.locator('#stage').scrollIntoViewIfNeeded(); await page.click('[data-v="front"]'); await page.waitForTimeout(900);
    await page.evaluate(() => { const c = $('cXray'); c.checked = true; c.dispatchEvent(new Event('change')); });
    await clickPart(page, 47);
    expect(await page.evaluate('[...ST.xset].map(pi=>CUR.R.parts[pi].no)')).toEqual([47]);   // «Прозрачность»: клик набирает детали, как раньше
    await page.click('#bNodeNew');
    await clickPart(page, 64);
    expect(await nodeNos(page)).toEqual([64]);
    expect(await page.evaluate('[...ST.xset].map(pi=>CUR.R.parts[pi].no)')).toEqual([47]);   // в режиме узла набор не меняется
    await page.click('#bNodeCancel');
    await clickPart(page, 64);
    expect(await page.evaluate('[...ST.xset].map(pi=>CUR.R.parts[pi].no).sort((a,b)=>a-b)')).toEqual([47, 64]);
    await pickLimit(page, 0);
    await expect(page.locator('#bNodeNew')).toBeEnabled();   // #241: узлы работают и при «Без гибки»
    expect(errs).toEqual([]);
  });
}

test('мастерская: смена фигуры во время выбора узла — режим закрыт, ошибок нет', async ({page}) => {
  test.slow();
  const errs = await open(page, '/workshop-m3k8w/#f=horsep37', 'horsep37'); await bendSec(page);
  await page.click('#bNodeNew'); await tapNo(page, 47);
  expect(await nodeNos(page)).toEqual([47]);
  expect(await page.evaluate('!!FIGURES.horsep36')).toBe(true);
  await page.evaluate('loadFigure("horsep36")');   // то же, что выбор в списке «Фигура»
  await page.waitForFunction('ST.fig==="horsep36"&&$("loading").hidden', null, {timeout: 120000});
  await expect(page.locator('#nodeBar')).toBeHidden();
  expect(await page.evaluate('ST.node')).toBeNull();
  await expect(page.locator('#bNodeNew')).toBeEnabled();
  expect(errs).toEqual([]);
});

test('телефон 390: в режиме узла «Готово» и «Отмена» видны внизу экрана, прокрутки вбок нет', async ({page}) => {
  test.slow();
  await page.setViewportSize({width: 390, height: 844});
  const errs = await open(page, '/horse-r4t9p/', 'horse');
  await page.click('#drawerBtn'); await bendSec(page);
  await page.locator('#bNodeNew').scrollIntoViewIfNeeded(); await page.click('#bNodeNew');
  await expect(page.locator('#controls')).not.toHaveClass(/open/);   // шторка убрана — кликать по фигуре
  for (const id of ['#bNodeOk', '#bNodeCancel']) {
    await expect(page.locator(id)).toBeVisible();
    const b = await page.locator(id).boundingBox();
    expect(b.y + b.height).toBeLessThanOrEqual(844); expect(b.y).toBeGreaterThan(844 - 140);
    expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(390);
  }
  await tapNo(page, 47); await tapNo(page, 90);
  await expect(page.locator('#nodeToast')).toBeVisible();
  const t = await page.locator('#nodeToast').boundingBox();
  expect(t.x).toBeGreaterThanOrEqual(0); expect(t.x + t.width).toBeLessThanOrEqual(390);
  await expect(page.locator('#nodeWhy')).toBeVisible();   // причина остаётся и на телефоне — в полосе с кнопками, панель-то убрана
  await expect(page.locator('#nodeWhy')).toHaveText('У детали 90 нет общей стороны с выбранными');
  expect(await page.evaluate('document.documentElement.scrollWidth')).toBeLessThanOrEqual(390);
  await page.click('#bNodeCancel');
  await expect(page.locator('#nodeBar')).toBeHidden();
  expect(errs).toEqual([]);
});

// #234 «Гибка на столе»: порядок без помех, номера линий по нему, лист в «Картах деталей» сразу после карты заготовки
const G5 = '47,64,77,78,89,90';
// #238: предел «до 5 деталей» — 4 сгиба, заготовка из 6 деталей и 5 сгибов набирается только вручную (#239: ручной узел, больше предела). #242: прежняя Г5 из 7 деталей (8, 14, 20, 31, 32, 35, 46) — с углом коробки, запрещена; здесь цепочка 47-64-77-78-89-90
const g5 = async page => { await bendSec(page); await makeNode(page, G5.split(',').map(Number)); await expect(page.locator('#bendGrpList li')).toHaveCount(1); await expect.poll(() => grpParts(page)).toHaveLength(1); };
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
  test(`${name}: цепочка 47…90 — порядок без помех: с конца 89-90 → 78-89 → 77-78 → 64-77 → 47-64, лист «Гибка на столе» после карты заготовки`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await g5(page);
    const r = await tableSheets(page, G5);
    expect(r.ok).toBe(true);
    expect(r.ks).toEqual([1, 2, 3, 4, 5]);
    expect(r.same).toBe(true);
    expect(r.order).toEqual(['89-90', '78-89', '77-78', '64-77', '47-64']);
    expect(r.titles[0]).toBe('Карта заготовки со сгибами');
    expect(r.titles[1]).toBe('Гибка на столе');
    expect(r.titles[2]).toBe('Гибка по шагам');   // #235
    expect(r.titles.slice(3).every(t => /^Гибка — проверка/.test(t))).toBe(true);
    for (let k = 1; k <= 5; k++) expect(r.body).toContain(`Шаг ${k}: гнём линию №${k}`);
    expect(r.body).toContain('1. Как вышла из лазера');
    expect(r.body).toContain('2. Линии сгиба');
    expect(r.body).not.toContain('Порядка без помех нет');
    expect(r.imgs).toBe(5);
    expect(r.req).not.toContain('тиск');
    expect(errs).toEqual([]);
  });
}

test('мастерская: ручной узел-цепочка при «до 5 деталей» (6 деталей — 5 сгибов) — тоже лист «Гибка на столе», шаги 1–5', async ({page}) => {
  test.slow();
  const errs = await open(page, '/workshop-m3k8w/#f=horsep37', 'horsep37'); await bendSec(page); await pickLimit(page, 4);
  await makeNode(page, EYE);
  await expect(page.locator('#bendGrpList li')).toHaveCount(1); await expect.poll(() => grpParts(page)).toEqual([EYE]);
  const r = await tableSheets(page, '47,64,77,78,89,90');
  expect(r.ks).toEqual([1, 2, 3, 4, 5]);
  expect(r.titles[1]).toBe('Гибка на столе');
  for (let k = 1; k <= 5; k++) expect(r.body).toContain(`Шаг ${k}: гнём линию №${k}`);
  await page.locator('#bendGrpList li button[data-del]').click();
  expect(errs).toEqual([]);
});

// #235 «Гибка по шагам»: как меняется форма — плоский лист и по картинке после каждого сгиба; лист — после «Гибки на столе»
for (const [name, url, fig] of PAGES) {
  test(`${name}: цепочка — лист «Гибка по шагам» после «Гибки на столе»: старт и 5 картинок в одном масштабе, подписи «Сгиб N: загибаем …, на X°, на себя / от себя»`, async ({page}) => {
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
    expect(r.head).toMatch(/^Гибка по шагам Г\d+/);
    expect(r.caps).toHaveLength(6);
    expect(r.caps[0]).toBe('Старт: плоский лист');
    r.caps.slice(1).forEach((c, i) => expect(c).toMatch(new RegExp(`^Сгиб ${i + 1}: загибаем детал[ьи] [\\d., ]+, на \\d+°, (на себя|от себя)$`)));
    expect(r.caps[1]).toBe('Сгиб 1: загибаем деталь 90, на 50°, на себя');
    expect(r.caps[5]).toBe('Сгиб 5: загибаем детали 64, 77, 78, 89, 90, на 40°, на себя');
    expect(r.frames.map(f => f.faces)).toEqual([6, 6, 6, 6, 6, 6]);
    expect(r.frames.map(f => f.orange)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(r.frames.map(f => f.now)).toEqual([0, 1, 1, 1, 1, 1]);
    expect(r.frames.map(f => f.next)).toEqual([1, 1, 1, 1, 1, 0]);
    expect(r.sheets).toBeGreaterThanOrEqual(r.blanks);
    expect(errs).toEqual([]);
  });
}

// #240 зеркальный узел: узел на одной стороне сразу строит такой же на другой; пара связана; галка «Зеркально»; когда зеркало не строится — причина
const EYE1 = EYE.map(n => n + 0.1);
for (const [name, url, fig] of PAGES) {
  test(`${name}: зеркальный узел — узел цепочки даёт узел на другой стороне с тем же числом деталей; правка и «Убрать» ведут второй; галка «Зеркально»`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); const dlg = noDialogs(page); await bendSec(page); await pickLimit(page, 4);
    await makeNode(page, EYE);
    const li = page.locator('#bendGrpList li');
    await expect(li).toHaveCount(1);
    await expect(li.locator('input[data-mir]')).toBeChecked();   // по умолчанию включена
    await expect(li).toContainText('зеркальный узел: 6 деталей (47.1, 64.1, 77.1, 78.1, 89.1, 90.1)');
    await expect.poll(() => grpAll(page)).toEqual([EYE, EYE1]);   // в расчёт идут обе группы: основная и зеркальная
    expect(await page.evaluate('[...nodeBuildOpts().multi.keys()].length')).toBe(12);   // оба узла закрашены
    // правка основного: снять 90 — зеркальный теряет 90.1
    await li.locator('button[data-edit]').click();
    await tapNo(page, 90);
    await page.click('#bNodeOk');
    await expect(li).toContainText('Узел 1: 5 деталей (47, 64, 77, 78, 89)');
    await expect(li).toContainText('зеркальный узел: 5 деталей (47.1, 64.1, 77.1, 78.1, 89.1)');
    await expect.poll(() => grpAll(page)).toEqual([[47, 64, 77, 78, 89], [47.1, 64.1, 77.1, 78.1, 89.1]]);
    // галка снята — зеркального узла нет, основной на месте
    await li.locator('input[data-mir]').uncheck();
    await expect(li).not.toContainText('зеркальный узел');
    await expect.poll(() => grpAll(page)).toEqual([[47, 64, 77, 78, 89]]);
    await li.locator('input[data-mir]').check();
    await expect.poll(() => grpAll(page)).toHaveLength(2);
    // галка переживает перезагрузку
    await page.reload(); await page.waitForFunction(`typeof CUR!=="undefined"&&CUR&&$("loading").hidden`, null, {timeout: 120000});
    await bendSec(page); await pickLimit(page, 4);
    await expect(li.locator('input[data-mir]')).toBeChecked();
    await expect(li).toContainText('зеркальный узел: 5 деталей');
    // «Убрать» убирает оба
    await li.locator('button[data-del]').click();
    await expect(li).toHaveCount(0);
    await expect.poll(() => grpAll(page)).toEqual([]);
    expect(dlg).toEqual([]); expect(errs).toEqual([]);
  });

  test(`${name}: зеркало не строится — причина словами в строке узла, основной узел на месте; зеркальная деталь занята — «уже в узле»`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page); await pickLimit(page, 4);
    // деталь на середине (пара — она сама) с соседом, который гнётся вместе с ней
    const mid = await page.evaluate(() => { const tw = partTwins(CUR.R, CUR.M3.V), [o, bo] = nodeOpts();
      for (let i = 0; i < tw.length; i++) if (tw[i] === i) for (const q of nodeAdj(CUR.R).get(i)) { if (nodeTap(CUR.R, CUR.M3.V, [i], q, new Map(), o, bo).ok) return [CUR.R.parts[i].no, CUR.R.parts[q].no]; } return null; });
    expect(mid).not.toBeNull();
    await makeNode(page, mid);
    const li = page.locator('#bendGrpList li');
    await expect(li).toHaveCount(1);
    await expect(li).toContainText('Узел 1: 2 детали');   // основной на месте
    await expect(li).toContainText('зеркало не строится');
    await expect(li).toContainText(/на середине|нет зеркальной пары/);
    await expect(li.locator('input[data-mir]')).toBeChecked();
    await expect.poll(() => grpAll(page)).toHaveLength(1);
    // второй узел: 47.1 и 64.1 (зеркальные детали первого узла) заняты — зеркало следующего не строится, причина с номером узла
    await li.locator('button[data-del]').click();
    await makeNode(page, [47, 64]);
    await makeNode(page, [89, 90]);
    await expect(li).toHaveCount(2);
    await expect(li.nth(0)).toContainText('зеркальный узел: 2 детали (47.1, 64.1)');
    await expect(li.nth(1)).toContainText('зеркальный узел: 2 детали (89.1, 90.1)');
    // клик по детали зеркала другого узла — отказ «уже в узле 1»
    await page.click('#bNodeNew');
    await tapNo(page, 64.1);
    await expect(page.locator('#nodeToast')).toContainText('уже в узле 1');
    await page.click('#bNodeCancel');
    expect(errs).toEqual([]);
  });
}

// #241 узлы при «Без гибки», в таблице и в файле фигуры
const EYE241 = EYE;
for (const [name, url, fig] of PAGES) {
  test(`${name}: «Без гибки» с узлом — узел одна заготовка (с зеркалом), остальное по одной детали; таблица считает узлы на месте`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page);
    await pickLimit(page, 0);
    await expect(page.locator('#bNodeNew')).toBeEnabled();
    await makeNode(page, EYE241);
    await expect(page.locator('#bendGrpList li')).toHaveCount(1);
    await expect.poll(() => page.evaluate('CUR.BL.length')).toBe(2);   // узел и его зеркало
    expect(await page.evaluate('CUR.BL.map(b=>b.parts.length)')).toEqual([6, 6]);
    expect(await pieces(page)).toBe(167);   // 177 - 2 x 5 слитых
    await expect(page.locator('#bendGrpList li')).not.toContainText('не действует');
    await calc(page);
    await expect(row(page, 0).locator('td').nth(1)).toHaveText('167');   // «Без гибки» в таблице: узлы стоят как есть
    expect(errs).toEqual([]);
  });
}
test('мастерская: узел и галка «Зеркально» — в файл фигуры и обратно в чистом браузере; старый файл без узлов открывается', async ({page, browser}) => {
  test.slow();
  const errs = await open(page, '/workshop-m3k8w/#f=horsep37', 'horsep37'); await bendSec(page);
  await page.route('**/api/save', r => r.fulfill({status: 404, body: ''}));
  await makeNode(page, EYE241);
  await page.locator('#bendGrpList input[data-mir]').uncheck();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bSave')]);
  const fs = require('fs'), path = require('path'), os = require('os'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'n241-')), file = path.join(dir, 'fig.json');
  await dl.saveAs(file);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect(j.bendNodes).toHaveLength(1); expect(j.bendNodes[0].mirror).toBe(false); expect(j.bendNodes[0].parts).toHaveLength(6);
  const ctx = await browser.newContext({viewport: {width: 1440, height: 900}}), p2 = await ctx.newPage(), errs2 = await open(p2, '/workshop-m3k8w/#f=horsep37', 'horsep37');
  await expect(p2.locator('#bendGrpList li')).toHaveCount(0);   // чистый браузер: узлов нет
  await p2.setInputFiles('#fileIn', file);
  await p2.waitForFunction('CUR&&BGRP.list.length===1&&$("loading").hidden', null, {timeout: 120000});
  expect(await p2.evaluate('BGRP.list[0].mirror')).toBe(false); expect(await p2.evaluate('BGRP.list[0].parts.length')).toBe(6);
  await p2.click('.grp[data-g="bend"] .gt');
  await expect(p2.locator('#bendGrpList li')).toHaveCount(1);
  await expect(p2.locator('#bendGrpList input[data-mir]')).not.toBeChecked();
  delete j.bendNodes; fs.writeFileSync(file, JSON.stringify(j));   // старый файл: поля bendNodes нет
  const ctx3 = await browser.newContext({viewport: {width: 1440, height: 900}}), p3 = await ctx3.newPage(), errs3 = await open(p3, '/workshop-m3k8w/#f=horsep37', 'horsep37');
  await p3.setInputFiles('#fileIn', file);
  await p3.waitForFunction('CUR&&$("loading").hidden&&BGRP.key!==""', null, {timeout: 120000});
  expect(await p3.evaluate('BGRP.list.length')).toBe(0);
  expect(errs.filter(e => !/404/.test(e))).toEqual([]); expect(errs2).toEqual([]); expect(errs3).toEqual([]);   // 404 — наш «сервер не отвечает» на /api/save
  await ctx.close(); await ctx3.close();
});

// #247 таблица считает сама — но только пока раздел открыт, и чисел от прежней фигуры не показывает
const cube = page => page.evaluate(() => { const b = blankBox(300, 400, 260); ST.fig = ''; setBase(polyBase(b.V, b.P), {name: 'Куб', dims: {W: 300, H: 400, D: 260}}); compute(); renderAll('instant'); });
for (const [name, url, fig] of PAGES) {
  test(`${name}: закрытый раздел ничего не считает; строку можно выбрать до чисел; с клавиатуры — Tab, Enter, пробел`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await countRows(page);
    await page.waitForTimeout(1500);   // задержка проверки ключей — 0,5 с
    expect(await page.evaluate('N_ROWS')).toBe(0);
    // открыли раздел и сразу нажали строку — чисел ещё нет
    expect(await page.evaluate(() => { document.querySelector('.grp[data-g="bend"] .gt').click(); document.querySelector('#bendBox tr[data-n="1"]').click(); return [...document.querySelectorAll('#bendBox tr[data-n]')].map(tr => tr.cells[1].textContent + (tr.getAttribute('aria-selected') === 'true' ? '*' : '')); })).toEqual(['…', '…*', '…', '…', '…']);
    await calc(page); await picked(page, 1);
    await expect.poll(() => pieces(page)).toBe(102);
    expect(await page.evaluate('N_ROWS')).toBe(5);   // выбор строки таблицу заново не считает
    await row(page, 1).focus(); await page.keyboard.press('Tab');
    await expect(row(page, 2)).toBeFocused();
    await page.keyboard.press('Enter'); await picked(page, 2);
    await page.keyboard.press('Tab'); await page.keyboard.press('Space'); await picked(page, 3);
    await expect.poll(() => pieces(page)).toBe(65);
    await expect(row(page, 3)).toBeFocused();   // пересчёт фигуры фокус не сбивает
    // закрыли раздел, сменили зазор — не считает; открыли — посчитал
    await bendSec(page);
    await page.click('.grp[data-g="metal"] .gt'); await page.fill('#sGap', '1.5'); await page.press('#sGap', 'Enter'); await page.waitForTimeout(1500);
    expect(await page.evaluate('N_ROWS')).toBe(5);
    await bendSec(page); await calc(page);
    expect(await page.evaluate('N_ROWS')).toBe(10);
    expect(errs).toEqual([]);
  });

  test(`${name}: смена зазора пересчитывает таблицу и не сбивает выбор; в режиме узла не считает`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await bendSec(page); await pickLimit(page, 2); await calc(page); await countRows(page);
    await page.click('.grp[data-g="metal"] .gt'); await page.fill('#sGap', '1.5'); await page.press('#sGap', 'Enter');
    await expect(page.locator('#bendBox tbody')).toContainText('…');
    await calc(page); await picked(page, 2);
    expect(await page.evaluate('N_ROWS')).toBe(5);
    await page.click('#bNodeNew'); await page.fill('#sGap', '1'); await page.press('#sGap', 'Enter'); await page.waitForTimeout(1500);
    expect(await page.evaluate('N_ROWS')).toBe(5);
    expect((await cells(page)).map(r => r[1])).toEqual(['…', '…', '…', '…', '…']);
    await expect(page.locator('#bendNote')).toContainText('когда закончите выбор узла');
    await page.click('#bNodeCancel'); await calc(page);
    expect(await page.evaluate('N_ROWS')).toBe(10);
    await page.selectOption('#sSheet', '1000x2000'); await expect(page.locator('#bendBox tbody')).toContainText('…'); await calc(page); await picked(page, 2);   // другой лист — тоже заново
    expect(await page.evaluate('N_ROWS')).toBe(15);
    expect(errs).toEqual([]);
  });

  test(`${name}: вариант упал — «—» и «Не посчиталось», без повтора; следующая фигура считается`, async ({page}) => {
    test.slow();
    await open(page, url, fig);
    await page.evaluate(() => { const o = bendCompareRow; window.N_ROWS = 0; window.bendCompareRow = (...a) => { window.N_ROWS++; if (a[2] === 1 && !window.CURED) throw new Error('проверка'); return o(...a); }; });
    await bendSec(page);
    await expect(page.locator('#bendNote')).toContainText('Не посчиталось');
    await page.waitForTimeout(1200);
    expect(await page.evaluate('N_ROWS')).toBe(2);
    expect((await cells(page)).map(r => r[1])).toEqual(['177', '—', '—', '—', '—']);
    await page.evaluate('CURED=true'); await cube(page); await calc(page);
    await expect(page.locator('#bendNote')).not.toContainText('Не посчиталось');
    await expect(row(page, 0).locator('td').nth(1)).toHaveText('6');
  });

  test(`${name}: «Раскрой устарел» — нет до первого расчёта, есть после смены строки, пропадает после нового`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await cube(page); await bendSec(page); await calc(page);
    await page.click('.tabbar [data-tab="nest"]');
    const old = page.locator('#nestOld');
    await pickLimit(page, 1); await page.waitForTimeout(800);
    await expect(old).toBeHidden();
    await page.click('#nestRun'); await expect(page.locator('#nestBox figure').first()).toBeVisible({timeout: 60000});
    await expect(old).toBeHidden();
    await pickLimit(page, 2);   // у куба «до 4» и «до 5» не получается
    await expect(old).toBeVisible(); await expect(old).toHaveText('Раскрой устарел — рассчитайте заново');
    await expect(page.locator('#nestBox figure')).toHaveCount(0); await expect(page.locator('#bDxfNest')).toBeDisabled();
    await page.click('#nestRun'); await expect(page.locator('#nestBox figure').first()).toBeVisible({timeout: 60000});
    await expect(old).toBeHidden();
    expect(errs).toEqual([]);
  });
}

test('мастерская: быстрая смена двух фигур — чисел от прежней нет, в конце числа последней', async ({page}) => {
  test.slow();
  const errs = await open(page, '/workshop-m3k8w/#f=horsep37', 'horsep37'); await bendSec(page); await pickLimit(page, 2); await calc(page);
  // after — сразу после того, как новая фигура встала на экран: все числа уже сброшены
  const load = id => page.evaluate(id => new Promise(ok => loadFigure(id, () => ok([...document.querySelectorAll('#bendBox tr[data-n]')].map(tr => tr.cells[1].textContent)))), id);
  expect(await load('horsep36')).toEqual(['…', '…', '…', '…', '…']);
  await expect(row(page, 0).locator('td').nth(1)).not.toHaveText('…', {timeout: 30000});   // счёт 36-го начался
  expect(await load('shepherd7p1')).toEqual(['…', '…', '…', '…', '…']);
  await calc(page); await picked(page, 2);
  await expect(row(page, 0).locator('td').nth(1)).toHaveText('266');
  expect((await cells(page)).map(r => +r[1])).toEqual([266, 179, 155, 148, 152]);
  expect(errs).toEqual([]);
});

test('мастерская: большая фигура (больше 1300 деталей) — таблица только по кнопке «Сравнить варианты»', async ({page}) => {
  test.slow();
  const errs = await open(page, '/workshop-m3k8w/#f=shepherdplusp3', 'shepherdplusp3'); await countRows(page); await bendSec(page);
  await expect(page.locator('#bBendGo')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await page.evaluate('N_ROWS')).toBe(0);
  await picked(page, 3);
  await page.click('#bBendGo'); await calc(page);
  await expect(page.locator('#bBendGo')).toBeHidden();
  expect((await cells(page)).map(r => +r[1])).toEqual([1375, 1100, 997, 956, 939]);
  await page.evaluate('loadFigure("horsep37")'); await page.waitForFunction('ST.fig==="horsep37"&&$("loading").hidden');
  await calc(page); await expect(page.locator('#bBendGo')).toBeHidden();
  await expect(row(page, 0).locator('td').nth(1)).toHaveText('177');
  expect(errs).toEqual([]);
});
