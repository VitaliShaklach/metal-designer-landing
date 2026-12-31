// Страница эскизов eskizy-t8w2k/ (#249), с #281 вместе с головой Бони. Только её и гоняем, когда правим эскизы: другие фигуры она не трогает.
//   npx playwright test tests/e2e/eskizy.spec.js (~2 мин)
const {test, expect} = require('@playwright/test');
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../../eskizy-t8w2k'), URL_ = '/eskizy-t8w2k/';
const json = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const LIST = json('list.json');
const mix = (...parts) => parts.reduce((a, p) => a.flatMap(x => p.map(y => x ? x + '-' + y : y)), ['']);
const SHOW2 = 'show2', LEGS = ['asis', 'step2', 'step', 'show', SHOW2, 'stand'], BLEGS = LEGS.filter(l => l !== 'step2'), TAILS = ['down', 'out', 'sabre', 'bonya'];      // BLEGS — ноги «Бони»: шаг один, второй («шаг, как на фото», step2) — только у «Было» и «Оригинала». SHOW2 — «Выставка 2», она есть у всех
const START = 'bonya-asis-live-35', B332 = 'bonya-show2-live-33.2', ON32 = 'bonya-asis-live-32', WAS0 = 'was-asis-down-orig', B27 = 'bonya-asis-sabre-27';      // START — начальная страница, ON32 — с чем открывается ошейник, WAS0 — исходная «Было» (#was), B27 — 27 с саблей: с неё начинает большинство проверок «Бони»
const NUM = [...[...Array(34).keys()].map(String), '33.2', '34', '35'], VIDY = ['prev', 'lips', ...NUM], POSED = ['27', '28', '29', '30', '31', '32', '33', '33.2', '34', '35', 'prev', 'lips'], LEGS27 = 'Другие ноги — у вариантов 27, 28, 29, 30, 31, 32, 33, 33.2, 34 и 35.';
const legsOf = v => POSED.includes(v) ? BLEGS.slice(1) : [SHOW2];      // какие ноги, кроме «как была», есть у вида
const WAS = mix(['was'], LEGS, TAILS, ['orig']), ORIGINAL = mix(['original'], LEGS, TAILS, ['orig']);
const BONYA = [...mix(['bonya'], ['asis', SHOW2], ['live', ...TAILS], VIDY), ...mix(['bonya'], BLEGS.slice(1).filter(l => l !== SHOW2), ['live', ...TAILS], POSED)];      // «Выставка 2» — у всех, остальные ноги — у номеров с 27 и у прежних морд
const IDS = [...WAS, ...ORIGINAL, ...BONYA];

test('данные: в списке все сочетания, в папке — только их сетки', () => {
  expect([WAS.length, ORIGINAL.length, BONYA.length, new Set(IDS).size]).toEqual([24, 24, 570, 618]);
  expect([...LIST.ready].sort()).toEqual([...IDS].sort());
  // у «Бони» файл на вид, а не на сочетание: хвосты и ноги к нему страница добавляет сама
  expect(fs.readdirSync(DIR + '/models').map(f => f.replace('.json', '')).sort()).toEqual([...WAS, ...ORIGINAL, ...VIDY.map(v => 'bonya-' + v)].sort());
  expect(LIST.models.map(m => m.name)).toEqual(['Оригинал', 'Было', 'Боня']);
  expect(LIST.options.map(g => g.name)).toEqual(['Ноги', 'Хвост', 'Морда']);
  expect(LIST.start).toBe(START);
  expect(NUM.every(n => LIST.options.find(g => g.id === 'muzzle').items.find(i => i.id === n).note)).toBe(true);
});

const Pick = require('../../eskizy-t8w2k/pick.js');
const at = (h, l = LIST) => Pick.parse(l, h), openId = h => Pick.id(LIST, at(h)), title = h => Pick.title(LIST, at(h));
const via = (h, steps, l = LIST) => { let st = at(h, l), note = ''; for (const [k, v] of steps) ({st, note} = Pick.choose(l, st, k, v)); return [Pick.id(l, st), note]; };      // несколько нажатий подряд → [что открыто, строка от последнего]
const go = (h, k, v, l) => via(h, [[k, v]], l);

test('выбор: ссылка и подпись; старые и битые ссылки открывают начальную страницу', () => {
  expect(title('#' + START)).toBe('Боня · ноги: как была · хвост ползунками · вариант 35');
  expect(title('#bonya-show2-live-33.2')).toBe('Боня · ноги: Выставка 2 · хвост ползунками · вариант 33.2');
  expect(title('#bonya-show-out-33')).toBe('Боня · ноги: выставочная · хвост вытянут · вариант 33');      // прежняя «выставочная» осталась
  expect(title('#bonya-step-down-prev')).toBe('Боня · ноги: шаг · хвост опущен · морда как была');
  expect(title('#bonya-asis-live-lips')).toBe('Боня · ноги: как была · хвост ползунками · морда опущенная');
  expect(title('#was-step2-bonya-orig')).toBe('Было · ноги: шаг, как на фото · хвост Бони · морда как была');
  for (const id of IDS) expect(openId('#' + id)).toBe(id);
  expect(openId('#was')).toBe(WAS0);                        // старая ссылка — на исходную «Было»
  for (const t of ALLTAILS) for (const v of POSED) expect(openId(`#bonya-step2-${t}-${v}`)).toBe(`bonya-step-${t}-${v}`);      // второго шага у «Бони» больше нет — ссылка открывает оставшийся
  for (const old of ['', '#e', '#bonya', '#was-step2', '#ears-asis-sabre-brow', '#bonya-asis-down-orig', '#was-asis-down-deep', '#step2-out-orig', '#bonya-asis-sabre-36', '#bonya-step-sabre-12', '#%E0%A4%A']) expect(openId(old), old).toBe(START);
});

test('выбор: нажатое остаётся, остальное — сколько можно, и потом возвращается', () => {
  // меняем одно — остальное на месте, исходное состояние не портится
  const from = at('#bonya-asis-down-12');
  expect(Pick.id(LIST, Pick.choose(LIST, from, 'tail', 'out').st)).toBe('bonya-asis-out-12');
  expect(Pick.id(LIST, from)).toBe('bonya-asis-down-12');
  expect(go('#was-show-out-orig', 'model', 'original')).toEqual(['original-show-out-orig', '']);
  // морда у моделей своя: у «Бони» сначала 35, а не прежняя, и об этом молчим
  expect(go('#was', 'model', 'bonya')).toEqual(['bonya-asis-down-35', '']);
  expect(go('#bonya-asis-sabre-12', 'model', 'was')).toEqual(['was-asis-sabre-orig', '']);
  expect(via('#bonya-asis-sabre-12', [['model', 'was'], ['model', 'bonya']])).toEqual(['bonya-asis-sabre-12', '']);
  expect(via('#bonya-asis-sabre-12', [['model', 'was'], ['model', 'original'], ['model', 'bonya']])).toEqual(['bonya-asis-sabre-12', '']);
  expect(go('#was-step-out-orig', 'model', 'bonya')).toEqual(['bonya-step-out-35', '']);
  expect(via('#was-step-out-orig', [['model', 'bonya'], ['model', 'was']])).toEqual(['was-step-out-orig', '']);
  // «шаг, как на фото» — только у «Было» и «Оригинала»: у «Бони» вместо него «шаг», об этом молчим; вернулись — он снова нажат
  expect(go('#was-step2-out-orig', 'model', 'bonya')).toEqual(['bonya-step-out-35', '']);
  expect(via('#was-step2-out-orig', [['model', 'bonya'], ['model', 'was']])).toEqual(['was-step2-out-orig', '']);
  expect(via('#was-step2-out-orig', [['model', 'bonya'], ['tail', 'down'], ['muzzle', '27'], ['model', 'original']])).toEqual(['original-step2-down-orig', '']);
  expect(via('#was-step2-out-orig', [['model', 'bonya'], ['legs', 'show'], ['model', 'was']])).toEqual(['was-show-out-orig', '']);      // сам выбрал другие ноги — они и остаются
  expect(via('#was-step2-out-orig', [['model', 'bonya'], ['muzzle', '12']])).toEqual(['bonya-asis-out-12', LEGS27]);
  expect(via('#was-step2-out-orig', [['model', 'bonya'], ['muzzle', '12'], ['muzzle', '27']])).toEqual(['bonya-asis-out-27', '']);      // сам шаг не возвращается
  // хвост «ползунками» — только у «Бони»
  expect(go('#bonya-asis-live-27', 'model', 'was')).toEqual(['was-asis-down-orig', '«ползунками» — только для «Боня», показан «опущен».']);
  expect(via('#bonya-asis-live-27', [['model', 'was'], ['model', 'bonya']])).toEqual(['bonya-asis-live-27', '']);
  expect(via('#bonya-asis-live-27', [['model', 'was'], ['tail', 'out'], ['model', 'bonya']])).toEqual(['bonya-asis-out-27', '']);      // сам выбрал хвост — он и остаётся
  // другие ноги — у номеров с 27 и у прежних морд
  expect(go('#bonya-asis-sabre-12', 'legs', 'step')).toEqual(['bonya-step-sabre-35', LEGS27]);
  expect(go('#bonya-step-sabre-27', 'muzzle', '12')).toEqual(['bonya-asis-sabre-12', LEGS27]);
  expect(go('#bonya-show-sabre-27', 'muzzle', 'prev')).toEqual(['bonya-show-sabre-prev', '']);
  expect(via('#bonya-asis-live-32', [['legs', 'step'], ['tail', 'out']])).toEqual(['bonya-step-out-32', '']);
  expect(go('#bonya-step-live-32', 'muzzle', '27')).toEqual(['bonya-step-live-27', '']);
  expect(go('#bonya-show-live-lips', 'legs', 'stand')).toEqual(['bonya-stand-live-lips', '']);
  expect(via('#bonya-asis-sabre-12', [['model', 'was'], ['legs', 'step'], ['model', 'bonya']])).toEqual(['bonya-step-sabre-35', LEGS27]);
});

test('выбор: «Выставка 2» есть у всех моделей и номеров, 33.2 открывается сразу с ней', () => {
  for (const v of VIDY) expect(go(`#bonya-asis-sabre-${v}`, 'legs', SHOW2), v).toEqual([`bonya-show2-sabre-${v}`, '']);
  for (const m of ['was', 'original']) expect(go(`#${m}-asis-out-orig`, 'legs', SHOW2), m).toEqual([m + '-show2-out-orig', '']);
  // нажали 33.2 — «Выставка 2» с ним, хвост остаётся выбранным
  for (const v of ['12', '32', '33', '35', 'prev']) for (const t of ALLTAILS) expect(go(`#bonya-asis-${t}-${v}`, 'muzzle', '33.2'), v).toEqual([`bonya-show2-${t}-33.2`, '']);
  for (const l of BLEGS) expect(go(`#bonya-${l}-out-33.2`, 'legs', 'show')).toEqual(['bonya-show-out-33.2', '']);      // а дальше ноги — какие нажмут
  // с неё — на другой номер и к другой модели: ноги те же
  for (const v of ['12', '32', '33', '35', 'prev']) expect(go('#' + B332, 'muzzle', v), v).toEqual(['bonya-show2-live-' + v, '']);
  for (const m of ['was', 'original']) {
    expect(go('#bonya-show2-out-33.2', 'model', m)).toEqual([m + '-show2-out-orig', '']);
    expect(via('#bonya-show2-out-33.2', [['model', m], ['model', 'bonya']])).toEqual(['bonya-show2-out-33.2', '']);
  }
});

test('выбор: чего нет в списке — серое и «в разработке»; что грузить заранее', () => {
  // список, где у «Было» нет сабли, а у её «шага» — ещё вытянутого хвоста и «Хвоста Бони»
  const CUT = {...LIST, ready: LIST.ready.filter(i => !/^was-\w+-sabre-|^was-step-(out|bonya)-/.test(i))};
  expect(Pick.can(LIST, at('#was'), 'tail', 'sabre')).toBe(true);
  expect(Pick.can(CUT, at('#was', CUT), 'tail', 'sabre')).toBe(false);
  expect(go('#was', 'tail', 'sabre', CUT)).toEqual([WAS0, '']);
  expect(go('#bonya-asis-sabre-5', 'model', 'was', CUT)).toEqual([WAS0, 'Хвост «саблей» в разработке, показан «опущен».']);
  expect(go('#was-asis-out-orig', 'legs', 'step', CUT)).toEqual(['was-step-down-orig', 'Хвост «вытянут» в разработке, показан «опущен».']);
  expect(go('#was-asis-bonya-orig', 'legs', 'step', CUT)).toEqual(['was-step-down-orig', '«Хвост Бони» в разработке, показан «опущен».']);
  // кнопки моделей
  const items = m => Pick.groups(LIST, m).map(g => g.items.map(i => i.id));
  expect(items('was')).toEqual([LEGS, TAILS, ['orig']]);
  expect(items('original')).toEqual(items('was'));
  expect(items('bonya')).toEqual([BLEGS, ['live', ...TAILS], VIDY]);
  // в одном клике. 33.2 открывается сразу с «Выставкой 2»
  const first = v => v === '33.2' ? SHOW2 : 'asis';
  expect(Pick.near(LIST, at('#was')).sort()).toEqual([...LEGS.slice(1).map(l => `was-${l}-down-orig`), ...['out', 'sabre', 'bonya'].map(t => `was-asis-${t}-orig`), 'original-asis-down-orig', 'bonya-asis-down-35'].sort());
  expect(Pick.near(LIST, at('#' + B27)).sort()).toEqual([...BLEGS.slice(1).map(l => `bonya-${l}-sabre-27`), ...['live', 'down', 'out', 'bonya'].map(t => `bonya-asis-${t}-27`), ...VIDY.filter(v => v !== '27').map(v => `bonya-${first(v)}-sabre-${v}`), 'original-asis-sabre-orig', 'was-asis-sabre-orig'].sort());
  expect(Pick.near(LIST, at('')).sort()).toEqual([...BLEGS.slice(1).map(l => `bonya-${l}-live-35`), ...TAILS.map(t => `bonya-asis-${t}-35`), ...VIDY.filter(v => v !== '35').map(v => `bonya-${first(v)}-live-${v}`), 'original-asis-down-orig', 'was-asis-down-orig'].sort());
});

// ---------- «Боня»: хвосты и ноги добавляет сама страница (bonya.js)
const Bonya = require('../../eskizy-t8w2k/bonya.js');
const HVOSTY = json('hvosty.json'), NOGI = json('nogi.json'), ALLTAILS = ['live', ...TAILS];
const vid = v => json(`models/bonya-${v}.json`), sewn = (M, t) => Bonya.sew(M, HVOSTY[M.telo][t] || null);

test('хвосты: у каждого вида с любым хвостом сетка замкнута, файл не портится', () => {
  for (const v of VIDY) {
    const M = vid(v), was = JSON.stringify(M);
    for (const t of ALLTAILS) {
      const {V, F} = sewn(M, t), edges = new Map();
      expect(F.every(i => Number.isInteger(i) && i >= 0 && i < V.length / 3) && V.every(Number.isFinite), `${v} ${t}: номера точек`).toBe(true);
      for (let f = 0; f < F.length; f += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = F[f + a], q = F[f + b], k = Math.min(p, q) * 1e5 + Math.max(p, q); edges.set(k, (edges.get(k) || 0) + 1); }
      expect([...edges.values()].filter(n => n !== 2).length, `${v} ${t}: рёбра не у двух граней`).toBe(0);
    }
    expect(new Set(ALLTAILS.map(t => JSON.stringify(sewn(M, t).V))).size, v + ': хвосты разные').toBe(5);
    expect(JSON.stringify(M) === was, v + ': файл вида не меняется').toBe(true);
  }
});

test('ноги: в любой позе четыре лапы на полу, хвост и голова на месте', () => {
  expect(Object.keys(NOGI).sort()).toEqual(legsOf('33').sort());
  for (const l of Object.keys(NOGI)) expect(VIDY.filter(v => NOGI[l][v]), l).toEqual(VIDY.filter(v => legsOf(v).includes(l)));
  for (const v of VIDY) for (const t of ALLTAILS) for (const l of legsOf(v)) {
    const Q = sewn(vid(v), t), floor = Q.pol || 0, V = Bonya.legs(Q.V.slice(), NOGI[l], v), what = `${v} ${t} ${l}`, low = [9e9, 9e9, 9e9, 9e9];
    let moved = 0, front = -9e9;
    for (let i = 0; i < V.length; i += 3) {
      if (Q.V[i + 1] < 30 && Q.V[i + 2] > -545) { const k = (Q.V[i] > 0) + 2 * (Q.V[i + 2] > 0); low[k] = Math.min(low[k], V[i + 1]); }      // чья лапа — по стойке; дальше назад — только опущенный хвост
      if (V[i] !== Q.V[i] || V[i + 1] !== Q.V[i + 1] || V[i + 2] !== Q.V[i + 2]) { moved++; front = Math.max(front, Q.V[i + 2]); }
    }
    expect(Math.max(...low.map(y => Math.abs(y - floor))), `${what}: лапы на ${low}`).toBeLessThanOrEqual(.5);
    expect(moved > 100 && front <= 480, `${what}: сдвинуто ${moved}, впереди до z ${front}`).toBe(true);
    const still = [...Q.hv, ...Array.from({length: Q.tail[1]}, (_, k) => Q.tail[0] + k)];      // край хвоста и сам хвост
    expect(still.every(i => [0, 1, 2].every(c => V[3 * i + c] === Q.V[3 * i + c])), what + ': хвост').toBe(true);
  }
});

test('ноги: в позе нога та же, что в стойке, — длина и высота стоп, толщина плюсны и предплечья', () => {
  const span = a => Math.max(...a) - Math.min(...a);
  const thin = P => {                                       // толщина кости сбоку: разброс точек поперёк их оси, поворот его не меняет
    const n = P.length, m = [0, 1].map(k => P.reduce((s, p) => s + p[k], 0) / n), [a, b, c] = [[0, 0], [0, 1], [1, 1]].map(([i, j]) => P.reduce((s, p) => s + (p[i] - m[i]) * (p[j] - m[j]), 0) / n);
    return Math.sqrt((a + c) / 2 - Math.hypot((a - c) / 2, b));
  };
  for (const v of VIDY) for (const l of legsOf(v)) {
    const M = vid(v), V = Bonya.legs(M.V.slice(), NOGI[l], v), leg = [[], [], [], []];
    for (let i = 0; i < M.tail[0]; i++) if (M.V[3 * i + 1] < 220) leg[(M.V[3 * i] > 0) + 2 * (M.V[3 * i + 2] > 0)].push(i);
    for (const [k, I] of leg.entries()) {                    // 0 и 1 — задние, 2 и 3 — передние; высоту точки берём из стойки, от низа своей лапы
      const low = Math.min(...I.map(i => M.V[3 * i + 1])), at = (W, a, b) => I.filter(i => M.V[3 * i + 1] - low >= a && M.V[3 * i + 1] - low < b).map(i => [W[3 * i + 2], W[3 * i + 1]]);
      const [A, B] = [M.V, V].map(W => [span(at(W, 0, 28).map(p => p[0])), span(at(W, 0, 28).map(p => p[1])), thin(k < 2 ? at(W, 45, 130) : at(W, 140, 220))]);
      if (l === SHOW2 && k < 2) continue;                    // задние лапы «Выставки 2» — по контуру с фото, их проверяет тест про неё
      expect(B.map((b, j) => Math.abs(b / A[j] - 1) < .05), `${v} ${l}, лапа ${k}: ${A.map(x => x.toFixed(1))} → ${B.map(x => x.toFixed(1))}`).toEqual([true, true, true]);
    }
  }
});

test('ноги: в «выставочной» ближняя задняя у 31–35 стоит точно как в стойке', () => {
  for (const v of ['31', '32', '33', '34', '35']) {
    const M = vid(v), V = Bonya.legs(M.V.slice(), NOGI.show, v), leg = [];
    for (let i = 0; i < M.tail[0]; i++) if (M.V[3 * i] < 0 && M.V[3 * i + 1] < 330 && M.V[3 * i + 2] < -235) leg.push(i);
    expect(leg.length, v).toBeGreaterThan(100);
    expect(leg.filter(i => [0, 1, 2].some(c => V[3 * i + c] !== M.V[3 * i + c])), v).toEqual([]);
  }
});

