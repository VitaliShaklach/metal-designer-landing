// «Боня»: на каждый вид одна сетка — ноги «как была», хвост саблей. Остальные хвосты (hvosty.json) и ноги (nogi.json) страница добавляет сама,
// поэтому 1025 сочетаний — это 41 файл. Порядок один: хвост → ползунки (morph.js) → ноги.
const Bonya = (() => {
  // хвост-заплатка: последние cut граней сетки меняем на грани T; −1−k — точка края M.hv[k], P — куда эти точки переставить. Сабля — без заплатки; у «Было» и «Оригинала» заплатка одна — поле live их файла с саблей
  const sew = (M, T) => {
    if (!T) return M;
    const n = M.V.length / 3, V = [...M.V, ...T.V];
    for (let i = 0; i < T.P.length; i += 4) for (let c = 0; c < 3; c++) V[3 * M.hv[T.P[i]] + c] = T.P[i + 1 + c];
    return {...M, V, F: [...M.F.slice(0, M.F.length - 3 * T.cut), ...T.F.map(i => i < 0 ? M.hv[-1 - i] : n + i)], tail: [n, T.V.length / 3]};
  };
  // вырез в крупе под пришитый хвост: из заплатки хвоста «ползунками» убираем грани над её серединой. Ответ — оставшиеся грани, край выреза (номера точек, сверху вниз; x > 0 и x < 0) и точка под хвостом
  // У 33.2 хвост растёт из всего края, как сабля: заплатку убираем целиком, у края все точки, а root — на сколько мм корень шире и толще (tail.js)
  const cut = M => {
    if (M.telo === '33.2') return {F: M.F.filter((_, i) => { const f = i - i % 3; return M.F[f] < M.tail[0] && M.F[f + 1] < M.tail[0] && M.F[f + 2] < M.tail[0]; }), sides: [[2, 15, 16, 19, 18, 17, 5, 12, 11], [2, 0, 1, 7, 3, 14, 6, 4, 8, 10]].map(s => s.map(k => M.hv[k])), end: M.hv[13], root: [28, 25]};
    const end = M.tail[0] + 1, sides = [[2, 15, 16, 19, 18], [2, 0, 1, 7, 3]].map(s => s.map(k => M.hv[k])), up = new Set([...sides.flat(), end]), F = [];
    for (let i = 0; i < M.F.length; i += 3) { const t = M.F.slice(i, i + 3); if (!(t.includes(end) && t.every(k => up.has(k)))) F.push(...t); }
    return {F, sides, end};
  };
  // другие ноги: сдвиги точек прямо в V. Среди них нет ни хвоста, ни его края, ни головы. Позы есть у всех видов.
  // d — сдвиги на теле 27; у вида с другим телом они свои: d28, d29, d31, d32, d33, d35. у 0–24 сдвиги — как у 25 (d5: 'd25'), номера точек свои
  const legs = (V, N, vid) => {
    if (typeof N[vid] === 'string') vid = N[vid];            // ноги те же, что у другого вида: у 30 — как у 29, у 33.2 и 34 — как у 33, у 36 и 37 — как у 35
    let d = N['d' + vid] || N.d; if (typeof d === 'string') d = N[d];
    (N[vid] || []).forEach((i, k) => { for (let c = 0; c < 3; c++) V[3 * i + c] += d[3 * k + c]; });
    return V;
  };
  // камера снимка Бони: P — матрица 3 × 4, мм → точки снимка w × h (y вниз), подобрана по самому снимку. Ответ — матрица проекции по строкам, как её берёт Matrix4.set
  const proj = ([a, b, c], w, h, near, far) => {
    const k = (far + near) / (far - near), t = [0, 0, 0, 2 * far * near / (far - near)];
    return [...a.map((x, i) => 2 * x / w - c[i]), ...b.map((x, i) => c[i] - 2 * x / h), ...c.map((x, i) => k * x - t[i]), ...c];
  };
  return {sew, cut, legs, proj};
})();
if (typeof module !== 'undefined') module.exports = Bonya;
