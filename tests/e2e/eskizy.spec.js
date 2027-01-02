// Страница эскизов eskizy-t8w2k/ (#249), с #281 вместе с головой Бони. Только её и гоняем, когда правим эскизы: другие фигуры она не трогает.
//   npx playwright test tests/e2e/eskizy.spec.js (~2 мин)
const {test, expect} = require('@playwright/test');
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../../eskizy-t8w2k'), URL_ = '/eskizy-t8w2k/';
const json = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const LIST = json('list.json');
const mix = (...parts) => parts.reduce((a, p) => a.flatMap(x => p.map(y => x ? x + '-' + y : y)), ['']);
const SHOW2 = 'show2', LEGS = ['asis', 'step2', 'step', 'show', SHOW2, 'stand'], BLEGS = LEGS.filter(l => l !== 'step2'), TAILS = ['down', 'out', 'sabre', 'bonya'];      // BLEGS — ноги «Бони»: шаг один, второй («шаг, как на фото», step2) — только у «Было» и «Оригинала». SHOW2 — «Выставка 2», она есть у всех
const START = 'bonya-asis-live-37', B332 = 'bonya-show2-live-33.2', ON32 = 'bonya-asis-live-32', WAS0 = 'was-asis-down-orig', B27 = 'bonya-asis-sabre-27';      // START — начальная страница, ON32 — вариант 32, WAS0 — исходная «Было» (#was), B27 — 27 с саблей: с неё начинает большинство проверок «Бони»
const NUM = [...[...Array(34).keys()].map(String), '33.2', '34', '35', '36', '37'], VIDY = ['prev', 'lips', ...NUM], LEPKA = VIDY.filter(v => v !== '37');      // LEPKA — у кого ползунки стоят на вылепленном; 37 — сетка 36 без язычка под хвостом, «Круп» и «Длина ног» сдвинуты с порога: про него свои тесты
const legsOf = () => BLEGS.slice(1);      // какие ноги, кроме «как была», есть у вида: все четыре у каждого
const WAS = mix(['was'], LEGS, TAILS, ['orig']), ORIGINAL = mix(['original'], LEGS, TAILS, ['orig']);
const BONYA = mix(['bonya'], BLEGS, ['live', ...TAILS], VIDY);
const WLIVE = mix(['was', 'original'], LEGS, ['live'], ['orig']);      // хвост «ползунками» у «Было» и «Оригинала»: своего файла нет, страница берёт тот, что с саблей
const IDS = [...WAS, ...ORIGINAL, ...WLIVE, ...BONYA];

test('данные: в списке все сочетания, в папке — только их сетки', () => {
  expect([WAS.length, ORIGINAL.length, WLIVE.length, BONYA.length, new Set(IDS).size]).toEqual([24, 24, 12, 1025, 1085]);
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
  expect(title('#' + START)).toBe('Боня · ноги: как была · хвост ползунками · вариант 37');
  expect(title('#bonya-show2-live-33.2')).toBe('Боня · ноги: Выставка 2 · хвост ползунками · вариант 33.2');
  expect(title('#bonya-show-out-33')).toBe('Боня · ноги: выставочная · хвост вытянут · вариант 33');      // прежняя «выставочная» осталась
  expect(title('#bonya-step-down-prev')).toBe('Боня · ноги: шаг · хвост опущен · морда как была');
  expect(title('#bonya-asis-live-lips')).toBe('Боня · ноги: как была · хвост ползунками · морда опущенная');
  expect(title('#was-step2-bonya-orig')).toBe('Было · ноги: шаг, как на фото · хвост Бони · морда как была');
  for (const id of IDS) expect(openId('#' + id)).toBe(id);
  expect(openId('#was')).toBe(WAS0);                        // старая ссылка — на исходную «Было»
  for (const t of ALLTAILS) for (const v of VIDY) expect(openId(`#bonya-step2-${t}-${v}`)).toBe(`bonya-step-${t}-${v}`);      // второго шага у «Бони» больше нет — ссылка открывает оставшийся
  for (const old of ['', '#e', '#bonya', '#was-step2', '#ears-asis-sabre-brow', '#bonya-asis-down-orig', '#was-asis-down-deep', '#step2-out-orig', '#bonya-asis-sabre-38', '#bonya-step-sabre-38', '#%E0%A4%A']) expect(openId(old), old).toBe(START);
});

test('выбор: нажатое остаётся, остальное — сколько можно, и потом возвращается', () => {
  // меняем одно — остальное на месте, исходное состояние не портится
  const from = at('#bonya-asis-down-12');
  expect(Pick.id(LIST, Pick.choose(LIST, from, 'tail', 'out').st)).toBe('bonya-asis-out-12');
  expect(Pick.id(LIST, from)).toBe('bonya-asis-down-12');
  expect(go('#was-show-out-orig', 'model', 'original')).toEqual(['original-show-out-orig', '']);
  // морда у моделей своя: у «Бони» сначала 37, а не прежняя, и об этом молчим
  expect(go('#was', 'model', 'bonya')).toEqual(['bonya-asis-down-37', '']);
  expect(go('#bonya-asis-sabre-12', 'model', 'was')).toEqual(['was-asis-sabre-orig', '']);
  expect(via('#bonya-asis-sabre-12', [['model', 'was'], ['model', 'bonya']])).toEqual(['bonya-asis-sabre-12', '']);
  expect(via('#bonya-asis-sabre-12', [['model', 'was'], ['model', 'original'], ['model', 'bonya']])).toEqual(['bonya-asis-sabre-12', '']);
  expect(go('#was-step-out-orig', 'model', 'bonya')).toEqual(['bonya-step-out-37', '']);
  expect(via('#was-step-out-orig', [['model', 'bonya'], ['model', 'was']])).toEqual(['was-step-out-orig', '']);
  // «шаг, как на фото» — только у «Было» и «Оригинала»: у «Бони» вместо него «шаг», об этом молчим; вернулись — он снова нажат
  expect(go('#was-step2-out-orig', 'model', 'bonya')).toEqual(['bonya-step-out-37', '']);
  expect(via('#was-step2-out-orig', [['model', 'bonya'], ['model', 'was']])).toEqual(['was-step2-out-orig', '']);
  expect(via('#was-step2-out-orig', [['model', 'bonya'], ['tail', 'down'], ['muzzle', '27'], ['model', 'original']])).toEqual(['original-step2-down-orig', '']);
  expect(via('#was-step2-out-orig', [['model', 'bonya'], ['legs', 'show'], ['model', 'was']])).toEqual(['was-show-out-orig', '']);      // сам выбрал другие ноги — они и остаются
  expect(via('#was-step2-out-orig', [['model', 'bonya'], ['muzzle', '12']])).toEqual(['bonya-step-out-12', '']);
  expect(via('#was-step2-out-orig', [['model', 'bonya'], ['muzzle', '12'], ['model', 'was']])).toEqual(['was-step2-out-orig', '']);
  // хвост «ползунками» — у всех моделей
  for (const m of ['was', 'original']) for (const l of BLEGS) expect(go(`#bonya-${l}-live-27`, 'model', m)).toEqual([`${m}-${l}-live-orig`, '']);
  expect(go('#was', 'tail', 'live')).toEqual(['was-asis-live-orig', '']);
  expect(via('#bonya-asis-live-27', [['model', 'was'], ['model', 'bonya']])).toEqual(['bonya-asis-live-27', '']);
  expect(via('#bonya-asis-live-27', [['model', 'was'], ['tail', 'out'], ['model', 'bonya']])).toEqual(['bonya-asis-out-27', '']);      // сам выбрал хвост — он и остаётся
  // любые ноги — у любого номера
  expect(go('#bonya-asis-sabre-12', 'legs', 'step')).toEqual(['bonya-step-sabre-12', '']);
  expect(go('#bonya-step-sabre-27', 'muzzle', '12')).toEqual(['bonya-step-sabre-12', '']);
  expect(go('#bonya-show-sabre-27', 'muzzle', 'prev')).toEqual(['bonya-show-sabre-prev', '']);
  expect(via('#bonya-asis-live-32', [['legs', 'step'], ['tail', 'out']])).toEqual(['bonya-step-out-32', '']);
  expect(go('#bonya-step-live-32', 'muzzle', '27')).toEqual(['bonya-step-live-27', '']);
  expect(go('#bonya-show-live-lips', 'legs', 'stand')).toEqual(['bonya-stand-live-lips', '']);
  expect(via('#bonya-asis-sabre-12', [['model', 'was'], ['legs', 'step'], ['model', 'bonya']])).toEqual(['bonya-step-sabre-12', '']);
  for (const v of VIDY) for (const l of BLEGS.slice(1)) expect(go(`#bonya-asis-down-${v}`, 'legs', l), v).toEqual([`bonya-${l}-down-${v}`, '']);
});