const ZAD = [[30, -648], [60, -648], [90, -642], [120, -646], [150, -645], [180, -637], [210, -624], [240, -561], [270, -526], [300, -510], [330, -499], [360, -496], [400, -499]];      // высота → где на фото зад ближней задней ноги
const PERED = [[14, -239], [39, -253], [53, -319], [95, -357], [131, -358], [150, -342], [214, -211], [277, -176]];      // и перед дальней, от её пола: пальцы, скос плюсны, отвесный перед скакательного, колено (по красной линии Виталия 31.12)
// верх лапки от носа до излома и чуть выше по плюсне: нога, место, высота на фото. Верх ровный, плюсна уходит от него вверх изломом — лапка читается отдельно (замечания Виталия 31.12)
const VERH = [[1, -270, 45], [1, -280, 45], [1, -290, 45], [1, -300, 45], [1, -310, 48], [1, -330, 62], [1, -340, 73], [-1, -555, 36], [-1, -568, 48], [-1, -580, 50], [-1, -590, 52]];
test('ноги: «Выставка 2» — шаг как на фото: ближняя задняя назад, дальняя под животом, края ног ложатся на снимок', () => {
  const M = vid('33.2'), V = Bonya.legs(M.V.slice(), NOGI[SHOW2], '33.2'), mid = I => [2, 1].map(c => I.reduce((s, i) => s + V[3 * i + c], 0) / I.length), leg = (s, a, b, f = () => true) => [...Array(M.tail[0]).keys()].filter(i => M.V[3 * i] * s > 0 && M.V[3 * i + 1] >= a && M.V[3 * i + 1] < b && M.V[3 * i + 2] < -235 && f(i));
  const [near, far] = [-1, 1].map(s => mid(leg(s, 0, 25))), gap = far[0] - near[0];
  expect(gap > 280 && gap < 330, `между задними лапами ${gap.toFixed(0)} мм`).toBe(true);
  const fore = [-1, 1].map(s => { const I = [...Array(M.tail[0]).keys()].filter(i => M.V[3 * i] * s > 0 && M.V[3 * i + 1] < 25 && M.V[3 * i + 2] > 0); return mid(I)[0]; });
  expect(fore[0] - fore[1] > 30 && fore[0] - fore[1] < 50, `дальняя передняя позади ближней на ${(fore[0] - fore[1]).toFixed(0)} мм`).toBe(true);
  // стопы не раздулись: длина против стойки — до 15 %, ширина — та же
  for (const s of [-1, 1]) { const I = leg(s, 0, 28), span = (W, c) => Math.max(...I.map(i => W[3 * i + c])) - Math.min(...I.map(i => W[3 * i + c])); expect(Math.abs(span(V, 2) / span(M.V, 2) - 1), 'длина стопы').toBeLessThan(.15); expect(Math.abs(span(V, 0) / span(M.V, 0) - 1), 'ширина стопы').toBeLessThan(.02); }
  // край силуэта сбоку, мм (z): снят с фото, 1,95 мм на точку. Зад ближней ноги и перед дальней
  const edge = (s, y, best, z0 = -150) => { const Z = []; for (let f = 0; f < M.F.length - 363; f += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = V.slice(3 * M.F[f + a], 3 * M.F[f + a] + 3), q = V.slice(3 * M.F[f + b], 3 * M.F[f + b] + 3), t = (y - p[1]) / (q[1] - p[1]); if (t >= 0 && t <= 1 && (p[0] + q[0]) * s > 0) { const z = p[2] + (q[2] - p[2]) * t; if (z < z0) Z.push(z); } } return best(...Z); };
  const away = (s, y, z, best) => Math.min(...[-20, -15, -10, -5, 0, 5, 10, 15, 20].map(d => Math.hypot(d, edge(s, y + d, best) - z)));      // до ближайшего места края: он местами косой
  for (const [y, z] of ZAD) expect(away(-1, y, z, Math.min), `зад ближней ноги, ${y} мм от пола: ${edge(-1, y, Math.min).toFixed(0)}, на фото ${z}`).toBeLessThanOrEqual(20);
  for (const [y, z] of PERED) expect(away(1, y, z, Math.max), `перед дальней ноги, ${y} мм от пола: ${edge(1, y, Math.max).toFixed(0)}, на фото ${z}`).toBeLessThanOrEqual(20);
  const top = (s, z) => { let h = 0; for (let f = 0; f < M.F.length - 363; f += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = V.slice(3 * M.F[f + a], 3 * M.F[f + a] + 3), q = V.slice(3 * M.F[f + b], 3 * M.F[f + b] + 3), t = (z - p[2]) / (q[2] - p[2]); if (t >= 0 && t <= 1 && p[0] * s > 0 && p[1] < 90 && q[1] < 90) h = Math.max(h, p[1] + (q[1] - p[1]) * t); } return h; };
  for (const [s, z, y] of VERH) expect(Math.abs(top(s, z) - y), `верх лапы ${s < 0 ? 'ближней' : 'дальней'} ноги у ${z}: ${top(s, z).toFixed(0)} мм, на фото ${y}`).toBeLessThanOrEqual(6);
  expect(top(1, -340) - top(1, -310), 'плюсна выше излома крутая').toBeGreaterThan(3 * Math.abs(top(1, -310) - top(1, -270)));
});

// ---------- страница
function watch(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('requestfailed', r => errs.push(r.url()));
  return errs;
}
const shown = (page, id) => page.waitForFunction(id => document.body.dataset.shown === id, id);
// без адреса — «Было» с вытянутым хвостом: большинство проверок на нём; начальная страница — open(page, '', START)
async function open(page, hash = '#was-asis-out-orig', id = hash.slice(1)) {
  const errs = watch(page);
  await page.goto(URL_ + hash);
  await shown(page, id);
  return errs;
}
const model = (page, m) => page.click(`[data-model="${m}"]`);
const opt = (page, g, v) => page.click(`[data-opt="${g}"][data-val="${v}"]`);
const pick = async (page, id) => {                          // нажать всё, из чего состоит сочетание; морда у «Было» и «Оригинала» одна, кнопки для неё нет
  const [m, ...v] = id.split('-');
  await model(page, m);
  for (const [k, g] of ['legs', 'tail', 'muzzle'].entries()) if (v[k] !== 'orig') await opt(page, g, v[k]);
};
const pressed = page => page.locator('#pick button[aria-pressed="true"]:visible').evaluateAll(b => b.map(x => x.textContent));
const heads = page => page.locator('#pick h2:visible').allTextContents();
const eye = page => page.evaluate(() => cam.position.toArray().map(Math.round));
const noScroll = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const note = v => LIST.options.find(g => g.id === 'muzzle').items.find(i => i.id === v).note;
// насколько показанные точки не там, где в сетке, мм. want — точки по граням, по три числа; порядок граней на сцене свой: тёмные — в конце
const off = async (page, {V, F, T = []}) => {
  const got = await page.evaluate(() => [...dog.children[0].geometry.attributes.position.array]), dark = new Set(T), n = F.length / 3;
  const order = [...Array(n).keys()].filter(f => !dark.has(f)).concat(T), want = order.flatMap(f => [0, 1, 2].flatMap(k => V.slice(3 * F[3 * f + k], 3 * F[3 * f + k] + 3)));
  return got.length !== want.length ? Infinity : got.reduce((m, x, i) => Math.max(m, Math.abs(x - want[i])), 0);
};
const SEWN = ['30', '31', '32', '33', '33.2', '34', '35'];                 // у них хвост «ползунками» пришит: в крупе под ним вырез
const built = (id, cut = true) => { const [, l, t, v] = id.split('-'), Q = sewn(vid(v), t); return {...Q, V: l === 'asis' ? Q.V : Bonya.legs(Q.V.slice(), NOGI[l], v), F: cut && t === 'live' && SEWN.includes(v) ? Bonya.cut(Q).F : Q.F}; };      // какой должна быть «Боня» по её id

test('старт: «Боня», вариант 35, хвост «ползунками» — ровно как вылеплена', async ({page}) => {
  const errs = await open(page, '', START);
  expect(new URL(page.url()).hash).toBe('#' + START);
  expect(await pressed(page)).toEqual(['Боня', '35', 'как была', 'ползунками', 'Морда Бони']);
  expect(await heads(page)).toEqual(['Модель', 'Варианты Бони', 'С ошейником', 'Ноги', 'Хвост', 'Тело и уши', 'Морда']);
  await expect(page.locator('#title')).toHaveText('Боня · ноги: как была · хвост ползунками · вариант 35');
  await expect(page.locator('#cap')).toHaveText(note('35'));
  await expect(page.locator('#note')).toBeHidden();
  expect(await off(page, built(START))).toBeLessThan(.01);
  expect(await page.evaluate(() => dog.tail.position.toArray()), 'хвост опущен вместе с крупом: −50 и ещё −28, назад на 10').toEqual([0, -78, -10]);
  expect(await knobs(page, 'Хвост')).toEqual(SEWN_K);
  expect(await inFrame(page)).toBeLessThan(1);
  await noScroll(page);
  await page.goto('about:blank');                            // номеров ещё не смотрели — «Морда Бони» открывает 35
  await page.goto(URL_ + '#bonya-asis-live-lips');
  await shown(page, 'bonya-asis-live-lips');
  await page.click('#boni');
  await shown(page, START);
  expect(errs).toEqual([]);
});

test('номера: каждая кнопка открывает свой вариант и строку о нём, ракурс на месте', async ({page}) => {
  const errs = await open(page, '#' + B27);
  expect(await page.locator('.nums button').allTextContents()).toEqual(NUM);
  await page.click('[data-c="tq"]');
  const from = await eye(page), place = () => page.locator('[data-opt="legs"][data-val="asis"]').evaluate(b => b.offsetTop), top = await place();
  for (const n of [...NUM.slice(20), ...NUM.slice(0, 20)]) {
    await opt(page, 'muzzle', n);
    if (n === '33.2') { await shown(page, 'bonya-show2-sabre-33.2'); await opt(page, 'legs', 'asis'); }      // он открывается с «Выставкой 2»
    await shown(page, 'bonya-asis-sabre-' + n);
    expect(await off(page, vid(n)), n).toBeLessThan(.01);
    expect(await pressed(page), n).toEqual(['Боня', n, 'как была', 'саблей', 'Морда Бони']);
    await expect(page.locator('#cap'), n).toHaveText(note(n));
    expect(new URL(page.url()).hash).toBe('#bonya-asis-sabre-' + n);
    expect(await eye(page), n).toEqual(from);
    expect(await place(), n + ': строка не двигает кнопки под ней').toBe(top);
  }
  await noScroll(page);
  expect(errs).toEqual([]);
});

// ---------- «С ошейником»: форма 32 в ошейнике, в ссылке — ?collar или ?collar=gips
const OSH = [['brown', 'коричневый', '?collar', 0x9a5638], ['gips', 'гипсовый', '?collar=gips', 0xc9bcab]];
const strapOn = page => page.evaluate(() => { const q = dog.children.find(o => o.type === 'Group' && o !== dog.tail); return q ? q.children[0].material[0].color.getHex() : null; });      // цвет ленты; null — ошейника нет

