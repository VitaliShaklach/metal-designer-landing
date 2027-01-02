// Ползунки собак: форма меняется прямо в браузере, сдвигом точек по формулам. 0 — ровно как вылеплено, в обе стороны от него — меньше и больше;
// у хвоста «саблей», «Локтя» и «Глаза» начальные значения — те, с которыми они вылеплены, у каждого вида свои (cast). У 37 «Круп» и «Длина ног» с порога сдвинуты от вылепленного: поле start его файла (base). Сетка — с пришитым хвостом; у «Бони» она в стойке, другие ноги прибавляются после (bonya.js).
// Формулы — в координатах x, y + 50, z: тело «Бони» опущено на 50 мм, а подобраны они на прежней высоте. У «Было» и «Оригинала» высота прежняя и ноги в файле уже в позе: место точки в стойке «Бони» — в поле ot их файлов.
const Morph = (() => {
  const UP = 50;
  const cl = x => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lin = (x, P) => { if (x <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [a, p] = P[i - 1], [b, q] = P[i]; return p + (q - p) * (x - a) / (b - a); } return P[P.length - 1][1]; };
  const TOP = [[536, 927.8], [560, 912.1], [572, 904.7], [584, 891.1], [596, 873.7], [608, 862.2], [620, 854.8], [632, 847.9], [644, 843.5], [656, 839.1], [668, 833], [680, 826.5], [692, 820.9]];      // верх морды по оси; у голов 0, прежних, «Было» и «Оригинала» он свой — поле nos их файлов
  const HUMP = [[550, 0], [608, 0], [653, -3.8], [676, -1.9], [684, 0]];                          // горбинка: сколько опустить до прямой; ноздрей не трогает
  const XC = [[570, 38], [600, 36.5], [611, 36.6], [637, 30], [653, 21.8], [663, 9.6], [670, 0]];   // край верхней губы снизу: |x| по длине
  const arc = (y, R) => { const e = cl((807.6 - y) / 55.6); return 702.4 - R + R * Math.sqrt(1 - e * e); };      // перед морды: от кончика носа (y 807.6, z 702.4) вниз до губы (y 752)
  const yc = z => lin(z, [[-400, 520], [0, 525], [200, 560], [350, 620], [450, 740], [550, 820]]);   // ось туловища
  // у этих ползунков число — ровно в том месте, где на снимке проведена черта
  const SAG = [[-260, 0], [-200, .06], [-160, .22], [-120, .5], [-60, .68], [0, .89], [40, .98], [80, 1], [120, 1], [160, .94], [220, .82], [260, .69], [300, .46], [340, .24], [400, 0]];      // прогиб спины вдоль тела: форма — та, что была у варианта 30
  const ARM = [[235, 0], [303, .35], [327, .7], [373, 1.07], [416, 1.38], [445, 1.1], [465, .7], [482, .35], [510, 0]];      // передняя нога спереди: черта — 316 мм от пола, книзу сужается, как у Бони
  const THIGH = [[285, 0], [400, 1.07], [440, 1.07], [510, 0]];      // бедро сбоку: черта — 350–365 мм от пола, к скакательному и к крупу сходит на нет
  const ELBOW = [[345, 0], [396, .79], [409, 1], [415, 1], [428, .68], [438, .57], [446, .25], [458, 0]];      // локоть: задняя точка сустава — 360 мм от пола
  const KRUP = [[-394, 1], [-370, .88], [-332, .55], [-294, .12], [-250, 0]];      // круп вдоль тела: у корня хвоста поднят целиком, к пояснице сходит на нет
  const GORLO = [722, 542, -.78, .63];      // горло под углом челюсти: середина (y, z) и куда от него наружу
  const edge = x => Math.min(1, Math.max(-1, x));            // −1 — один край ноги, 1 — другой
  const pinch = (p, v, w, side) => { const c = yc(p[2]); if (p[1] < c) v[1] += (c - p[1]) * w; v[0] -= p[0] * side * w; };      // к оси туловища: снизу вверх и с боков

  // go(p, v, k, i, X): p — исходная точка, v — куда она уходит, k — значение, i — её номер, X — что знаем об этой сетке (about)
  const axes = [
    // лапы тянем от пола до 330 мм, тело и хвост на месте: от пола зависит, на сколько опустится лапа
    {id: 'dlina', part: 'legs', name: 'Длина ног', min: -50, max: 50, step: 5, unit: 'см', vary: true, go: (p, v, k, i, X) => { if (!X.tail(i)) v[1] -= k * (1 - cl((p[1] - UP - X.pol) / (330 - X.pol))); }},
    // пальцы выше или ниже: стопа тянется от своего низа, он на месте, поэтому лапа стоит на полу и в других позах; выше пальцев сходит на нет
    {id: 'vysota', part: 'legs', name: 'Высота лап', min: -12, max: 15, step: 1, unit: 'мм', go: (p, v, k, i, X) => { const h = p[1] - X.low[i]; if (h < 130) v[1] += k * cl(h / 24) * (1 - ss(45, 130, h)); }},
    {id: 'lapy', part: 'legs', name: 'Передние лапы тоньше', min: -25, max: 30, step: 5, unit: '%', go: (p, v, k, i, X) => {      // к оси своей лапы; низ лапы как был
      const x = X.os[2 * i], z = X.os[2 * i + 1]; if (x !== x || p[2] < 0) return;
      const w = k / 100 * ss(110, 250, p[1]) * (1 - ss(318, 342, p[1])); v[0] -= (p[0] - x) * w; v[2] -= (p[2] - z) * w; }},
    // наружу и внутрь поровну; к середине груди сходит на нет
    {id: 'vverh', part: 'legs', name: 'Передняя нога вверху шире', min: -16, max: 24, step: 2, unit: 'мм', go: (p, v, k) => {
      const x = Math.abs(p[0]); v[0] += Math.sign(p[0]) * k / 2 * edge((x - 72) / 20) * lin(p[1], ARM) * ss(6, 34, x) * ss(90, 165, p[2]) * (1 - ss(330, 410, p[2])); }},
    // сустав уходит назад и чуть наружу, изнутри нога на месте. Число — на сколько он отведён от прямой ноги; у вида он уже вылеплен с каким-то своим, own — где оно в файле сетки, нет его — 0
    {id: 'lokot', part: 'legs', name: 'Локоть', min: 0, max: 20, step: 1, unit: 'мм', own: 'lokot', start: null, go: (p, v, k) => {
      const w = k * lin(p[1], ELBOW) * ss(51, 59, Math.abs(p[0])) * ss(125, 158, p[2]) * (1 - ss(187, 222, p[2])); v[2] -= w; v[0] += Math.sign(p[0]) * w / 4; }},
    // вперёд и назад поровну; хвост, его край и промежность на месте, живот впереди тянется следом
    {id: 'bedro', part: 'legs', name: 'Бедро шире', min: -30, max: 40, step: 5, unit: 'мм', go: (p, v, k, i, X) => {
      if (p[2] >= -100) return;
      const t = edge((p[2] + 350) / 60), q = k > 0 ? Math.max(0, -t) : 0;      // назад расширяем только снаружи: изнутри вплотную хвост
      v[2] += k / 2 * t * lin(p[1], THIGH) * ss(12 + 48 * q, 45 + 43 * q, Math.abs(p[0])) * (1 - ss(-215, -100, p[2])) * ss(15, 70, X.near(i)); }},
    // зад, задние лапы и хвост едут целиком, туловище между лапами тянется
    {id: 'telo', part: 'body', name: 'Туловище', min: -80, max: 80, step: 10, unit: 'см', go: (p, v, k) => { v[2] -= k * cl((150 - p[2]) / 390); }},
    // верх спины вниз (или вверх), бока — тем меньше, чем ниже; живот, круп и хвост на месте
    {id: 'spina', part: 'body', name: 'Прогиб спины', min: -20, max: 60, step: 5, unit: 'см', go: (p, v, k, i, X) => { if (!X.tail(i)) v[1] -= k * lin(p[2], SAG) * (1 - ss(45, 170, lin(p[2], X.top) - p[1])); }},
    // хвост и край под ним едут целиком, верх крупа — чем дальше от хвоста, тем меньше, книзу сходит на нет: бёдра на месте. Число — у корня хвоста
    {id: 'krup', part: 'body', name: 'Круп', min: -20, max: 40, step: 2, unit: 'мм', vary: true, go: (p, v, k, i, X) => {
      v[1] += k * (X.tail(i) ? 1 : Math.max(1 - ss(0, 120, X.near(i)), lin(p[2], KRUP) * (1 - ss(60, 190, lin(p[2], X.top) - p[1])))); }},
    {id: 'ushi', part: 'body', name: 'Уши короче', min: -20, max: 30, step: 2, unit: 'мм', go: (p, v, k) => { if (p[1] > 955 && p[2] > 400 && p[2] < 530) v[1] -= k * (p[1] - 955) / 97; }},
    {id: 'grud', part: 'body', name: 'Грудь меньше', min: -20, max: 30, step: 5, unit: '%', go: (p, v, k) => pinch(p, v, k / 100 * ss(-60, 80, p[2]) * (1 - ss(360, 440, p[2])) * ss(300, 380, p[1]), .6)},
    // пальцы передних лап стоят так же далеко впереди, как шея, а в шаге и дальше: ниже 200 мм не трогаем
    {id: 'sheya', part: 'body', name: 'Шея тоньше', min: -15, max: 20, step: 5, unit: '%', go: (p, v, k) => pinch(p, v, k / 100 * ss(330, 440, p[2]) * (1 - ss(470, 560, p[2])) * (1 - ss(800, 890, p[1])) * ss(100, 200, p[1]), 1)},
    // горло под углом челюсти: наружу от его линии — больше, внутрь — меньше. s — место вдоль горла, к подбородку больше, d — глубина в шею.
    // Подбородок и грудь на месте, лента ошейника — до 5 мм: к ней гаснет раньше, чем шея доходит до её края
    {id: 'gorlo', part: 'body', name: 'Горло', min: -30, max: 30, step: 5, unit: 'мм', go: (p, v, k) => {
      const [cy, cz, ny, nz] = GORLO, y = p[1] - cy, z = p[2] - cz, s = y * nz - z * ny, d = -(y * ny + z * nz);
      const w = k * (s > 0 ? 1 - ss(25, 64, s) : 1 - ss(25, 80, -s)) * (1 - ss(25, 75, Math.abs(p[0]))) * (1 - ss(30, 80, d)); v[1] += ny * w; v[2] += nz * w; }},
    {id: 'zhiv', part: 'body', name: 'Живот подтянуть', min: -15, max: 30, step: 5, unit: '%', go: (p, v, k) => pinch(p, v, k / 100 * ss(-330, -200, p[2]) * (1 - ss(0, 120, p[2])) * ss(300, 360, p[1]), .4)},
    {id: 'uzhe', part: 'head', name: 'Морда уже', min: -15, max: 15, step: 1, unit: '%', go: (p, v, k) => { v[0] -= p[0] * k / 100 * ss(560, 620, p[2]) * ss(690, 740, p[1]); }},
    {id: 'gorb', part: 'head', name: 'Горбинка убрать', min: -100, max: 100, step: 10, unit: '%', go: (p, v, k, i, X) => { const t = lin(p[2], X.nos.top); v[1] += k / 100 * lin(p[2], X.nos.hump) * ss(t - 40, t - 8, p[1]) * (p[1] > 770); }},
    {id: 'kor', part: 'head', name: 'Морда короче', min: -16, max: 16, step: 2, unit: 'мм', go: (p, v, k) => { v[2] -= k * cl((p[2] - 590) / 112) * ss(690, 740, p[1]); }},
    // кончик носа на месте, низ губы ходит вперёд и назад, всё впереди z 540 тянется за ним. 45 — радиус, как вылеплено
    {id: 'krut', part: 'head', name: 'Крутость морды', min: -10, max: 10, step: 2, unit: 'мм', go: (p, v, k) => {
      if (p[1] < 690 || p[1] > 813.6 || p[2] <= 540) return;
      v[2] += ss(690, 715, p[1]) * (1 - ss(805.6, 813.6, p[1])) * (p[2] - 540) * ((arc(p[1], 45 - k) - 540) / (arc(p[1], 45) - 540) - 1); }},
    // край верхней губы уходит внутрь и вверх, низ морды под ним — вниз. Точки края у каждой головы свои — поле guba её файла; skladka — что уходит вместе с ними. gubyDo — у каких голов ползунок кончается раньше: дальше грани у рта заворачиваются
    {id: 'guby', part: 'head', name: 'Губы раздельно', min: -6, max: 12, upto: 'gubyDo', step: 1, unit: 'мм', go: (p, v, k, i, X) => {
      if (X.guba.has(i)) { const d = [-p[0], 790 - p[1], 640 - p[2]], n = Math.hypot(...d); for (let c = 0; c < 3; c++) v[c] += d[c] / n * k / 2; return; }
      if (p[1] > 764 || p[2] < 566 || p[2] > 672) return;
      const w = k / 2 * ss(2, 7, lin(p[2], XC) - Math.abs(p[0])) * ss(566, 584, p[2]) * (1 - ss(640, 668, p[2])); v[1] -= w; v[0] -= Math.sign(p[0]) * w * .4; }},
    // какой глаз: в положениях 0–4 внутри глазницы четыре точки, у каждого глаза они стоят по-своему; с 5 (WELD) вместо них — заплатка с пластиной, её ставит eye. Всё это — в файле сетки (glaza), own — каким глаз вылеплен; у вида без glaza (need) ползунка нет
    {id: 'glaz', part: 'head', name: 'Глаз', min: 0, max: 8, step: 1, names: ['яма', 'как у коня', 'с веком', 'выпуклый', 'тёмный', 'вся глазница', 'срезан с боков', 'срезан с боков и сверху', 'круглый под веком'], own: 'glaz', start: null, need: 'glaza', go: (p, v, k, i, X) => {
      const j = X.eye.at.get(i), d = X.eye.d[X.eye.own + k]; if (d && j !== undefined) for (let c = 0; c < 3; c++) v[c] += d[3 * j + c]; }},
    // вварена в глаз пластина или глазница той же формы пустая и тёмная; у глаз 0–4 пластины нет, там (when) ползунок спрятан
    {id: 'plita', part: 'head', name: 'Пластина в глазу', min: 0, max: 1, step: 1, names: ['без неё', 'вварена'], start: 1, need: 'glaza', when: M => kind(M) >= WELD},
    // хвост «саблей»: формула одна на все шесть — sabre. start — как вылеплена сабля «Бони»; у «Было» и «Оригинала» она как есть, их числа — в файле сетки (own)
    {id: 'tlen', own: 'tlen', part: 'tail', name: 'Длина', min: 60, max: 140, step: 5, unit: '%', start: 90},
    {id: 'tthick', own: 'tthick', part: 'tail', name: 'Толщина', min: 50, max: 150, step: 5, unit: '%', start: 80},
    {id: 'twide', own: 'twide', part: 'tail', name: 'Ширина', min: 50, max: 150, step: 5, unit: '%', start: 90},
    {id: 'tbend', own: 'tbend', part: 'tail', name: 'Загиб кончика', min: -60, max: 60, step: 5, unit: '°', start: -5},
    {id: 'troot', own: 'troot', part: 'tail', name: 'Шире у корня', min: 100, max: 180, tight: 140, step: 10, unit: '%', start: 150},      // к середине хвоста — как было. tight — у «Было» и «Оригинала»: сабля у них толще, с 150 % корень под хвостом заходит в тело
    {id: 'tup', own: 'tup', part: 'tail', name: 'Корень выше', min: 0, max: 80, upto: 'tupDo', step: 5, unit: 'мм', start: 20},             // поднимаем по крупу, кончик на месте. tupDo — у 37 до 70: язычка под хвостом у неё нет, и дальше там заворачиваются грани
  ].map(a => ({start: 0, ...a}));
  const WELD = 5, kind = M => val.glaz ?? M.glaz;            // с какого положения глаз — заплатка; какой глаз у сетки M сейчас
  const cast = (a, M) => (a.own && M ? M[a.own] : null) ?? a.start ?? 0;      // с каким числом сетка M вылеплена: own — где оно в её файле; нет его — start
  let pose = 'asis'; const legs = l => { pose = l; };        // какая сейчас стойка: «Круп» у 37 начинает в каждой со своего
  // с чего ползунок начинает, пока его не трогали: число из start файла — одно на все стойки или по стойкам (какой нет — 0); нет его — как вылеплено. Такие ползунки помечены vary
  const base = (a, M) => { const s = a.vary && M && M.start ? M.start[a.id] : undefined; return s === undefined ? cast(a, M) : typeof s === 'object' ? s[pose] ?? 0 : s; };
  const TAIL = axes.filter(a => a.part === 'tail');          // ползунки хвоста «саблей»
  const top = (a, M) => a.tight && M && M.telo === 'bylo' ? a.tight : a.upto && M && M[a.upto] || a.max;      // до какого числа ползунок ходит у сетки M
  const now = (a, M) => Math.min(val[a.id] ?? base(a, M), top(a, M));              // где он стоит
  const val = {}, reset = part => axes.forEach(a => { if (!part || a.part === part) val[a.id] = a.own || a.vary ? null : a.start; });      // null — ползунок не трогали: у каждого вида он на своём месте
  reset();

  // у 33–37 стан другой: спина, голова и лапы стоят не там, где у 32, а формулы выше подобраны по нему. Поэтому место точки берём у 32 (ot — на сколько она от него ушла,
  // у пришитого хвоста — hvost), а сдвиг прибавляем к самой сетке. У остальных видов место точки — их собственное
  const plain = M => M.ot ? M.V.map((x, i) => x - (i < M.ot.length ? M.ot[i] : [0, ...M.hvost][i % 3])) : M.V;
  // что знаем о сетке: V — точки, по которым считаем (plain), край верхней губы, верх носа (nos), ось каждой лапы — середина этой лапы на высоте точки,
  // top — верх спины по оси [z, y], low — низ своей лапы, near — далеко ли до края хвоста, eye — где стоят точки глаз
  const known = new WeakMap();
  const about = M => {
    if (known.has(M)) return known.get(M);
    const V = plain(M), n = V.length / 3, [t0, tn] = M.tail, tail = i => i >= t0 && i < t0 + tn, y = i => V[3 * i + 1] + UP, guba = new Set([...M.guba || [], ...M.skladka || []]), nos = M.nos || {top: TOP, hump: HUMP}, os = new Float64Array(2 * n).fill(NaN), L = [], leg = i => (V[3 * i] > 0) + 2 * (V[3 * i + 2] > 0);
    for (let i = 0; i < n; i++) if (!tail(i) && y(i) < 340 && Math.abs(V[3 * i]) > 36.9 && V[3 * i + 2] > -545) L.push(i);
    for (const i of L) {
      let x = 0, z = 0, c = 0;
      for (const j of L) if (leg(j) === leg(i) && Math.abs(y(j) - y(i)) < 20) { x += V[3 * j]; z += V[3 * j + 2]; c++; }
      os[2 * i] = x / c; os[2 * i + 1] = z / c;
    }
    const top = [], low = new Float64Array(n).fill(NaN), min = [9e9, 9e9, 9e9, 9e9], paw = i => !tail(i) && y(i) < 180 + (M.pol || 0);
    for (let i = 0; i < n; i++) {
      if (paw(i)) min[leg(i)] = Math.min(min[leg(i)], y(i));
      if (!tail(i) && Math.abs(V[3 * i]) < 1 && y(i) > yc(V[3 * i + 2]) + 20) top.push([V[3 * i + 2], y(i)]);
    }
    for (let i = 0; i < n; i++) if (paw(i)) low[i] = min[leg(i)];
    top.sort((a, b) => a[0] - b[0]);
    const near = i => tail(i) ? 0 : Math.min(...M.hv.map(j => Math.hypot(...[0, 1, 2].map(c => V[3 * i + c] - V[3 * j + c]))));
    const eye = M.glaza && {own: M.glaz, d: M.glaza.d, at: new Map(M.glaza.i.map((i, j) => [i, j]))};
    const X = {V, guba, nos, os, tail, top, low, near, eye, pol: M.pol || 0}; known.set(M, X); return X;
  };
  // собака с тем глазом, что выбран: точки и грани до ползунков, T — номера тёмных граней. F — её грани, хвост уже пришит: у пришитого часть граней убрана, и номера после них другие.
  // Глаза 1–4 — те же точки, у ямы только повёрнуты рёбра (rebra: номер грани и её точки), чтобы глазное яблоко было ровным. С 5 — заплатка plita: грани cut убрать, точки V и грани F добавить (−1−k — новая точка k), последние dark граней тёмные.
  // Новые точки — в самом конце, после хвоста: к хвосту они не относятся (tail). ot у них — с края глазницы, с ближних точек больше
  const made = new WeakMap();                                // последняя такая сетка: ползунки двигают часто, а глаз меняют редко
  const eye = (M, F = M.F) => {
    const g = M.glaza, k = kind(M), p = g && k >= WELD && g.plita[2 * (k - WELD) + (val.plita ? 0 : 1)], was = made.get(M);
    if ((!g || k === M.glaz) && F === M.F) return M;
    if (was && was.k === k && was.p === p && was.n === F.length) return was.E;
    let E = {...M, F};
    if (g && !p && k !== M.glaz) { const G = F.slice(), R = k && g.rebra || []; for (let i = 0; i < R.length; i += 4) for (let c = 0; c < 3; c++) G[3 * R[i] + c] = R[i + 1 + c]; E = {...M, F: G, ...(k === 4 ? {T: g.T} : {})}; }
    if (p) {
      const n = M.V.length / 3, gone = new Set(p.cut), G = F.filter((_, i) => !gone.has((i - i % 3) / 3)), add = p.F.map(i => i < 0 ? n - 1 - i : i), all = (G.length + add.length) / 3;
      E = {...M, V: [...M.V, ...p.V], F: [...G, ...add], ...(p.dark ? {T: Array.from({length: p.dark}, (_, i) => all - p.dark + i)} : {})};
      if (M.ot) {
        const rim = [...new Set(p.F.filter(i => i >= 0))], ot = [];
        for (let i = 0; i < p.V.length; i += 3) { const w = rim.map(j => 1 / (.1 + [0, 1, 2].reduce((s, c) => s + (p.V[i + c] - M.V[3 * j + c]) ** 2, 0))), sum = w.reduce((a, b) => a + b); for (let c = 0; c < 3; c++) ot.push(rim.reduce((s, j, n) => s + M.ot[3 * j + c] * w[n], 0) / sum); }
        E.ot = [...M.V.map((_, i) => i < M.ot.length ? M.ot[i] : [0, ...M.hvost][i % 3]), ...ot];
      }
    }
    made.set(M, {k, p, n: F.length, E}); return E;
  };

  // хвост «саблей»: точку раскладываем на «где по оси» и «насколько в сторону от неё»; ось тянем (длина) и гнём (загиб к кончику нарастает), поперёк — масштаб:
  // толщина в плоскости сбоку, ширина — по x. У корня толщина и ширина как были: хвост не отрывается. Длина, а у толщины и ширины только прибавка
  // набирают силу от 60 до 180 мм от корня: иначе короткий, толстый или широкий хвост заходит в тело
  const CL = (() => {                                        // ось хвоста сбоку (z, y) от корня к кончику, равные шаги
    const P = [[-380, 500], [-405, 490], [-470, 462], [-520, 391], [-560, 335], [-610, 288], [-670, 262], [-730, 237], [-790, 232], [-840, 226]], d = [0], N = 48, Q = [];
    for (let i = 1; i < P.length; i++) d.push(d[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    for (let k = 0, j = 1; k <= N; k++) { const t = d[d.length - 1] * k / N; while (j < P.length - 1 && d[j] < t) j++; const f = (t - d[j - 1]) / (d[j] - d[j - 1]); Q.push([0, 1].map(c => P[j - 1][c] + (P[j][c] - P[j - 1][c]) * f)); }
    const l = Q.slice(1).map((q, i) => Math.hypot(q[0] - Q[i][0], q[1] - Q[i][1])), u = [0]; for (const x of l) u.push(u[u.length - 1] + x);
    return {Q, l, u, S: u[N]};
  })();
  const sabre = (p, t, t0) => {                              // p — точка хвоста до ползунков, t — их значения, t0 — с чего они начинают; ответ — где она с ними
    const {Q, l, u: U, S} = CL, B = -t.tbend * Math.PI / 180; let bi = 0, bt = 0, bd = Infinity;
    const far = (id, s, both) => t0[id] / 100 + (t[id] - t0[id]) / 100 * (both || t[id] > t0[id] ? ss(60, 180, s) : 1);
    for (let i = 0; i < Q.length - 1; i++) {
      const az = Q[i + 1][0] - Q[i][0], ay = Q[i + 1][1] - Q[i][1], qz = p[2] - Q[i][0], qy = p[1] - Q[i][1];
      let f = (qz * az + qy * ay) / (l[i] * l[i]); if (i > 0) f = Math.max(0, f); if (i < Q.length - 2) f = Math.min(1, f);
      const dd = (qz - az * f) ** 2 + (qy - ay * f) ** 2; if (dd < bd) { bd = dd; bi = i; bt = f; }
    }
    const h = l[bi], tz = (Q[bi + 1][0] - Q[bi][0]) / h, ty = (Q[bi + 1][1] - Q[bi][1]) / h, cz = Q[bi][0] + tz * h * bt, cy = Q[bi][1] + ty * h * bt;      // касательная старой оси и точка на ней
    const a = (p[2] - cz) * tz + (p[1] - cy) * ty, b = (p[2] - cz) * -ty + (p[1] - cy) * tz;
    let z = Q[0][0], y = Q[0][1], nz = tz, ny = ty;          // новая ось — по шагам до нужного
    for (let i = 0; i <= bi; i++) {
      const oz = (Q[i + 1][0] - Q[i][0]) / l[i], oy = (Q[i + 1][1] - Q[i][1]) / l[i], f = B * (U[i] + l[i] / 2) / S, c = Math.cos(f), s = Math.sin(f); nz = oz * c - oy * s; ny = oz * s + oy * c;
      const step = l[i] * far('tlen', U[i] + l[i] / 2, true) * (i < bi ? 1 : bt); z += nz * step; y += ny * step;
    }
    const s = U[bi] + bt * h, r = ss(0, 70, s), g = 1 + (t.troot / 100 - 1) * (1 - ss(60, 300, s)), L = far('tlen', s, true), T = (1 + (far('tthick', s) - 1) * r) * g, W = (1 + (far('twide', s) - 1) * r) * g;
    return [p[0] * W, y + ny * a * L + nz * b * T + t.tup * (1 - ss(60, 380, s)), z + nz * a * L - ny * b * T];
  };
  // у тел 26 и 27 хвост опущен: повёрнут вокруг корня (z −393, y 550), дальше 170 мм от него — на 11°
  const down = q => { const z = q[2] + 393, y = q[1] - 550, t = 11 * Math.PI / 180 * ss(0, 170, Math.hypot(z, y)), c = Math.cos(t), s = Math.sin(t); return [q[0], 550 + c * y + s * z, -393 + c * z - s * y]; };

  const by = (a, M) => now(a, M) - cast(a, M);      // сколько добавить к вылепленному

  // точки сетки M с ползунками. sabre — хвост «саблей», raw — его точки до ползунков
  const apply = (M, {sabre: sab, raw}) => {
    const V = M.V, W = V.slice(), go = axes.filter(a => a.go && (!a.need || M[a.need])).map(a => [a, by(a, M)]).filter(q => q[1]), p = [0, 0, 0], v = [0, 0, 0];
    if (go.length) {
      const X = about(M), P = X.V;
      for (let i = 0; i < V.length / 3; i++) {
        p[0] = v[0] = P[3 * i]; p[1] = v[1] = P[3 * i + 1] + UP; p[2] = v[2] = P[3 * i + 2];
        for (const [a, k] of go) a.go(p, v, k, i, X);
        W[3 * i] = v[0] + (V[3 * i] - P[3 * i]); W[3 * i + 1] = v[1] - UP + (V[3 * i + 1] - P[3 * i + 1]); W[3 * i + 2] = v[2] + (V[3 * i + 2] - P[3 * i + 2]);
      }
    }
    if (sab && TAIL.some(a => by(a, M))) {                  // хвост уже вылеплен с начальными значениями: добавляем только разницу
      const from = Object.fromEntries(TAIL.map(a => [a.id, cast(a, M)])), to = Object.fromEntries(TAIL.map(a => [a.id, now(a, M)]));
      const at = (q, t) => M.telo === '26' || M.telo === '27' ? down(sabre(q, t, from)) : sabre(q, t, from);
      for (let j = 0; j < M.tail[1]; j++) { const q = raw.slice(3 * j, 3 * j + 3), a = at(q, from), b = at(q, to); for (let c = 0; c < 3; c++) W[3 * (M.tail[0] + j) + c] += b[c] - a[c]; }
    }
    return W;
  };
  const KR = axes.find(a => a.id === 'krup');
  const shift = (M = {}) => { const [y, z] = M.hvost || [0, 0]; return {y: y - UP + by(KR, M), z: z - val.telo}; };      // куда поставить приставной хвост «ползунками»: он построен на прежнем теле и едет за крупом, вверх — на «Круп»; у 33–37 круп ниже и дальше — hvost
  return {axes, val, base, legs, top, reset, eye, apply, shift};
})();
if (typeof module !== 'undefined') module.exports = Morph;