test('выбор: «Выставка 2» есть у всех моделей и номеров, 33.2 открывается сразу с ней', () => {
  for (const v of VIDY) expect(go(`#bonya-asis-sabre-${v}`, 'legs', SHOW2), v).toEqual([`bonya-show2-sabre-${v}`, '']);
  for (const m of ['was', 'original']) expect(go(`#${m}-asis-out-orig`, 'legs', SHOW2), m).toEqual([m + '-show2-out-orig', '']);
  // нажали 33.2 — «Выставка 2» с ним, хвост остаётся выбранным
  for (const v of ['12', '32', '33', '35', '36', '37', 'prev']) for (const t of ALLTAILS) expect(go(`#bonya-asis-${t}-${v}`, 'muzzle', '33.2'), v).toEqual([`bonya-show2-${t}-33.2`, '']);
  for (const l of BLEGS) expect(go(`#bonya-${l}-out-33.2`, 'legs', 'show')).toEqual(['bonya-show-out-33.2', '']);      // а дальше ноги — какие нажмут
  // с неё — на другой номер и к другой модели: ноги те же
  for (const v of ['12', '32', '33', '35', '36', '37', 'prev']) expect(go('#' + B332, 'muzzle', v), v).toEqual(['bonya-show2-live-' + v, '']);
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
  expect(items('was')).toEqual([LEGS, ['live', ...TAILS], ['orig']]);
  expect(items('original')).toEqual(items('was'));
  expect(items('bonya')).toEqual([BLEGS, ['live', ...TAILS], VIDY]);
  // в одном клике. 33.2 открывается сразу с «Выставкой 2»
  const first = v => v === '33.2' ? SHOW2 : 'asis';
  expect(Pick.near(LIST, at('#was')).sort()).toEqual([...LEGS.slice(1).map(l => `was-${l}-down-orig`), ...['live', 'out', 'sabre', 'bonya'].map(t => `was-asis-${t}-orig`), 'original-asis-down-orig', 'bonya-asis-down-37'].sort());
  expect(Pick.near(LIST, at('#' + B27)).sort()).toEqual([...BLEGS.slice(1).map(l => `bonya-${l}-sabre-27`), ...['live', 'down', 'out', 'bonya'].map(t => `bonya-asis-${t}-27`), ...VIDY.filter(v => v !== '27').map(v => `bonya-${first(v)}-sabre-${v}`), 'original-asis-sabre-orig', 'was-asis-sabre-orig'].sort());
  expect(Pick.near(LIST, at('')).sort()).toEqual([...BLEGS.slice(1).map(l => `bonya-${l}-live-37`), ...TAILS.map(t => `bonya-asis-${t}-37`), ...VIDY.filter(v => v !== '37').map(v => `bonya-${first(v)}-live-${v}`), 'original-asis-live-orig', 'was-asis-live-orig'].sort());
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

test('стойки: пять у каждого номера, четыре лапы на полу, голова и хвост на месте', () => {
  expect(Object.keys(NOGI).sort()).toEqual(legsOf('33').sort());
  for (const l of Object.keys(NOGI)) expect(VIDY.filter(v => NOGI[l][v]), l).toEqual(VIDY);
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

test('ноги: в «выставочной» ближняя задняя у 31–37 стоит точно как в стойке', () => {
  for (const v of ['31', '32', '33', '34', '35', '36', '37']) {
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
const pressed = page => page.locator('#pick button[aria-pressed="true"]:not([data-collar=""]):visible').evaluateAll(b => b.map(x => x.textContent));      // «без ошейника» нажата почти всегда — её проверяют тесты ошейника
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
const SEWN = ['30', '31', '32', '33', '33.2', '34', '35', '36', '37'];                 // у них хвост «ползунками» пришит: в крупе под ним вырез
const byl = id => { const M = json(`models/${id.replace('-live-', '-sabre-')}.json`); return id.includes('-live-') ? Bonya.sew(M, M.live) : M; };      // «Было» и «Оригинал»: файл — готовая собака, под хвостом «ползунками» — заплатка крупа
// какой должна быть собака по её id. У 37 «Круп» и «Длина ног» сдвинуты с порога, «Круп» — по стойке
const fresh = (Q, l = 'asis', set = {}) => { Morph.legs(l); const V = bent(Q, set); Morph.legs('asis'); return V; };
const built = (id, cut = true) => { if (!/^bonya/.test(id)) return byl(id); const [, l, t, v] = id.split('-'), Q = sewn(vid(v), t), V = Q.start ? fresh(Q, l) : Q.V; return {...Q, V: l === 'asis' ? V : Bonya.legs(V.slice(), NOGI[l], v), F: cut && t === 'live' && SEWN.includes(v) ? Bonya.cut(Q).F : Q.F}; };

test('старт: «Боня», вариант 37, хвост «ползунками»', async ({page}) => {
  const errs = await open(page, '', START);
  expect(new URL(page.url()).hash).toBe('#' + START);
  expect(await pressed(page)).toEqual(['Боня', '37', 'как была', 'ползунками', 'Морда Бони']);
  expect(await heads(page)).toEqual(['Модель', 'Варианты Бони', 'Ошейник', 'Ноги', 'Хвост', 'Тело и уши', 'Морда']);
  await expect(page.locator('#title')).toHaveText('Боня · ноги: как была · хвост ползунками · вариант 37');
  await expect(page.locator('#cap')).toHaveText(note('37'));
  await expect(page.locator('#note')).toBeHidden();
  expect(await off(page, built(START))).toBeLessThan(.01);
  expect(await page.evaluate(() => dog.tail.position.toArray()), 'хвост опущен вместе с крупом: −50 и ещё −28, назад на 10; «Круп» поднимает на 22').toEqual([0, -56, -10]);
  expect(await knobs(page, 'Хвост')).toEqual(SEWN_K);
  expect(await inFrame(page)).toBeLessThan(1);
  await noScroll(page);
  await page.goto('about:blank');                            // номеров ещё не смотрели — «Морда Бони» открывает 37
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
    expect(await off(page, built('bonya-asis-sabre-' + n)), n).toBeLessThan(.01);
    expect(await pressed(page), n).toEqual(['Боня', n, 'как была', 'саблей', 'Морда Бони']);
    await expect(page.locator('#cap'), n).toHaveText(note(n));
    expect(new URL(page.url()).hash).toBe('#bonya-asis-sabre-' + n);
    expect(await eye(page), n).toEqual(from);
    expect(await place(), n + ': строка не двигает кнопки под ней').toBe(top);
  }
  await noScroll(page);
  expect(errs).toEqual([]);
});

// ---------- «Ошейник»: надевается на ту собаку, что на экране; в ссылке — ?collar или ?collar=gips
const OSH = [['brown', 'коричневый', '?collar', 0x9a5638], ['gips', 'гипсовый', '?collar=gips', 0xc9bcab]];
const strapOn = page => page.evaluate(() => { const q = dog.children.find(o => o.type === 'Group' && o !== dog.tail); return q ? q.children[0].material[0].color.getHex() : null; });      // цвет ленты; null — ошейника нет
const strap = (page, c) => page.click(`[data-collar="${c}"]`);      // '' — «без ошейника»

test('ошейник: надевается на показанную собаку и держится при смене модели, номера, стойки и хвоста, снимает его только „без ошейника“', async ({page}) => {
  const errs = await open(page, '', START), plain = await page.evaluate(() => dog.children[0].geometry.attributes.position.count);
  expect(await page.locator('#collar button').allTextContents()).toEqual(['без ошейника', 'коричневый', 'гипсовый']);
  await expect(page.locator('[data-collar=""]')).toHaveAttribute('aria-pressed', 'true');
  expect(await strapOn(page)).toBe(null);
  await page.click('[data-c="tq"]');
  await knob(page, 'Шея тоньше').fill('5');
  const from = await eye(page), on = async (id, [c, name, q, color]) => {
    await shown(page, id);
    await expect(page.locator('#title'), id).toHaveText(title('#' + id) + ' · ошейник ' + name);
    expect(await strapOn(page), id).toBe(color);
    await expect(page.locator(`[data-collar="${c}"]`), id).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#collar [aria-pressed="true"]'), id).toHaveCount(1);
    expect(new URL(page.url()).search + new URL(page.url()).hash, id).toBe(q + '#' + id);
    expect(await eye(page), id).toEqual(from);
  };
  for (const o of [OSH[1], OSH[0]]) {                        // нажали — собака, ползунки и камера те же
    await strap(page, o[0]);
    await on(START, o);
    await expect(knob(page, 'Шея тоньше')).toHaveValue('5');
    expect(await pressed(page)).toEqual(['Боня', '37', o[1], 'как была', 'ползунками', 'Морда Бони']);
  }
  for (const [press, id] of [[() => opt(page, 'muzzle', '12'), 'bonya-asis-live-12'], [() => opt(page, 'muzzle', 'prev'), 'bonya-asis-live-prev'], [() => page.click('#boni'), 'bonya-asis-live-12'], [() => opt(page, 'tail', 'sabre'), 'bonya-asis-sabre-12'], [() => model(page, 'was'), 'was-asis-sabre-orig'], [() => opt(page, 'legs', 'step'), 'was-step-sabre-orig'],
    [() => model(page, 'original'), 'original-step-sabre-orig'], [() => opt(page, 'legs', SHOW2), 'original-show2-sabre-orig'], [() => model(page, 'bonya'), 'bonya-show2-sabre-12'], [() => opt(page, 'muzzle', '32'), 'bonya-show2-sabre-32'], [() => opt(page, 'muzzle', '37'), 'bonya-show2-sabre-37'], [() => opt(page, 'tail', 'live'), 'bonya-show2-live-37'], [() => opt(page, 'legs', 'asis'), START]]) { await press(); await on(id, OSH[0]); }
  await strap(page, '');
  expect(await strapOn(page)).toBe(null);
  await expect(page.locator('#title')).toHaveText(title('#' + START));
  expect(new URL(page.url()).search + new URL(page.url()).hash).toBe('#' + START);
  await part(page, 'Тело и уши').getByRole('button', {name: 'Сбросить ползунки'}).click();
  expect(await page.evaluate(() => dog.children[0].geometry.attributes.position.count)).toBe(plain);
  expect(await off(page, built(START))).toBeLessThan(.01);
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('ошейник: ссылка открывает его у любой собаки, без номера — на начальной', async ({page}) => {
  const errs = watch(page);
  for (const [q, h, id, color] of [['?collar', '', START, OSH[0][3]], ['?collar=gips', '', START, OSH[1][3]], ['?collar', '#' + ON32, ON32, OSH[0][3]], ['?collar=gips', '#bonya-stand-sabre-32', 'bonya-stand-sabre-32', OSH[1][3]], ['?collar', '#bonya-asis-sabre-12', 'bonya-asis-sabre-12', OSH[0][3]], ['?collar=gips', '#was', WAS0, OSH[1][3]], ['', '#' + ON32, ON32, null]]) {
    await page.goto('about:blank');
    await page.goto(URL_ + q + h);
    await shown(page, id);
    expect(await strapOn(page), q + h).toBe(color);
    expect(new URL(page.url()).search, q + h).toBe(q);
  }
  expect(errs).toEqual([]);
});

// адрес поменяли ссылкой или кнопкой «назад»: браузер не присылает hashchange, если отличается и ?collar
const counted = page => page.evaluate(() => { window.shows = 0; new MutationObserver(m => { window.shows += m.length; }).observe(document.body, {attributes: true, attributeFilter: ['data-shown']}); });      // сколько раз собаку показали
const shows = page => page.evaluate(() => new Promise(ok => setTimeout(() => ok(window.shows), 300)));
test('адрес: „назад“ и „вперёд“ после смены ошейника возвращают и собаку, и ошейник', async ({page}) => {
  const errs = await open(page, '', START), link = id => page.evaluate(h => { location.hash = h; }, id), TWELVE = 'bonya-asis-live-12';
  const is = async (id, q, color) => {
    await shown(page, id);
    await expect.poll(() => strapOn(page), id + q).toBe(color);
    await expect(page.locator('#title')).toHaveText(title('#' + id) + (q ? ' · ошейник ' + OSH.find(o => o[2] === q)[1] : ''));
    await expect(page.locator(`[data-collar="${q ? OSH.find(o => o[2] === q)[0] : ''}"]`)).toHaveAttribute('aria-pressed', 'true');
    expect(new URL(page.url()).search + new URL(page.url()).hash).toBe(q + '#' + id);
  };
  await strap(page, 'brown');
  await link(TWELVE);
  await is(TWELVE, '?collar', OSH[0][3]);
  await strap(page, '');
  await counted(page);
  await page.evaluate(() => history.back());
  await is(START, '?collar', OSH[0][3]);
  expect(await shows(page)).toBe(1);
  await page.evaluate(() => history.forward());
  await is(TWELVE, '', null);
  expect(await shows(page)).toBe(2);
  // собака та же, другой только ошейник: её не перезагружаем, ползунки на месте
  await link(START); await is(START, '', null);
  await page.evaluate(h => history.pushState(null, '', location.pathname + '?collar=gips' + h), '#' + START);
  await strap(page, 'gips'); await is(START, '?collar=gips', OSH[1][3]);
  await knob(page, 'Шея тоньше').fill('5');
  const n = await shows(page);
  await page.evaluate(() => history.back());
  await is(START, '', null);
  await expect(knob(page, 'Шея тоньше')).toHaveValue('5');
  expect(await shows(page)).toBe(n);
  expect(errs).toEqual([]);
});

test('адрес: обычная ссылка показывает собаку один раз, ползунки на месте', async ({page}) => {
  const errs = await open(page, '', START), link = h => page.evaluate(h => { location.hash = h; }, h);
  await knob(page, 'Шея тоньше').fill('5');
  await counted(page);
  await link('#bonya-asis-live-12'); await shown(page, 'bonya-asis-live-12');      // ещё не загружена
  expect(await shows(page)).toBe(1);
  await link('#' + START); await shown(page, START);                               // уже загружена
  expect(await shows(page)).toBe(2);
  await link('#was'); await shown(page, WAS0);                                     // короткая ссылка: адрес становится полным
  expect(await shows(page)).toBe(3);
  expect(new URL(page.url()).hash).toBe('#' + WAS0);
  await link('#was');                                                              // та же собака: заново не показываем, адрес снова полный
  expect(await shows(page)).toBe(3);
  expect(new URL(page.url()).hash).toBe('#' + WAS0);
  await expect(knob(page, 'Шея тоньше')).toHaveValue('5');
  expect(errs).toEqual([]);
});

// у «Было» и «Оригинала» шея на 50 мм выше, чем у «Бони»: столько страница и передаёт ошейнику
const UPPER = 50, highs = ['was', 'original'].flatMap(m => LEGS.map(l => `${m}-${l}-sabre-orig`));
test('ошейник: у каждой собаки в каждой стойке лента замкнута', () => {
  const ok = (V, F, o, what) => { const c = Collar.mesh(V, F, o); expect(!!c, what + ': ошейник сел').toBe(true); expect(holes([...c.body, ...c.dark, ...c.band]), what + ': открытые рёбра').toBe(0); };
  for (const v of VIDY) for (const l of ['', ...legsOf(v)]) { const M = vid(v), V = fresh(M, l || 'asis'); ok(l ? Bonya.legs(V, NOGI[l], v) : V, M.F, {T: M.T}, `${v} ${l}`); }
  for (const id of highs) { const M = json(`models/${id}.json`); ok(M.V, M.F, {up: UPPER}, id); }
});

test('ошейник: у „Было“ и „Оригинала“ на той же высоте шеи', async ({page}) => {
  const mid = P => { let y = 0; for (let i = 1; i < P.length; i += 3) y += P[i]; return y / (P.length / 3); }, M = vid('0'), low = mid(Collar.mesh(M.V, M.F).band);
  for (const id of highs) { const Q = json(`models/${id}.json`), d = mid(Collar.mesh(Q.V, Q.F, {up: UPPER}).band) - low; expect(Math.abs(d - 50), `${id}: выше на ${d.toFixed(1)} мм`).toBeLessThanOrEqual(10); }
  // и на самой странице
  await open(page, '#bonya-asis-sabre-0');
  await strap(page, 'brown');
  const y = () => page.evaluate(() => { const q = dog.children.find(o => o.type === 'Group' && o !== dog.tail), b = new THREE.Box3().setFromObject(q); return (b.min.y + b.max.y) / 2; }), at = await y();
  for (const m of ['was', 'original']) { await model(page, m); await shown(page, m + '-asis-sabre-orig'); expect(Math.abs(await y() - at - 50), m).toBeLessThanOrEqual(10); }
});

test('ошейник: тёмный глаз остаётся тёмным', async ({page}) => {
  const errs = await open(page, '#bonya-asis-sabre-20'), dark = () => page.evaluate(() => { const g = dog.children[0].geometry, d = g.groups.find(x => x.materialIndex === 1); return [...g.attributes.position.array.slice(3 * d.start, 3 * (d.start + d.count))].map(x => +x.toFixed(2)); }), same = async (n, what) => {
    await strap(page, '');
    const was = await dark();
    expect(was.length / 9, what).toBe(n);
    for (const [c] of OSH) { await strap(page, c); expect(await dark(), `${what}, ${c}`).toEqual(was); }
  };
  await same(vid('20').T.length, '20');
  await opt(page, 'muzzle', '37');
  await shown(page, 'bonya-asis-sabre-37');
  await same(0, '37, глаз как у коня');
  await page.locator('[data-k="glaz"]').fill('4');
  await same(4, '37, «тёмный»');
  await page.locator('[data-k="glaz"]').fill('6');
  await same(0, '37, пластина');
  await page.locator('[data-k="plita"]').fill('0');
  await same(eyed(vid('37'), 6, 0).T.length, '37, срезан с боков, без пластины');
  await opt(page, 'muzzle', '33.2');
  await shown(page, 'bonya-show2-sabre-33.2');              // 33.2 открывается сразу в «Выставке 2»
  await same(eyed(vid('33.2'), 6, 0).T.length, '33.2, срезан с боков, без пластины');
  expect(errs).toEqual([]);
});

test('ошейник не сел: страница пишет об этом, собака на месте; ползунок вернули — ошейник снова на ней', async ({page}) => {
  const errs = await open(page, '?collar', START), say = page.locator('#note');
  await expect(say).toBeHidden();
  await page.evaluate(() => { const m = Collar.mesh; Collar.mesh = (...a) => Morph.val.sheya > 0 ? null : m(...a); });      // шея, на которой срез распался
  await knob(page, 'Шея тоньше').fill('5');
  await expect(say).toHaveText('При таких ползунках ошейник не садится');
  await expect(say).toBeInViewport({ratio: 1});
  expect(await strapOn(page)).toBe(null);
  expect(await off(page, {...built(START), V: bent(sewn(vid('37'), 'live'), {[axis('Шея тоньше').id]: 5})})).toBeLessThan(.01);
  await knob(page, 'Шея тоньше').fill('0');
  await expect(say).toBeHidden();
  expect(await strapOn(page)).toBe(OSH[0][3]);
  await knob(page, 'Шея тоньше').fill('5');
  await strap(page, '');                                     // сняли — писать не о чем
  await expect(say).toBeHidden();
  expect(errs).toEqual([]);
});

test('ошейник и «Сравнить»: слева собака в своём, справа его меняют', async ({page}) => {
  await open(page, '', START);
  await strap(page, 'brown');
  await page.click('#cmp');
  const sides = () => page.evaluate(() => [left, dog].map(d => { const q = d.children.find(o => o.type === 'Group' && o !== d.tail); return q ? q.children[0].material[0].color.getHex() : null; }));
  for (const [c, color] of [['gips', OSH[1][3]], ['', null]]) {
    await strap(page, c);
    expect(await sides(), c).toEqual([OSH[0][3], color]);
    expect(await page.locator('#t1').textContent()).toBe('Вариант 37 · ошейник коричневый');
    expect(await page.locator('#t2').textContent()).toBe('Вариант 37' + (c ? ' · ошейник гипсовый' : ''));
  }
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

test('ноги: пять видов у любого номера и у прежних морд, номер, хвост и ракурс на месте', async ({page}) => {
  test.slow();
  const errs = await open(page, '#' + B27), say = page.locator('#note');
  expect(await page.locator('[data-opt="legs"]:visible').allTextContents()).toEqual(['как была', 'шаг', 'выставочная', 'Выставка 2', 'стойка как на фото']);      // шаг один: второго нет совсем, даже серого
  await page.click('[data-c="tq"]');
  const from = await eye(page);
  for (const v of ['0', '12', '20', '25', '26', '27', '28', '31', '32', '33', '33.2', '34', '35', '36', '37', 'prev']) {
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
  // ноги держатся, когда меняют номер; своя стойка — только у 33.2, он открывается сразу с «Выставкой 2»
  await opt(page, 'muzzle', '35');
  await opt(page, 'legs', 'step');
  for (const [v, l] of [['12', 'step'], ['0', 'step'], ['33.2', SHOW2], ['12', SHOW2]]) { await opt(page, 'muzzle', v); await shown(page, `bonya-${l}-sabre-${v}`); await expect(say, v).toBeHidden(); }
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
    expect(await knobs(page, 'Морда'), v + ': ползунки морды есть и у неё').toEqual(HEAD_K);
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
    expect(await page.locator('#pick button:visible').allTextContents(), name).toEqual(['Оригинал', 'Было', 'Боня', 'без ошейника', 'коричневый', 'гипсовый', 'как была', 'шаг, как на фото', 'шаг', 'выставочная', 'Выставка 2', 'стойка как на фото', 'Сбросить ползунки', 'ползунками', 'опущен', 'вытянут', 'саблей', 'Хвост Бони', 'Сбросить ползунки', 'Сбросить ползунки']);
    expect(await heads(page), name).toEqual(['Модель', 'Ошейник', 'Ноги', 'Хвост', 'Тело и уши', 'Морда']);
    for (const [t, K] of [['Ноги', LEGS_K], ['Хвост', []], ['Тело и уши', BODY_K], ['Морда', HEAD_K]]) expect(await knobs(page, t), `${name}: ${t}`).toEqual(K);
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
for (const [what, ids] of [['«Было»', [...WAS, ...WLIVE.slice(0, 6)]], ['«Оригинал»', [...ORIGINAL, ...WLIVE.slice(6)]]]) test('каждая кнопка открывает свою сетку: ' + what, async ({page}) => {
  test.setTimeout(180000);
  const errs = await open(page);
  await page.click('[data-c="tq"]');
  const from = await eye(page);
  for (const id of ids) {
    await pick(page, id);
    await shown(page, id);
    expect(await off(page, built(id)), id).toBeLessThan(.01);
    expect(await page.evaluate(() => dog.tail ? dog.tail.position.toArray() : null), id).toEqual(id.includes('-live-') ? [0, 0, 0] : null);      // корпус на 50 мм выше «Бониного» — и хвост «ползунками» тоже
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
  expect([...asked].sort()).toEqual([WAS0, 'original-asis-down-orig', 'bonya-37', 'was-asis-out-orig', 'was-asis-sabre-orig', 'was-asis-bonya-orig', ...LEGS.slice(1).map(l => `was-${l}-down-orig`)].sort());
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-down-37');
  await idle();
  expect([...asked].sort()).toEqual([...new Set(asked)].sort());
  expect(asked.filter(i => /^bonya-/.test(i)).sort()).toEqual(VIDY.map(v => 'bonya-' + v).sort());
});

test('«Было» ↔ «Боня»: ноги, хвост и ракурс на месте', async ({page}) => {
  const errs = await open(page, '#was-show-down-orig');
  await page.click('[data-c="tq"]');
  const from = await eye(page);
  for (const [m, id, on] of [['bonya', 'bonya-show-down-37', ['Боня', '37', 'выставочная', 'опущен', 'Морда Бони']], ['was', 'was-show-down-orig', ['Было', 'выставочная', 'опущен']], ['bonya', 'bonya-show-down-37', ['Боня', '37', 'выставочная', 'опущен', 'Морда Бони']]]) {
    await model(page, m);
    await shown(page, id);
    expect(await pressed(page), id).toEqual(on);
    expect(await eye(page), id).toEqual(from);
    await expect(page.locator('#note'), id).toBeHidden();
  }
  // «шаг, как на фото» у «Было» — у «Бони» нажат «шаг»; вернулись к «Было» — снова «как на фото»
  await model(page, 'was');
  await opt(page, 'legs', 'step2');
  for (const [m, id, on] of [['bonya', 'bonya-step-down-37', ['Боня', '37', 'шаг', 'опущен', 'Морда Бони']], ['was', 'was-step2-down-orig', ['Было', 'шаг, как на фото', 'опущен']]]) {
    await model(page, m);
    await shown(page, id);
    expect(await pressed(page), id).toEqual(on);
    await expect(page.locator('#note'), id).toBeHidden();
  }
  // хвост «ползунками» остаётся выбранным
  await opt(page, 'legs', 'show');
  await model(page, 'bonya');
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-show-live-37');
  await model(page, 'was');
  await shown(page, 'was-show-live-orig');
  expect(await pressed(page)).toEqual(['Было', 'выставочная', 'ползунками']);
  await expect(page.locator('#note')).toBeHidden();
  expect(errs).toEqual([]);
});

test('ссылка на вариант; битая и старая открывают начальный', async ({page}) => {
  const errs = await open(page, '#original-stand-sabre-orig');
  for (const [h, id] of [['#was', WAS0], ['#bonya-step-out-prev', 'bonya-step-out-prev'], ['#bonya-step2-live-31', 'bonya-step-live-31'], ['#bonya-step2-live-32', 'bonya-step-live-32'], ['#bonya-asis-live-12', 'bonya-asis-live-12'], ['#bonya-show2-down-33.2', 'bonya-show2-down-33.2'], ['#bonya-step2-down-lips', 'bonya-step-down-lips'], ['#%E0%A4%A', START], ['#was-step-out-orig', 'was-step-out-orig'], ['#ears-asis-sabre-brow', START]]) {
    await page.evaluate(h => { location.hash = h; }, h);
    await shown(page, id);
    expect(new URL(page.url()).hash).toBe('#' + id);
    expect(await off(page, built(id)), id).toBeLessThan(.01);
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
  await shown(page, 'bonya-show-out-37');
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
  for (const [m, id] of [['original', 'original-asis-down-orig'], ['bonya', 'bonya-asis-down-37']]) {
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
  await shown(page, 'bonya-asis-down-37');
  await look(page, 'b16');
  await onPhoto(page);
  await expect(page.locator('#df')).toBeHidden();
  expect(await layers(page)).toEqual({photo: 1, model: .3});
  await model(page, 'was');
  await shown(page, WAS0);
  await none('Было после b16');
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-down-37');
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
  await shown(page, 'bonya-asis-out-37');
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
// down — на сколько голова ниже прежней: у «Бони» 50 мм (у 33–37 — 30: up в list.json), у «Было» 0; other — собака слева в «Сравнить»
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
  for (const [go, id] of [[() => opt(page, 'muzzle', '12'), 'bonya-asis-sabre-12'], [() => opt(page, 'tail', 'down'), 'bonya-asis-down-12'], [() => opt(page, 'legs', 'step'), 'bonya-step-down-12'], [() => opt(page, 'muzzle', '37'), 'bonya-step-down-37'], [() => opt(page, 'muzzle', 'prev'), 'bonya-step-down-prev'], [() => knob(page, 'Туловище').fill('-30'), 'bonya-step-down-prev']]) {
    await go();
    await shown(page, id);
    expect(await eye(page), id).toEqual(id.endsWith('-37') ? [at[0], at[1] + 20, at[2]] : at);      // у 37 голова выше на 2 см — камера поднимается с ней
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
  await shown(page, 'bonya-asis-out-37');
  expect(await tags(page)).toEqual(['Было', 'Вариант 37']);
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
const bent = (Q, set, {sabre = false} = {}) => {      // точки сетки Q с ползунками set; остальные — на старте
  for (const p of ['legs', 'tail', 'body', 'head']) Morph.reset(p);
  Object.assign(Morph.val, set);
  const V = Morph.apply(Q, {sabre, raw: HVOSTY.sabre});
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

// 36: точки края ушей, которые вернулись на место 33, и по четыре точки внутри глаз, справа и слева: низ у носа, низ снаружи, верх снаружи, верх у носа
const EAR = [274, 641, 759, 976, 977, 978, 669, 348, 349, 668, 671, 670, 690], EYES = [[1250, 1248, 1246, 1252], [1251, 1249, 1247, 1253]], num = l => [...l].sort((a, b) => a - b);

test('вариант 36: край уха от 33, в глазах не ямы, остальное — от 35', () => {
  const [E, A, B] = ['33', '35', '36'].map(vid), at = (M, i) => M.V.slice(3 * i, 3 * i + 3);
  expect([B.hv, B.tail, B.F.length, B.lokot, B.hvost, B.telo]).toEqual([A.hv, A.tail, A.F.length, A.lokot, A.hvost, A.telo]);
  expect(gone(vid('32').V, B.V.map((x, i) => x - B.ot[i]))[1], 'ot — сдвиг каждой точки от 32').toBeLessThan(.01);
  expect([...Array(B.V.length / 3).keys()].filter(i => String(at(A, i)) !== String(at(B, i))), 'сдвинуты только край ушей и глаза').toEqual(num([...EAR, ...EYES.flat()]));
  for (const i of EAR) expect(Math.hypot(...at(B, i).map((x, k) => x - at(E, i)[k])), `точка ${i} — как у 33`).toBeLessThan(.02);
  // край уха спереди: самая далёкая от середины точка на каждой высоте
  const edge = (M, y, s) => Math.max(...slice(M, M.V, 1, y).filter(q => q[2] > 440).map(q => q[0] * s)), dip = M => [1, -1].map(s => Math.min(edge(M, 838, s), edge(M, 876, s)) - edge(M, 857, s));
  for (let y = 826; y <= 956; y += 5) for (const s of [1, -1]) expect(Math.abs(edge(B, y, s) - edge(E, y, s)), `край уха, высота ${y}, ${s > 0 ? 'справа' : 'слева'}`).toBeLessThan(2);
  expect(Math.min(...dip(B)), 'впадина над глазами').toBeGreaterThan(5);
  expect(Math.max(...dip(A)), 'у 35 её нет').toBeLessThan(1);
  const under = M => fold(M, q => Math.abs(q[0]) > 60 && q[1] > 820 && q[1] < 915 && q[2] > 440 && q[2] < 560);
  expect(under(E), 'у 33 под ухом щель').toBeGreaterThan(150);
  expect(under(B) - under(A), 'у 36 её нет: складка почти как у 35').toBeLessThan(5);
});

test('ползунки на 33: двигают то же, что на 32, и на столько же', () => {
  const [A, B] = ['32', '33'].map(vid);
  for (const a of Morph.axes.filter(a => !a.need)) for (const k of [a.min, a.max]) {      // у глаз свои тесты
    const tail = a.part === 'tail', X = bent(A, {[a.id]: k}, {sabre: tail}), Y = bent(B, {[a.id]: k}, {sabre: tail});
    expect(Math.max(...X.map((x, i) => Math.abs(x - A.V[i] - (Y[i] - B.V[i])))), `${a.name} ${k}`).toBeLessThan(.05);
    expect(gone(B.V, Y)[1], `${a.name} ${k}`).toBeGreaterThan(3);
  }
});

const YAZYK = [4, 8, 9, 10, 11, 12, 13].map(k => vid('36').hv[k]);      // нижний край сабли: у 36 висит язычком, у 37 поднят к телу
test('вариант 37: сетка 36 без язычка, круп и ноги — ползунками; круп — только где задняя нога отставлена', () => {
  const [A, B] = ['36', '37'].map(vid), K = axis('Круп'), L = axis('Длина ног'), {start, tupDo, V: _v, ot: _o, telo, ...same} = B, {V: _w, ot: _p, telo: _t, ...was} = A;
  expect(same, 'грани, край хвоста и глаза — как у 36').toEqual(was);
  expect([...Array(A.V.length / 3).keys()].filter(i => [0, 1, 2].some(c => A.V[3 * i + c] !== B.V[3 * i + c])), 'от 36 отличается только язычок под корнем хвоста').toEqual(num(YAZYK));
  expect(start).toEqual({krup: {asis: 22, show: 22, show2: 22}, dlina: 30});
  expect([tupDo, ...[A, B].map(M => Morph.top(axis('Корень выше'), M))], 'язычка нет — «Корень выше» до 70: дальше под хвостом сабли заворачиваются грани').toEqual([70, 80, 70]);
  expect(VIDY.filter(v => vid(v).start), 'у остальных ползунки начинают с вылепленного').toEqual(['37']);
  for (const [l, k] of [['asis', 22], ['show', 22], [SHOW2, 22], ['step', 0], ['stand', 0]]) {
    Morph.legs(l);
    expect([Morph.base(K, B), Morph.base(L, B), Morph.base(K, A), Morph.base(L, A)], l).toEqual([k, 30, 0, 0]);
    Morph.legs('asis');
    const body = i => !YAZYK.includes(i);
    expect(gone(fresh(B, l), fresh(A, l, {[K.id]: k, [L.id]: 30}), body)[0], l + ': то же, что 36 с этими числами').toBe(0);
    expect(gone(fresh(B, l, {[K.id]: 0, [L.id]: 0}), A.V, body)[0], l + ': оба на 0 — ровно 36').toBe(0);
    const t = tilt(B, fresh(B, l)); expect(k ? t > 20 && t < 25 : Math.abs(t - tilt(A, A.V)) < .01, `${l}: наклон крупа ${t.toFixed(1)}°`).toBe(true);
  }
  const V = fresh(B), paw = i => V[3 * i + 1], floor = Math.min(...[...Array(B.tail[0]).keys()].map(paw)), belly = Math.min(...slice(B, V, 2, 160).filter(p => Math.abs(p[0]) < 25 && p[1] > 200).map(p => p[1]));
  expect(Math.abs(floor + 30), `лапы на 3 см ниже: ${floor}`).toBeLessThan(1);
  expect(Math.abs(belly - floor - 360), `низ груди над полом ${(belly - floor).toFixed(0)} мм`).toBeLessThan(5);
});

test('ползунки: на старте форма как вылеплена, у всех вылепленных и с любым хвостом', () => {
  for (const v of LEPKA) for (const t of ALLTAILS) { const Q = sewn(vid(v), t); expect(gone(Q.V, bent(Q, {}, {sabre: t === 'sabre'})), `${v} ${t}`).toEqual([0, 0]); }
});

const KINDS = [[0, 1], [1, 1], [2, 1], [3, 1], [4, 1], ...[5, 6, 7, 8].flatMap(k => [[k, 1], [k, 0]])], TEN = ['28', '29', '30', '31', '32', '33', '33.2', '34', '35', '36', '37'], GLAZA = ['яма', 'как у коня', 'с веком', 'выпуклый', 'тёмный', 'вся глазница', 'срезан с боков', 'срезан с боков и сверху', 'круглый под веком'];      // все виды глаза: положение «Глаза» и «Пластины в глазу»; у кого они есть
const eyed = (M, glaz, plita = 1, more = {}) => {            // собака с таким глазом, как её показывает страница: точки, грани, тёмные грани
  Morph.reset('head'); Object.assign(Morph.val, {glaz, plita}, more);
  const E = Morph.eye(M), V = Morph.apply(E, {});
  Morph.reset('head');
  return {...E, V, T: E.T || []};
};
test('ползунки морды: есть у каждой собаки, на обоих краях меняют только морду', () => {
  const head = Morph.axes.filter(a => a.part === 'head');
  expect(head.map(a => a.name)).toEqual(['Морда уже', 'Горбинка убрать', 'Морда короче', 'Крутость морды', 'Губы раздельно', 'Глаз', 'Пластина в глазу']);
  for (const [v, M] of [...LEPKA.map(v => [v, vid(v)]), ...PAIR.map(p => [p, byl(p + '-sabre-orig')])]) for (const a of head.filter(a => !a.need)) for (const k of [a.min, a.max]) {      // у глаза свои тесты
    const W = bent(M, {[a.id]: k}), [n, d] = gone(M.V, W), what = `${v} ${a.name} ${k}`;
    expect(n > 3 && d > 1, `${what}: ${n} точек, ${d} мм`).toBe(true);
    expect(gone(M.V, W, i => { const [, y, z] = home(M, i); return z <= 540 || y < 640; })[0], what + ': не морда').toBe(0);
  }
});

test('„Губы раздельно“: край губы найден у каждой головы, от угла рта до середины, с обеих сторон поровну', () => {
  for (const [v, M] of [...VIDY.map(v => [v, vid(v)]), ...PAIR.map(p => [p, byl(p + '-sabre-orig')])]) {
    const at = i => home(M, i), G = M.guba || [], R = G.filter(i => at(i)[0] > .5), L = G.filter(i => at(i)[0] < -.5), mid = G.filter(i => Math.abs(at(i)[0]) <= .5), near = new Set();
    for (let f = 0; f < M.F.length; f += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) near.add(M.F[f + a] + '_' + M.F[f + b]);
    expect([R.length, mid.length, R.length >= 4, new Set(G).size], v).toEqual([L.length, 1, true, G.length]);
    for (const S of [R, L]) {                                // цепочка рёбер без пропусков; каждая точка ближе к носу, чем угол рта
      [...S, mid[0]].slice(1).forEach((i, k) => expect(near.has(S[k] + '_' + i) || near.has(i + '_' + S[k]), `${v}: ребро ${S[k]}–${i}`).toBe(true));
      expect(at(S[0])[2] < 612 && Math.abs(at(S[0])[0]) > 28, v + ': угол рта').toBe(true);
      expect(S.every(i => at(i)[2] >= at(S[0])[2] - .1), v).toBe(true);
    }
    R.forEach((i, k) => expect(Math.hypot(at(i)[0] + at(L[k])[0], at(i)[1] - at(L[k])[1], at(i)[2] - at(L[k])[2]), `${v}: точка ${k} справа и слева`).toBeLessThan(7));      // прежняя голова сама чуть несимметрична
    // каждая уходит внутрь и вверх на половину числа. Предел у голов свой: дальше грани у рта заворачиваются
    const a = axis('Губы раздельно'), k = Morph.top(a, M), W = bent(M, {[a.id]: k});
    expect(k, v + ': предел').toBe(v === '0' ? 10 : +v >= 6 && +v <= 11 ? 8 : v === '12' || v === '13' ? 11 : NUM.includes(v) ? 12 : 7);
    for (const i of G) expect(Math.hypot(...[0, 1, 2].map(c => W[3 * i + c] - M.V[3 * i + c])), `${v}: точка ${i}`).toBeCloseTo(k / 2, 1);
  }
  // у 15–25 прежний набор: точки не дальше 3 мм от прежних семи мест
  const WAS7 = [[38.4, 741.3, 588], [36.4, 740, 599.9], [36.64, 749.61, 611.38], [30.33, 748.16, 637.48], [21.78, 750.74, 652.97], [9.58, 754.33, 663.02], [0, 759.67, 663.52]];
  for (let v = 15; v <= 25; v++) { const M = vid(v); expect(M.guba.length, v).toBe(13); for (const i of M.guba) { const [x, y, z] = home(M, i); expect(Math.min(...WAS7.map(q => Math.hypot(Math.abs(x) - q[0], y + 50 - q[1], z - q[2]))), `${v}: точка ${i}`).toBeLessThan(3); } }
});

test('„Горбинка убрать“: у прежних голов верх морды — их собственный', () => {
  const a = axis('Горбинка убрать'), top = (M, V) => [...Array(M.tail[0]).keys()].filter(i => { const [x, y, z] = home(M, i); return Math.abs(x) < 1 && y > 770 && z > 560 && z < 730; }).map(i => [home(M, i)[2], V[3 * i + 1] - M.V[3 * i + 1]]).sort((p, q) => p[0] - q[0]);
  for (const [v, M] of [['0', vid('0')], ['prev', vid('prev')], ['lips', vid('lips')], ...PAIR.map(p => [p, byl(p + '-sabre-orig')])]) {
    const D = top(M, bent(M, {[a.id]: 100})), low = D.reduce((m, q) => q[1] < m[1] ? q : m);
    expect(low[1] < -2.5 && low[1] >= -3.8, `${v}: на горбинке ${low[1]} мм`).toBe(true);
    expect(low[0] > 640 && low[0] < 680, v + ': она посередине морды').toBe(true);
    expect([D[0][1], D[D.length - 1][1]].every(x => Math.abs(x) < .05), v + ': лоб и мочка на месте').toBe(true);
  }
});


// плоскость края глазницы: середина m, наружу N, и край — пять точек по кругу
const rimOf = (M, V, q) => {
  const S = new Set(q), I = new Set(); for (let f = 0; f < M.F.length; f += 3) { const t = M.F.slice(f, f + 3); if (t.some(i => S.has(i))) t.forEach(i => S.has(i) || I.add(i)); }
  const at = i => V.slice(3 * i, 3 * i + 3), m = [0, 1, 2].map(c => [...I].reduce((s, i) => s + at(i)[c], 0) / I.size), sub = (a, b) => a.map((x, c) => x - b[c]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => a.map(x => x / Math.hypot(...a)), dot = (a, b) => a.reduce((s, x, c) => s + x * b[c], 0);
  const rough = unit([Math.sign(m[0]) * .4, -.07, .91]), e = unit(cross([0, 1, 0], rough)), g = cross(rough, e), R = [...I].sort((a, b) => Math.atan2(dot(sub(at(a), m), g), dot(sub(at(a), m), e)) - Math.atan2(dot(sub(at(b), m), g), dot(sub(at(b), m), e)));
  const N = unit(R.map((i, k) => cross(sub(at(i), m), sub(at(R[(k + 1) % R.length]), m))).reduce((a, b) => a.map((x, c) => x + b[c]))), u = unit(cross(N, [1, 0, 0])), w = cross(u, N);
  return {m, N, R, flat: i => [dot(sub(at(i), m), w), dot(sub(at(i), m), u)], deep: i => -dot(sub(at(i), m), N), unit, cross, sub, dot, at};
};
// новые грани глаза, которые лежат в одной плоскости (до 0,5°) и соприкасаются; ответ — самый большой такой кусок: номера его точек и наклон от плоскости края
const plate = (M, E, q) => {
  const old = M.V.length / 3, o = rimOf(M, E.V, q), s = Math.sign(o.m[0]), T = []; for (let f = 0; f < E.F.length; f += 3) { const t = E.F.slice(f, f + 3); if (t.every(i => i >= old) && E.V[3 * t[0]] * s > 0) { const [a, b, c] = t.map(o.at), n = o.cross(o.sub(b, a), o.sub(c, a)); T.push({f: f / 3, t, n: o.unit(n), s: Math.hypot(...n) / 2}); } }
  let best = {s: 0};
  for (const a of T) { const on = T.filter(b => o.dot(a.n, b.n) > Math.cos(.5 * Math.PI / 180) && Math.abs(o.dot(a.n, o.sub(o.at(a.t[0]), o.at(b.t[0])))) < .1), S = on.reduce((x, b) => x + b.s, 0); if (S > best.s + 1e-6) best = {s: S, faces: on.map(b => b.f), I: [...new Set(on.flatMap(b => b.t))], n: a.n}; }
  return {...best, o};
};

test('„Глаз“: девять положений у последних одиннадцати, начинает со своего; у остальных ползунка нет', () => {
  const a = axis('Глаз'), B = vid('36'), [zero, W] = [vid('35').V, [0, 1, 2, 3, 4].map(k => bent(B, {[a.id]: k}))], at = (V, i) => V.slice(3 * i, 3 * i + 3);
  expect([a.part, a.min, a.max, a.step, a.names]).toEqual(['head', 0, 8, 1, GLAZA]);
  expect(VIDY.filter(v => vid(v).glaza)).toEqual(TEN);
  for (const p of PAIR) expect(byl(p + '-sabre-orig').glaza, p).toBeUndefined();
  for (const v of TEN) { const M = vid(v), E = (Morph.reset('head'), Morph.eye(M)); expect([M.glaz, Morph.base(a, M), gone(fresh(M), Morph.apply(Morph.eye(M), {})), E.F, E.T], v + ': начинает со своего глаза').toEqual([['36', '37'].includes(v) ? 1 : 0, M.glaz, [0, 0], M.F, undefined]); }
  for (const v of ['0', '20', '27', 'prev']) for (const k of [0, 4, 6]) { const M = vid(v), E = eyed(M, k, 0); expect([gone(M.V, E.V), E.F, E.T], `у ${v} не действует`).toEqual([[0, 0], M.F, M.T || []]); }
  for (const i of EYES.flat()) expect(Math.hypot(...at(W[0], i).map((x, k) => x - at(zero, i)[k])), `яма как у 35, точка ${i}`).toBeLessThan(.02);
  for (const k of [0, 2, 3, 4]) expect([gone(W[1], W[k])[0], gone(W[1], W[k], i => !EYES.flat().includes(i))[0]], `${a.names[k]}: ходят восемь точек внутри глаз, и только они`).toEqual([8, 0]);
  // отступ точки наружу от середины глаза, мм, и насколько четыре точки не лежат в одной плоскости
  const out = (V, i) => { const [x, y, z] = at(V, i); return (Math.abs(x) - 41.1) * .568 + (y - 837.9) * .036 + (z - 575) * .822; };
  const off4 = (V, q) => { const [p, r, t, u] = q.map(i => at(V, i)), d = (a, b) => a.map((x, k) => x - b[k]), [e, f, g] = [d(r, p), d(t, p), d(u, p)], n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; return Math.abs(n.reduce((s, x, k) => s + x * g[k], 0)) / Math.hypot(...n); };
  for (const [k, ...d] of [[1, -9.9, -8.8, -5.1, -3.2], [2, -9.2, -6.2, 1, -1.3], [3, -6.3, -3, 3.3, .3], [4, -4.1, -4.3, -3.6, -2.5]]) for (const q of EYES) {
    q.forEach((i, n) => expect(Math.abs(out(W[k], i) - d[n]), `${a.names[k]}: точка ${i}, ${out(W[k], i).toFixed(1)} мм`).toBeLessThan(.15));
    expect(off4(W[k], q), a.names[k] + ': глазное яблоко ровное').toBeLessThan(.1);
  }
  // у остальных прежние глаза стоят там же (у старой глазницы — до 3 мм от него), яблоко ровное и сложено из тех же граней
  for (const v of TEN) for (const k of [1, 2, 3, 4]) {
    const M = vid(v), E = eyed(M, k), dy = M.V[3 * EYES[0][0] + 1] - (['36', '37'].includes(v) ? M.V[3 * EYES[0][0] + 1] : 822), faces = F => EYES.map(q => [...Array(F.length / 3).keys()].filter(f => F.slice(3 * f, 3 * f + 3).every(i => q.includes(i))).length);
    for (const q of EYES) { expect(off4(E.V, q), `${v} ${a.names[k]}: яблоко ровное`).toBeLessThan(.1); for (const i of q) expect(Math.hypot(...at(E.V, i).map((x, c) => x - at(W[k], i)[c] - (c === 1 ? dy : 0))), `${v} ${a.names[k]}: точка ${i}`).toBeLessThan(['34', '35', '36', '37'].includes(v) ? .03 : 3); }
    expect(faces(E.F), `${v} ${a.names[k]}: в яблоке две грани`).toEqual([2, 2]);
    expect(E.T.length, `${v} ${a.names[k]}`).toBe(k === 4 ? 4 : 0);
    if (k === 4) expect(num(new Set(E.T.flatMap(f => E.F.slice(3 * f, 3 * f + 3)))), v + ': тёмные только глаза').toEqual(num(EYES.flat()));
  }
});

test('„Глаз“: положения 5–8 — ровная пластина без линий', () => {
  for (const v of TEN) for (const k of [5, 6, 7, 8]) {
    const M = vid(v), E = eyed(M, k), what = `${v} ${GLAZA[k]}`;
    expect([gone(fresh(M), E.V.slice(0, M.V.length)), E.T], what + ': край и вся собака на месте').toEqual([[0, 0], []]);
    expect(holes(E.F.flatMap(i => E.V.slice(3 * i, 3 * i + 3))), what + ': дыры').toBe(0);
    for (const q of EYES) {
      const P = plate(M, E, q), {o} = P, used = new Set(E.F), D = P.I.map(o.deep);
      expect(o.R.length === 5 && o.R.every(i => used.has(i)) && !q.some(i => used.has(i)), what + ': край прежний, старый глаз убран').toBe(true);
      expect(P.s, `${what}: пластина ${P.s} мм²`).toBeGreaterThan(k === 8 ? 90 : 190);
      expect(P.faces.length, what + ': одна сплошная пластина').toBe(P.I.length - 2);
      expect(Math.min(...D) > 1 && Math.max(...D) < 10 && Math.max(...D) - Math.min(...D) > 3, `${what}: внутри глазницы, низ глубже верха, ${D.map(x => x.toFixed(1))}`).toBe(true);
      if (k === 5) expect(P.I.length, what + ': углов столько же, сколько у края').toBe(5);
      if (k !== 8) continue;
      // три далёкие точки дуги дают круг, остальные лежат на нём; две точки среза сверху — ниже дуги, внутри
      const C = P.I.map(o.flat).sort((a, b) => a[1] - b[1]), arc = C.slice(0, 15), [[ax, ay], [bx, by], [cx, cy]] = [arc[0], arc.reduce((m, p) => p[0] < m[0] ? p : m), arc.reduce((m, p) => p[0] > m[0] ? p : m)], d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)), h = p => p[0] ** 2 + p[1] ** 2;
      const mx = (h([ax, ay]) * (by - cy) + h([bx, by]) * (cy - ay) + h([cx, cy]) * (ay - by)) / d, my = (h([ax, ay]) * (cx - bx) + h([bx, by]) * (ax - cx) + h([cx, cy]) * (bx - ax)) / d, L = arc.map(p => Math.hypot(p[0] - mx, p[1] - my));
      expect(Math.max(...L) - Math.min(...L), `${what}: круг, радиус ${L[0].toFixed(1)}`).toBeLessThan(.2);
      expect(C[C.length - 1][1] - my, what + ': верх срезан').toBeLessThan(L[0] - 2);
    }
  }
});

test('„Пластина в глазу“: без неё у форм 5–8 тот же край и тёмная яма, номер формы не меняется; при „Глазе“ 0–4 ползунка нет', () => {
  const a = axis('Пластина в глазу'), g = axis('Глаз');
  expect([a.part, a.min, a.max, a.step, a.start, a.names]).toEqual(['head', 0, 1, 1, 1, ['без неё', 'вварена']]);
  for (const v of TEN) for (let k = 0; k < 9; k++) {
    const M = vid(v), A = eyed(M, k, 1), B = eyed(M, k, 0), what = `${v} ${GLAZA[k]}`;
    Morph.val[g.id] = k; expect(a.when(M), what + ': ползунок').toBe(k > 4); Morph.reset('head');
    if (k < 5) { expect([B.V, B.F, B.T], what).toEqual([A.V, A.F, A.T]); continue; }
    expect(gone(fresh(M), B.V.slice(0, M.V.length)), what + ': край на месте').toEqual([0, 0]);
    expect(holes(B.F.flatMap(i => B.V.slice(3 * i, 3 * i + 3))), what + ': дыры').toBe(0);
    expect(B.T.length, what + ': яма тёмная').toBeGreaterThan(20);
    const light = E => { const D = new Set(E.T), L = []; for (let f = 0; f < E.F.length / 3; f++) if (!D.has(f)) L.push(E.F.slice(3 * f, 3 * f + 3).map(i => E.V.slice(3 * i, 3 * i + 3).join(' ')).join('|')); return new Set(L); }, [X, Y] = [light(A), light(B)];
    expect([...Y].filter(t => !X.has(t)).length, what + ': вокруг ямы всё как с пластиной').toBe(0);
    for (const q of EYES) { const o = rimOf(M, B.V, q), s = Math.sign(o.m[0]), D = [...new Set(B.T.flatMap(f => B.F.slice(3 * f, 3 * f + 3)))].filter(i => i >= M.V.length / 3 && B.V[3 * i] * s > 0).map(o.deep).filter(x => x > 3); expect(D.length >= 5 && D.every(x => Math.abs(x - 9) < .05), `${what}: дно на 9 мм ниже края, ${D.map(x => x.toFixed(1))}`).toBe(true); }
  }
});

test('„Глаз“: 13 видов у каждой из одиннадцати, все разные', () => {
  for (const v of TEN) { const M = vid(v), L = KINDS.map(([k, p]) => { const {V, F, T} = eyed(M, k, p), D = new Set(T); return F.flatMap((i, n) => n % 3 ? [] : [[F[n], F[n + 1], F[n + 2]].map(i => V.slice(3 * i, 3 * i + 3).map(x => x.toFixed(2)).join()).join('|') + D.has(n / 3)]).sort().join(); }); expect([L.length, new Set(L).size], v).toEqual([13, 13]); }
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
  for (const v of ['27', '28', '31', '32', '33', '33.2', '34', '35', '36']) for (const l of legsOf(v)) {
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
  for (const v of ['36', '35', '34', '33', '32', '31', '30', '27', '12', 'prev']) {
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
  for (const v of LEPKA) {
    const M = vid(v), hv = new Set(M.hv), still = i => i >= M.tail[0] || hv.has(i) || M.V[3 * i + 2] > 480;
    for (const set of [...both, corners[0], corners[15]]) {
      const X = bent(M, set), what = v + ' ' + JSON.stringify(set);
      expect(gone(M.V, X)[1], what).toBeGreaterThan(5);
      expect(gone(M.V, X, still)[0], what + ': хвост, край, голова').toBe(0);
      for (const l of legsOf(v)) {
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

test('„Горло“: у стрелки столько, сколько на подписи; подбородок, грудь и ошейник на месте', () => {
  const a = axis('Горло'), order = Morph.axes.map(a => a.name), c = Math.cos(42 * Math.PI / 180), s = Math.sin(42 * Math.PI / 180), N = [-.78, .63];
  expect([a.part, a.unit, a.start, a.min, a.max, order.indexOf('Горло') - order.indexOf('Шея тоньше')]).toEqual(['body', 'мм', 0, -30, 30, 1]);
  const span = P => [0, 1, 2].flatMap(k => { const q = P.filter((_, i) => i % 3 === k); return [Math.min(...q), Math.max(...q)]; });
  for (const v of ['0', '12', '27', '32', '33.2', '36']) {
    const M = vid(v), n = M.tail[0], axisPoint = [...Array(n).keys()].filter(i => Math.abs(M.V[3 * i]) < 1).map(i => [i, Math.hypot(home(M, i)[1] + 50 - 722, home(M, i)[2] - 542)]).reduce((m, x) => x[1] < m[1] ? x : m);
    expect(axisPoint[1], v + ': точка под углом челюсти').toBeLessThan(25);
    if (v === '36') expect([1, 2].map(k => Math.round(M.V[3 * axisPoint[0] + k]))).toEqual([685, 561]);
    const was = Collar.mesh(M.V, M.F).band;
    for (const k of [-30, 30]) {
      const X = bent(M, {[a.id]: k}), d = [1, 2].map(j => X[3 * axisPoint[0] + j] - M.V[3 * axisPoint[0] + j]), what = `${v} ${k}`;
      expect(Math.abs(d[0] * N[0] + d[1] * N[1] - k), `${what}: наружу на ${d.map(x => x.toFixed(1))}`).toBeLessThanOrEqual(2);
      expect(gone(M.V, X, i => i >= n || M.V[3 * i + 2] > 600)[0], what + ': подбородок и хвост').toBe(0);
      expect(gone(M.V, X, i => (M.V[3 * i + 1] - 591) * c + (M.V[3 * i + 2] - 452) * s < -20)[0], what + ': ниже ленты').toBe(0);
      const band = Collar.mesh(X, M.F).band, [p, q] = [was, band].map(span);
      expect(Math.max(...p.map((x, i) => Math.abs(x - q[i]))), `${what}: лента ${p.map((x, i) => (q[i] - x).toFixed(1))}`).toBeLessThanOrEqual(5);
      expect(Math.max(away(band, was), away(was, band)), what + ': лента на месте').toBeLessThanOrEqual(5);
      expect(holes([...Collar.mesh(X, M.F).body, ...band]), what + ': лента замкнута').toBe(0);
    }
  }
});

// «Локоть»: число — на сколько сустав отведён назад от прямой ноги. Она у всех, кроме 31–37: их числа — в файле сетки
const home = (M, i) => [0, 1, 2].map(c => M.V[3 * i + c] - (M.ot ? M.ot[3 * i + c] : 0));      // где эта точка у 32: по этому месту её ищут и сами ползунки (morph.js)
const elbows = M => [1, -1].map(s => { const I = [...Array(M.tail[0]).keys()].filter(i => { const [x, y, z] = home(M, i); return x * s > 70 && x * s < 90 && y > 355 && y < 367 && z > 155 && z < 190; }); expect(I.length).toBe(1); return I[0]; });      // задняя точка локтя: слева и справа

test('ползунок «Локоть»: сколько на подписи, на столько сустав и отведён назад, остальное на месте', () => {
  const a = axis('Локоть');
  expect([a.part, a.unit, a.min, a.max]).toEqual(['legs', 'мм', 0, 20]);
  expect(VIDY.map(v => [v, vid(v).lokot]).filter(q => q[1] !== undefined)).toEqual([['31', 19], ['32', 5], ['33', 5], ['33.2', 5], ['34', 5], ['35', 5], ['36', 5], ['37', 5]]);
  const near = M => i => { if (i >= M.tail[0]) return false; const [x, y, z] = home(M, i); return Math.abs(x) > 51 && y > 295 && y < 408 && z > 125 && z < 222; };
  for (const v of LEPKA) {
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

// «Круп»: число — на сколько поднят круп у корня хвоста. Хвост едет вместе с ним целиком
const tilt = (M, V) => Math.atan((back(M, V, -300) - back(M, V, -400)) / 100) * 180 / Math.PI;      // наклон крупа сбоку, градусы
test('ползунок «Круп»: край хвоста и хвост едут ровно на подпись, спина до поясницы, лапы и голова на месте', () => {
  const a = axis('Круп');
  expect([a.part, a.unit, a.min, a.max, a.start]).toEqual(['body', 'мм', -20, 40, 0]);
  for (const v of LEPKA) for (const k of [a.min, a.max]) {
    const M = vid(v), X = bent(M, {[a.id]: k}, {sabre: true}), rim = new Set(M.hv), own = i => i >= M.tail[0] || rim.has(i), off = [];
    for (let i = 0; i < M.V.length / 3; i++) if (own(i)) off.push(Math.abs(X[3 * i + 1] - M.V[3 * i + 1] - k), Math.abs(X[3 * i] - M.V[3 * i]), Math.abs(X[3 * i + 2] - M.V[3 * i + 2]));
    expect(Math.max(...off), `${v} ${k}: край и хвост едут целиком`).toBeLessThan(.01);
    expect(gone(M.V, X, i => { const [, y, z] = home(M, i); return !own(i) && (z > -240 || y < 220); })[0], `${v} ${k}: спина, лапы, голова`).toBe(0);
    expect(Morph.shift(M).y, v + ': без ползунка').toBe((M.hvost ? M.hvost[0] : 0) - 50);
    Morph.val[a.id] = k;
    expect(Morph.shift(M).y, v + ': и хвост «ползунками»').toBe((M.hvost ? M.hvost[0] : 0) - 50 + k);
    Morph.reset('body');
  }
  const M = vid('36'), up = tilt(M, bent(M, {[a.id]: 22}, {sabre: true}));
  expect(tilt(M, M.V), 'у 36 круп круче').toBeGreaterThan(29);
  expect(up > 20 && up < 25, `на 22 мм — как у Бони на фото 15, около 23°: ${up.toFixed(1)}°`).toBe(true);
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

// где у корня хвоста «ползунками» пусто: идём по оси от крупа до видимого хвоста — на ней, выше, ниже и по бокам от неё либо тело, либо хвост. dy, dz — куда хвост поставлен
const clear = (body, q, dy, dz) => {
  const sh = Tail.shape(TAIL, {...P0, ...q}), T = Tail.mesh(TAIL, sh), tail = {V: [...T].map((x, i) => x + [0, dy, dz][i % 3]), F: [...Array(T.length / 3).keys()]}, {cu} = Tail.curve(sh.ax, TAIL.sm), empty = [];
  for (let i = 0; i <= 36; i += 3) for (const [x, y] of [[0, 0], [0, .6], [0, -.6], [.6, 0], [-.6, 0]]) {
    const [z, h, hh, hw] = cu[i], p = [x * hw * (q.wr || 100) / 100, h + y * hh + dy, z + dz];
    if (!within(body, p) && !within(tail, p)) empty.push(p.map(Math.round).join(' '));
  }
  return empty;
};
const ENDS = () => [{}, ...Object.entries(Tail.LIMITS).flatMap(([k, [a, b]]) => [{[k]: a}, {[k]: b}]), ...TRIO()];      // каждый ползунок хвоста на краях и три «Пышности» вместе
test('хвост «ползунками» растёт из крупа: просвета у корня нет, как ни двигай ползунки', () => {
  const sets = ENDS();
  for (const v of ['0', '12', '26', '27', '28', '29', 'prev']) for (const [telo, l, krup = 0] of [[0], [-80], [80], [0, '', -20], [0, '', 40], ...(['27', '28'].includes(v) ? [[0, 'step'], [0, 'show']] : [])]) {
    const Q = sewn(vid(v), 'live'), B = bent(Q, {[axis('Туловище').id]: telo, [axis('Круп').id]: krup}), body = {V: l ? Bonya.legs(B, NOGI[l], v) : B, F: Q.F};
    for (const q of sets) expect(clear(body, q, krup - 50, -telo), `${v} ${l || ''} туловище ${telo} круп ${krup} ${JSON.stringify(q)}`).toEqual([]);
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
const THREE_ = require('../../vendor/three/three.min.js');
// на сколько точки поверхности P отошли от поверхности Q, мм; обе — точки по граням
const away = (P, Q) => {
  const T = P => Array.from({length: P.length / 9}, (_, i) => [0, 1, 2].map(k => new THREE_.Vector3(...P.slice(9 * i + 3 * k, 9 * i + 3 * k + 3)))), to = T(Q).map(t => new THREE_.Triangle(...t)), at = new THREE_.Vector3();
  return Math.max(...T(P).flat().map(p => Math.min(...to.map(t => t.closestPointToPoint(p, at).distanceTo(p)))));
};
const soup = (V, F) => F.flatMap(i => V.slice(3 * i, 3 * i + 3));

test('хвост «ползунками» у 30–37 пришит к крупу: вместе с телом дыр нет, как ни двигай ползунки', () => {
  const sets = [{}, ...Object.entries(Tail.LIMITS).flatMap(([k, [a, b]]) => [{[k]: a}, {[k]: b}]), ...TRIO()];
  for (const v of SEWN) for (const [l, set] of [...['', ...legsOf(v)].map(l => [l, {}]), ...(['30', '33.2', '37'].includes(v) ? [-20, 40] : []).map(k => ['', {[axis('Круп').id]: k}])]) {      // «Круп» на краях — у каждого из разных корней: приставлен к телу 25, к 33 и широкий у 33.2
    const P1 = v === '33.2' ? P332 : {...P0, L: 93, top: -1};
    const Q = sewn(vid(v), 'live'), W = fresh(Q, l || 'asis', set), V = l ? Bonya.legs(W, NOGI[l], v) : W, {F, sides, end, root} = Bonya.cut(Q), d = (Morph.legs(l || 'asis'), Object.assign(Morph.val, set), Morph.shift(Q)), up = i => [V[3 * i], V[3 * i + 1] - d.y, V[3 * i + 2] - d.z];
    for (const q of sets) {
      const T = Tail.mesh(TAIL, Tail.shape(TAIL, {...P1, ...q}), {sides: sides.map(a => a.map(up)), end: up(end), root});
      expect(holes([...soup(V, F), ...[...T].map((x, i) => x + [0, d.y, d.z][i % 3])]), `${v} ${l} ${JSON.stringify(set)} ${JSON.stringify(q)}`).toBe(0);
    }
    Morph.reset('body');
  }
  Morph.legs('asis');
});

test('хвост «ползунками» у 33.2: под корнем хвоста ничего не свисает', () => {
  const M = vid('33.2'), Q = sewn(M, 'live'), rim = new Set([...M.hv, Q.tail[0]]), y = i => Q.V[3 * i + 1];      // край хвоста и нижняя точка заплатки; был язычок от сабли до 304 мм
  expect(Math.min(...M.hv.map(i => M.V[3 * i + 1]))).toBeLessThan(310);
  expect(Math.min(...[...rim].map(y))).toBeGreaterThan(355);
});
test('37: под корнем хвоста ничего не свисает, с любым хвостом', () => {
  const [A, B] = ['36', '37'].map(vid), low = (M, Q) => Math.min(...[...M.hv, ...(Q.tail[1] < 10 ? [Q.tail[0]] : [])].map(i => Q.V[3 * i + 1]));      // край хвоста и нижняя точка заплатки под хвостом «ползунками»
  for (const t of ALLTAILS) { expect(low(A, sewn(A, t)), `36, ${t}: язычок до 304 мм`).toBeLessThan(310); expect(low(B, sewn(B, t)), t).toBeGreaterThan(355); }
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

// ---------- «Было» и «Оригинал» с теми же ползунками: поля в файлах — tools/eskizy/bylo.py
const PAIR = mix(['was', 'original'], LEGS);
test('„Было“ и „Оригинал“: без ползунков — та же собака', () => {
  // отпечаток точек и граней, как они были в 2213af3, до ползунков: «Было» выбрал заказчик, ни одна точка не сдвигается. Порядок не важен, числа — важны
  const print = ids => {
    const h = require('crypto').createHash('sha1');
    for (const id of ids) {
      const M = json(`models/${id}.json`), p = i => M.V.slice(3 * i, 3 * i + 3).join(' '), faces = [];
      for (let f = 0; f < M.F.length; f += 3) { const t = [0, 1, 2].map(k => p(M.F[f + k])), k = t.indexOf([...t].sort()[0]); faces.push([t[k], t[(k + 1) % 3], t[(k + 2) % 3]].join('|')); }
      h.update(faces.sort().join('\n') + Array.from({length: M.V.length / 3}, (_, i) => p(i)).sort().join('\n'));
    }
    return h.digest('hex');
  };
  expect([print(WAS), print(ORIGINAL)]).toEqual(['ad92963deab310c6bbbc291f0c265aca45c0a51d', '329f6aa16ad69e431a4cddb4fce6bcf71a4026fb']);
  for (const id of [...WAS, ...ORIGINAL, ...WLIVE]) { const Q = byl(id); expect(gone(Q.V, bent(Q, {}, {sabre: id.includes('-sabre-')})), id).toEqual([0, 0]); }
});

test('„Было“ и „Оригинал“: каждый ползунок двигает своё, лапы на полу', () => {
  // место точки — в стойке «Бони», y от её пола; у хвоста оно же
  const MINE = {dlina: ([, y]) => y < 330, vysota: ([, y]) => y < 130, lapy: ([, y, z]) => y < 300 && z > 0, vverh: ([, y, z]) => y > 180 && y < 465 && z > 85 && z < 415, lokot: ([x, y, z]) => Math.abs(x) > 50 && y > 290 && y < 410 && z > 120 && z < 225, bedro: ([, y, z]) => y > 230 && y < 465 && z < -99,
    telo: ([, , z]) => z < 150, krup: ([, y, z]) => z < -240 && y > 220, spina: ([, y, z]) => y > 400 && z > -265 && z < 405, ushi: ([, y, z]) => y > 900 && z > 395, grud: ([, , z]) => z > -61 && z < 441, sheya: ([, y, z]) => y > 50 && z > 329 && z < 561, gorlo: ([x, y, z]) => Math.abs(x) < 76 && y > 560 && y < 750 && z > 440 && z < 620, zhiv: ([, , z]) => z > -331 && z < 121};
  const list = Morph.axes.filter(a => a.part !== 'head');
  expect(list.filter(a => a.part !== 'tail').map(a => a.id).sort()).toEqual(Object.keys(MINE).sort());
  for (const p of PAIR) {
    const M = byl(p + '-sabre-orig'), at = i => home(M, i), tail = i => i >= M.tail[0], low = V => [0, 1, 2, 3].map(k => { let m = 9e9; for (let i = 0; i < M.tail[0]; i++) { const [x, y, z] = at(i); if (y < 80 && (x > 0) + 2 * (z > 0) === k) m = Math.min(m, V[3 * i + 1]); } return m; }), floor = low(M.V);
    expect(Math.max(...floor.map(Math.abs)), p + ': на полу').toBeLessThan(p.endsWith('asis') ? 14 : .2);      // в исходной стойке задние лапы чуть выше передних — так у неё и было
    for (const a of list) for (const k of [a.min, Morph.top(a, M)]) {
      if (k === (M[a.own] ?? a.start ?? 0)) continue;        // край и есть старт: «Локоть» 0, «Шире у корня» 100 %, «Корень выше» 0
      const X = bent(M, {[a.id]: k}, {sabre: true}), what = `${p} ${a.name} ${k}`;
      expect(gone(M.V, X)[1], what).toBeGreaterThan(3);
      expect(gone(M.V, X, i => a.part === 'tail' ? !tail(i) : !['telo', 'krup'].includes(a.id) && tail(i) || !tail(i) && !MINE[a.id](at(i)))[0], what + ': чужое').toBe(0);
      low(X).forEach((y, j) => expect(Math.abs(y - floor[j] + (a.id === 'dlina' ? k : 0)), `${what}: лапа ${j}`).toBeLessThanOrEqual(a.id === 'dlina' ? Math.abs(k) * .045 : .01));      // «Длина ног» опускает все четыре, остальные лап не отрывают
    }
  }
});

test('„Было“ и „Оригинал“: ползунки по пометкам тянут то же место, что у «Бони», в любой стойке', () => {
  // спина — ровно на подпись. Грудь и бедро у них шире «Бониных» и глубже, поэтому нога и бедро набирают не всё число: нога — от 9,5 мм из 16, бедро — от 11 из 30
  const [B, , W, T] = FOUR.map(axis);
  for (const m of ['was', 'original']) {
    const got = LEGS.map(l => {
      const M = byl(`${m}-${l}-sabre-orig`), flat = V => V.map((x, i) => x - M.ot[i]), S = flat(M.V), go = (a, k) => flat(bent(M, {[a.id]: k}));      // место точек в стойке «Бони»
      return ['min', 'max'].flatMap(j => [[(back(M, S, 100) - back(M, go(B, B[j]), 100)) / B[j], .98], ...[1, -1].flatMap(s => [[(fore(M, go(W, W[j]), s) - fore(M, S, s)) / W[j], .58], [(thigh(M, go(T, T[j]), s) - thigh(M, S, s)) / T[j], .36]])]);
    });
    got.forEach((row, k) => row.forEach(([x, min], i) => {
      expect(x > min && x < 1.02, `${m} ${LEGS[k]}, замер ${i}: ${x.toFixed(2)} от подписи`).toBe(true);
      if (min !== .36) expect(x, `${m} ${LEGS[k]}, замер ${i}: как в стойке`).toBeCloseTo(got[0][i][0], 1);
    }));
  }
});

test('„Было“ и „Оригинал“, хвост „ползунками“: дыр в крупе и просвета у корня нет', () => {
  const sets = ENDS();
  for (const p of PAIR) {
    const Q = byl(p + '-live-orig');
    expect(holes(soup(Q.V, Q.F)), p).toBe(0);
    for (const [telo, krup] of p.endsWith('asis') ? [[0, 0], [-80, 0], [80, 0], [0, -20], [0, 40]] : [[0, 0]]) for (const q of sets) expect(clear({V: bent(Q, {[axis('Туловище').id]: telo, [axis('Круп').id]: krup}), F: Q.F}, q, krup, -telo), `${p} туловище ${telo} круп ${krup} ${JSON.stringify(q)}`).toEqual([]);
  }
  expect(Morph.shift(byl('was-asis-live-orig'))).toEqual({y: 0, z: 0});
});

// ---------- ползунки «Бони» на странице
const part = (page, title) => page.locator('#pick section').filter({has: page.getByRole('heading', {name: title, exact: true})});
const knobs = (page, title) => part(page, title).locator('.knob:visible').evaluateAll(l => l.map(x => [x.querySelector('span').textContent, x.querySelector('input').value]));
const row = (page, name) => page.locator('.knob:visible').filter({has: page.getByText(name, {exact: true})});
const knob = (page, name) => row(page, name).locator('input'), says = (page, name) => row(page, name).locator('output');
const bbox = (page, tail = false) => page.evaluate(t => { const g = (t ? dog.tail : dog).children[0].geometry; g.computeBoundingBox(); return g.boundingBox; }, tail);
const LEGS_K = [['Длина ног', '0'], ['Высота лап', '0'], ['Передние лапы тоньше', '0'], ['Передняя нога вверху шире', '0'], ['Локоть', '0'], ['Бедро шире', '0']];
const SABRE_K = [['Длина', '90'], ['Толщина', '80'], ['Ширина', '90'], ['Загиб кончика', '-5'], ['Шире у корня', '150'], ['Корень выше', '20']], WAS_K = [['Длина', '100'], ['Толщина', '100'], ['Ширина', '100'], ['Загиб кончика', '0'], ['Шире у корня', '100'], ['Корень выше', '0']];      // у «Было» и «Оригинала» сабля как есть
const LIVE_K = [['Длина', '97'], ['Отвес сверху', '-8'], ['Назад внизу', '19'], ['Загиб кончика', '0'], ['Толщина у корня', '87'], ['Ширина у корня', '119'], ['Толщина на кончике', '52'], ['Ширина', '118'], ['Пышность начала', '100'], ['Пышность середины', '100'], ['Пышность низа', '100']];
const SEWN_K = [['Длина', '93'], ['Отвес сверху', '-1'], ...LIVE_K.slice(2)];      // у 30–37, кроме 33.2, пришитый хвост начинает чуть короче и отвеснее
const K332 = [['Длина', '84'], ['Отвес сверху', '2'], ['Назад внизу', '-38'], ['Загиб кончика', '0'], ['Толщина у корня', '60'], ['Ширина у корня', '105'], ['Толщина на кончике', '85'], ['Ширина', '88'], ['Пышность начала', '100'], ['Пышность середины', '115'], ['Пышность низа', '170']];      // у 33.2 висит вниз, низ пышный
const P0 = Object.fromEntries(LIVE_K.map(([, x], k) => [['L', 'top', 'bot', 'up', 'r', 'wr', 't', 'w', ...PUFF][k], +x]));      // они же — как их зовёт tail.js
const P332 = Object.fromEntries(K332.map(([, x], k) => [Object.keys(P0)[k], +x]));
const BODY_K = [['Туловище', '0'], ['Прогиб спины', '0'], ['Круп', '0'], ['Уши короче', '0'], ['Грудь меньше', '0'], ['Шея тоньше', '0'], ['Горло', '0'], ['Живот подтянуть', '0']];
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
  await opt(page, 'muzzle', 'prev');                       // ползунки морды — у всех
  await shown(page, 'bonya-step-bonya-prev');
  expect(await have()).toEqual({...all, 'Хвост': []});
  await model(page, 'was');
  await shown(page, 'was-step-bonya-orig');
  expect(await have()).toEqual({...all, 'Хвост': []});
  await opt(page, 'tail', 'live');
  await shown(page, 'was-step-live-orig');
  expect(await knobs(page, 'Хвост')).toEqual(LIVE_K);
  await noScroll(page);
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
  const keep = async (id, set) => { await shown(page, id); const mine = /^bonya/.test(id), Q = built(mine ? id.replace(/-(step2?|show2?|stand)-/, '-asis-') : id), l = id.split('-')[1], V = bent(Q, set, {sabre: true}); expect(await off(page, {...Q, V: mine && NOGI[l] ? Bonya.legs(V, NOGI[l], id.split('-')[3]) : V}), id).toBeLessThan(.01); };
  const set = {[axis('Туловище').id]: -30, [axis('Морда уже').id]: 10};
  await keep(B27, set);
  await opt(page, 'muzzle', '12');
  await keep('bonya-asis-sabre-12', set);
  await opt(page, 'legs', 'step');
  await keep('bonya-step-sabre-12', set);
  await opt(page, 'muzzle', '36');
  await keep('bonya-step-sabre-36', set);
  await opt(page, 'muzzle', 'lips');
  await keep('bonya-step-sabre-lips', set);                 // и на прежней морде
  await model(page, 'was');
  await keep('was-step-sabre-orig', set);                   // и на «Было»: у него ноги в позе уже в файле
  await expect(knob(page, 'Туловище')).toHaveValue('-30');
  await model(page, 'bonya');
  await keep('bonya-step-sabre-lips', set);
  await page.click('#boni');
  await keep('bonya-step-sabre-36', set);
  await expect(knob(page, 'Туловище')).toHaveValue('-30');
  await expect(knob(page, 'Морда уже')).toHaveValue('10');
  expect(errs).toEqual([]);
});

test('„Было“ и „Оригинал“: „сабля“ начинает со своих чисел', async ({page}) => {
  const errs = await open(page, '#was-asis-sabre-orig'), back = part(page, 'Хвост').getByRole('button', {name: 'Сбросить ползунки'}).locator('visible=true'), tail = () => knobs(page, 'Хвост');
  for (const [m, id] of [['was', 'was-asis-sabre-orig'], ['original', 'original-asis-sabre-orig']]) {
    await model(page, m);
    await shown(page, id);
    expect(await tail(), m).toEqual(WAS_K);
    await expect(says(page, 'Загиб кончика')).toHaveText('0°');
    await expect(back, m).toBeDisabled();
    expect(await off(page, built(id)), m).toBeLessThan(.01);
  }
  await opt(page, 'legs', 'show');
  await model(page, 'bonya');
  await opt(page, 'muzzle', '27');
  await shown(page, 'bonya-show-sabre-27');
  expect(await tail()).toEqual(SABRE_K);                     // у «Бони» — её числа
  await expect(back).toBeDisabled();
  await knob(page, 'Толщина').fill('100');                   // сдвинули сами — у «Было» столько же, остальные — его
  await model(page, 'was');
  await shown(page, 'was-show-sabre-orig');
  expect(await tail()).toEqual(WAS_K);
  await knob(page, 'Длина').fill('130');
  await expect(back).toBeEnabled();
  const Q = built('was-show-sabre-orig');
  expect(await off(page, {...Q, V: bent(Q, {tlen: 130}, {sabre: true})})).toBeLessThan(.01);
  await expect(knob(page, 'Шире у корня')).toHaveAttribute('max', '140');      // дальше корень под хвостом заходит в тело: сабля толще «Бониной»
  await back.click();
  expect(await tail()).toEqual(WAS_K);
  expect(await off(page, Q)).toBeLessThan(.01);
  await model(page, 'bonya');
  await shown(page, 'bonya-show-sabre-27');
  expect(await tail()).toEqual(SABRE_K);
  expect(await off(page, built('bonya-show-sabre-27'))).toBeLessThan(.01);
  await knob(page, 'Шире у корня').fill('180');              // у «Бони» — до 180; ушли к «Было» — там 140, вернулись — снова 180
  for (const [m, x] of [['was', '140'], ['bonya', '180']]) { await model(page, m); await shown(page, m === 'was' ? 'was-show-sabre-orig' : 'bonya-show-sabre-27'); await expect(says(page, 'Шире у корня')).toHaveText(x + ' %'); await expect(knob(page, 'Шире у корня')).toHaveValue(x); }
  await back.click();
  await noScroll(page);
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
  for (const [v, K] of [['33', SEWN_K], ['35', SEWN_K], ['36', SEWN_K], ['37', SEWN_K], ['32', SEWN_K], ['30', SEWN_K], ['27', LIVE_K], ['12', LIVE_K], ['prev', LIVE_K], ['33.2', K332]]) {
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

test('ползунки по пометкам: сбросили — и 36, и в ошейнике снова как была; держатся и на «Было», и на «Оригинале»', async ({page}) => {
  const errs = watch(page), all = () => page.evaluate(() => { const P = []; dog.traverse(o => { if (o.isMesh) P.push(...o.geometry.attributes.position.array); }); return P; }), move = async () => { for (const [n, x] of [['Прогиб спины', '30'], ['Высота лап', '-8'], ['Передняя нога вверху шире', '14'], ['Бедро шире', '25']]) await knob(page, n).fill(x); };
  for (const q of ['', '?collar', '?collar=gips']) {
    await page.goto('about:blank');
    await page.goto(URL_ + q);
    await shown(page, START);
    const was = await all();
    await move();
    expect((await all()).some((x, i) => Math.abs(x - was[i]) > 5), q + ': ползунки действуют').toBe(true);
    for (const t of ['Ноги', 'Тело и уши']) await part(page, t).getByRole('button', {name: 'Сбросить ползунки'}).click();
    expect(await all(), q).toEqual(was);
  }
  await strap(page, '');
  await move();
  for (const m of ['was', 'original']) {
    await model(page, m);
    const id = m + '-asis-live-orig', Q = built(id);
    await shown(page, id);
    expect(await off(page, {...Q, V: bent(Q, Object.fromEntries([['Прогиб спины', 30], ['Высота лап', -8], ['Передняя нога вверху шире', 14], ['Бедро шире', 25]].map(([n, x]) => [axis(n).id, x])))}), m).toBeLessThan(.01);
    await expect(knob(page, 'Прогиб спины')).toHaveValue('30');
  }
  await model(page, 'bonya');
  await shown(page, START);
  await expect(knob(page, 'Прогиб спины')).toHaveValue('30');      // вернулись — ползунки там же
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('37: «Круп» и «Длина ног» стоят на своих местах, «Круп» — по стойке; ушли и вернулись — они там же, сдвинутое рукой держится', async ({page}) => {
  const errs = await open(page, '', START), back = t => part(page, t).getByRole('button', {name: 'Сбросить ползунки'}), B = ['Ноги', 'Тело и уши'];
  const is = async (krup, dlina, moved = [false, false]) => {
    await expect(knob(page, 'Круп')).toHaveValue(String(krup)); await expect(knob(page, 'Длина ног')).toHaveValue(String(dlina));
    for (const k of [0, 1]) await expect(back(B[k]), B[k]).toBeEnabled({enabled: moved[k]});
  };
  const go = async (g, v, id) => { await opt(page, g, v); await shown(page, id); };
  const same = async (id, set = {}) => { const [, l, , v] = id.split('-'), Q = sewn(vid(v), 'live'), V = fresh(Q, l, set); expect(await off(page, {V: l === 'asis' ? V : Bonya.legs(V, NOGI[l], v), F: Bonya.cut(Q).F}), id).toBeLessThan(.01); };
  const K = axis('Круп').id, L = axis('Длина ног').id;
  await is(22, 30);
  await expect(says(page, 'Круп')).toHaveText('+22 мм');
  await expect(says(page, 'Длина ног')).toHaveText('+3 см');
  await expect(knob(page, 'Длина ног')).toHaveAttribute('max', '50');
  for (const [l, k] of [['step', 0], ['show', 22], ['stand', 0], [SHOW2, 22], ['asis', 22]]) {
    await go('legs', l, `bonya-${l}-live-37`);
    await is(k, 30);
    await same(`bonya-${l}-live-37`);
    expect((await page.evaluate(() => dog.tail.position.y)), l + ': хвост едет за крупом').toBe(k - 78);
  }
  await go('muzzle', '36', 'bonya-asis-live-36');
  await is(0, 0);
  await same('bonya-asis-live-36');
  await go('muzzle', '37', START);
  await is(22, 30);
  // поставили на 0 — на 0 и остаётся, в любой стойке: это 36
  await knob(page, 'Длина ног').fill('0');
  await knob(page, 'Круп').fill('0');
  await is(0, 0, [true, true]);
  await same(START, {[K]: 0, [L]: 0});
  await go('legs', 'show', 'bonya-show-live-37');
  await is(0, 0, [true, true]);
  await back('Ноги').click();
  await back('Тело и уши').click();
  await is(22, 30);
  await go('legs', 'step', 'bonya-step-live-37');
  await is(0, 30);
  await knob(page, 'Круп').fill('10');
  for (const [g, v, id] of [['legs', 'asis', START], ['muzzle', '36', 'bonya-asis-live-36'], ['muzzle', '37', START]]) { await go(g, v, id); await is(10, id.endsWith('36') ? 0 : 30, [false, true]); await same(id, {[K]: 10}); }
  await knob(page, 'Круп').fill('22');                       // вернули рукой на своё место — сбрасывать нечего, дальше он снова по стойке
  await is(22, 30);
  await go('legs', 'stand', 'bonya-stand-live-37');
  await is(0, 30);
  for (const m of ['was', 'original']) { await model(page, m); await shown(page, m + '-stand-live-orig'); await is(0, 0); expect(await off(page, built(m + '-stand-live-orig'))).toBeLessThan(.01); }
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('ползунок «Локоть»: у каждого номера начинает со своего, сдвинутый держится, «Сбросить ползунки» возвращает вылепленный', async ({page}) => {
  const errs = await open(page, '', START), back = part(page, 'Ноги').getByRole('button', {name: 'Сбросить ползунки'});
  const is = async (x, moved) => { await expect(knob(page, 'Локоть')).toHaveValue(String(x)); await expect(says(page, 'Локоть')).toHaveText(x + ' мм'); await expect(back).toBeEnabled({enabled: moved}); }, own = x => is(x, false), hand = x => is(x, true);
  await own(5);
  for (const [n, x] of [['31', 19], ['12', 0], ['32', 5], ['33', 5], ['33.2', 5], ['34', 5], ['35', 5], ['36', 5], ['37', 5]]) {
    await opt(page, 'muzzle', n);
    await opt(page, 'legs', 'asis');
    await shown(page, 'bonya-asis-live-' + n);
    await own(x);
    expect(await off(page, built('bonya-asis-live-' + n)), n).toBeLessThan(.01);
  }
  const at = (n, x) => ({...built('bonya-asis-live-' + n), V: bent(sewn(vid(n), 'live'), {[axis('Локоть').id]: x})});
  for (const x of [0, 20, 12]) { await knob(page, 'Локоть').fill(String(x)); await hand(x); expect(await off(page, at('37', x)), x + ' мм').toBeLessThan(.01); }
  for (const n of ['31', '12']) {                            // сдвинули сами — у другого номера столько же
    await opt(page, 'muzzle', n);
    await shown(page, 'bonya-asis-live-' + n);
    await hand(12);
    expect(await off(page, at(n, 12)), n).toBeLessThan(.01);
  }
  await opt(page, 'muzzle', '37');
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

test('36 в «Выставке 2»: ноги как у 35, голова своя; ушли на 33.2 и вернулись — глаз и свой хвост на месте', async ({page}) => {
  const id = 'bonya-show2-live-36', pose = v => Bonya.legs(vid(v).V.slice(), NOGI[SHOW2], v), [A, B] = ['35', '36'].map(pose);
  expect([...Array(B.length / 3).keys()].filter(i => [0, 1, 2].some(c => A[3 * i + c] !== B[3 * i + c])), 'от 35 отличаются только край ушей и глаза').toEqual(num([...EAR, ...EYES.flat()]));
  const errs = await open(page, '#' + id, id), dark = () => page.evaluate(() => dog.children[0].geometry.groups[1].count / 3), glaz = page.locator('[data-k="glaz"]');
  await expect(page.locator('#title')).toHaveText('Боня · ноги: Выставка 2 · хвост ползунками · вариант 36');
  expect(await off(page, built(id))).toBeLessThan(.01);
  expect(await knobs(page, 'Хвост')).toEqual(SEWN_K);
  await knob(page, 'Глаз').fill('4');
  expect(await dark()).toBe(4);
  await opt(page, 'muzzle', '33.2');                         // у 33.2 хвост висит вниз, глаз — тот же, что выбрали
  await shown(page, B332);
  expect(await knobs(page, 'Хвост')).toEqual(K332);
  expect(await dark()).toBe(4);
  await opt(page, 'muzzle', '27');                           // а у 27 ползунка «Глаз» нет
  await shown(page, 'bonya-show2-live-27');
  await expect(glaz).toBeHidden();
  expect(await dark()).toBe(0);
  await opt(page, 'muzzle', '36');
  await shown(page, id);
  expect(await knobs(page, 'Хвост')).toEqual(SEWN_K);
  await expect(knob(page, 'Глаз')).toHaveValue('4');
  expect(await dark()).toBe(4);
  await knob(page, 'Глаз').fill('1');
  for (const t of [...TAILS, 'live']) { await opt(page, 'tail', t); await shown(page, `bonya-show2-${t}-36`); expect(await off(page, built(`bonya-show2-${t}-36`)), t).toBeLessThan(.01); }
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('ползунки «Глаз» и «Пластина в глазу»: подпись словом, темнеют только глаза; у других собак их нет, вернулись — выбранное на месте', async ({page}) => {
  const errs = await open(page, '', START), back = part(page, 'Морда').getByRole('button', {name: 'Сбросить ползунки'}), any = page.locator('[data-k="glaz"]'), weld = page.locator('[data-k="plita"]');
  const is = async k => { await expect(knob(page, 'Глаз')).toHaveValue(String(k)); await expect(says(page, 'Глаз')).toHaveText(GLAZA[k]); await expect(knob(page, 'Глаз')).toHaveAttribute('aria-valuetext', GLAZA[k]); };
  const black = () => page.evaluate(() => { const g = dog.children[0].geometry, {start, count} = g.groups[1], P = g.attributes.position; return {n: count / 3, eyes: [...Array(count).keys()].every(i => { const [x, y, z] = [P.getX(start + i), P.getY(start + i), P.getZ(start + i)]; return Math.abs(x) > 15 && Math.abs(x) < 60 && y > 815 && y < 855 && z > 550 && z < 595; })}; });
  const at = (v, t, k, p = 1) => { const Q = sewn(vid(v), t); return eyed({...Q, F: t === 'live' && SEWN.includes(v) ? Bonya.cut(Q).F : Q.F}, k, p); };      // как должна выглядеть стойка
  expect(await knobs(page, 'Морда')).toEqual([...HEAD_K, ['Глаз', '1']]);
  await is(1);
  await expect(back).toBeDisabled();
  for (const k of [0, 2, 3, 4, 5, 6, 7, 8]) {
    await knob(page, 'Глаз').fill(String(k));
    await is(k);
    await expect(back).toBeEnabled();
    await expect(weld, GLAZA[k]).toBeVisible({visible: k > 4});
    expect(await off(page, at('37', 'live', k)), GLAZA[k]).toBeLessThan(.01);
    expect((await black()).n, GLAZA[k]).toBe(k === 4 ? 4 : 0);
  }
  // пластину вынули: форма та же, в ней темно
  await expect(says(page, 'Пластина в глазу')).toHaveText('вварена');
  await knob(page, 'Пластина в глазу').fill('0');
  await expect(says(page, 'Пластина в глазу')).toHaveText('без неё');
  for (const k of [8, 7, 6, 5]) {
    await knob(page, 'Глаз').fill(String(k));
    const E = at('37', 'live', k, 0);
    expect(await off(page, E), GLAZA[k]).toBeLessThan(.01);
    expect(await black(), GLAZA[k]).toEqual({n: E.T.length, eyes: true});
  }
  // слова помещаются в свою колонку, ползунок рядом с ними не пропадает
  for (const k of [1, 3, 4, 5, 6, 7, 8]) {
    await knob(page, 'Глаз').fill(String(k));
    for (const n of ['Глаз', ...(k > 4 ? ['Пластина в глазу'] : [])]) {
      expect(await says(page, n).evaluate(o => o.scrollWidth - o.clientWidth), `${n}: ${GLAZA[k]}`).toBeLessThanOrEqual(0);
      expect((await knob(page, n).boundingBox()).width, `${n}: ${GLAZA[k]}`).toBeGreaterThan(70);
    }
  }
  await noScroll(page);
  // «тёмный» и яма — с любым хвостом и ногами только глаза; у 33.2 хвост пришит иначе, номера граней там сдвигаются
  for (const v of ['37', '33.2']) for (const k of [4, 6]) for (const t of ALLTAILS) {
    await opt(page, 'muzzle', v); await opt(page, 'legs', 'asis'); await opt(page, 'tail', t); await shown(page, `bonya-asis-${t}-${v}`); await knob(page, 'Глаз').fill(String(k));
    const E = at(v, t, k, 0);
    expect(await black(), `${v} ${t} ${GLAZA[k]}`).toEqual({n: E.T.length, eyes: true});
    expect(await off(page, E), `${v} ${t} ${GLAZA[k]}`).toBeLessThan(.01);
  }
  const n = (await black()).n;
  await opt(page, 'legs', 'step');
  await shown(page, 'bonya-step-bonya-33.2');
  expect(await black()).toEqual({n, eyes: true});
  // у других вариантов и моделей ползунка нет и глаза свои; вернулись — выбранный на месте
  await opt(page, 'muzzle', '27');
  await shown(page, 'bonya-step-bonya-27');
  await expect(any).toBeHidden();
  await expect(weld).toBeHidden();
  await expect(back, 'сдвинуты только спрятанные ползунки — сбрасывать нечего').toBeDisabled();
  expect((await black()).n).toBe(0);
  expect(await off(page, built('bonya-step-bonya-27'))).toBeLessThan(.01);
  await model(page, 'was');
  await shown(page, 'was-step-bonya-orig');
  await expect(any).toBeHidden();
  expect((await black()).n).toBe(0);
  await model(page, 'bonya');
  await shown(page, 'bonya-step-bonya-27');
  await opt(page, 'legs', 'asis');
  await opt(page, 'tail', 'live');
  await opt(page, 'muzzle', '37');
  await shown(page, START);
  await is(6);
  await expect(knob(page, 'Пластина в глазу')).toHaveValue('0');
  expect((await black()).eyes).toBe(true);
  await back.click();
  await is(1);
  await expect(weld).toBeHidden();
  await expect(back).toBeDisabled();
  expect(await off(page, built(START))).toBeLessThan(.01);
  // у остальных, кроме 36, начало — яма, своя
  await opt(page, 'muzzle', '35');
  await shown(page, 'bonya-asis-live-35');
  await is(0);
  await expect(back).toBeDisabled();
  expect(await off(page, built('bonya-asis-live-35'))).toBeLessThan(.01);
  expect(errs).toEqual([]);
});

test('„Сравнить“ и „Глаз“: слева собака со своим глазом, крутим только правую', async ({page}) => {
  const errs = await open(page, '', START), eyes = q => page.evaluate(q => (q ? left : dog).children[0].geometry.groups[1].count / 3, q);
  await knob(page, 'Глаз').fill('5');
  await knob(page, 'Пластина в глазу').fill('0');
  const n = await eyes(false);
  expect(n).toBeGreaterThan(0);
  await page.click('#cmp');
  await knob(page, 'Глаз').fill('1');
  expect([await eyes(true), await eyes(false)]).toEqual([n, 0]);
  expect(errs).toEqual([]);
});

test('ползунки морды: «Губы раздельно» и «Горбинка убрать» работают у 0, у прежней морды и у «Было», значения держатся', async ({page}) => {
  const errs = await open(page, '#' + B27), set = {[axis('Губы раздельно').id]: 8, [axis('Горбинка убрать').id]: 100};
  await knob(page, 'Губы раздельно').fill('8');
  await knob(page, 'Горбинка убрать').fill('100');
  for (const [press, id] of [[() => opt(page, 'muzzle', '0'), 'bonya-asis-sabre-0'], [() => opt(page, 'muzzle', 'lips'), 'bonya-asis-sabre-lips'], [() => model(page, 'was'), 'was-asis-sabre-orig']]) {
    await press();
    await shown(page, id);
    await expect(knob(page, 'Губы раздельно'), id).toBeEnabled();
    await expect(knob(page, 'Губы раздельно'), id).toHaveValue(id.endsWith('-0') ? '8' : '7');      // у прежней головы ползунок кончается на 7
    const Q = built(id);
    expect(await off(page, {...Q, V: bent(Q, set, {sabre: true})}), id).toBeLessThan(.01);
    expect(await off(page, Q), id + ': форма другая').toBeGreaterThan(1);
  }
  await model(page, 'bonya');
  await opt(page, 'muzzle', '27');
  await shown(page, B27);
  await expect(knob(page, 'Губы раздельно'), 'вернулись — выбранное на месте').toHaveValue('8');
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
