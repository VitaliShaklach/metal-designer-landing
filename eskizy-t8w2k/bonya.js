// «Боня»: на каждый вид одна сетка — ноги «как была», хвост саблей. Остальные хвосты (hvosty.json) и ноги (nogi.json) страница добавляет сама,
// поэтому 210 сочетаний — это 30 файлов. Порядок один: хвост → ползунки (morph.js) → ноги.
const Bonya = (() => {
  // хвост-заплатка: последние cut граней сетки меняем на грани T; −1−k — точка края M.hv[k], P — куда эти точки переставить. Сабля — без заплатки
  const sew = (M, T) => {
    if (!T) return M;
    const n = M.V.length / 3, V = [...M.V, ...T.V];
    for (let i = 0; i < T.P.length; i += 4) for (let c = 0; c < 3; c++) V[3 * M.hv[T.P[i]] + c] = T.P[i + 1 + c];
    return {...M, V, F: [...M.F.slice(0, M.F.length - 3 * T.cut), ...T.F.map(i => i < 0 ? M.hv[-1 - i] : n + i)], tail: [n, T.V.length / 3]};
  };
  // другие ноги: сдвиги точек прямо в V. Среди них нет ни хвоста, ни его края, ни головы. У вида, для которого поз не лепили, ничего не меняется
  const legs = (V, N, vid) => {
    (N[vid] || []).forEach((i, k) => { for (let c = 0; c < 3; c++) V[3 * i + c] += N.d[3 * k + c]; });
    return V;
  };
  return {sew, legs};
})();
if (typeof module !== 'undefined') module.exports = Bonya;