test('«С ошейником»: вариант 32 в коричневом или гипсовом ошейнике, нажали номер — без него', async ({page}) => {
  const errs = await open(page, '#' + ON32), btn = c => page.locator(`[data-collar="${c}"]`), plain = await page.evaluate(() => dog.children[0].geometry.attributes.position.count);
  expect(await page.locator('#collar button').allTextContents()).toEqual(OSH.map(o => o[1]));
  expect(await strapOn(page)).toBe(null);
  for (const from of ['12', '32']) for (const [c, name, q, color] of OSH) {      // с другого номера и с самой 32
    await opt(page, 'muzzle', from);
    await shown(page, 'bonya-asis-live-' + from);
    await btn(c).click();
    await expect(page.locator('#title')).toHaveText(title('#' + ON32) + ' · ошейник ' + name);
    expect(await strapOn(page), name).toBe(color);
    expect(await pressed(page), name).toEqual(['Боня', name, 'как была', 'ползунками', 'Морда Бони']);      // нажат ошейник, а не номер
    expect(new URL(page.url()).search + new URL(page.url()).hash, name).toBe(q + '#' + ON32);
    await expect(page.locator('#cap'), name).toHaveText(note('32'));
  }
  // ноги, хвост и ползунки ошейник не снимают
  await opt(page, 'legs', 'show');
  await shown(page, 'bonya-show-live-32');
  await opt(page, 'tail', 'down');
  await shown(page, 'bonya-show-down-32');
  await knob(page, 'Шея тоньше').fill('5');
  expect(await strapOn(page)).toBe(OSH[1][3]);
  await expect(page.locator('#title')).toHaveText(title('#bonya-show-down-32') + ' · ошейник гипсовый');
  await opt(page, 'muzzle', '32');                         // номер — та же собака без ошейника
  await shown(page, 'bonya-show-down-32');
  await expect(page.locator('#title')).toHaveText(title('#bonya-show-down-32'));
  expect(await strapOn(page)).toBe(null);
  expect(new URL(page.url()).search).toBe('');
  await part(page, 'Тело и уши').getByRole('button', {name: 'Сбросить ползунки'}).click();
  await opt(page, 'legs', 'asis');
  await opt(page, 'tail', 'live');
  await shown(page, ON32);
  expect(await page.evaluate(() => dog.children[0].geometry.attributes.position.count)).toBe(plain);
  expect(await off(page, built(ON32))).toBeLessThan(.01);
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('«С ошейником»: ссылка открывает его, у других номеров и моделей ошейника нет', async ({page}) => {
  const errs = watch(page);
  for (const [q, h, id, color] of [['?collar', '', ON32, OSH[0][3]], ['?collar=gips', '', ON32, OSH[1][3]], ['?collar', '#bonya-asis-live-35', START, null], ['?collar', '#bonya-stand-sabre-32', 'bonya-stand-sabre-32', OSH[0][3]], ['?collar', '#bonya-asis-live-31', 'bonya-asis-live-31', null], ['?collar', '#bonya-asis-sabre-12', 'bonya-asis-sabre-12', null], ['?collar', '#was', WAS0, null]]) {
    await page.goto('about:blank');
    await page.goto(URL_ + q + h);
    await shown(page, id);
    expect(await strapOn(page), q + h).toBe(color);
    expect(new URL(page.url()).search, q + h).toBe(color ? q : '');
  }
  await expect(page.locator('#collar')).toBeHidden();      // у «Было» раздела нет
  expect(errs).toEqual([]);
});

test('номера: у 20 глаз тёмный с любым хвостом, у остальных тёмных граней нет', async ({page}) => {
  await open(page, '#bonya-asis-sabre-20');
  const dark = () => page.evaluate(() => { const m = dog.children[0], g = m.geometry.groups.find(g => g.materialIndex === 1); return [g ? g.count / 3 : 0, m.material[1].color.getHex()]; });
  expect(vid('20').T.length).toBeGreaterThan(5);
  for (const t of ALLTAILS) {
    await opt(page, 'tail', t);
    await shown(page, `bonya-asis-${t}-20`);
    expect(await dark(), t).toEqual([vid('20').T.length, 0x2f2621]);
    expect(await off(page, built(`bonya-asis-${t}-20`)), t).toBeLessThan(.01);
  }
  await opt(page, 'muzzle', '19');
  await shown(page, 'bonya-asis-bonya-19');
  expect((await dark())[0]).toBe(0);
});

test('ноги: четыре вида у номеров с 27 и у «как была»; «Выставка 2» — у всех; на другом номере — 35 и строка об этом', async ({page}) => {
  test.slow();
  const errs = await open(page, '#' + B27), say = page.locator('#note');
  expect(await page.locator('[data-opt="legs"]:visible').allTextContents()).toEqual(['как была', 'шаг', 'выставочная', 'Выставка 2', 'стойка как на фото']);      // шаг один: второго нет совсем, даже серого
  await page.click('[data-c="tq"]');
  const from = await eye(page);
  for (const v of ['27', '28', '31', '32', '33', '33.2', '34', '35', 'prev']) {
    await opt(page, 'muzzle', v);
    for (const [k, l] of [...BLEGS.slice(1), 'asis'].entries()) {
      const id = `bonya-${l}-sabre-${v}`;
      await opt(page, 'legs', l);
      await shown(page, id);
      expect(await off(page, built(id)), id).toBeLessThan(.01);
      expect(await pressed(page), id).toEqual(['Боня', ...(v === 'prev' ? [] : [v]), ['шаг', 'выставочная', 'Выставка 2', 'стойка как на фото', 'как была'][k], 'саблей', v === 'prev' ? 'как была' : 'Морда Бони']);
      expect(await eye(page), id).toEqual(from);
      await expect(say, id).toBeHidden();
    }
  }
  await opt(page, 'muzzle', '12');
  await opt(page, 'legs', 'step');
  await shown(page, 'bonya-step-sabre-35');
  await expect(say).toHaveText(LEGS27);
  await expect(say).toBeInViewport({ratio: 1});            // длинную панель листать не надо
  expect(await eye(page)).toEqual(from);
  await opt(page, 'muzzle', '12');
  await shown(page, 'bonya-asis-sabre-12');
  expect(await pressed(page)).toEqual(['Боня', '12', 'как была', 'саблей', 'Морда Бони']);
  await expect(say).toHaveText(LEGS27);
  await expect(say).toBeInViewport({ratio: 1});
  await opt(page, 'legs', SHOW2);                          // «Выставка 2» есть и у него — писать не о чем
  await shown(page, 'bonya-show2-sabre-12');
  expect(await off(page, built('bonya-show2-sabre-12'))).toBeLessThan(.01);
  await expect(say).toBeHidden();
  expect(await eye(page)).toEqual(from);
  await opt(page, 'muzzle', '35');
  await opt(page, 'legs', 'stand');
  await opt(page, 'muzzle', '33.2');                         // 33.2 открывается сразу с ней
  await shown(page, 'bonya-show2-sabre-33.2');
  await expect(say).toBeHidden();
  await opt(page, 'muzzle', '35');
  await opt(page, 'legs', 'step');
  await opt(page, 'muzzle', '12');
  await shown(page, 'bonya-asis-sabre-12');
  await expect(say).toHaveText(LEGS27);
  await opt(page, 'tail', 'out');                          // строка — только о последнем нажатии
  await shown(page, 'bonya-asis-out-12');
  await expect(say).toBeHidden();
  expect(errs).toEqual([]);
});

test('хвосты: все пять у разных видов и у «шага», номер и ноги на месте', async ({page}) => {
  const errs = await open(page, '#' + B27), asked = [];
  page.on('request', r => { const m = r.url().match(/models\/bonya-(27|5|prev)\.json/); if (m) asked.push(m[1]); });
  for (const [l, v] of [['asis', '27'], ['asis', '5'], ['asis', 'prev'], ['step', '27']]) {
    await opt(page, 'muzzle', v);
    await opt(page, 'legs', l);
    for (const t of [...ALLTAILS.slice(1), 'live']) {
      const id = `bonya-${l}-${t}-${v}`;
      await opt(page, 'tail', t);
      await shown(page, id);
      expect(await off(page, built(id)), id).toBeLessThan(.01);
      expect(await page.evaluate(() => !!dog.tail), id).toBe(t === 'live');      // «ползунками» — отдельная фигура у корня
      expect((await pressed(page)).filter(x => x !== 'Морда Бони'), id).toEqual(['Боня', ...(v === 'prev' ? [] : [v]), l === 'asis' ? 'как была' : 'шаг', {live: 'ползунками', down: 'опущен', out: 'вытянут', sabre: 'саблей', bonya: 'Хвост Бони'}[t], ...(v === 'prev' ? ['как была'] : [])]);
    }
  }
  expect([...asked].sort()).toEqual([...new Set(asked)].sort());      // файл вида — один раз на все хвосты и ноги
  expect(asked).not.toContain('27');
  // приставной хвост стоит у корня: тело «Бони» на 50 мм ниже, чем у «Было»
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-step-live-27');
  expect(await page.evaluate(() => dog.tail.position.toArray())).toEqual([0, -50, 0]);
  expect(errs).toEqual([]);
});

test('морда: «как была» и «опущенная» — на новом теле, «Морда Бони» возвращает последний номер', async ({page}) => {
  const errs = await open(page, '#' + B27), nums = page.locator('.nums button[aria-pressed="true"]'), boni = page.locator('#boni');
  await opt(page, 'muzzle', 'lips');
  await shown(page, 'bonya-asis-sabre-lips');
  await boni.click();                                        // номер ещё не смотрели, кроме 27
  await shown(page, B27);
  await opt(page, 'muzzle', '12');
  await shown(page, 'bonya-asis-sabre-12');
  for (const [v, name] of [['prev', 'как была'], ['lips', 'опущенная']]) {
    await opt(page, 'muzzle', v);
    await shown(page, 'bonya-asis-sabre-' + v);
    expect(await pressed(page), v).toEqual(['Боня', 'как была', 'саблей', name]);
    await expect(nums, v).toHaveCount(0);
    await expect(page.locator('#cap'), v).toHaveText('Прежняя морда на новом теле.');
    await expect(page.locator('#morph'), v).toBeHidden();
    await boni.click();
    await shown(page, 'bonya-asis-sabre-12');
    await expect(nums, v).toHaveText('12');
    await expect(boni, v).toHaveAttribute('aria-pressed', 'true');
  }
  await boni.click();                                        // уже она — ничего не меняется
  await expect(nums).toHaveText('12');
  await model(page, 'was');
  await shown(page, 'was-asis-sabre-orig');
  await expect(boni).toBeHidden();
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-sabre-12');
  expect(errs).toEqual([]);
});

test('быстро щёлкают номера на медленной сети: показан и подписан последний', async ({page}) => {
  await page.route(/models\/bonya-[56]\.json/, async r => { await new Promise(f => setTimeout(f, 500)); await r.continue(); });
  await open(page, '#' + B27);
  for (const n of ['5', '6', '7']) await opt(page, 'muzzle', n);
  await page.waitForTimeout(1300);
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('bonya-asis-sabre-7');
  await expect(page.locator('#cap')).toHaveText(note('7'));
  expect(await pressed(page)).toContain('7');
  expect(await off(page, vid('7'))).toBeLessThan(.01);
  // пока 6 грузится, «Морда Бони» выбор не сбивает; разные группы подряд складываются
  await page.route(/models\/bonya-prev\.json/, async r => { await new Promise(f => setTimeout(f, 500)); await r.continue(); });
  await page.goto(URL_ + '#bonya-asis-sabre-3');
  await page.reload();
  await shown(page, 'bonya-asis-sabre-3');
  await opt(page, 'muzzle', '6');
  await page.click('#boni');
  await opt(page, 'tail', 'out');
  await shown(page, 'bonya-asis-out-6');
});

test('заголовки: крупные, жирные, подчёркнутые', async ({page}) => {
  await open(page, '', START);
  const H = await page.locator('#list h2, #old summary').evaluateAll(h => h.map(x => { const c = getComputedStyle(x); return [x.textContent, parseFloat(c.fontSize) >= 18, +c.fontWeight >= 700, parseFloat(c.borderBottomWidth) >= 2 && c.borderBottomStyle === 'solid', c.color]; }));
  expect(H.length).toBeGreaterThan(7);
  for (const h of H) expect(h.slice(1), h[0]).toEqual([true, true, true, 'rgb(27, 33, 36)']);      // --ink
  expect(H.map(h => h[0])).toEqual(expect.arrayContaining(['Модель', 'Морда', 'Фото Бони', 'Прежняя овчарка: 7 фото']));
});

test('«Было» и «Оригинал»: своя панель, модели в одну строку', async ({page, isMobile}) => {
  const errs = await open(page, '#was', WAS0);
  for (const [m, name, id] of [['was', 'Было', WAS0], ['original', 'Оригинал', 'original-asis-down-orig']]) {
    await model(page, m);
    await shown(page, id);
    expect(await page.locator('#pick button:visible').allTextContents(), name).toEqual(['Оригинал', 'Было', 'Боня', 'как была', 'шаг, как на фото', 'шаг', 'выставочная', 'Выставка 2', 'стойка как на фото', 'опущен', 'вытянут', 'саблей', 'Хвост Бони']);
    expect(await heads(page), name).toEqual(['Модель', 'Ноги', 'Хвост']);
    await expect(page.locator('#pick input:visible'), name).toHaveCount(0);
    expect(await pressed(page), name).toEqual([name, 'как была', 'опущен']);
    await expect(page.locator('#title')).toHaveText(name + ' · ноги: как была · хвост опущен · морда как была');
    await expect(page.locator('#cap')).toBeHidden();
  }
  const box = q => page.locator(q).boundingBox(), row = await Promise.all(['original', 'was', 'bonya'].map(m => box(`[data-model="${m}"]`)));
  expect(new Set(row.map(b => b.y)).size).toBe(1);
  expect(row[0].x < row[1].x && row[1].x < row[2].x).toBe(true);
  const [a, b] = [await box('[data-opt="legs"][data-val="asis"]'), await box('[data-opt="legs"][data-val="step2"]')];
  if (isMobile) expect([b.y, b.x > a.x]).toEqual([a.y, true]);      // два столбца
  else expect(b.y).toBeGreaterThan(a.y);
  await noScroll(page);
  expect(errs).toEqual([]);
});

// «Было» и «Оригинал»: каждая кнопка открывает свою сетку, остальное не сбивается
for (const [what, ids] of [['«Было»', WAS], ['«Оригинал»', ORIGINAL]]) test('каждая кнопка открывает свою сетку: ' + what, async ({page}) => {
  test.setTimeout(180000);
  const errs = await open(page);
  await page.click('[data-c="tq"]');
  const from = await eye(page);
  for (const id of ids) {
    await pick(page, id);
    await shown(page, id);
    expect(await off(page, json(`models/${id}.json`)), id).toBeLessThan(.01);
    await expect(page.locator('#title')).toHaveText(title('#' + id));
    expect(new URL(page.url()).hash).toBe('#' + id);
    expect(await eye(page), id).toEqual(from);
  }
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('заранее грузятся только сетки в одном клике, каждая — один раз', async ({page}) => {
  const asked = [], idle = async () => { for (let n = -1; n !== asked.length;) { n = asked.length; await page.waitForTimeout(700); } };
  page.on('request', r => { const m = r.url().match(/models\/(.+)\.json/); if (m) asked.push(m[1]); });
  await open(page, '#was', WAS0);
  await idle();
  expect([...asked].sort()).toEqual([WAS0, 'original-asis-down-orig', 'bonya-35', 'was-asis-out-orig', 'was-asis-sabre-orig', 'was-asis-bonya-orig', ...LEGS.slice(1).map(l => `was-${l}-down-orig`)].sort());
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-down-35');
  await idle();
  expect([...asked].sort()).toEqual([...new Set(asked)].sort());
  expect(asked.filter(i => /^bonya-/.test(i)).sort()).toEqual(VIDY.map(v => 'bonya-' + v).sort());
});

test('«Было» ↔ «Боня»: ноги, хвост и ракурс на месте', async ({page}) => {
  const errs = await open(page, '#was-show-down-orig');
  await page.click('[data-c="tq"]');
  const from = await eye(page);
  for (const [m, id, on] of [['bonya', 'bonya-show-down-35', ['Боня', '35', 'выставочная', 'опущен', 'Морда Бони']], ['was', 'was-show-down-orig', ['Было', 'выставочная', 'опущен']], ['bonya', 'bonya-show-down-35', ['Боня', '35', 'выставочная', 'опущен', 'Морда Бони']]]) {
    await model(page, m);
    await shown(page, id);
    expect(await pressed(page), id).toEqual(on);
    expect(await eye(page), id).toEqual(from);
    await expect(page.locator('#note'), id).toBeHidden();
  }
  // «шаг, как на фото» у «Было» — у «Бони» нажат «шаг»; вернулись к «Было» — снова «как на фото»
  await model(page, 'was');
  await opt(page, 'legs', 'step2');
  for (const [m, id, on] of [['bonya', 'bonya-step-down-35', ['Боня', '35', 'шаг', 'опущен', 'Морда Бони']], ['was', 'was-step2-down-orig', ['Было', 'шаг, как на фото', 'опущен']]]) {
    await model(page, m);
    await shown(page, id);
    expect(await pressed(page), id).toEqual(on);
    await expect(page.locator('#note'), id).toBeHidden();
  }
  // хвоста «ползунками» у «Было» нет — об этом строка
  await opt(page, 'legs', 'show');
  await model(page, 'bonya');
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-show-live-35');
  await model(page, 'was');
  await shown(page, 'was-show-down-orig');
  await expect(page.locator('#note')).toHaveText('«ползунками» — только для «Боня», показан «опущен».');
  await expect(page.locator('#note')).toBeInViewport({ratio: 1});
  expect(errs).toEqual([]);
});

test('ссылка на вариант; битая и старая открывают начальный', async ({page}) => {
  const errs = await open(page, '#original-stand-sabre-orig');
  for (const [h, id] of [['#was', WAS0], ['#bonya-step-out-prev', 'bonya-step-out-prev'], ['#bonya-step2-live-31', 'bonya-step-live-31'], ['#bonya-step2-live-32', 'bonya-step-live-32'], ['#bonya-asis-live-12', 'bonya-asis-live-12'], ['#bonya-show2-down-33.2', 'bonya-show2-down-33.2'], ['#bonya-step2-down-lips', 'bonya-step-down-lips'], ['#%E0%A4%A', START], ['#was-step-out-orig', 'was-step-out-orig'], ['#ears-asis-sabre-brow', START]]) {
    await page.evaluate(h => { location.hash = h; }, h);
    await shown(page, id);
    expect(new URL(page.url()).hash).toBe('#' + id);
    expect(await off(page, /^bonya/.test(id) ? built(id) : json(`models/${id}.json`)), id).toBeLessThan(.01);
  }
  expect(errs).toEqual([]);
});

test('сетка не загрузилась: сообщение, прежняя собака на месте, следующая кнопка работает', async ({page}) => {
  await page.route(/models\/(was-step-|bonya-6\.)/, r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await opt(page, 'legs', 'step');
  await expect(page.locator('#err')).toContainText('Было · ноги: шаг · хвост вытянут');
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('was-asis-out-orig');
  await expect(page.locator('#title')).toHaveText('Было · ноги: как была · хвост вытянут · морда как была');
  expect(await pressed(page)).toEqual(['Было', 'как была', 'вытянут']);
  await opt(page, 'legs', 'show');
  await shown(page, 'was-show-out-orig');
  await expect(page.locator('#err')).toBeHidden();
  // то же у номера «Бони»: остаётся прежний, и «Морда Бони» — он же
  await model(page, 'bonya');
  await shown(page, 'bonya-show-out-35');
  await opt(page, 'legs', 'asis');
  await opt(page, 'muzzle', '5');
  await shown(page, 'bonya-asis-out-5');
  await opt(page, 'muzzle', '6');
  await expect(page.locator('#err')).toContainText('вариант 6');
  await expect(page.locator('#cap')).toHaveText(note('5'));
  await page.click('#boni');
  await expect(page.locator('#err')).toBeHidden();
  await expect(page.locator('.nums button[aria-pressed="true"]')).toHaveText('5');
  await page.unroute(/models\/(was-step-|bonya-6\.)/);
  await opt(page, 'muzzle', '6');                           // сеть вернулась — та же кнопка срабатывает
  await shown(page, 'bonya-asis-out-6');
});

for (const f of ['list.json', 'cams.json', 'hvosty.json', 'nogi.json']) test('без ' + f + ' страница просит обновить её', async ({page}) => {
  await page.route('**/' + f, r => r.fulfill({status: 503, body: ''}));
  await page.goto(URL_);
  await expect(page.locator('#err')).toHaveText('Страница не загрузилась, обновите её.');
});

test('заказчик не уйдёт: ни ссылок, ни упоминаний, ничего со стороны', async ({page}) => {
  for (const f of fs.readdirSync(DIR, {recursive: true}).filter(f => /\.(html|js|css|json)$/.test(f)))
    expect(fs.readFileSync(path.join(DIR, f), 'utf8'), f).not.toMatch(/workshop|мастерск|\.superpowers|tools\/|editor|кобел|kobel|ревьюер|zara|(?<![а-яё])зар[аыуе](?![а-яё])/i);
  const asked = [];
  page.on('request', r => asked.push(new URL(r.url())));
  await open(page);
  await expect(page.locator('a[href], form, iframe')).toHaveCount(0);
  await expect(page.locator('#credit')).toHaveText('Фото: gomagoti, Flickr, CC BY-SA 2.0. Снимки обрезаны и уменьшены, контуры собак сняты с них же.');
  const own = new URL(page.url()).origin;
  expect(asked.filter(u => u.protocol !== 'data:' && (u.origin !== own || !/^\/(eskizy-t8w2k|vendor\/three|fonts)\//.test(u.pathname))).map(String)).toEqual([]);
});

test('раскладка: на десктопе панель слева, фигуре — остальное; на телефоне собака на виду, пока листаешь', async ({page, isMobile}) => {
  await open(page);
  const box = q => page.locator(q).boundingBox(), W = page.viewportSize().width, H = page.viewportSize().height;
  await noScroll(page);
  if (!isMobile) {
    const [l, s] = [await box('#list'), await box('#stage')];
    expect(l.x).toBe(0);
    expect(l.width).toBeLessThan(W * .3);
    expect(s.x).toBeGreaterThanOrEqual(l.width);
    expect(s.width).toBeGreaterThan(W * .7);
    expect(s.height).toBeGreaterThan(H * .7);
    return;
  }
  await opt(page, 'tail', 'sabre');
  await shown(page, 'was-asis-sabre-orig');
  await page.locator('#old').scrollIntoViewIfNeeded();     // самый низ панели
  const [s, t] = [await box('#stage'), await box('#title')];
  expect(s.y).toBeGreaterThanOrEqual(0);
  expect(s.height).toBeGreaterThan(H * .3);
  expect(t.y + t.height).toBeLessThan(H * .7);
});

// ---------- совместить с фото
const OVER = ['b16', 'b17', 'b18', 'b19', 'b20', 'b21'];         // снимки Бони, на которые ложится модель
const unfold = async page => { if (!await page.locator('#old').evaluate(d => d.open)) await page.click('#old summary'); };      // раскрыть «Прежнюю овчарку»
const look = async (page, v) => { if (!OVER.includes(v)) await unfold(page); await page.click(`button[data-view="${v}"]`); };
const seen = page => page.evaluate(() => document.body.dataset.view);
// снимок и модель на сцене: наибольшее расхождение их краёв, px; снимок мелкий или вылез за сцену — бесконечность
const apart = page => page.evaluate(() => {
  const b = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, i = [...document.querySelectorAll('#stage img')].find(i => !i.hidden);
  if (!i) return Infinity;
  const S = b(stage), P = b(i), M = b(cv);
  return P[2] - P[0] > 80 && P[0] >= S[0] - 1 && P[1] >= S[1] - 1 && P[2] <= S[2] + 1 && P[3] <= S[3] + 1 ? Math.max(...P.map((v, k) => Math.abs(v - M[k]))) : Infinity;
});
const slide = (page, t) => page.locator('#op').fill(String(t));
// что видно: непрозрачность снимка и модели, 0 — если слой скрыт
const layers = page => page.evaluate(() => {
  const o = e => !e || e.hidden || getComputedStyle(e).visibility === 'hidden' ? 0 : +getComputedStyle(e).opacity;
  return {photo: o([...document.querySelectorAll('#stage img')].find(i => !i.hidden)), model: o(document.querySelector('#stage canvas'))};
});
const onPhoto = page => expect.poll(() => page.evaluate(() => { const i = [...document.querySelectorAll('#stage img')].find(i => !i.hidden); return !!i && i.complete && i.naturalWidth > 0; })).toBe(true);

test('камеры снимков Бони: нос модели там же, где на фото, голова целиком в кадре', () => {
  const {boni, models, views} = json('cams.json'), V = vid('27').V;
  // мочка на снимках 720 × 1280, замерено по самим снимкам
  const NOSE = {b16: [405, 541], b17: [360, 708], b18: [447, 675], b19: [670, 790], b20: [621, 727], b21: [583, 526]};
  expect(Object.keys(boni)).toEqual(OVER);
  expect(LIST.models.find(m => m.id === 'bonya').views).toEqual(OVER);
  expect(LIST.bonya.filter(f => f.view).map(f => [f.id, f.view])).toEqual(OVER.map(v => [v, v]));
  expect([Object.keys(models), Object.keys(views)]).toEqual([['was'], ['side', 'head']]);      // камеры убранных моделей не нужны
  for (const id of OVER) {
    const M = Bonya.proj(boni[id].P, 720, 1280, 100, 20000);
    expect(M, id).toHaveLength(16);
    const at = (x, y, z) => { const [a, b, c, w] = [0, 4, 8, 12].map(k => M[k] * x + M[k + 1] * y + M[k + 2] * z + M[k + 3]); return [(a / w + 1) * 360, (1 - b / w) * 640, c / w]; };
    const [x, y] = at(0, 752, 702);
    expect(Math.hypot(x - NOSE[id][0], y - NOSE[id][1]), id + ' нос ' + [x, y].map(Math.round)).toBeLessThan(45);
    for (let i = 0; i < V.length; i += 3) if (V[i + 1] > 692 && V[i + 2] > 470) {
      const [x, y, z] = at(V[i], V[i + 1], V[i + 2]);
      expect(x > 0 && x < 720 && y > 0 && y < 1280 && z > -1 && z < 1, id + ' ' + [x, y, z]).toBe(true);
    }
    expect(at(0, 752, 702)[2], id + ': нос ближе затылка или наравне').toBeLessThanOrEqual(at(0, 900, 470)[2] + .01);
    expect(Math.hypot(...boni[id].view), id).toBeCloseTo(1, 1);
  }
});

test('«Наложить на фото»: шесть снимков Бони, модель ровно на снимке, ещё раз нажали — убрали', async ({page}) => {
  const errs = await open(page, '', START), lay = page.locator('#lay button');
  await side(page, 'tq');
  const at = await eye(page), on = () => lay.evaluateAll(b => b.filter(x => x.getAttribute('aria-pressed') === 'true').map(x => x.dataset.view));
  await expect(page.locator('#lay h2')).toHaveText('Наложить на фото');
  await expect(lay).toHaveCount(6);
  await expect.poll(() => lay.locator('img').evaluateAll(a => a.every(i => i.complete && i.naturalWidth === 160))).toBe(true);
  await expect(page.locator('#under')).toBeHidden();
  for (const id of OVER) {
    await look(page, id);
    await onPhoto(page);
    expect(await seen(page)).toBe(id);
    expect(await on()).toEqual([id]);
    await expect.poll(() => apart(page), id).toBeLessThan(1);
    expect(await page.evaluate(() => { const i = [...document.querySelectorAll('#stage img')].filter(i => !i.hidden); return i.map(i => [i.src.split('/').pop(), i.naturalWidth, i.naturalHeight]); })).toEqual([['g-' + id + '.jpg', 720, 1280]]);
    await expect(page.locator('#turn')).toBeHidden();
  }
  await expect(page.locator('#df')).toBeHidden();               // контуров для этих снимков нет
  await expect(page.locator('#mix')).toHaveText(/^\s*Фото\s*Модель\s*$/);
  await expect(page.locator('#op')).toHaveValue('60');
  expect(await layers(page)).toEqual({photo: 1, model: .6});
  const [st, un] = [await page.locator('#stage').boundingBox(), await page.locator('#under').boundingBox()];
  expect(Math.abs(un.y - st.y - st.height), 'ползунок сразу под сценой').toBeLessThan(1);
  await expect(page.locator('#op')).toBeInViewport();
  await noScroll(page);
  await look(page, 'b21');                                      // ещё раз — убрать
  expect(await seen(page)).toBe('free');
  expect(await on()).toEqual([]);
  expect(await eye(page)).toEqual(at);
  expect(await layers(page)).toEqual({photo: 0, model: 1});
  await expect(page.locator('#turn')).toBeVisible();
  await expect(page.locator('#under')).toBeHidden();
  await look(page, 'b17');                                      // и кнопкой под сценой
  await page.click('#off');
  expect(await seen(page)).toBe('free');
  expect(await eye(page)).toEqual(at);
  expect(errs).toEqual([]);
});

test('«Сравнить» и фото: на снимке собака одна, сняли фото — сравнение вернулось', async ({page}) => {
  const errs = await open(page, '#bonya-asis-sabre-17', 'bonya-asis-sabre-17');
  await page.click('#cmp');
  await opt(page, 'muzzle', '27');
  await shown(page, B27);
  const alone = async what => {
    expect(await tags(page), what).toEqual([]);
    expect(await page.evaluate(() => [left.visible, dog.visible]), what).toEqual([false, true]);
    await expect.poll(() => apart(page), what).toBeLessThan(1);
  };
  const both = async what => {
    expect(await seen(page), what).toBe('free');
    expect(await tags(page), what).toEqual(['Вариант 17', 'Вариант 27']);
    expect(await inFrame(page), what).toBeLessThan(1);
  };
  await look(page, 'b16');
  await onPhoto(page);
  await alone('фото');
  await page.click('#off');
  await both('фото убрали');
  await look(page, 'b19');
  await onPhoto(page);
  const was = page.viewportSize();
  await page.setViewportSize({width: 844, height: 390});       // повернули телефон с фото на сцене
  await alone('повернули');
  await page.click('#off');
  await both('повернули и убрали');
  await page.setViewportSize(was);
  await expect.poll(() => page.evaluate(() => Math.abs(cam.aspect - stage.clientWidth / 2 / stage.clientHeight) < .001)).toBe(true);
  await both('повернули обратно');
  expect(errs).toEqual([]);
});

test('«Сравнить», пока снимок ждёт «Боню»: вернулись к ней — сравнение на месте, фото не всплывает', async ({page}) => {
  const errs = await open(page, '#' + B27);
  await look(page, 'b16');
  await onPhoto(page);
  await model(page, 'was');                                   // у «Было» такого снимка нет: на сцене просто собака
  await shown(page, 'was-asis-sabre-orig');
  expect(await seen(page)).toBe('free');
  await page.click('#cmp');
  await model(page, 'bonya');
  await shown(page, B27);
  expect(await seen(page)).toBe('free');
  expect(await tags(page)).toEqual(['Было', 'Вариант 27']);
  await look(page, 'b16');                                    // а нажатый при сравнении — работает как всегда
  await onPhoto(page);
  expect(await tags(page)).toEqual([]);
  await page.click('#off');
  expect(await tags(page)).toEqual(['Было', 'Вариант 27']);
  expect(errs).toEqual([]);
});

test('наложение: «Было» ложится на оба снимка в любой позе, разница цветом считается', async ({page}) => {
  test.slow();
  test.setTimeout(180000);
  const errs = await open(page);
  for (const [v, min] of [['head', .85], ['side', .6]]) {
    await look(page, v);
    if (v === 'head') await page.click('#df');
    for (const id of WAS) {
      await pick(page, id);
      await page.waitForFunction(k => document.body.dataset.diff === k, v + ':' + id);
      expect(await page.evaluate(() => match), v + ' ' + id).toBeGreaterThan(min);
    }
  }
  expect(errs).toEqual([]);
});

test('ползунок: слева только фото, справа только модель, сначала 60', async ({page}) => {
  await open(page);
  await expect(page.locator('#mix')).toBeHidden();
  const ends = async what => { for (const [t, photo, m] of [[60, 1, .6], [0, 1, 0], [100, 0, 1]]) { await slide(page, t); expect(await layers(page), what + ' ' + t).toEqual({photo, model: m}); } };
  for (const v of ['side', 'head']) {
    await look(page, v);
    await onPhoto(page);
    if (v === 'side') await expect(page.locator('#op')).toHaveValue('60');
    await expect(page.locator('#mix')).toHaveText(/^\s*Фото\s*Модель\s*$/);
    await ends(v);
  }
  await look(page, 'free');
  expect(await layers(page)).toEqual({photo: 0, model: 1});
  await model(page, 'bonya');
  await look(page, 'b18');
  await onPhoto(page);
  await ends('b18');
  await page.click('#off');
  expect(await layers(page)).toEqual({photo: 0, model: 1});
});

test('режим не сбивается, «Выключено» возвращает прежний вид', async ({page}) => {
  const errs = await open(page);
  await side(page, 'tq');
  const at = await eye(page);
  await look(page, 'head');
  await expect(page.locator('#turn')).toBeHidden();
  await slide(page, 30);
  await page.click('#df');
  await expect(page.locator('#mix')).toBeHidden();
  for (const [go, id] of [[() => opt(page, 'legs', 'show'), 'was-show-out-orig'], [() => opt(page, 'tail', 'sabre'), 'was-show-sabre-orig'], [() => opt(page, 'legs', 'stand'), 'was-stand-sabre-orig']]) {
    await go();
    await page.waitForFunction(k => document.body.dataset.diff === k, 'head:' + id);
    expect(await seen(page)).toBe('head');
    await expect(page.locator('#df')).toHaveAttribute('aria-pressed', 'true');
  }
  await page.click('#df');
  await expect(page.locator('#op')).toHaveValue('30');
  expect((await layers(page)).model).toBe(.3);
  await look(page, 'free');
  await expect(page.locator('#turn')).toBeVisible();
  await expect(page.locator('#df')).toBeHidden();
  expect(await eye(page)).toEqual(at);
  expect(errs).toEqual([]);
});

test('наложение у каждой модели своё: ушли к другой — снимка нет, вернулись — он снова на месте', async ({page}) => {
  const errs = await open(page, '#was', WAS0);
  const none = async what => {
    expect(await seen(page), what).toBe('free');
    expect(await layers(page), what).toEqual({photo: 0, model: 1});
    await expect(page.locator('#turn'), what).toBeVisible();
    await expect(page.locator('#under'), what).toBeHidden();
    expect(await page.evaluate(() => [document.body.dataset.diff, document.getElementById('dc').hidden]), what).toEqual([undefined, true]);
  };
  await expect(page.locator('#lay')).toBeHidden();              // шесть снимков — только у «Бони»
  await look(page, 'side');
  await onPhoto(page);
  await slide(page, 30);
  await page.click('#df');
  await page.waitForFunction(k => document.body.dataset.diff === k, 'side:' + WAS0);
  for (const [m, id] of [['original', 'original-asis-down-orig'], ['bonya', 'bonya-asis-down-35']]) {
    await model(page, m);
    await shown(page, id);
    await none(m);
    await expect(page.locator('#overlay'), m).toBeHidden();
  }
  const size = page.viewportSize();
  for (const [width, height] of [[844, 390], [size.width, size.height]]) {      // повернули экран
    await page.setViewportSize({width, height});
    await page.waitForTimeout(100);
    await none(width + '×' + height);
  }
  await model(page, 'was');                                     // «Было» возвращает и снимок, и разницу, и ползунок
  await page.waitForFunction(k => document.body.dataset.diff === k, 'side:' + WAS0);
  await expect(page.locator('#overlay')).toBeVisible();
  await expect(page.locator('button[data-view="side"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#df')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#df');
  await expect(page.locator('#op')).toHaveValue('30');
  expect((await layers(page)).model).toBe(.3);
  await page.click('#df');                                      // разница включена, а у снимков Бони её нет
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-down-35');
  await look(page, 'b16');
  await onPhoto(page);
  await expect(page.locator('#df')).toBeHidden();
  expect(await layers(page)).toEqual({photo: 1, model: .3});
  await model(page, 'was');
  await shown(page, WAS0);
  await none('Было после b16');
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-down-35');
  expect(await seen(page)).toBe('b16');
  await onPhoto(page);
  await expect.poll(() => apart(page)).toBeLessThan(1);
  expect(errs).toEqual([]);
});

test('сменили хвост, ноги или морду — собака на снимке не прыгает', async ({page}) => {
  await open(page, '#was', WAS0);
  const lens = () => page.evaluate(() => [...pc.matrixWorld.elements, ...pc.projectionMatrix.elements]);
  await look(page, 'side');
  const first = await lens();
  for (const id of WAS) {
    await pick(page, id);
    await shown(page, id);
    expect(await lens(), id).toEqual(first);
  }
  await model(page, 'bonya');
  await look(page, 'b16');
  const second = await lens();
  expect(second).not.toEqual(first);
  for (const id of ['bonya-stand-down-27', 'bonya-asis-sabre-17', 'bonya-asis-live-0', 'bonya-step-live-prev']) {
    await pick(page, id);
    await shown(page, id);
    expect(await lens(), id).toEqual(second);
  }
});

test('повернули экран в наложении — снимок и модель по-прежнему совмещены', async ({page}) => {
  await open(page);
  const size = page.viewportSize();
  for (const v of ['side', 'b16']) {
    if (v === 'b16') await model(page, 'bonya');
    await look(page, v);
    await onPhoto(page);
    for (const [width, height] of [[844, 390], [390, 844], [1100, 700], [size.width, size.height]]) {
      await page.setViewportSize({width, height});
      await expect.poll(() => apart(page), v + ' ' + width + '×' + height).toBeLessThan(1);
      await noScroll(page);
    }
  }
});

test('снимок не загрузился: сообщение, и кнопка срабатывает снова', async ({page}) => {
  await page.route('**/photo/side.jpg', r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await look(page, 'side');
  await expect(page.locator('#err')).toBeVisible();
  await page.unroute('**/photo/side.jpg');
  await look(page, 'side');
  await onPhoto(page);
  await expect(page.locator('#err')).toBeHidden();
  // то же с контуром для «Разницы цветом»
  await page.route('**/photo/side-mask.png', r => r.fulfill({status: 503, body: ''}));
  await page.click('#df');
  await expect(page.locator('#err')).toBeVisible();
  await expect(page.locator('#df')).toHaveAttribute('aria-pressed', 'false');
  await page.unroute('**/photo/side-mask.png');
  await page.click('#df');
  await page.waitForFunction(() => document.body.dataset.diff === 'side:was-asis-out-orig');
  await expect(page.locator('#err')).toBeHidden();
  // и со снимком Бони
  await model(page, 'bonya');
  await page.route('**/photo/g-b17.jpg', r => r.fulfill({status: 503, body: ''}));
  await look(page, 'b17');
  await expect(page.locator('#err')).toHaveText('Фото не загрузилось. Нажмите ещё раз.');
  await page.unroute('**/photo/g-b17.jpg');
  await look(page, 'b17');                                      // нажали ещё раз, как просит сообщение, — грузим снова, а не снимаем
  await onPhoto(page);
  expect(await seen(page)).toBe('b17');
  await expect(page.locator('#err')).toBeHidden();
  await look(page, 'b17');                                      // снимок на месте — теперь нажатие его снимает
  expect(await seen(page)).toBe('free');
});

// ---------- раздел «Фото»
const thumb = (page, n) => page.locator('#photos [data-photo]').nth(n - 1);      // сначала unfold: раздел свёрнут
const bthumb = (page, n) => page.locator('#bonya [data-photo]').nth(n - 1);
const big = page => page.locator('#big');

test('«Прежняя овчарка»: свёрнута в самом низу; внутри 7 фото, автор и «Совместить с фото»', async ({page}) => {
  const errs = await open(page, '#' + B27), old = page.locator('#old'), pics = page.locator('#photos [data-photo] img');
  expect(await old.evaluate(d => [d.open, d === document.querySelector('#list').lastElementChild])).toEqual([false, true]);
  await expect(old.locator('summary')).toHaveText('Прежняя овчарка: 7 фото');
  await expect(page.locator('#photos')).toBeHidden();
  expect(await page.locator('#list > section').evaluateAll(l => l.map(x => x.querySelector('h2').textContent))).toEqual(['Наложить на фото', 'Фото Бони']);
  await unfold(page);
  await expect(pics).toHaveCount(7);
  expect(await pics.evaluateAll(a => a.map(i => i.alt))).toEqual([1, 2, 3, 4, 5, 6, 7].map(n => `Фото овчарки, ${n} из 7`));
  await expect(old.locator('#credit')).toHaveText('Фото: gomagoti, Flickr, CC BY-SA 2.0. Снимки обрезаны и уменьшены, контуры собак сняты с них же.');
  await page.locator('#credit').scrollIntoViewIfNeeded();
  await expect.poll(() => pics.evaluateAll(a => a.every(i => i.complete && i.naturalWidth > 0))).toBe(true);
  // раскрыта рукой — от выбора модели не закрывается; «Совместить с фото» — только у «Было»
  for (const [m, id, has] of [['was', 'was-asis-sabre-orig', true], ['original', 'original-asis-sabre-orig', false], ['bonya', B27, false]]) {
    await model(page, m);
    await shown(page, id);
    expect(await old.evaluate(d => d.open), m).toBe(true);
    await expect(old.locator('#overlay'), m)[has ? 'toBeVisible' : 'toBeHidden']();
  }
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('фото крупно: листается по кругу, закрывается, под ним всё прежнее', async ({page}) => {
  const errs = await open(page, '#was-show-sabre-orig');
  await look(page, 'head');
  const count = page.locator('#count');
  const same = async n => {
    await expect(big(page)).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.activeElement.dataset.photo)).toBe(await thumb(page, n).getAttribute('data-photo'));
    expect(await page.evaluate(() => [document.body.dataset.shown, document.body.dataset.view])).toEqual(['was-show-sabre-orig', 'head']);
  };
  await thumb(page, 1).click();
  await expect(count).toHaveText('1 из 7');
  const src = new Set();
  for (let i = 0; i < 7; i++) {
    await expect.poll(() => page.locator('#shot').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    src.add(await page.locator('#shot').getAttribute('src'));
    await page.click('#next');
  }
  expect(src.size).toBe(7);
  await expect(count).toHaveText('1 из 7');
  await page.keyboard.press('ArrowLeft');
  await expect(count).toHaveText('7 из 7');
  await page.keyboard.press('Escape');
  await same(7);
  await thumb(page, 3).click();
  await page.keyboard.press('ArrowRight');
  await expect(count).toHaveText('4 из 7');
  await page.click('#prev');
  await page.click('#close');
  await same(3);
  await thumb(page, 2).click();
  await page.mouse.click(4, page.viewportSize().height - 4);   // мимо снимка
  await same(2);
  expect(errs).toEqual([]);
});

test('«Совместить с моделью» — у снимков, на которые ложится показанная модель', async ({page}) => {
  await open(page);
  await unfold(page);
  // где есть кнопка, если пролистать весь альбом; стрелка при этом не убегает из-под пальца
  const can = async (first, n) => {
    await first.click();
    const has = [], arrow = await page.locator('#next').boundingBox();
    for (let i = 1; i <= n; i++) {
      if (await page.locator('#match').isVisible()) has.push(i);
      await page.click('#next');
      expect(await page.locator('#next').boundingBox()).toEqual(arrow);
    }
    await page.click('#close');
    return has;
  };
  expect(await can(thumb(page, 1), 7)).toEqual([1, 4]);
  expect(await can(bthumb(page, 1), 25)).toEqual([]);           // снимки Бони — не для «Было»
  for (const [n, v] of [[1, 'side'], [4, 'head']]) {
    await thumb(page, n).click();
    await page.click('#match');
    await expect(big(page)).toBeHidden();
    expect(await seen(page)).toBe(v);
    await onPhoto(page);
  }
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-out-35');
  expect(await can(thumb(page, 1), 7)).toEqual([]);
  expect(await can(bthumb(page, 1), 25)).toEqual([16, 17, 18, 19, 20, 21]);
  for (const k of [1, 2]) {                                     // второй раз — фото остаётся, а не снимается
    await bthumb(page, 18).click();
    await page.click('#match');
    await expect(big(page)).toBeHidden();
    expect(await seen(page), k + '').toBe('b18');
    await onPhoto(page);
    await expect.poll(() => apart(page)).toBeLessThan(1);
  }
});

test('фото крупно: снимок и кнопки целиком на экране', async ({page}) => {
  await open(page);
  await unfold(page);
  const {width, height} = page.viewportSize();
  for (const n of [1, 3, 4]) {
    await thumb(page, n).click();
    await expect.poll(() => page.locator('#shot').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    for (const q of ['#shot', '#prev', '#next', '#close', ...(n === 3 ? [] : ['#match'])]) {
      const b = await page.locator(q).boundingBox();
      expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height, n + ' ' + q + ' ' + JSON.stringify(b)).toBe(true);
    }
    expect((await page.locator('#shot').boundingBox()).width).toBeGreaterThan(width * .25);
    await page.click('#close');
  }
});

test('фото Бони: 25 снимков, листаются только между собой', async ({page}) => {
  const errs = await open(page, '#was-step2-down-orig');
  await page.locator('#bonya').scrollIntoViewIfNeeded();
  const pics = page.locator('#bonya [data-photo] img');
  await expect(pics).toHaveCount(25);
  await noScroll(page);
  expect(await pics.evaluateAll(a => a.map(i => i.alt))).toEqual([...Array(25).keys()].map(n => `Фото Бони, ${n + 1} из 25`));
  await expect.poll(() => pics.evaluateAll(a => a.every(i => i.complete && i.naturalWidth === 160 && i.naturalHeight === 160))).toBe(true);
  await bthumb(page, 2).click();
  await expect(page.locator('#count')).toHaveText('2 из 25');
  const src = [];
  for (let i = 0; i < 25; i++) {
    await page.click('#next');
    await expect.poll(() => page.locator('#shot').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    src.push(await page.locator('#shot').getAttribute('src'));
  }
  await expect(page.locator('#count')).toHaveText('2 из 25');
  expect(src.sort()).toEqual([...Array(25).keys()].map(n => `photo/g-b${n + 1}.jpg`).sort());
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#count')).toHaveText('1 из 25');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(big(page)).toBeHidden();
  await expect.poll(() => page.evaluate(() => [document.activeElement.dataset.photo, document.activeElement.closest('#bonya') !== null])).toEqual(['b2', true]);
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('was-step2-down-orig');
  expect(errs).toEqual([]);
});

test('фото Бони: фокус возвращается на открытый снимок, а не на номер; прежние семь не смешиваются', async ({page}) => {
  await open(page);
  await bthumb(page, 1).click();
  await page.click('#next'); await page.click('#next');
  await page.click('#close');
  await expect.poll(() => page.evaluate(() => document.activeElement.dataset.photo)).toBe('b3');
  await unfold(page);
  await thumb(page, 4).click();
  await expect(page.locator('#count')).toHaveText('4 из 7');
  await expect(page.locator('#match')).toBeVisible();
  await page.click('#close');
  await expect.poll(() => page.evaluate(() => [document.activeElement.dataset.photo, !!document.activeElement.closest('#photos')])).toEqual(['0345', true]);
});

test('фото Бони крупно не растягиваются сверх исходного размера', async ({page}) => {
  await open(page);
  for (const n of [1, 2, 3, 4, 5, 6, 16, 25]) {
    await bthumb(page, n).click();
    await expect.poll(() => page.locator('#shot').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    const [w, nat] = await page.locator('#shot').evaluate(i => [i.getBoundingClientRect().width, i.naturalWidth]);
    expect(w, 'b' + n).toBeGreaterThan(0);
    expect(w, 'b' + n).toBeLessThanOrEqual(nat + .5);
    await page.click('#close');
  }
});

test('кнопка «Эскизы» в мастерской открывает страницу отдельной вкладкой, пути назад нет', async ({page, context, isMobile}) => {
  test.skip(isMobile, 'мастерская — только десктоп');
  test.slow();
  await page.goto('/workshop-m3k8w/');
  const link = page.getByRole('link', {name: 'Эскизы'});
  await expect(link).toBeVisible();
  const [p] = await Promise.all([context.waitForEvent('page'), link.click()]);
  await p.waitForURL('**' + URL_ + '**');
  await shown(p, START);
  expect(await p.evaluate(() => [window.opener, document.referrer, history.length])).toEqual([null, '', 1]);
});

// ---------- сбои и повороты (ревью #249)
// крайние точки фигуры на сцене: −1…1 — в кадре
const inFrame = page => page.evaluate(() => {
  const b = new THREE.Box3().setFromObject(dog); let m = 0;
  for (const z of [b.min.z, b.max.z]) for (const y of [b.min.y, b.max.y]) m = Math.max(m, ...new THREE.Vector3(0, y, z).project(cam).toArray().slice(0, 2).map(Math.abs));
  return m;
});

test('повернули экран без наложения — собака целиком в кадре, панели есть место', async ({page}) => {
  await page.setViewportSize({width: 667, height: 375});
  await open(page);
  for (const [width, height] of [[667, 375], [390, 844], [844, 390], [390, 660]]) {
    await page.setViewportSize({width, height});
    await expect.poll(() => inFrame(page), width + '×' + height).toBeLessThan(1);
    const [l, s] = [await page.locator('#list').boundingBox(), await page.locator('#stage').boundingBox()];
    const room = width > height ? l.height : height - (s.y + s.height);
    expect(room, 'панель ' + width + '×' + height).toBeGreaterThan(200);
    await noScroll(page);
  }
});

// ---------- страница головы переехала сюда
test('старая ссылка на голову открывает тот же номер на «Эскизах»', async ({page, browser, baseURL}) => {
  const errs = watch(page), old = path.join(__dirname, '../../golova-p5v9n');
  for (const [h, n] of [['', 27], ['#v25/eye/v17', 25], ['#v1', 1], ['#seichas', 0], ['#v99', 27], ['#v0', 27], ['#%E0%A4%A', 27]]) {
    await page.goto('about:blank');
    await page.goto('/golova-p5v9n/' + h, {waitUntil: 'commit'});
    await page.waitForURL('**' + URL_ + '#bonya-asis-sabre-' + n);
    await shown(page, 'bonya-asis-sabre-' + n);
  }
  expect(errs).toEqual([]);
  expect(fs.readdirSync(old)).toEqual(['index.html']);          // сетки и фото — теперь на «Эскизах»
  const c = await browser.newContext({javaScriptEnabled: false}), p = await c.newPage();      // скрипты выключены — остаётся ссылка
  await p.goto(baseURL + 'golova-p5v9n/');
  await expect(p.getByRole('link', {name: 'Страница переехала'})).toHaveAttribute('href', '../eskizy-t8w2k/');
  expect(await p.locator('meta[name="robots"]').getAttribute('content')).toBe('noindex');
  await c.close();
});

// ---------- ракурсы: что показать (собака, голова, глаз) и откуда
const DIRS = [['side', 'Сбоку', 'x', -1], ['left', 'Другой бок', 'x', 1], ['tq', '3/4', 'z', 1], ['front', 'Спереди', 'z', 1], ['back', 'Сзади', 'z', -1], ['top', 'Сверху', 'y', 1]];      // куда от собаки отходит камера
const zoom = (page, p) => page.click(`[data-part="${p}"]`), side = (page, c) => page.click(`[data-c="${c}"]`);
const from = page => page.evaluate(() => { const {x, y, z} = cam.position.clone().sub(oc.target).normalize(); return {x, y, z}; });
// голова с ушами и без шеи (она ниже и сзади) на сцене: m — дальняя от середины точка (1 — край), nose — ширина мочки в точках экрана.
// down — на сколько голова ниже прежней: у «Бони» 50 мм (у 33–35 — 30: up в list.json), у «Было» 0; other — собака слева в «Сравнить»
const headBox = (page, down = null, other = false) => page.evaluate(([down, other]) => {
  const o = (other ? left : dog).children[0], g = o.geometry.attributes.position; let m = 0, a = 9, b = -9;
  down ??= 50 - (vid(other ? left.st : st).up || 0);
  for (let i = 0; i < g.count; i++) {
    const q = new THREE.Vector3().fromBufferAttribute(g, i), {x, z} = q, y = q.y + down, p = q.applyMatrix4(o.matrixWorld).project(cam);
    if (y > 742 && z > 385 && z + .7 * y > 987) m = Math.max(m, Math.abs(p.x), Math.abs(p.y));
    if (y > 799 && y < 837 && z > 676 && Math.abs(x) < 37) { a = Math.min(a, p.x); b = Math.max(b, p.x); }
  }
  return [m, (b - a) / 2 * stage.clientWidth];
}, [down, other]);

test('ракурсы: вся собака и голова целиком с любой стороны, нажатое подсвечено', async ({page}) => {
  const errs = await open(page, '', START), on = () => page.locator('#turn [aria-pressed="true"]').allTextContents();
  await expect(page.locator('#turn button')).toHaveText(['Вся собака', 'Голова', 'Глаз', 'Сбоку', 'Другой бок', '3/4', 'Спереди', 'Сзади', 'Сверху', 'Сравнить', 'Линии']);
  expect(await on()).toEqual(['Вся собака', 'Сбоку']);
  for (const [c, name, axis, sign] of DIRS) {
    await side(page, c);
    expect(await on(), name).toEqual(['Вся собака', name]);
    expect(await inFrame(page), name).toBeLessThan(1);
    expect((await from(page))[axis] * sign, name).toBeGreaterThan(.6);
    await zoom(page, 'head');
    expect(await on(), name).toEqual(['Голова', name]);
    const [m] = await headBox(page);
    expect(m, name + ': голова крупно').toBeGreaterThan(.6);
    expect(m, name + ': голова целиком').toBeLessThan(1);
    expect((await from(page))[axis] * sign, name).toBeGreaterThan(.6);
    await zoom(page, 'all');
  }
  expect(errs).toEqual([]);
});

test('ракурс «Голова»: номер, хвост, ноги, ползунок и поворот экрана его не сбивают', async ({page}) => {
  const errs = await open(page, '#' + B27);
  await side(page, 'front');
  const [, nose0] = await headBox(page);
  await zoom(page, 'head');
  const [, nose] = await headBox(page), at = await eye(page);
  expect(nose).toBeGreaterThan(nose0 * 2.5);
  for (const [go, id] of [[() => opt(page, 'muzzle', '12'), 'bonya-asis-sabre-12'], [() => opt(page, 'tail', 'down'), 'bonya-asis-down-12'], [() => opt(page, 'legs', 'step'), 'bonya-step-down-35'], [() => opt(page, 'muzzle', 'prev'), 'bonya-step-down-prev'], [() => knob(page, 'Туловище').fill('-30'), 'bonya-step-down-prev']]) {
    await go();
    await shown(page, id);
    expect(await eye(page), id).toEqual(id.endsWith('-35') ? [at[0], at[1] + 20, at[2]] : at);      // у 35 голова выше на 2 см — камера поднимается с ней
    expect((await headBox(page))[0], id).toBeLessThan(1);
  }
  for (const [width, height] of [[844, 390], [390, 844], [360, 640]]) {
    await page.setViewportSize({width, height});
    await expect.poll(() => page.evaluate(() => Math.abs(cam.aspect - stage.clientWidth / stage.clientHeight) < .001)).toBe(true);      // страница уже перерисовалась
    const [q] = await headBox(page);
    expect(q, width + '×' + height).toBeGreaterThan(.6);
    expect(q, width + '×' + height).toBeLessThan(1);
  }
  await side(page, 'side');
  await zoom(page, 'all');
  expect(await inFrame(page)).toBeLessThan(1);
  expect(errs).toEqual([]);
});

test('ракурс «Голова»: «Боня» ↔ «Было» — голова остаётся посередине', async ({page}) => {
  const errs = await open(page, '#' + B27);
  await side(page, 'tq');
  await zoom(page, 'head');
  const at = await eye(page), way = await from(page), size = (await headBox(page))[0];
  await model(page, 'was');
  await shown(page, 'was-asis-sabre-orig');
  expect((await headBox(page, 0))[0]).toBeLessThan(1);      // она выше на 5 см: без сдвига камеры уши срезает
  expect(await from(page)).toEqual({x: expect.closeTo(way.x, 5), y: expect.closeTo(way.y, 5), z: expect.closeTo(way.z, 5)});
  await model(page, 'bonya');
  await shown(page, B27);
  expect(await eye(page)).toEqual(at);
  expect((await headBox(page))[0]).toBeCloseTo(size, 5);
  expect(errs).toEqual([]);
});

test('ракурс «Глаз»: крупно и с той стороны, откуда смотрим', async ({page}) => {
  const errs = await open(page, '#' + B27);
  await zoom(page, 'eye');
  for (const [m, id] of [['bonya', B27], ['was', 'was-asis-sabre-orig']]) {
    await model(page, m);
    await shown(page, id);
    for (const [c, x] of [['side', -34], ['left', 34], ['tq', -34], ['front', -34]]) {
      await side(page, c);
      // луч из камеры в середину сцены упирается в морду у самого глаза: его ничто не закрывает
      const [mid, miss, far] = await page.evaluate(() => { const q = new THREE.Raycaster(); q.setFromCamera({x: 0, y: 0}, cam); return [oc.target.x, q.intersectObject(dog.children[0])[0].point.distanceTo(oc.target), cam.position.distanceTo(oc.target)]; });
      expect(mid, id + ' ' + c).toBe(x);
      expect(miss, id + ' ' + c).toBeLessThan(35);
      expect(far, id + ' ' + c).toBeLessThan(400);
    }
  }
  // у 20 глаз — отдельные тёмные грани: они и должны быть посередине
  await model(page, 'bonya');
  await opt(page, 'muzzle', '20');
  await shown(page, 'bonya-asis-sabre-20');
  for (const [c, k] of [['side', -1], ['left', 1], ['tq', -1], ['front', -1]]) {
    await side(page, c);
    const at = await page.evaluate(k => {
      const g = dog.children[0].geometry, p = g.attributes.position, {start, count} = g.groups[1], q = new THREE.Vector3(); let n = 0;
      for (let i = start; i < start + count; i++) if (p.getX(i) * k > 0) { q.add(new THREE.Vector3().fromBufferAttribute(p, i)); n++; }
      return Math.hypot(...q.divideScalar(n).project(cam).toArray().slice(0, 2));
    }, k);
    expect(at, 'глаз 20, ' + c).toBeLessThan(.3);
  }
  expect(errs).toEqual([]);
});

// ---------- «Сравнить»
// половины сцены: сколько % точек сменилось в левой и в правой с прошлого вызова и сколько у них разных между собой
const halves = page => page.evaluate(() => {
  const w = cv.width >> 1, h = cv.height, c = Object.assign(document.createElement('canvas'), {width: w, height: h}), g = c.getContext('2d', {willReadFrequently: true});
  const now = [0, cv.width - w].map(x => { g.clearRect(0, 0, w, h); g.drawImage(cv, -x, 0); return g.getImageData(0, 0, w, h).data; }), was = window.halvesWas || now;
  window.halvesWas = now;
  return [[now[0], was[0]], [now[1], was[1]], now].map(([a, b]) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 8) n++; return 400 * n / a.length; });
});
const tags = page => page.locator('#t1:visible, #t2:visible').allTextContents();

test('«Сравнить»: слева — собака, что была на экране, дальше меняется только правая', async ({page}) => {
  const errs = await open(page, '#bonya-asis-live-17', 'bonya-asis-live-17'), cmp = page.locator('#cmp');
  expect(await tags(page)).toEqual([]);
  await page.locator('[data-k="dlina"]').fill('30');         // «Лапы»
  await cmp.click();
  await expect(cmp).toHaveAttribute('aria-pressed', 'true');
  expect(await tags(page)).toEqual(['Вариант 17', 'Вариант 17']);
  expect(await inFrame(page)).toBeLessThan(1);
  expect((await halves(page))[2], 'сначала обе одинаковые: и ползунок, и приставной хвост').toBeLessThan(.2);
  for (const [go, id, say] of [
    [() => opt(page, 'muzzle', '27'), 'bonya-asis-live-27', 'Вариант 27'],
    [() => knob(page, 'Туловище').fill('-30'), 'bonya-asis-live-27', 'Вариант 27'],
    [() => opt(page, 'legs', 'step'), 'bonya-step-live-27', 'Вариант 27 · шаг'],
    [() => opt(page, 'tail', 'down'), 'bonya-step-down-27', 'Вариант 27 · шаг'],
    [() => opt(page, 'muzzle', 'prev'), 'bonya-step-down-prev', 'Морда как была · шаг'],
    [() => opt(page, 'muzzle', 'lips'), 'bonya-step-down-lips', 'Морда опущенная · шаг'],
    [() => model(page, 'was'), 'was-step-down-orig', 'Было · шаг'],
    [() => opt(page, 'legs', 'asis'), 'was-asis-down-orig', 'Было'],
    [() => model(page, 'original'), 'original-asis-down-orig', 'Оригинал']]) {
    await go();
    await shown(page, id);
    const [l, r] = await halves(page);
    expect(l, say + ': левая на месте').toBe(0);
    expect(r, say + ': правая сменилась').toBeGreaterThan(0);
    expect(await tags(page)).toEqual(['Вариант 17', say]);
  }
  await noScroll(page);
  await cmp.click();
  await expect(cmp).toHaveAttribute('aria-pressed', 'false');
  expect(await tags(page)).toEqual([]);
  expect(await page.evaluate(() => s.children.filter(o => o.type === 'Group').length), 'собака одна').toBe(1);
  expect(await inFrame(page)).toBeLessThan(1);
  await cmp.click();                                          // ещё раз — запоминает уже другую
  expect(await tags(page)).toEqual(['Оригинал', 'Оригинал']);
  expect(errs).toEqual([]);
});

test('«Сравнить» и «Голова»: обе головы целиком, каждая посередине своей половины', async ({page}) => {
  const errs = await open(page);
  await zoom(page, 'head');
  await page.click('#cmp');
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-out-35');
  expect(await tags(page)).toEqual(['Было', 'Вариант 35']);
  const both = async what => { for (const m of [(await headBox(page, 0, true))[0], (await headBox(page))[0]]) { expect(m, what).toBeGreaterThan(.5); expect(m, what).toBeLessThan(1); } };
  for (const [c, name] of DIRS) { await side(page, c); await both(name); }
  for (const [width, height] of [[844, 390], [390, 844], [1440, 900]]) {
    await page.setViewportSize({width, height});
    await expect.poll(() => page.evaluate(() => Math.abs(cam.aspect - stage.clientWidth / 2 / stage.clientHeight) < .001)).toBe(true);
    await both(width + '×' + height);
    await noScroll(page);
  }
  expect(errs).toEqual([]);
});

test('телефон: кнопки над собакой в две строки', async ({page, isMobile}) => {
  test.skip(!isMobile, 'только телефон');
  await open(page, '', START);
  for (const width of [390, 360]) {
    await page.setViewportSize({width, height: 700});
    const rows = await page.locator('#turn button').evaluateAll(b => { const r = {}; b.forEach(x => (r[x.getBoundingClientRect().top] = r[x.getBoundingClientRect().top] || []).push(x.textContent)); return Object.values(r); });
    expect(rows, width + '').toEqual([['Вся собака', 'Голова', 'Глаз', 'Сравнить', 'Линии'], ['Сбоку', 'Другой бок', '3/4', 'Спереди', 'Сзади', 'Сверху']]);
    await noScroll(page);
  }
});

test('телефон: панель не просвечивает сквозь кнопки ракурсов', async ({page}) => {
  await open(page);
  test.skip(page.viewportSize().width > 800);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('main')).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
});

test('снимок не загрузился — сообщение держится, сменили хвост — пробуем снова', async ({page}) => {
  await page.route('**/photo/side.jpg', r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await look(page, 'side');
  await expect(page.locator('#err')).toBeVisible();
  await opt(page, 'tail', 'sabre');
  await shown(page, 'was-asis-sabre-orig');
  await expect(page.locator('#err')).toBeVisible();
  await page.unroute('**/photo/side.jpg');
  await opt(page, 'tail', 'out');
  await onPhoto(page);
  await expect(page.locator('#err')).toBeHidden();
});

test('ошибку сетки не гасит загрузившееся фото', async ({page}) => {
  await page.route('**/models/was-step-*.json', r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await opt(page, 'legs', 'step');
  await expect(page.locator('#err')).toContainText('Было · ноги: шаг · хвост вытянут');
  await look(page, 'side');
  await onPhoto(page);
  await expect(page.locator('#err')).toBeVisible();
  await expect(page.locator('#err')).toContainText('Было · ноги: шаг · хвост вытянут');
});

test('упал контур одного вида — разница в другом работает', async ({page}) => {
  await page.route('**/photo/side-mask.png', async r => { await new Promise(f => setTimeout(f, 600)); await r.fulfill({status: 503, body: ''}); });
  await open(page);
  await look(page, 'side');
  await page.click('#df');
  await look(page, 'head');
  await page.waitForFunction(() => document.body.dataset.diff === 'head:was-asis-out-orig');
  await page.waitForTimeout(800);
  await expect(page.locator('#df')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#err')).toBeHidden();
});

test('разница: пока новый вид считается, старый силуэт не показан', async ({page}) => {
  await page.route('**/photo/head-mask.png', async r => { await new Promise(f => setTimeout(f, 700)); await r.continue(); });
  await open(page);
  await look(page, 'side');
  await page.click('#df');
  await expect(page.locator('#dc')).toBeVisible();
  await look(page, 'head');
  await expect(page.locator('#dc')).toBeHidden();
  await page.waitForFunction(() => document.body.dataset.diff === 'head:was-asis-out-orig');
  await expect(page.locator('#dc')).toBeVisible();
});

test('первая сетка не загрузилась: выбор из ссылки не теряется', async ({page}) => {
  for (const [h, v, go, id] of [['#was-step-sabre-orig', 'side', () => opt(page, 'legs', 'stand'), 'was-stand-sabre-orig'], ['#bonya-asis-sabre-12', 'b16', () => opt(page, 'muzzle', '17'), 'bonya-asis-sabre-17']]) {
    await page.route('**/models/*.json', r => r.fulfill({status: 503, body: ''}));
    await page.goto('about:blank');
    await page.goto(URL_ + h);
    await expect(page.locator('#err')).toContainText('Выберите модель');
    await zoom(page, 'head');                                 // собаки нет — кнопки над сценой ничего не ломают
    await page.click('#cmp');
    await expect(page.locator('#cmp')).toHaveAttribute('aria-pressed', 'false');
    await look(page, v);
    await expect(page.locator('#err')).toBeVisible();
    await expect(page.locator(`button[data-view="${v}"]`)).toHaveAttribute('aria-pressed', 'true');
    await page.unroute('**/models/*.json');
    await go();
    await shown(page, id);
    await expect(page.locator('#err')).toBeHidden();
    await onPhoto(page);
  }
});

test('адрес вернули, пока грузилась другая модель, — открыт адрес', async ({page}) => {
  await page.route('**/models/was-show-*.json', async r => { await new Promise(f => setTimeout(f, 500)); await r.continue(); });
  await open(page, '#was-asis-out-orig');
  await opt(page, 'legs', 'show');
  await page.evaluate(() => { location.hash = ''; location.hash = '#was-asis-out-orig'; });
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('was-asis-out-orig');
});

test('фото крупно: стрелки работают и после «Совместить», о сбое сказано', async ({page}) => {
  await page.route('**/photo/g-9921.jpg', r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await unfold(page);
  await thumb(page, 1).click();
  await page.locator('#match').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#count')).toHaveText('3 из 7');
  await expect(page.locator('#lost')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#count')).toHaveText('4 из 7');
  await expect(page.locator('#lost')).toBeHidden();
});

// ---------- ползунки «Бони»: формулы (morph.js)
const Morph = require('../../eskizy-t8w2k/morph.js');
require('../../eskizy-t8w2k/tail.js');                        // без окна кладёт Tail в globalThis
const Tail = globalThis.Tail, TAIL = json('tail.json'), Collar = require('../../eskizy-t8w2k/collar.js');
const bent = (Q, set, {head = true, sabre = false} = {}) => {      // точки сетки Q с ползунками set; остальные — на старте
  for (const p of ['legs', 'tail', 'body', 'head']) Morph.reset(p);
  Object.assign(Morph.val, set);
  const V = Morph.apply(Q, {head, sabre, raw: HVOSTY.sabre});
  for (const p of ['legs', 'tail', 'body', 'head']) Morph.reset(p);
  return V;
};
const gone = (A, B, fits = () => true) => { let n = 0, d = 0; for (let i = 0; i < A.length; i += 3) { const x = Math.hypot(A[i] - B[i], A[i + 1] - B[i + 1], A[i + 2] - B[i + 2]); if (x > 1e-9 && fits(i / 3)) { n++; d = Math.max(d, x); } } return [n, d]; };      // [сколько точек сдвинулось, наибольший сдвиг]
const axis = name => Morph.axes.find(a => a.name === name), box3 = V => [0, 1, 2].map(c => { let lo = 9e9, hi = -9e9; for (let i = c; i < V.length; i += 3) { lo = Math.min(lo, V[i]); hi = Math.max(hi, V[i]); } return [lo, hi]; });

test('вариант 28: шея от 27, всё остальное — 25', () => {
  const [A, B, M] = ['25', '27', '28'].map(vid); let neck = 0;
  expect([M.F, M.hv, M.tail, M.telo, M.pol]).toEqual([A.F, A.hv, A.tail, A.telo, A.pol]);
  for (let i = 0; i < M.V.length / 3; i++) {
    const [a, b, m] = [A, B, M].map(q => q.V.slice(3 * i, 3 * i + 3)), throat = i < M.tail[0] && a[1] > 480 && a[2] > 300 && b[2] < a[2] - .005;
    neck += throat;
    expect(m, 'точка ' + i).toEqual(throat ? [a[0], a[1], b[2]] : a);      // горло уходит назад, как у 27; вширь грудь прежняя
  }
  expect(neck).toBe(40);
});

test('вариант 32: стройнее 31 — горло и грудь ближе, живот подтянут, талия видна; спина, голова, хвост и лапы те же', () => {
  const [A, B] = ['31', '32'].map(vid), line = (M, ax, c, fits, k, best) => best(...slice(M, M.V, ax, c).filter(fits).map(p => p[k]));
  expect([B.F, B.hv, B.tail, B.telo]).toEqual([A.F, A.hv, A.tail, A.telo]);
  const front = (M, y) => line(M, 1, y, p => Math.abs(p[0]) < 30 && p[2] > 150, 2, Math.max), low = (M, z) => line(M, 2, z, p => Math.abs(p[0]) < 25, 1, Math.min), wide = (M, z) => line(M, 2, z, p => p[1] > 330, 0, Math.max);
  for (let y = 500; y <= 620; y += 20) { const d = front(A, y) - front(B, y); expect(d > 14 && d < 22, `горло и грудь на высоте ${y}: назад на ${d.toFixed(1)}`).toBe(true); }
  for (let z = 100; z > -200; z -= 20) expect(low(B, z - 20), `живот от локтя к паху поднимается, z ${z}`).toBeGreaterThan(low(B, z));
  for (let z = -80; z >= -200; z -= 20) expect(low(B, z) - low(A, z), `живот выше, z ${z}`).toBeGreaterThan(15);
  expect(wide(A, 100) - wide(A, -60), 'у 31 шире всего живот').toBeLessThan(0);
  expect(wide(B, 100) - wide(B, -180), 'у 32 — рёбра, за ними талия').toBeGreaterThan(15);
  for (let z = -340; z <= 400; z += 20) expect(back(B, B.V, z), 'спина, z ' + z).toBeCloseTo(back(A, A.V, z), 6);
  const hv = new Set(A.hv);
  expect(gone(A.V, B.V, i => i >= A.tail[0] || hv.has(i) || A.V[3 * i + 1] > 700 || A.V[3 * i + 1] < 240)[0], 'голова, хвост и лапы').toBe(0);
});

test('вариант 33: стан собаки с фото, голова — от 32 целиком', () => {
  const [A, B] = ['32', '33'].map(vid), line = (M, ax, c, fits, k, best) => best(...slice(M, M.V, ax, c).filter(fits).map(p => p[k])), n = B.tail[0];
  expect([B.hv, B.tail, B.F.length, B.lokot]).toEqual([A.hv, A.tail, A.F.length, A.lokot]);
  expect(gone(A.V, B.V.map((x, i) => x - B.ot[i]))[1], 'ot — сдвиг каждой точки от 32').toBeLessThan(.01);
  const d = i => [0, 1, 2].map(c => B.ot[3 * i + c]), up = LIST.options.find(g => g.id === 'muzzle').items.find(i => i.id === '33').up;
  const all = [...Array(n).keys()], head = all.filter(i => A.V[3 * i + 2] > 480 && A.V[3 * i + 1] > 755);
  expect(head.length).toBeGreaterThan(150);
  expect(head.filter(i => String(d(i)) !== String([0, up, 0])), 'голова целиком выше').toEqual([]);
  expect([...B.hv, ...Array.from({length: B.tail[1]}, (_, k) => n + k)].filter(i => String(d(i)) !== String([0, ...B.hvost])), 'хвост и его край опустились целиком').toEqual([]);
  const slope = M => Math.atan((back(M, M.V, 100) - back(M, M.V, -380)) / 480) * 180 / Math.PI;
  expect(slope(B), 'спина по диагонали').toBeGreaterThan(17);
  expect(slope(B) - slope(A)).toBeGreaterThan(1.5);
  for (let z = -200; z >= -380; z -= 20) { const q = back(A, A.V, z) - back(B, B.V, z); expect(q > 17 && q < 40, `круп ниже, z ${z}: ${q.toFixed(1)}`).toBe(true); }
  const low = (M, z) => line(M, 2, z, p => Math.abs(p[0]) < 25, 1, Math.min), front = (M, y) => line(M, 1, y, p => p[2] > 150, 2, Math.max);
  for (let z = 40; z >= -160; z -= 20) { const q = low(A, z) - low(B, z); expect(q > 18 && q < 42, `живот ниже, z ${z}: ${q.toFixed(1)}`).toBe(true); }
  const step = [...Array(7).keys()].map(k => front(B, 440 - 20 * k) - front(B, 420 - 20 * k));      // от груди к ноге: на каждые 2 см высоты
  expect(Math.max(...step), `грудь дугой, без угла: ${step.map(x => x.toFixed(0))}`).toBeLessThan(27);
  expect(Math.max(...[...Array(7).keys()].map(k => front(A, 440 - 20 * k) - front(A, 420 - 20 * k))), 'у 32 угол').toBeGreaterThan(30);
});

// самая глубокая складка внутрь (градусы между гранями) у рёбер, чья середина проходит fits: щель — больше 90
const fold = (M, fits) => {
  const P = i => M.V.slice(3 * i, 3 * i + 3), sub = (a, b) => a.map((x, k) => x - b[k]), dot = (a, b) => a.reduce((q, x, k) => q + x * b[k], 0), E = {}; let deep = 0;
  for (let f = 0; f < M.F.length; f += 3) {
    const t = M.F.slice(f, f + 3), [a, b, c] = t.map(P), [u, v] = [sub(b, a), sub(c, a)], q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], n = q.map(x => x / Math.hypot(...q));
    t.forEach((i, k) => { const j = t[(k + 1) % 3]; (E[Math.min(i, j) + ' ' + Math.max(i, j)] ??= []).push([n, t[(k + 2) % 3], i, j]); });
  }
  for (const [[n, , i, j], [m, k]] of Object.values(E)) if (fits(P(i).map((x, q) => (x + P(j)[q]) / 2)) && dot(n, sub(P(k), P(i))) > 0) deep = Math.max(deep, Math.acos(Math.max(-1, Math.min(1, dot(n, m)))) * 180 / Math.PI);
  return deep;
};

test('вариант 34: морда по линиям фото, тело, ноги и хвост — от 33 целиком', () => {
  const [A, B] = ['33', '34'].map(vid), ax = (M, i) => M.V.slice(3 * i, 3 * i + 3), top = M => Math.max(...M.V.filter((_, i) => i % 3 === 1));
  expect([B.hv, B.tail, B.F.length, B.lokot, B.hvost, B.telo]).toEqual([A.hv, A.tail, A.F.length, A.lokot, A.hvost, A.telo]);
  expect(gone(vid('32').V, B.V.map((x, i) => x - B.ot[i]))[1], 'ot — сдвиг каждой точки от 32').toBeLessThan(.01);
  const moved = [...Array(A.V.length / 3).keys()].filter(i => String(ax(A, i)) !== String(ax(B, i)));
  expect(moved.length).toBeGreaterThan(200);
  expect(moved.filter(i => ax(A, i)[1] < 620 || ax(A, i)[2] < 390), 'ниже горла и за загривком всё на месте').toEqual([]);
  expect(top(B), 'уши той же высоты').toBeCloseTo(top(A), 1);
  // насколько лоб посередине глубже, чем в 2 см сбоку: у 33 ложбина
  const deep = (M, y) => { const p = slice(M, M.V, 1, y).filter(q => q[2] > 440), z = (a, b) => Math.max(...p.filter(q => Math.abs(q[0]) >= a && Math.abs(q[0]) <= b).map(q => q[2])); return z(12, 28) - z(0, 5); };
  expect(deep(A, 900), 'у 33 ложбина').toBeGreaterThan(5);
  for (const y of [880, 890, 900, 910]) expect(deep(B, y), 'лоб ровный, высота ' + y).toBeLessThan(2);
  const [brow, ear] = [q => Math.abs(q[0]) > 25 && Math.abs(q[0]) < 62 && q[1] > 846 && q[1] < 875 && q[2] > 545, q => Math.abs(q[0]) > 60 && q[1] > 820 && q[1] < 915 && q[2] > 440 && q[2] < 560];
  expect([fold(A, brow) > 40, fold(A, ear) > 90], 'у 33 складка над глазом и щель под ухом').toEqual([true, true]);
  expect(fold(B, brow), 'над глазом чисто').toBeLessThan(30);
  expect(fold(B, ear), 'под ухом щели нет').toBeLessThan(90);
  const lip = M => Math.max(...slice(M, M.V, 1, 725).filter(q => Math.abs(q[0]) < 5).map(q => q[2]));      // под носом, у низа губы: у 33 здесь яма
  expect(lip(B) - lip(A)).toBeGreaterThan(10);
});

test('вариант 35: стан самой Бони, голова, край хвоста и задние ноги — от 34', () => {
  const [A, B] = ['34', '35'].map(vid), at = (M, i) => M.V.slice(3 * i, 3 * i + 3), n = B.tail[0], line = (M, ax, c, fits, k, best) => best(...slice(M, M.V, ax, c).filter(fits).map(p => p[k]));
  expect([B.hv, B.tail, String(B.F), B.lokot, B.hvost, B.telo]).toEqual([A.hv, A.tail, String(A.F), A.lokot, A.hvost, A.telo]);
  expect(gone(vid('32').V, B.V.map((x, i) => x - B.ot[i]))[1], 'ot — сдвиг каждой точки от 32').toBeLessThan(.01);
  const moved = [...Array(B.V.length / 3).keys()].filter(i => String(at(A, i)) !== String(at(B, i))), hv = new Set(B.hv);
  expect(moved.length).toBeGreaterThan(300);
  expect(moved.filter(i => { const [, y, z] = at(A, i); return i >= n || hv.has(i) || z + 1.208 * y > 1377 && z > 300 || y < 330 && z < -235; }), 'голова, край хвоста, хвост и задние лапы на месте').toEqual([]);
  const low = (M, z) => line(M, 2, z, p => Math.abs(p[0]) < 25, 1, Math.min), front = (M, y) => line(M, 1, y, p => p[2] > 150, 2, Math.max);
  for (let z = 60; z >= -60; z -= 20) { const q = low(B, z) - low(A, z); expect(q > 17 && q < 35, `живот выше, z ${z}: ${q.toFixed(1)}`).toBe(true); }
  for (const z of [160, -120, -160, -200, -240]) { const q = back(B, B.V, z) - back(A, A.V, z); expect(q > 10 && q < 18, `холка и круп выше, z ${z}: ${q.toFixed(1)}`).toBe(true); }
  // спина без ямки: наклон от отрезка к отрезку меняется плавно
  const tilt = [...Array(8).keys()].map(k => 160 - 40 * k).map(z => Math.atan((back(B, B.V, z) - back(B, B.V, z - 40)) / 40) * 180 / Math.PI), turn = tilt.slice(1).map((x, k) => Math.abs(x - tilt[k]));
  expect(Math.max(...turn), `наклон спины: ${tilt.map(x => x.toFixed(0))}`).toBeLessThan(5);
  const over = M => { const g = Math.max(...[400, 440, 480, 520, 560].map(y => front(M, y))); return (2 * g - front(M, 300) - front(M, 240)) / 2; };
  expect(over(A), 'у 34 грудь нависает над ногой').toBeGreaterThan(165);
  expect(over(B) > 115 && over(B) < 140, `у 35 нога под грудью: ${over(B).toFixed(0)}`).toBe(true);
  for (const y of [440, 480, 520, 560]) expect(Math.abs(front(B, y) - front(A, y)), 'передний край груди на месте, высота ' + y).toBeLessThan(4);
  const elbow = [...Array(n).keys()].filter(i => { const [x, y, z] = at(A, i); return Math.abs(x) > 70 && Math.abs(x) < 90 && y > 355 && y < 367 && z > 155 && z < 190; });      // задняя точка локтя — номера те же
  expect(elbow.length).toBe(2);
  for (const i of elbow) expect(at(B, i)[2] - at(A, i)[2], 'локоть ушёл вперёд вместе с ногой, около 2 см').toBeCloseTo(20, -1);
});

test('ползунки на 33: двигают то же, что на 32, и на столько же', () => {
  const [A, B] = ['32', '33'].map(vid);
  for (const a of Morph.axes) for (const k of [a.min, a.max]) {
    const tail = a.part === 'tail', X = bent(A, {[a.id]: k}, {head: true, sabre: tail}), Y = bent(B, {[a.id]: k}, {head: true, sabre: tail});
    expect(Math.max(...X.map((x, i) => Math.abs(x - A.V[i] - (Y[i] - B.V[i])))), `${a.name} ${k}`).toBeLessThan(.05);
    expect(gone(B.V, Y)[1], `${a.name} ${k}`).toBeGreaterThan(3);
  }
});

test('ползунки: на старте форма как вылеплена, у всех видов и хвостов', () => {
  for (const v of VIDY) for (const t of ALLTAILS) { const Q = sewn(vid(v), t); expect(gone(Q.V, bent(Q, {}, {head: NUM.includes(v), sabre: t === 'sabre'})), `${v} ${t}`).toEqual([0, 0]); }
});

test('ползунки морды: на обоих краях меняют форму, и только морду', () => {
  const head = Morph.axes.filter(a => a.part === 'head');
  expect(head.map(a => a.name)).toEqual(['Морда уже', 'Горбинка убрать', 'Морда короче', 'Крутость морды', 'Губы раздельно']);
  for (const v of ['0', '1', '12', '27']) {
    const M = vid(v);
    expect(Morph.lip(M), v + ': край губы').toBe(v !== '0');
    for (const a of head) for (const k of [a.min, a.max]) {
      const W = bent(M, {[a.id]: k}), [n, d] = gone(M.V, W), what = `${v} ${a.name} ${k}`;
      if (v === '0' && a.name === 'Губы раздельно') { expect(n, what).toBe(0); continue; }      // рот у прежней головы другой
      expect(n > 3 && d > 1, `${what}: ${n} точек, ${d} мм`).toBe(true);
      expect(gone(M.V, W, i => M.V[3 * i + 2] <= 540)[0], what + ': за мордой').toBe(0);
      expect(gone(M.V, bent(M, {[a.id]: k}, {head: false}))[0], what + ': у прежних морд').toBe(0);
    }
  }
});

test('ползунки тела и ног: сколько на подписи, столько и на собаке', () => {
  const ears = i => i[1][1];
  for (const v of ['27', '12', 'prev']) {
    const M = vid(v), B = box3(M.V), tip = M.V.slice(3 * M.tail[0]);
    const len = box3(bent(M, {[axis('Туловище').id]: -30}));
    expect(Math.abs(len[2][0] - B[2][0] - 30), v + ': сзади короче на 30').toBeLessThan(.5);
    expect(Math.max(Math.abs(len[2][1] - B[2][1]), Math.abs(ears(len) - ears(B))), v + ': нос и уши на месте').toBeLessThan(.01);
    const W = bent(M, {[axis('Длина ног').id]: 30}), tall = box3(W);
    expect(Math.abs(B[1][0] - tall[1][0] - 30), v + ': лапы длиннее на 30').toBeLessThan(.5);
    expect(ears(tall)).toBeCloseTo(ears(B), 6);
    expect(gone(tip, W.slice(3 * M.tail[0]))[0], v + ': хвост на месте').toBe(0);
    // каждый что-то меняет и не трогает чужого: уши — только уши, передние лапы — только их
    for (const [name, mine] of [['Уши короче', i => M.V[3 * i + 1] > 900], ['Передние лапы тоньше', i => M.V[3 * i + 1] < 300 && M.V[3 * i + 2] > 0], ['Грудь меньше', i => M.V[3 * i + 2] > -61 && M.V[3 * i + 2] < 441], ['Шея тоньше', i => M.V[3 * i + 2] > 329 && M.V[3 * i + 2] < 561], ['Живот подтянуть', i => M.V[3 * i + 2] > -331 && M.V[3 * i + 2] < 121]])
      for (const k of [axis(name).min, axis(name).max]) { const X = bent(M, {[axis(name).id]: k}); expect(gone(M.V, X)[1], `${v} ${name} ${k}`).toBeGreaterThan(3); expect(gone(M.V, X, i => !mine(i))[0], `${v} ${name} ${k}: чужое`).toBe(0); }
  }
  expect(Morph.shift()).toEqual({y: -50, z: 0});
  Morph.val[axis('Туловище').id] = 80;
  expect(Morph.shift()).toEqual({y: -50, z: -80});           // приставной хвост едет за крупом
  Morph.reset('body');
  expect(Morph.shift()).toEqual({y: -50, z: 0});
});

test('ползунки и другие ноги: шаг не ломается, все лапы на одном полу', () => {
  for (const v of ['27', '28', '31', '32', '33', '33.2', '34', '35']) for (const l of legsOf(v)) {
    const M = vid(v), y = i => M.V[3 * i + 1] - (M.pol || 0), hind = i => y(i) < 227 && M.V[3 * i + 2] < -240 && i < M.tail[0], paw = i => y(i) < 27;
    const go = set => Bonya.legs(bent(M, set), NOGI[l], v), A = go({}), len = go({[axis('Туловище').id]: -30}), tall = go({[axis('Длина ног').id]: 30}), low = [[], []];
    for (let i = 0; i < A.length / 3; i++) {
      if (hind(i)) expect(Math.abs(len[3 * i + 2] - A[3 * i + 2] - 30), `${v} ${l}: задние лапы едут целиком`).toBeLessThan(.01);
      if (paw(i)) { const k = (M.V[3 * i] > 0) + 2 * (M.V[3 * i + 2] > 0); [A, tall].forEach((V, j) => low[j][k] = Math.min(low[j][k] ?? 9e9, V[3 * i + 1])); }
    }
    // у 27 и 28 задние лапы в стойке на 11 мм выше передних, поэтому «Длина ног» двигает их чуть слабее: у 27 на 0,9 мм, у 28 на 1
    expect(low[0].map((y, k) => Math.abs(y - low[1][k] - 30) < 1.1), `${v} ${l}: ${low}`).toEqual([true, true, true, true]);
  }
});

// ---------- четыре ползунка по пометкам на снимках: сколько на подписи, столько и на собаке — в том месте, где проведена черта
const FOUR = ['Прогиб спины', 'Высота лап', 'Передняя нога вверху шире', 'Бедро шире'];
const both = [0, 1].flatMap(j => FOUR.map(n => ({[(axis(n) || {}).id]: (axis(n) || {})[j ? 'max' : 'min']}))), corners = [...Array(16).keys()].map(b => Object.assign({}, ...FOUR.map((_, j) => both[j + (b >> j & 1 ? 4 : 0)])));      // каждый на своих краях и все вместе на краях
const slice = (M, V, ax, c) => {                             // где плоскость (ось ax = c) режет собаку без хвоста: точки [x, y, z]
  const out = [];
  for (let f = 0; f < M.F.length - 363; f += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
    const p = V.slice(3 * M.F[f + a], 3 * M.F[f + a] + 3), q = V.slice(3 * M.F[f + b], 3 * M.F[f + b] + 3), t = (c - p[ax]) / (q[ax] - p[ax]);
    if (t >= 0 && t <= 1) out.push(p.map((x, k) => x + (q[k] - x) * t));
  }
  return out;
};
const back = (M, V, z) => Math.max(...slice(M, V, 2, z).map(p => p[1]));      // верх спины
const fore = (M, V, s) => { const x = slice(M, V, 1, 316).filter(p => p[0] * s > 1 && p[2] > 150 && p[2] < 420).map(p => p[0] * s); return Math.max(...x) - Math.min(...x); };      // передняя нога спереди, 316 мм от пола
const thigh = (M, V, s) => { const z = y => slice(M, V, 1, y).filter(p => p[0] * s > 1 && p[2] > -600 && p[2] < -100).map(p => p[2]); return Math.max(...z(348)) - Math.min(...z(365)); };      // бедро сбоку: от заднего края до переднего
const paws = M => [0, 1, 2, 3].map(k => { const I = [], y = i => M.V[3 * i + 1]; for (let i = 0; i < M.tail[0]; i++) if (y(i) < 100 && (M.V[3 * i] > 0) + 2 * (M.V[3 * i + 2] > 0) === k) I.push(i); const low = Math.min(...I.map(y)), edge = I.filter(i => y(i) - low > 22 && y(i) - low < 45); return {I, low, edge: edge.reduce((a, b) => M.V[3 * b + 2] > M.V[3 * a + 2] ? b : a)}; });      // лапы: точки, низ и передний верхний край пальцев

test('ползунки по пометкам: сколько на подписи, столько и там, где проведена черта', () => {
  expect(FOUR.map(n => axis(n)).map(a => a && [a.part, a.unit, a.start, a.min < 0, a.max > 0])).toEqual([['body', 'см', 0, true, true], ...Array(3).fill(['legs', 'мм', 0, true, true])]);
  for (const v of ['35', '34', '33', '32', '31', '30', '27', '12', 'prev']) {
    const M = vid(v), [B, H, W, T] = FOUR.map(axis), near = (got, k, part, what) => expect(Math.abs(got - k), `${v} ${what}: ${got.toFixed(1)} вместо ${k}`).toBeLessThanOrEqual(Math.abs(k) * part + .1);
    for (const j of ['min', 'max']) {
      near(back(M, M.V, 100) - back(M, bent(M, {[B.id]: B[j]}), 100), B[j], .02, 'спина ниже');
      const P = paws(M), X = bent(M, {[H.id]: H[j]});
      for (const {I, low, edge} of P) {
        near(X[3 * edge + 1] - M.V[3 * edge + 1], H[j], .001, 'пальцы выше');
        expect(Math.min(...I.map(i => X[3 * i + 1])), v + ': низ лапы на месте').toBeCloseTo(low, 6);
      }
      for (const s of [1, -1]) {
        near(fore(M, bent(M, {[W.id]: W[j]}), s) - fore(M, M.V, s), W[j], .03, 'передняя нога шире');
        near(thigh(M, bent(M, {[T.id]: T[j]}), s) - thigh(M, M.V, s), T[j], ['31', '32'].includes(v) ? .03 : .1, 'бедро шире');
      }
    }
  }
  // «Прогиб спины» на 4 см — почти спина варианта 30
  for (const v of ['31', '32']) {
    const [A, C] = [v, '30'].map(vid), sag = bent(A, {[axis('Прогиб спины').id]: 40});
    for (let z = -340; z <= 400; z += 20) { const d = back(A, sag, z) - back(C, C.V, z); expect(d > -5 && d < 10, `${v}, спина на z ${z}: ${d.toFixed(1)} мм от варианта 30`).toBe(true); }
  }
});

test('ползунки по пометкам: хвост, его край и голова на месте, лапы на полу при любых ногах', () => {
  for (const v of VIDY) {
    const M = vid(v), hv = new Set(M.hv), still = i => i >= M.tail[0] || hv.has(i) || M.V[3 * i + 2] > 480;
    for (const set of [...both, corners[0], corners[15]]) {
      const X = bent(M, set), what = v + ' ' + JSON.stringify(set);
      expect(gone(M.V, X)[1], what).toBeGreaterThan(5);
      expect(gone(M.V, X, still)[0], what + ': хвост, край, голова').toBe(0);
      if (POSED.includes(v)) for (const l of legsOf(v)) {
        const Y = Bonya.legs([...X], NOGI[l], v);
        expect(Math.max(...paws(M).map(({I}) => Math.abs(Math.min(...I.map(i => Y[3 * i + 1])) - (M.pol || 0)))), `${what} ${l}: лапы на полу`).toBeLessThanOrEqual(.5);
      }
    }
  }
});

test('ползунки по пометкам и ошейник: на нуле он тот же, на краях и вместе замкнут', () => {
  const Q = sewn(vid('32'), 'live'), was = Collar.mesh(Q.V, Q.F), zero = Collar.mesh(bent(Q, Object.assign({}, ...FOUR.map(n => ({[axis(n).id]: 0})))), Q.F);
  expect(zero).toEqual(was);
  for (const l of ['', ...BLEGS.slice(1)]) for (const set of l ? [corners[0], corners[15]] : [...both, ...corners, {[axis('Локоть').id]: 0}, {[axis('Локоть').id]: 20}]) {
    const V = bent(Q, set), c = Collar.mesh(l ? Bonya.legs(V, NOGI[l], '32') : V, Q.F), what = `${l} ${JSON.stringify(set)}`;
    expect(!!c, what).toBe(true);
    expect(holes([...c.body, ...c.band]), what).toBe(0);
  }
});

// «Локоть»: число — на сколько сустав отведён назад от прямой ноги. Она у всех, кроме 31–35: их числа — в файле сетки
const home = (M, i) => [0, 1, 2].map(c => M.V[3 * i + c] - (M.ot ? M.ot[3 * i + c] : 0));      // где эта точка у 32: по этому месту её ищут и сами ползунки (morph.js)
const elbows = M => [1, -1].map(s => { const I = [...Array(M.tail[0]).keys()].filter(i => { const [x, y, z] = home(M, i); return x * s > 70 && x * s < 90 && y > 355 && y < 367 && z > 155 && z < 190; }); expect(I.length).toBe(1); return I[0]; });      // задняя точка локтя: слева и справа

test('ползунок «Локоть»: сколько на подписи, на столько сустав и отведён назад, остальное на месте', () => {
  const a = axis('Локоть');
  expect([a.part, a.unit, a.min, a.max]).toEqual(['legs', 'мм', 0, 20]);
  expect(VIDY.map(v => [v, vid(v).lokot]).filter(q => q[1] !== undefined)).toEqual([['31', 19], ['32', 5], ['33', 5], ['33.2', 5], ['34', 5], ['35', 5]]);
  const near = M => i => { if (i >= M.tail[0]) return false; const [x, y, z] = home(M, i); return Math.abs(x) > 51 && y > 295 && y < 408 && z > 125 && z < 222; };
  for (const v of VIDY) {
    const M = vid(v), own = M.lokot || 0, at = elbows(M), mine = near(M);
    expect(gone(M.V, bent(M, {[a.id]: own})), `${v}: на своём числе — как вылеплен`).toEqual([0, 0]);
    for (const x of [0, 8, 20]) {
      const X = bent(M, {[a.id]: x});
      for (const i of at) expect(M.V[3 * i + 2] - X[3 * i + 2], `${v} на ${x}`).toBeCloseTo(x - own, 0);
      expect(gone(M.V, X, i => !mine(i))[0], `${v} на ${x}: чужое`).toBe(0);
    }
  }
  const [P, Q, R, S, T] = ['30', '31', '32', '33', '34'].map(vid), z = (M, V) => elbows(M).map(i => V[3 * i + 2]);
  for (const M of [Q, R, S, T]) z(M, bent(M, {[a.id]: 0})).forEach((q, k) => expect(q, 'на нуле нога прямая, как у 30').toBeCloseTo(z(P, P.V)[k], 0));
});

test('ползунки хвоста «саблей»: меняют только хвост, у других хвостов не действуют', () => {
  for (const v of ['27', '26', '5']) for (const a of Morph.axes.filter(a => a.part === 'tail')) for (const k of [a.min, a.max]) {
    const M = vid(v), W = bent(M, {[a.id]: k}, {sabre: true}), tail = i => i >= M.tail[0], what = `${v} ${a.name} ${k}`;
    expect(gone(M.V, W, i => !tail(i))[0], what + ': тело').toBe(0);
    expect(gone(M.V, W, tail)[1], what).toBeGreaterThan(3);
    const Q = sewn(M, 'out');
    expect(gone(Q.V, bent(Q, {[a.id]: k}))[0], what + ': вытянутый').toBe(0);
  }
});

// точка внутри замкнутой сетки: луч от неё вбок пересекает сетку нечётное число раз. Сдвиг на доли миллиметра — чтобы не попасть точно в ребро
const within = ({V, F}, [px, py, pz]) => {
  let n = 0;
  const y = py + .0137, z = pz + .0071;
  for (let f = 0; f < F.length; f += 3) {
    const [a, b, c] = [3 * F[f], 3 * F[f + 1], 3 * F[f + 2]], by = V[b + 1] - V[a + 1], bz = V[b + 2] - V[a + 2], cy = V[c + 1] - V[a + 1], cz = V[c + 2] - V[a + 2], d = by * cz - cy * bz;
    const u = ((y - V[a + 1]) * cz - cy * (z - V[a + 2])) / d, w = (by * (z - V[a + 2]) - (y - V[a + 1]) * bz) / d;
    if (u >= 0 && w >= 0 && u + w <= 1 && V[a] + u * (V[b] - V[a]) + w * (V[c] - V[a]) > px) n++;
  }
  return n % 2 === 1;
};

test('хвост «ползунками», «Ширина у корня»: шире только у крупа, корень из него не выходит', () => {
  const make = q => { const T = Tail.mesh(TAIL, Tail.shape(TAIL, {...P0, ...q})), P = []; for (let i = 0; i < T.length; i += 3) P.push([T[i], T[i + 1] - 50, T[i + 2]]); return P; };
  const wide = (P, z0, z1) => Math.max(...P.filter(p => p[2] >= z0 && p[2] < z1).map(p => Math.abs(p[0]))), far = P => [...new Set(P.filter(p => p[2] < -680).map(String))].sort(), A = make({wr: 100});
  for (const [wr, lo, hi] of [[60, .55, .65], [150, 1.45, 1.55], [200, 1.85, 2.05]]) {
    const P = make({wr}), k = wide(P, -480, -395) / wide(A, -480, -395);
    expect(k > lo && k < hi, `${wr} %: у крупа шире в ${k.toFixed(2)}`).toBe(true);
    expect(far(P), wr + ' %: дальше середины').toEqual(far(A));
  }
  // первые точки хвоста — внутри крупа, при любой ширине и толщине
  for (const v of ['0', '26', '27', '28', '29', 'prev']) {
    const body = sewn(vid(v), 'live');
    for (const wr of [60, 100, 150, 200]) for (const q of [{}, {w: 50, r: 40}, {w: 130, r: 130}]) expect(make({...q, wr}).filter(p => p[2] > -395 && !within(body, p)), `${v} ${wr} ${JSON.stringify(q)}`).toEqual([]);
  }
});

test('хвост «ползунками» растёт из крупа: просвета у корня нет, как ни двигай ползунки', () => {
  const sets = [{}, ...Object.entries(Tail.LIMITS).flatMap(([k, [a, b]]) => [{[k]: a}, {[k]: b}]), ...TRIO()];
  for (const v of ['0', '12', '26', '27', '28', '29', 'prev']) for (const [telo, l] of [[0], [-80], [80], ...(['27', '28'].includes(v) ? [[0, 'step'], [0, 'show']] : [])]) {
    const Q = sewn(vid(v), 'live'), B = bent(Q, {[axis('Туловище').id]: telo}), body = {V: l ? Bonya.legs(B, NOGI[l], v) : B, F: Q.F};
    for (const q of sets) {
      const sh = Tail.shape(TAIL, {...P0, ...q}), T = Tail.mesh(TAIL, sh), tail = {V: [...T].map((x, i) => x + [0, -50, -telo][i % 3]), F: [...Array(T.length / 3).keys()]}, {cu} = Tail.curve(sh.ax, TAIL.sm), empty = [];
      // идём по оси от крупа до видимого хвоста: на ней, выше, ниже и по бокам от неё — либо тело, либо хвост
      for (let i = 0; i <= 36; i += 3) for (const [x, y] of [[0, 0], [0, .6], [0, -.6], [.6, 0], [-.6, 0]]) {
        const [z, h, hh, hw] = cu[i], p = [x * hw * (q.wr || 100) / 100, h + y * hh - 50, z - telo];
        if (!within(body, p) && !within(tail, p)) empty.push(p.map(Math.round).join(' '));
      }
      expect(empty, `${v} ${l || ''} туловище ${telo} ${JSON.stringify(q)}`).toEqual([]);
    }
  }
});

// хвост поперёк: [толщина, ширина] в месте u видимой части — 0 у крупа, 1 на конце. Режем треугольники плоскостью поперёк оси
const PUFF = ['p1', 'p2', 'p3'], PUFF_WAS = [-237222, 144748, 177168];
const across = (q, u) => {
  const sh = Tail.shape(TAIL, q), T = Tail.mesh(TAIL, sh), {cu} = Tail.curve(sh.ax, TAIL.sm), len = a => a.reduce((s, p, i) => i ? s + Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0, 0);
  const root = TAIL.s0 * len(TAIL.ax) / len(sh.ax), i = Math.round(199 * (root + u * (1 - root))), [a, b] = [cu[Math.max(0, i - 8)], cu[Math.min(199, i + 8)]], n = Math.hypot(b[0] - a[0], b[1] - a[1]), dz = (b[0] - a[0]) / n, dy = (b[1] - a[1]) / n;
  const side = p => (p[2] - cu[i][0]) * dz + (p[1] - cu[i][1]) * dy, up = p => (p[1] - cu[i][1]) * dz - (p[2] - cu[i][0]) * dy, H = [], W = [];
  for (let f = 0; f < T.length; f += 9) for (let k = 0; k < 3; k++) {
    const p = T.slice(f + 3 * k, f + 3 * k + 3), q = T.slice(f + 3 * ((k + 1) % 3), f + 3 * ((k + 1) % 3) + 3), s = side(p), t = side(q);
    if (s * t > 0 || s === t) continue;
    const c = [0, 1, 2].map(j => p[j] + (q[j] - p[j]) * s / (s - t));
    if (Math.hypot(c[2] - cu[i][0], c[1] - cu[i][1]) < 130) { H.push(up(c)); W.push(c[0]); }      // дальше — другой конец изогнутого хвоста
  }
  return [H, W].map(a => Math.max(...a) - Math.min(...a));
};
const TRIO = () => [0, 1, 2, 3, 4, 5, 6, 7].map(b => Object.fromEntries(PUFF.map((id, j) => [id, Tail.LIMITS[id][b >> j & 1]])));      // три «Пышности» на краях: восемь сочетаний

test('хвост «ползунками», «Пышность»: 100 % — хвост как был, начало у крупа и самый кончик не меняются никогда', () => {
  const sum = q => { let h = 0; for (const x of Tail.mesh(TAIL, Tail.shape(TAIL, q))) h = (h * 31 + Math.round(x * 100)) % 1000003; return h; };
  expect([sum({...P0}), sum({...P0, L: 93, top: -1}), sum({})]).toEqual(PUFF_WAS);      // снято до «Пышности»
  const end = q => { const sh = Tail.shape(TAIL, q), T = Tail.mesh(TAIL, sh), P = []; for (let i = 0; i < T.length; i += 3) if (Math.hypot(T[i + 1] - sh.tip[1], T[i + 2] - sh.tip[0]) < 14) P.push([...T.slice(i, i + 3)].join()); return [...new Set(P)].sort(); };
  expect(end(P0).length).toBeGreaterThan(2);
  for (const q of TRIO()) {
    expect(end({...P0, ...q}), JSON.stringify(q)).toEqual(end(P0));
    for (const u of [.04, .08, .12]) across({...P0, ...q}, u).forEach((x, c) => expect(x / across(P0, u)[c], `${JSON.stringify(q)}: у крупа, ${u}`).toBeLessThan(1.05));      // начало не вылезает из крупа
  }
});

test('хвост «ползунками», «Пышность»: каждый ползунок утолщает свою треть сразу в толщину и в ширину', () => {
  const MID = [.32, .55, .8];                                // середины зон
  PUFF.forEach((id, k) => {
    const [lo, hi, start] = Tail.LIMITS[id];
    expect(start, id).toBe(100);
    expect(lo, id).toBe(100);                                // только утолщает
    for (const x of [130, hi]) {
      const grow = MID.map(u => { const a = across(P0, u), b = across({...P0, [id]: x}, u); return b.map((v, i) => v / a[i] - 1); }), own = grow[k];
      for (const c of [0, 1]) {
        expect(Math.sign(x - 100) * own[c], `${id} ${x}: своя треть, ${c ? 'ширина' : 'толщина'}`).toBeGreaterThan(Math.abs(x - 100) / 100 * .35);      // на гранях, между точками цепочек, меньше, чем по формуле (0,5–0,8)
        grow.forEach((g, j) => { if (j !== k) expect(Math.abs(g[c]), `${id} ${x}: треть ${j + 1} меньше своей`).toBeLessThan(Math.abs(own[c]) * .6); });
      }
    }
  });
  const a = across(P0, .8), b = across({...P0, p3: 200, w: 59}, .8);      // умножается на прежние ползунки: «Ширина» вдвое меньше — и пышный низ вдвое уже
  expect(b[1] / across({...P0, p3: 200}, .8)[1]).toBeCloseTo(.5, 1);
  expect(b[0]).toBeGreaterThan(a[0] * 1.5);
});

test('хвост «ползунками», «Пышность»: при любых трёх числах нет ступенек и перетяжек', () => {
  const U = Array.from({length: 41}, (_, i) => .05 + i * .0225), flat = U.map(u => across(P0, u)), [A, B, C] = PUFF.map(id => [100, 120, 150, Tail.LIMITS[id][1]]);
  for (const x of A) for (const y of B) for (const z of C) {
    const S = U.map(u => across({...P0, p1: x, p2: y, p3: z}, u));
    for (const c of [0, 1]) {
      const what = `${x} ${y} ${z}, ${c ? 'ширина' : 'толщина'}`, G = S.map((s, i) => s[c] / flat[i][c]), step = Math.max(...G.slice(1).map((g, i) => Math.abs(g - G[i])));
      expect(step, what + ': ступенька').toBeLessThan(.25);
      // перетяжка — место, где хвост прибавил меньше, чем по обе стороны от него; тоньше прежнего он не бывает нигде
      expect(Math.min(...G.map((g, i) => g / Math.min(Math.max(...G.slice(0, i + 1)), Math.max(...G.slice(i))))), what + ': перетяжка').toBeGreaterThan(.9);
      expect(Math.min(...G), what + ': тоньше прежнего').toBeGreaterThan(.98);
    }
  }
});

// рёбра фигуры, собранной из треугольников: у замкнутой каждое — у двух граней
const holes = P => {
  const E = new Map(), at = i => P.slice(i, i + 3).map(x => x.toFixed(3)).join();
  for (let f = 0; f < P.length; f += 9) for (const [a, b] of [[0, 3], [3, 6], [6, 0]]) { const k = [at(f + a), at(f + b)].sort().join('|'); E.set(k, (E.get(k) || 0) + 1); }
  return [...E.values()].filter(n => n !== 2).length;
};
const soup = (V, F) => F.flatMap(i => V.slice(3 * i, 3 * i + 3));

test('хвост «ползунками» у 30–35 пришит к крупу: вместе с телом дыр нет, как ни двигай ползунки', () => {
  const sets = [{}, ...Object.entries(Tail.LIMITS).flatMap(([k, [a, b]]) => [{[k]: a}, {[k]: b}]), ...TRIO()];
  for (const v of SEWN) for (const l of ['', ...legsOf(v)]) {
    const P1 = v === '33.2' ? P332 : {...P0, L: 93, top: -1};
    const Q = sewn(vid(v), 'live'), V = l ? Bonya.legs(Q.V.slice(), NOGI[l], v) : Q.V, {F, sides, end, root} = Bonya.cut(Q), d = Morph.shift(vid(v)), up = i => [V[3 * i], V[3 * i + 1] - d.y, V[3 * i + 2] - d.z];
    for (const q of sets) {
      const T = Tail.mesh(TAIL, Tail.shape(TAIL, {...P1, ...q}), {sides: sides.map(a => a.map(up)), end: up(end), root});
      expect(holes([...soup(V, F), ...[...T].map((x, i) => x + [0, d.y, d.z][i % 3])]), `${v} ${l} ${JSON.stringify(q)}`).toBe(0);
    }
  }
});

test('хвост «ползунками» у 33.2: под корнем хвоста ничего не свисает', () => {
  const M = vid('33.2'), Q = sewn(M, 'live'), rim = new Set([...M.hv, Q.tail[0]]), y = i => Q.V[3 * i + 1];      // край хвоста и нижняя точка заплатки; был язычок от сабли до 304 мм
  expect(Math.min(...M.hv.map(i => M.V[3 * i + 1]))).toBeLessThan(310);
  expect(Math.min(...[...rim].map(y))).toBeGreaterThan(355);
});
test('хвост «ползунками» у 33.2: корень широкий, как у сабли', () => {
  const Q = sewn(vid('33.2'), 'live'), {sides, end, root} = Bonya.cut(Q), d = Morph.shift(vid('33.2')), up = i => [Q.V[3 * i], Q.V[3 * i + 1] - d.y, Q.V[3 * i + 2] - d.z];
  const T = [...Tail.mesh(TAIL, Tail.shape(TAIL, P332), {sides: sides.map(a => a.map(up)), end: up(end), root})], x = T.filter((_, i) => i % 3 === 0 && T[i + 2] + d.z < -460 && T[i + 2] + d.z > -480);
  expect(2 * Math.max(...x), 'ширина в 5 см от крупа; у сабли 99 мм, без широкого корня 58').toBeGreaterThan(90);
});
test('хвост у 33.2 на старте: висит между ног до пола, низ пышный, ни в одну ногу не входит', () => {
  const M = vid('33.2'), d = Morph.shift(M), sh = Tail.shape(TAIL, P332), T = [...Tail.mesh(TAIL, sh)].map((x, i) => x + [0, d.y, d.z][i % 3]), tail = {V: T, F: [...Array(T.length / 3).keys()]}, P = []; for (let i = 0; i < T.length; i += 3) P.push(T.slice(i, i + 3));
  const low = Math.min(...P.map(p => p[1])), wide = P.filter(p => p[1] > 60 && p[1] < 200).map(p => p[2]);
  expect(low > 0 && low < 30, `кончик в ${low.toFixed(0)} мм от пола`).toBe(true);
  expect(Math.max(...wide) - Math.min(...wide), 'низ сбоку').toBeGreaterThan(110);
  const [a, b] = [.8, .25].map(u => across(P332, u)); expect(a[0], 'низ толще начала').toBeGreaterThan(b[0] * 1.3);
  for (const l of ['', ...legsOf('33.2')]) for (const more of [{}, ...TRIO()]) {
    const Q = sewn(M, 'live'), V = l ? Bonya.legs(Q.V.slice(), NOGI[l], '33.2') : Q.V, body = {V, F: Q.F}, my = JSON.stringify(more) === '{}' ? tail : (t => ({V: t, F: tail.F}))([...Tail.mesh(TAIL, Tail.shape(TAIL, {...P332, ...more}))].map((x, i) => x + [0, d.y, d.z][i % 3]));
    const inBody = [], inTail = [];
    for (let i = 0; i < my.V.length; i += 3) { const p = my.V.slice(i, i + 3); if (p[1] < 330 && within(body, p)) inBody.push(p); }
    for (let i = 0; i < M.tail[0]; i++) if (V[3 * i + 1] < 330 && V[3 * i + 2] < -235 && within(my, V.slice(3 * i, 3 * i + 3))) inTail.push(i);
    expect([inBody, inTail], `${l} ${JSON.stringify(more)}`).toEqual([[], []]);
  }
});

test('ошейник — часть фигуры: шея под лентой вырезана, вместе с лентой дыр нет', () => {
  for (const l of ['', ...BLEGS.slice(1)]) for (const t of ALLTAILS) {
    const Q = built(`bonya-${l || 'asis'}-${t}-32`, false), c = Collar.mesh(Q.V, Q.F), what = `${l} ${t}`;
    expect(!!c, what).toBe(true);
    expect(holes([...c.body, ...c.band]), what).toBe(0);
    const [x, y, z] = box3(c.band);
    expect(Math.abs(x[0] + x[1]), what + ': лента посередине').toBeLessThan(2);
    expect(x[1] < 120 && y[0] > 500 && y[1] < 800 && z[0] > 200 && z[1] < 520, `${what}: лента на шее ${[x, y, z]}`).toBe(true);
  }
});

// ---------- ползунки «Бони» на странице
const part = (page, title) => page.locator('#pick section').filter({has: page.getByRole('heading', {name: title, exact: true})});
const knobs = (page, title) => part(page, title).locator('.knob:visible').evaluateAll(l => l.map(x => [x.querySelector('span').textContent, x.querySelector('input').value]));
const row = (page, name) => page.locator('.knob:visible').filter({has: page.getByText(name, {exact: true})});
const knob = (page, name) => row(page, name).locator('input'), says = (page, name) => row(page, name).locator('output');
const bbox = (page, tail = false) => page.evaluate(t => { const g = (t ? dog.tail : dog).children[0].geometry; g.computeBoundingBox(); return g.boundingBox; }, tail);
const LEGS_K = [['Длина ног', '0'], ['Высота лап', '0'], ['Передние лапы тоньше', '0'], ['Передняя нога вверху шире', '0'], ['Локоть', '0'], ['Бедро шире', '0']];
const SABRE_K = [['Длина', '90'], ['Толщина', '80'], ['Ширина', '90'], ['Загиб кончика', '-5'], ['Шире у корня', '150'], ['Корень выше', '20']];
const LIVE_K = [['Длина', '97'], ['Отвес сверху', '-8'], ['Назад внизу', '19'], ['Загиб кончика', '0'], ['Толщина у корня', '87'], ['Ширина у корня', '119'], ['Толщина на кончике', '52'], ['Ширина', '118'], ['Пышность начала', '100'], ['Пышность середины', '100'], ['Пышность низа', '100']];
const SEWN_K = [['Длина', '93'], ['Отвес сверху', '-1'], ...LIVE_K.slice(2)];      // у 30–35, кроме 33.2, пришитый хвост начинает чуть короче и отвеснее
const K332 = [['Длина', '84'], ['Отвес сверху', '2'], ['Назад внизу', '-38'], ['Загиб кончика', '0'], ['Толщина у корня', '60'], ['Ширина у корня', '105'], ['Толщина на кончике', '85'], ['Ширина', '88'], ['Пышность начала', '100'], ['Пышность середины', '115'], ['Пышность низа', '170']];      // у 33.2 висит вниз, низ пышный
const P0 = Object.fromEntries(LIVE_K.map(([, x], k) => [['L', 'top', 'bot', 'up', 'r', 'wr', 't', 'w', ...PUFF][k], +x]));      // они же — как их зовёт tail.js
const P332 = Object.fromEntries(K332.map(([, x], k) => [Object.keys(P0)[k], +x]));
const BODY_K = [['Туловище', '0'], ['Прогиб спины', '0'], ['Уши короче', '0'], ['Грудь меньше', '0'], ['Шея тоньше', '0'], ['Живот подтянуть', '0']];
const HEAD_K = [['Морда уже', '0'], ['Горбинка убрать', '0'], ['Морда короче', '0'], ['Крутость морды', '0'], ['Губы раздельно', '0']];

test('ползунки по темам: каждый под кнопками своего раздела', async ({page}) => {
  const errs = await open(page, '#' + B27), have = async () => Object.fromEntries(await Promise.all(['Модель', 'Варианты Бони', 'Ноги', 'Хвост', 'Тело и уши', 'Морда'].map(async t => [t, await knobs(page, t)])));
  const all = {'Модель': [], 'Варианты Бони': [], 'Ноги': LEGS_K, 'Хвост': SABRE_K, 'Тело и уши': BODY_K, 'Морда': HEAD_K};
  expect(await have()).toEqual(all);
  for (const t of ['Ноги', 'Хвост', 'Морда']) {              // сначала кнопки, под ними ползунки, под ползунками — «Сбросить ползунки»
    const [b, k, r] = await Promise.all([part(page, t).locator('.btns').boundingBox(), part(page, t).locator('.knob:visible').first().boundingBox(), part(page, t).getByRole('button', {name: 'Сбросить ползунки'}).boundingBox()]);
    expect(b.y + b.height <= k.y && k.y + k.height < r.y, t).toBe(true);
  }
  await noScroll(page);
  await opt(page, 'legs', 'step');
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-step-live-27');
  expect(await have()).toEqual({...all, 'Хвост': LIVE_K});
  for (const t of ['down', 'out', 'bonya']) {
    await opt(page, 'tail', t);
    await shown(page, `bonya-step-${t}-27`);
    expect(await have(), t).toEqual({...all, 'Хвост': []});
    await expect(part(page, 'Хвост').getByRole('button', {name: 'Сбросить ползунки'}), t).toBeHidden();
  }
  await opt(page, 'muzzle', 'prev');                       // ползунки морды — только у «Морды Бони»
  await shown(page, 'bonya-step-bonya-prev');
  expect(await have()).toEqual({...all, 'Хвост': [], 'Морда': []});
  await model(page, 'was');
  await shown(page, 'was-step-bonya-orig');
  await expect(page.locator('#pick .knob:visible')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('ползунки двигают собаку, подписи со знаком', async ({page}) => {
  const errs = await open(page, '#' + B27), a = await bbox(page);
  await expect(says(page, 'Туловище')).toHaveText('0');
  await knob(page, 'Туловище').fill('-30');
  await expect(says(page, 'Туловище')).toHaveText('−3 см');
  expect(Math.abs((await bbox(page)).min.z - a.min.z - 30)).toBeLessThan(.5);
  expect((await bbox(page)).max.z).toBeCloseTo(a.max.z, 2);
  await knob(page, 'Длина ног').fill('15');
  await expect(says(page, 'Длина ног')).toHaveText('+1,5 см');
  expect(Math.abs(a.min.y - (await bbox(page)).min.y - 15)).toBeLessThan(.5);
  await knob(page, 'Морда уже').fill('10');
  await expect(says(page, 'Морда уже')).toHaveText('+10 %');
  for (const [name, x, say] of [['Прогиб спины', '40', '+4 см'], ['Прогиб спины', '-15', '−1,5 см'], ['Высота лап', '-7', '−7 мм'], ['Передняя нога вверху шире', '12', '+12 мм'], ['Бедро шире', '-20', '−20 мм'], ['Прогиб спины', '0', '0'], ['Высота лап', '0', '0'], ['Передняя нога вверху шире', '0', '0'], ['Бедро шире', '0', '0']]) {      // у каждого своя единица
    await knob(page, name).fill(x);
    await expect(says(page, name), name).toHaveText(say);
  }
  await knob(page, 'Загиб кончика').fill('-60');
  await expect(says(page, 'Загиб кончика')).toHaveText('−60°');
  await knob(page, 'Загиб кончика').fill('-5');
  await knob(page, 'Длина').fill('140');
  await expect(says(page, 'Длина')).toHaveText('140 %');
  expect(a.min.z + 30 - (await bbox(page)).min.z).toBeGreaterThan(40);
  await noScroll(page);
  // хвост «ползунками» едет вместе с крупом, у каждого хвоста ползунки свои
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-asis-live-27');
  await knob(page, 'Туловище').fill('80');
  expect(await page.evaluate(() => dog.tail.position.toArray())).toEqual([0, -50, -80]);
  const end = (await bbox(page, true)).min.z;
  await knob(page, 'Длина').fill('160');
  expect(end - (await bbox(page, true)).min.z).toBeGreaterThan(30);
  expect(errs).toEqual([]);
});

test('ползунки держатся: номера, прежние морды, «Было» и обратно', async ({page}) => {
  const errs = await open(page, '#' + B27);
  await knob(page, 'Туловище').fill('-30');
  await knob(page, 'Морда уже').fill('10');
  const keep = async (id, set) => { await shown(page, id); const Q = built(id.replace(/-(step2?|show2?|stand)-/, '-asis-')), l = id.split('-')[1], V = bent(Q, set, {head: NUM.includes(id.split('-')[3]), sabre: true}); expect(await off(page, {...Q, V: NOGI[l] ? Bonya.legs(V, NOGI[l], id.split('-')[3]) : V}), id).toBeLessThan(.01); };
  const set = {[axis('Туловище').id]: -30, [axis('Морда уже').id]: 10};
  await keep(B27, set);
  await opt(page, 'muzzle', '12');
  await keep('bonya-asis-sabre-12', set);
  await opt(page, 'legs', 'step');
  await keep('bonya-step-sabre-35', set);
  await opt(page, 'muzzle', 'lips');
  await keep('bonya-step-sabre-lips', set);                 // морда прежняя: её ползунки спрятаны и не действуют
  await model(page, 'was');
  await shown(page, 'was-step-sabre-orig');
  expect(await off(page, json('models/was-step-sabre-orig.json'))).toBeLessThan(.01);      // у «Было» — как в файле
  await model(page, 'bonya');
  await keep('bonya-step-sabre-lips', set);
  await page.click('#boni');
  await keep('bonya-step-sabre-35', set);
  await expect(knob(page, 'Туловище')).toHaveValue('-30');
  await expect(knob(page, 'Морда уже')).toHaveValue('10');
  expect(errs).toEqual([]);
});

test('ползунки: «Сбросить ползунки» возвращает только свой раздел', async ({page}) => {
  const errs = await open(page, '#' + B27), back = t => part(page, t).getByRole('button', {name: 'Сбросить ползунки'}).locator('visible=true');
  for (const t of ['Ноги', 'Хвост', 'Тело и уши', 'Морда']) await expect(back(t), t).toBeDisabled();
  await knob(page, 'Длина ног').fill('-20');
  await knob(page, 'Толщина').fill('100');
  await knob(page, 'Туловище').fill('20');
  await knob(page, 'Морда короче').fill('8');
  for (const t of ['Ноги', 'Хвост', 'Тело и уши', 'Морда']) await expect(back(t), t).toBeEnabled();
  await knob(page, 'Прогиб спины').fill('40');
  for (const [name, x] of [['Высота лап', '5'], ['Передняя нога вверху шире', '10'], ['Бедро шире', '-15']]) await knob(page, name).fill(x);
  await back('Тело и уши').click();
  expect(await knobs(page, 'Тело и уши')).toEqual(BODY_K);
  expect(await knobs(page, 'Ноги')).toEqual([['Длина ног', '-20'], ['Высота лап', '5'], ['Передние лапы тоньше', '0'], ['Передняя нога вверху шире', '10'], ['Локоть', '0'], ['Бедро шире', '-15']]);
  await expect(says(page, 'Туловище')).toHaveText('0');
  await expect(back('Тело и уши')).toBeDisabled();
  await expect(knob(page, 'Длина ног')).toHaveValue('-20');
  await back('Хвост').click();
  expect(await knobs(page, 'Хвост')).toEqual(SABRE_K);
  // у хвоста «ползунками» сброс свой
  await knob(page, 'Толщина').fill('100');
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-asis-live-27');
  await expect(back('Хвост')).toBeDisabled();
  await knob(page, 'Ширина').fill('60');
  await back('Хвост').click();
  expect(await knobs(page, 'Хвост')).toEqual(LIVE_K);
  const was = await bbox(page, true);
  for (const n of ['Пышность начала', 'Пышность середины', 'Пышность низа']) await knob(page, n).fill('150');
  await expect(says(page, 'Пышность низа')).toHaveText('150 %');
  expect((await bbox(page, true)).max.x).toBeGreaterThan(was.max.x * 1.2);
  await back('Хвост').click();
  expect(await knobs(page, 'Хвост')).toEqual(LIVE_K);
  expect(await bbox(page, true)).toEqual(was);
  await opt(page, 'tail', 'sabre');
  await shown(page, B27);
  await expect(knob(page, 'Толщина')).toHaveValue('100');
  for (const t of ['Ноги', 'Хвост', 'Морда']) await back(t).click();
  expect(await off(page, vid('27'))).toBeLessThan(.01);     // всё сброшено — форма снова ровно вылепленная
  expect(errs).toEqual([]);
});

test('хвост: у 33.2 свой старт, «Сбросить ползунки» возвращает его; у остальных номеров старт прежний', async ({page}) => {
  const errs = await open(page, '#' + B332, B332), back = part(page, 'Хвост').getByRole('button', {name: 'Сбросить ползунки'}).locator('visible=true'), have = () => knobs(page, 'Хвост'), was = await bbox(page, true);
  expect(await have()).toEqual(K332);
  await expect(back).toBeDisabled();
  for (const [n, x] of [['Назад внизу', '10'], ['Пышность низа', '100'], ['Длина', '120']]) await knob(page, n).fill(x);
  expect(await bbox(page, true)).not.toEqual(was);
  await back.click();
  expect(await have()).toEqual(K332);
  expect(await bbox(page, true)).toEqual(was);
  for (const [v, K] of [['33', SEWN_K], ['35', SEWN_K], ['32', SEWN_K], ['30', SEWN_K], ['27', LIVE_K], ['12', LIVE_K], ['prev', LIVE_K], ['33.2', K332]]) {
    await opt(page, 'muzzle', v);
    await opt(page, 'legs', 'asis');
    await shown(page, 'bonya-asis-live-' + v);
    expect(await have(), v).toEqual(K);
    await expect(back, v).toBeDisabled();
  }
  for (const l of [...legsOf('33.2'), 'asis']) { await opt(page, 'legs', l); await shown(page, `bonya-${l}-live-33.2`); expect(await have(), l).toEqual(K332); }
  await knob(page, 'Пышность низа').fill('130');             // сдвинул сам — при смене номера держится
  await opt(page, 'muzzle', '32');
  await shown(page, ON32);
  expect(await have()).toEqual(SEWN_K.map(([n, x]) => [n, n === 'Пышность низа' ? '130' : x]));
  await opt(page, 'muzzle', '33.2'); await opt(page, 'legs', 'asis');                            // и 100 % держится, хотя у 32 это старт
  await shown(page, 'bonya-asis-live-33.2');
  for (const n of ['Пышность середины', 'Пышность низа']) await knob(page, n).fill('100');
  for (const v of ['32', '33.2']) { await opt(page, 'muzzle', v); await opt(page, 'legs', 'asis'); await shown(page, 'bonya-asis-live-' + v); }
  expect(await have()).toEqual(K332.map(([n, x]) => [n, /середины|низа/.test(n) ? '100' : x]));
  await back.click();
  expect(await have()).toEqual(K332);
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('ползунки по пометкам: сбросили — и 35, и в ошейнике снова как была; у «Было» и «Оригинала» не действуют', async ({page}) => {
  const errs = watch(page), all = () => page.evaluate(() => { const P = []; dog.traverse(o => { if (o.isMesh) P.push(...o.geometry.attributes.position.array); }); return P; }), move = async () => { for (const [n, x] of [['Прогиб спины', '30'], ['Высота лап', '-8'], ['Передняя нога вверху шире', '14'], ['Бедро шире', '25']]) await knob(page, n).fill(x); };
  for (const q of ['', '?collar', '?collar=gips']) {
    await page.goto('about:blank');
    await page.goto(URL_ + q);
    await shown(page, q ? ON32 : START);
    const was = await all();
    await move();
    expect((await all()).some((x, i) => Math.abs(x - was[i]) > 5), q + ': ползунки действуют').toBe(true);
    for (const t of ['Ноги', 'Тело и уши']) await part(page, t).getByRole('button', {name: 'Сбросить ползунки'}).click();
    expect(await all(), q).toEqual(was);
  }
  await move();
  for (const m of ['was', 'original']) {
    await model(page, m);
    await shown(page, m + '-asis-down-orig');
    expect(await off(page, json(`models/${m}-asis-down-orig.json`)), m).toBeLessThan(.01);
  }
  await model(page, 'bonya');
  await shown(page, ON32);
  await expect(knob(page, 'Прогиб спины')).toHaveValue('30');      // вернулись — ползунки там же
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('ползунок «Локоть»: у каждого номера начинает со своего, сдвинутый держится, «Сбросить ползунки» возвращает вылепленный', async ({page}) => {
  const errs = await open(page, '', START), back = part(page, 'Ноги').getByRole('button', {name: 'Сбросить ползунки'});
  const is = async (x, moved) => { await expect(knob(page, 'Локоть')).toHaveValue(String(x)); await expect(says(page, 'Локоть')).toHaveText(x + ' мм'); await expect(back).toBeEnabled({enabled: moved}); }, own = x => is(x, false), hand = x => is(x, true);
  await own(5);
  for (const [n, x] of [['31', 19], ['12', 0], ['32', 5], ['33', 5], ['33.2', 5], ['34', 5], ['35', 5]]) {
    await opt(page, 'muzzle', n);
    await opt(page, 'legs', 'asis');
    await shown(page, 'bonya-asis-live-' + n);
    await own(x);
    expect(await off(page, built('bonya-asis-live-' + n)), n).toBeLessThan(.01);
  }
  const at = (n, x) => ({...built('bonya-asis-live-' + n), V: bent(sewn(vid(n), 'live'), {[axis('Локоть').id]: x})});
  for (const x of [0, 20, 12]) { await knob(page, 'Локоть').fill(String(x)); await hand(x); expect(await off(page, at('35', x)), x + ' мм').toBeLessThan(.01); }
  for (const n of ['31', '12']) {                            // сдвинули сами — у другого номера столько же
    await opt(page, 'muzzle', n);
    await shown(page, 'bonya-asis-live-' + n);
    await hand(12);
    expect(await off(page, at(n, 12)), n).toBeLessThan(.01);
  }
  await opt(page, 'muzzle', '35');
  await shown(page, START);
  await back.click();
  await own(5);
  expect(await off(page, built(START))).toBeLessThan(.01);
  await knob(page, 'Локоть').fill('9');                      // вернули рукой на своё место — сбрасывать нечего
  await knob(page, 'Локоть').fill('5');
  await own(5);
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('ползунки: «Губы раздельно» не работает только у номера 0', async ({page}) => {
  const errs = await open(page, '#' + B27), lips = knob(page, 'Губы раздельно');
  await expect(lips).toBeEnabled();
  await lips.fill('8');
  await opt(page, 'muzzle', '0');
  await shown(page, 'bonya-asis-sabre-0');
  await expect(lips).toBeDisabled();
  expect(await off(page, vid('0'))).toBeLessThan(.01);
  await opt(page, 'muzzle', '1');
  await shown(page, 'bonya-asis-sabre-1');
  await expect(lips).toBeEnabled();
  await expect(lips).toHaveValue('8');
  expect(errs).toEqual([]);
});

test('ползунки: tail.json не загрузился — страница работает, у хвоста «ползунками» нет только самого хвоста', async ({page}) => {
  await page.route('**/tail.json', r => r.fulfill({status: 503, body: ''}));
  await open(page, '', START);
  await expect(page.locator('#err')).toBeHidden();
  expect(await page.evaluate(() => !!dog.tail)).toBe(false);
  expect(await off(page, built(START, false))).toBeLessThan(.01);      // пришивать нечего — крупу вырез не нужен
  await knob(page, 'Ширина').fill('60');
  await expect(page.locator('#err')).toBeHidden();
});
