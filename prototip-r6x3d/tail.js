// Хвост «Бони»: из описания (ось, цепочки по углам — как у Блендера, tail.json) строит треугольники.
// Без DOM и three.js. Расчёт — тот же, что в step_blender.py (Блендер): ось по длине, сглаживание, сечения, цепочки по углам, полосы между ними.
// Корень хвоста закрыт веером: к телу хвост приставлен, не вварен.
(function (root) {
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const lerp = (xs, ys, x) => {                                  // как np.interp: за краями — крайнее значение
    if (x <= xs[0]) return ys[0];
    const n = xs.length - 1;
    if (x >= xs[n]) return ys[n];
    let i = 0; while (xs[i + 1] < x) i++;
    return ys[i] + (x - xs[i]) / (xs[i + 1] - xs[i]) * (ys[i + 1] - ys[i]);
  };

  // ось: 200 точек [z, y, полувысота, полуширина] по длине дуги, сглаженные sm раз
  const curve = (ax, sm) => {
    const ln = [0]; for (let i = 1; i < ax.length; i++) ln.push(ln[i - 1] + Math.hypot(ax[i][0] - ax[i - 1][0], ax[i][1] - ax[i - 1][1]));
    const L = ln[ln.length - 1], fs = [], cu = [];
    for (let i = 0; i < 200; i++) { const t = i / 199; fs.push(t); cu.push([0, 1, 2, 3].map(k => lerp(ln, ax.map(p => p[k]), t * L))); }
    for (let s = 0; s < sm; s++) {
      const p = cu.map(r => r.slice());
      for (let i = 1; i < 199; i++) for (let k = 0; k < 4; k++) cu[i][k] = (p[i - 1][k] + p[i + 1][k]) / 2 * .6 + p[i][k] * .4;
    }
    return {fs, cu};
  };

  // полоса между двумя ломаными (номера вершин): самые короткие перемычки — как zip_ в step_blender.py
  const zip = (A, B, X) => {
    const a = A.length, b = B.length, D = [], S = [];
    for (let i = 0; i < a; i++) { D.push(new Array(b).fill(1e18)); S.push(new Array(b).fill(null)); }
    const Lf = (i, j) => dist(X[A[i]], X[B[j]]) + 1e-3;
    D[0][0] = 0;
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) {
      if (i && D[i - 1][j] + Lf(i, j) < D[i][j]) { D[i][j] = D[i - 1][j] + Lf(i, j); S[i][j] = [i - 1, j]; }
      if (j && D[i][j - 1] + Lf(i, j) < D[i][j]) { D[i][j] = D[i][j - 1] + Lf(i, j); S[i][j] = [i, j - 1]; }
    }
    const out = []; let i = a - 1, j = b - 1;
    while (i || j) {
      const k = S[i][j], t = k[0] < i ? [A[k[0]], A[i], B[j]] : [A[i], B[k[1]], B[j]];
      if (new Set(t).size === 3) out.push(t);
      i = k[0]; j = k[1];
    }
    return out;
  };

  // Треугольники хвоста: Float32Array из троек вершин (x, y, z), по 9 чисел на грань.
  // base — описание хвоста (tail.json); shape — {ax, tip}, по умолчанию как в base
  const mesh = (base, shape) => {
    shape = shape || base;
    const {fs, cu} = curve(shape.ax, base.sm), tip = shape.tip;
    const at = (t, k) => lerp(fs, cu.map(r => r[k]), t);
    const sec = t => {                                           // центр (z, y), нормаль вверх, полувысота, полуширина
      const c = [0, 1, 2, 3].map(k => at(t, k)), q = h => [0, 1].map(k => at(Math.min(1, Math.max(0, t + h)), k));
      const a0 = q(-.04), a1 = q(.04), n = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), d = [(a1[0] - a0[0]) / n, (a1[1] - a0[1]) / n];
      const nn = -d[0] > 0 ? [d[1], -d[0]] : [-d[1], d[0]];
      return [c, nn];
    };
    const pt = (t, ang, drop) => {
      const [c, nn] = sec(t), g = ang * Math.PI / 180, s = Math.sin(g) * c[2] - drop;
      return [Math.cos(g) * c[3], c[1] + nn[1] * s, c[0] + nn[0] * s];
    };
    const X = [], add = p => (X.push(p), X.length - 1), CH = {};
    for (const key of Object.keys(base.ch)) {
      const a = +key, b0 = base.s0 + (base.s1 - base.s0) * (1 - Math.sin(a * Math.PI / 180)) / 2;
      for (const sg of Math.abs(a) === 90 ? [1] : [1, -1]) CH[a + ',' + sg] = base.ch[key].map((t, k) => {
        const [tt, drop] = Array.isArray(t) ? t : [t, 0];
        const g = a + (Math.abs(a) === 90 || k === 0 ? 0 : base.jit * ((k % 2 === 0) === (a > 0) ? 1 : -1));
        return add(pt(b0 + (1 - b0) * tt, sg > 0 ? g : 180 - g, drop));
      });
    }
    const e1 = add([0, tip[1], tip[0]]);
    const ks = [...new Set(Object.keys(CH).map(k => +k.split(',')[0]))].sort((p, q) => q - p), T = [];
    for (const sg of [1, -1]) {
      const cc = ks.map(a => CH[a + ',' + sg] || CH[a + ',1']);
      for (let i = 0; i + 1 < cc.length; i++) T.push(...zip([...cc[i], e1], [...cc[i + 1], e1], X));
    }
    // корень: первые точки цепочек по кругу (верх → правый бок → низ → левый бок), веер к центру
    const ring = [...ks.map(a => CH[a + ',1'][0]), ...ks.slice().reverse().filter(a => Math.abs(a) !== 90).map(a => CH[a + ',-1'][0])];
    const c = add([0, 1, 2].map(k => ring.reduce((s, i) => s + X[i][k], 0) / ring.length));
    for (let i = 0; i < ring.length; i++) T.push([ring[i], ring[(i + 1) % ring.length], c]);
    // грани смотрят наружу: от оси хвоста (ближайшей точки кривой) к центру грани
    const out = new Float32Array(T.length * 9);
    T.forEach((t, n) => {
      let [p, q, r] = t.map(i => X[i]);
      const m = [0, 1, 2].map(k => (p[k] + q[k] + r[k]) / 3);
      let best = 0, bd = 1e18; cu.forEach((u, i) => { const d = (u[0] - m[2]) ** 2 + (u[1] - m[1]) ** 2; if (d < bd) { bd = d; best = i; } });
      const o = [m[0], m[1] - cu[best][1], m[2] - cu[best][0]];
      const a = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], b = [r[0] - p[0], r[1] - p[1], r[2] - p[2]];
      const nrm = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      if (nrm[0] * o[0] + nrm[1] * o[1] + nrm[2] * o[2] < 0) [q, r] = [r, q];
      out.set([...p, ...q, ...r], n * 9);
    });
    return out;
  };

  root.Tail = {mesh, curve};
})(typeof window !== 'undefined' ? window : globalThis);
