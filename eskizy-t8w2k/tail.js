// Хвост «Бони»: из описания (ось, цепочки по углам — как у Блендера, tail.json) строит треугольники.
// Без DOM и three.js. Расчёт — тот же, что в step_blender.py (Блендер): ось по длине, сглаживание, сечения, цепочки по углам, полосы между ними.
// К телу хвост приставлен, не вварен: корень начинается внутри крупа и там закрыт веером.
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

  // Первая точка каждой цепочки — внутри крупа, сразу под его верхним краем, двигает её только «Ширина у корня». Дальше цепочки идут по самому хвосту,
  // а он начинается только на 11–22 % оси: без этих точек между крупом и хвостом просвет
  const CROUP = {90: [0, 613, -392], 30: [36, 596, -388], '-30': [34, 530, -384], '-90': [0, 490, -384]};
  // «Ширина у корня»: у крупа действует вся, к середине хвоста сходит на нет. Верхние края заодно опускаются на SKAT мм за каждый мм вбок — как скаты крупа, иначе углы торчат
  const SKAT = .5, fade = t => 1 - smooth(clamp((t - .1) / .5, 0, 1));
  const croup = (key, more) => { const [x, y, z] = CROUP[key]; return [x * (1 + more), y - (key > 0 ? x * more * SKAT : 0), z + (x ? 6.5 * more : 0)]; };

  // «Пышность» начала, середины и низа: во сколько раз толще и шире хвост в месте u видимой части (0 — у крупа, 1 — на конце). У крупа (первые 14 %) и на кончике — ровно 1:
  // начнёшь толстеть сразу — у 30–36 низ хвоста входит в бёдра.
  // Соседние зоны берут друг у друга до четверти, между серединами зон переход плавный: ступенек нет, а середина при любых трёх числах самое большее на 7 % отстаёт от краёв
  const plump = ([a, b, c], u) => {
    const at = [.14, .32, .55, .8, 1], k = [0, .8 * a + .2 * b, .25 * a + .5 * b + .25 * c, .2 * b + .8 * c, 0];
    if (u <= at[0] || u >= 1) return 1;
    let i = 0; while (at[i + 1] < u) i++;
    return 1 + k[i] + (k[i + 1] - k[i]) * smooth((u - at[i]) / (at[i + 1] - at[i]));
  };

  // тоньше FULL половина корня не бывает — иначе он не достаёт до нижнего края выреза. «Ширина у корня» больше 100 % раздвигает верх корня на HIGH от обычного, низ — на LOW: снизу рядом бёдра
  const WIDE = .28, FULL = 51, HIGH = .6, LOW = .2;
  // Треугольники хвоста: Float32Array из троек вершин (x, y, z), по 9 чисел на грань.
  // base — описание хвоста (tail.json); shape — {ax, tip, more, puff}, по умолчанию как в base; more — на сколько шире корень: 0 — как есть, 1 — вдвое; puff — на сколько пышнее начало, середина и низ
  // seam — пришить к крупу: {sides: край выреза в крупе справа и слева, сверху вниз; end: точка под хвостом}. Тогда точек внутри крупа и веера нет, от края выреза к хвосту идут грани.
  // seam.root — широкий корень, как у сабли: [ширина, толщина] — на сколько мм больше половина сечения у крупа; за WIDE длины оси прибавка сходит на нет
  const mesh = (base, shape, seam) => {
    shape = shape || base;
    const {fs, cu} = curve(shape.ax, base.sm), tip = shape.tip, more = shape.more || 0;
    // доли s0, s1 — от длины оси; ось стала длиннее или короче — пересчитываем, чтобы видимый корень остался на том же расстоянии от Q0
    const arc = a => a.reduce((s, p, i) => i ? s + Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0, 0), rs = arc(base.ax) / arc(shape.ax);
    const s0 = base.s0 * rs, s1 = base.s1 * rs;
    if (shape.puff) cu.forEach((r, i) => { const k = plump(shape.puff, (fs[i] - s0) / (1 - s0)); r[2] *= k; r[3] *= k; });
    const at = (t, k) => lerp(fs, cu.map(r => r[k]), t);
    const sec = t => {                                           // центр (z, y), нормаль вверх, полувысота, полуширина
      const c = [0, 1, 2, 3].map(k => at(t, k)), q = h => [0, 1].map(k => at(Math.min(1, Math.max(0, t + h)), k));
      const a0 = q(-.04), a1 = q(.04), n = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]), d = [(a1[0] - a0[0]) / n, (a1[1] - a0[1]) / n];
      const nn = -d[0] > 0 ? [d[1], -d[0]] : [-d[1], d[0]];
      return [c, nn];
    };
    const pt = (t, ang, drop) => {
      const [c, nn] = sec(t), g = ang * Math.PI / 180, [ew, eh] = seam && seam.root || [0, 0], e = 1 - smooth(clamp((t - s0) / WIDE, 0, 1)), x = Math.cos(g) * c[3], side = x * more * fade(t) * (eh && more > 0 ? Math.sin(g) < 0 ? LOW : HIGH : 1), s = Math.sin(g) * (c[2] + (eh && Math.max(eh, FULL - c[2])) * e) - drop - (Math.sin(g) > 0 ? Math.abs(side) * SKAT : 0);
      return [x + side + Math.cos(g) * ew * e, c[1] + nn[1] * s, c[0] + nn[0] * s];
    };
    const X = [], add = p => (X.push(p), X.length - 1), CH = {};
    for (const key of Object.keys(base.ch)) {
      const a = +key, b0 = s0 + (s1 - s0) * (1 - Math.sin(a * Math.PI / 180)) / 2;
      for (const sg of Math.abs(a) === 90 ? [1] : [1, -1]) CH[a + ',' + sg] = [...seam ? [] : [add(croup(key, more).map((c, i) => i ? c : sg * c))], ...base.ch[key].map((t, k) => {
        const [tt, drop] = Array.isArray(t) ? t : [t, 0];
        const g = a + (Math.abs(a) === 90 || k === 0 ? 0 : base.jit * ((k % 2 === 0) === (a > 0) ? 1 : -1));
        return add(pt(b0 + (1 - b0) * tt, sg > 0 ? g : 180 - g, drop));
      })];
    }
    const e1 = add([0, tip[1], tip[0]]);
    const ks = [...new Set(Object.keys(CH).map(k => +k.split(',')[0]))].sort((p, q) => q - p), T = [];
    for (const sg of [1, -1]) {
      const cc = ks.map(a => CH[a + ',' + sg] || CH[a + ',1']);
      for (let i = 0; i + 1 < cc.length; i++) T.push(...zip([...cc[i], e1], [...cc[i + 1], e1], X));
    }
    const sewn = [];
    if (seam) [1, -1].forEach((sg, n) => {
      const A = seam.sides[n].map(add), B = [...ks.map(a => (CH[a + ',' + sg] || CH[a + ',1'])[0]), add(seam.end)], inA = new Set(A);
      for (const t of zip(A, B, X)) sewn.push(t.filter(i => inA.has(i)).length === 2 === (sg > 0) ? t : [t[0], t[2], t[1]]);
    });
    // корень: первые точки цепочек по кругу (верх → правый бок → низ → левый бок), веер к центру
    const ring = [...ks.map(a => CH[a + ',1'][0]), ...ks.slice().reverse().filter(a => Math.abs(a) !== 90).map(a => CH[a + ',-1'][0])];
    if (!seam) { const c = add([0, 1, 2].map(k => ring.reduce((s, i) => s + X[i][k], 0) / ring.length));
    for (let i = 0; i < ring.length; i++) T.push([ring[i], ring[(i + 1) % ring.length], c]); }
    // грани смотрят наружу: от оси хвоста (ближайшей точки кривой) к центру грани
    const out = new Float32Array((T.length + sewn.length) * 9);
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
    sewn.forEach((t, n) => out.set(t.flatMap(i => X[i]), (T.length + n) * 9));
    return out;
  };


  // ---------- ползунки → ось
  // [мин, макс, по умолчанию]; L, r, t, w, wr, p1, p2, p3 — проценты, top, bot, up — градусы
  const LIMITS = {L: [70, 160, 100], top: [-40, 40, 0], bot: [-40, 40, 0], up: [0, 45, 0], r: [40, 130, 100], t: [40, 130, 100], w: [50, 130, 100], wr: [60, 200, 100], p1: [100, 160, 100], p2: [100, 200, 100], p3: [100, 200, 100]};
  const LEGS = ['asis', 'step2', 'step', 'show', 'stand'], MUZ = ['orig', 'deep'];
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const smooth = s => s * s * (3 - 2 * s);
  const defaults = () => { const p = {}; for (const k in LIMITS) p[k] = LIMITS[k][2]; return p; };
  const num = (v, k) => { const [a, b, d] = LIMITS[k]; if (typeof v !== 'number' || !isFinite(v)) return d; return clamp(v, a, b); };

  // Ось из ползунков. Точки оси и кончик — ломаная из 10 точек; у каждого отрезка берём длину и угол вниз от горизонтали (назад),
  // меняем угол и длину и собираем ломаную заново от корня. По умолчанию углы и длины — свои, ось не меняется.
  const shape = (base, q) => {
    const p = {}; for (const k in LIMITS) p[k] = num(q && q[k], k);
    const pts = base.ax.map(a => [a[0], a[1]]).concat([base.tip.slice(0, 2)]);
    const n = pts.length - 1, len = [], ang = [];
    for (let i = 0; i < n; i++) {
      const dz = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1];
      len.push(Math.hypot(dz, dy)); ang.push(Math.atan2(-dy, -dz) * 180 / Math.PI);
    }
    const total = len.reduce((a, b) => a + b, 0), cum = [0];
    len.forEach((l, i) => cum.push(cum[i] + l));
    // Корень не растягиваем: видимая часть хвоста начинается на 11–22 % оси (s0, s1 в tail.json), и растянутый корень отодвигал бы хвост от крупа.
    // Длину по дуге набираем на остальном, так что «Длина 150 %» — ровно 150 % прежней дуги.
    const ROOT = base.s1 || .22, mid = i => (cum[i] + len[i] / 2) / total;
    let fixed = 0; for (let i = 0; i < n; i++) if (mid(i) < ROOT) fixed += len[i];
    const kL = Math.max(0, (p.L / 100 * total - fixed) / (total - fixed));
    const P = [pts[0].slice()];
    for (let i = 0; i < n; i++) {
      const s = (cum[i] + len[i] / 2) / total, wb = smooth(s), ramp = clamp((s - .8) / .2, 0, 1);
      const a = clamp(ang[i] + p.top * (1 - wb) - p.bot * wb - p.up * ramp, -60, 89) * Math.PI / 180;
      const k = s < ROOT ? 1 : kL;
      P.push([P[i][0] - Math.cos(a) * len[i] * k, P[i][1] - Math.sin(a) * len[i] * k]);
    }
    const f = [1, 7].map(i => cum[i] / total), q1 = f[0], q7 = f[1];     // сечения: у корня — точка 1, у кончика — точка 7
    const ax = base.ax.map((a, j) => {
      const u = clamp((cum[j] / total - q1) / (q7 - q1), 0, 1), k = (p.r + (p.t - p.r) * u) / 100;
      return [P[j][0], P[j][1], a[2] * k, a[3] * p.w / 100];
    });
    return {ax, tip: P[n], more: p.wr / 100 - 1, puff: [p.p1, p.p2, p.p3].map(x => x / 100 - 1)};
  };

  // размеры в мм
  const sizes = sh => {
    let arc = 0; const pts = sh.ax.map(a => a.slice(0, 2)).concat([sh.tip]);
    for (let i = 1; i < pts.length; i++) arc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    return {arc: Math.round(arc), rootH: Math.round(2 * sh.ax[1][2]), tipH: Math.round(2 * sh.ax[7][2]), rootW: Math.round(2 * sh.ax[1][3]), tipY: Math.round(sh.tip[1])};
  };

  // адрес: #legs=asis&muz=orig&L=100&…; неверное — по умолчанию
  const read = hash => {
    const q = new URLSearchParams(String(hash || '').replace(/^#/, '')), out = {legs: 'asis', muz: 'orig', p: defaults()};
    if (LEGS.includes(q.get('legs'))) out.legs = q.get('legs');
    if (MUZ.includes(q.get('muz'))) out.muz = q.get('muz');
    for (const k in LIMITS) {
      const v = q.get(k);
      if (v === null || !/^-?\d+$/.test(v)) continue;
      const x = +v;
      if (x >= LIMITS[k][0] && x <= LIMITS[k][1]) out.p[k] = x;
    }
    return out;
  };
  const write = st => '#legs=' + st.legs + '&muz=' + st.muz + Object.keys(LIMITS).map(k => '&' + k + '=' + Math.round(num(st.p && st.p[k], k))).join('');

  root.Tail = {mesh, curve, LIMITS, LEGS, MUZ, shape, sizes, read, write};
})(typeof window !== 'undefined' ? window : globalThis);
