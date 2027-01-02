// Ошейник — часть фигуры: шея обрезана по краям ленты, на её месте гранёная лента, одна замкнутая сетка.
// Как на снимках, лента лежит в ложбинке: шерсть с обеих сторон приподнята и скатывается прямо к её краю, без полочки. Под горлом петля и кольцо.
// Без DOM и three.js. Строится по сетке любой собаки, какая она сейчас, — с ползунками и ногами.
// Плоскость поперёк шеи — по снимкам b18, b20 и b21: у горла y 591, z 452, к загривку поднимается под 42°.
const Collar = (() => {
  const AT = [591, 452], TILT = 42 * Math.PI / 180;            // где лента проходит у горла (y, z) и наклон
  const N = 12, WIDE = 40, OUT = -3, THICK = 10;                         // граней по кругу, ширина, мм; низ ленты утоплен на OUT в шею, THICK — её толщина
  const FUR = 7, TOP = 40, ROLL = 90;                          // на сколько шерсть рядом с лентой выше прежней шеи; до какого расстояния от ленты и где сходит на нет, мм
  const TIGHT = 14, SPAN = 95, MID = -95;                      // лента стягивает шею на TIGHT мм; дальше SPAN мм от середины ленты шея как без ошейника; MID — середина шеи между горлом и загривком
  const SNAP = 14;                                             // точка шеи ближе этого к краю ленты встаёт на край: иначе вдоль него щепки
  const REACH = 330;                                           // дальше от горла вверх по плоскости шеи нет, мм
  const RING = {r: 17, wire: 3.4, n: 12, m: 6}, LOOP = {half: 11, out: 6, more: -1.5};      // кольцо; петля, на которой оно висит
  const c = Math.cos(TILT), s = Math.sin(TILT);
  // свои оси: x вбок, v — по плоскости от загривка к горлу, w — поперёк ленты, к голове
  const put = ([x, v, w]) => [x, AT[0] - v * s + w * c, AT[1] + v * c + w * s];
  const DIR = [...Array(N).keys()].map(k => { const a = 2 * Math.PI * k / N; return [Math.sin(a), Math.cos(a)]; });      // куда смотрят грани; нулевая — вниз к горлу

  // грани выпуклого тела наружу: точка внутри него — середина
  const hull = (faces, out) => {
    const all = faces.flat(), m = [0, 1, 2].map(k => all.reduce((a, p) => a + p[k], 0) / all.length);
    for (const f of faces) for (let i = 1; i < f.length - 1; i++) tri(f[0], f[i], f[i + 1], m, out);
  };
  const tri = (a, b, d, from, out) => {
    const u = [0, 1, 2].map(k => b[k] - a[k]), q = [0, 1, 2].map(k => d[k] - a[k]);
    const n = [u[1] * q[2] - u[2] * q[1], u[2] * q[0] - u[0] * q[2], u[0] * q[1] - u[1] * q[0]];
    out.push(...a, ...(n.reduce((t, x, k) => t + x * (a[k] - from[k]), 0) < 0 ? [...d, ...b] : [...b, ...d]));
  };

  // V, F — собака. T — её тёмные грани: они уходят в dark, остальное тело — в body. up — на сколько мм шея выше, чем у «Бони»: считаем там, где шея у неё, и поднимаем обратно.
  // Ответ null — ошейник не сел
  const mesh = (V, F, {T = [], up = 0} = {}) => {
    if (!up) return build(V, F, new Set(T));
    const m = build(V.map((x, i) => i % 3 === 1 ? x - up : x), F, new Set(T));
    if (m) for (const k in m) m[k] = m[k].map((x, i) => i % 3 === 1 ? x + up : x);
    return m;
  };
  const build = (V, F, black) => {
    const n = V.length / 3, P = new Float64Array(3 * n), H = WIDE / 2;
    for (let i = 0; i < n; i++) { const y = V[3 * i + 1] - AT[0], z = V[3 * i + 2] - AT[1]; P[3 * i] = V[3 * i]; P[3 * i + 1] = z * c - y * s; P[3 * i + 2] = y * c + z * s;
      for (const e of [-H, H]) if (Math.abs(P[3 * i + 2] - e) < SNAP && P[3 * i + 1] > -REACH && P[3 * i + 1] < 60) P[3 * i + 2] = e; }
    const moved = new Uint8Array(n);
    for (let i = 0; i < n; i++) {                              // шею стягиваем: у ленты на TIGHT, к SPAN — на нет
      const w = Math.abs(P[3 * i + 2]), v = P[3 * i + 1]; if (w >= SPAN || v < -REACH || v > 60) continue;
      const dv = v - MID, g = 1 - Math.max(0, (w - H) / (SPAN - H)), k = 1 - TIGHT * g * g * (3 - 2 * g) / Math.hypot(P[3 * i], dv);
      P[3 * i] *= k; P[3 * i + 1] = MID + dv * k; moved[i] = 1;
    }
    // шея между краями ленты: где рёбра пересекают края (lo, hi) и точки внутри полосы (mid)
    const near = v => v > -REACH && v < 60, lo = [], hi = [], mid = [];
    for (let i = 0; i < n; i++) if (Math.abs(P[3 * i + 2]) < H && near(P[3 * i + 1])) mid.push([P[3 * i], P[3 * i + 1], P[3 * i + 2]]);
    for (let f = 0; f < F.length; f += 3) for (let k = 0; k < 3; k++) {
      const a = 3 * F[f + k], b = 3 * F[f + (k + 1) % 3];
      if (a > b) continue;                                     // ребро общее у двух граней — берём один раз
      for (const [e, to] of [[-H, lo], [H, hi]]) {
        const p = P[a + 2] - e, q = P[b + 2] - e; if (!p) to.push([P[a], P[a + 1]]); if (!q) to.push([P[b], P[b + 1]]); if (p * q >= 0) continue;
        const t = p / (p - q), v = P[a + 1] + (P[b + 1] - P[a + 1]) * t; if (near(v)) to.push([P[a] + (P[b] - P[a]) * t, v]);
      }
    }
    if (lo.length < 6 || hi.length < 6) return null;
    // каждая грань прижата к шее своей плоскостью: у обоих краёв ленты одно направление, поэтому грань плоская, а шея целиком внутри
    const far = (Q, [x, v]) => Q.reduce((m, p) => Math.max(m, Math.abs(p[0]) * Math.abs(x) + p[1] * v), -1e9);      // |x| — обе стороны сразу: лента симметрична
    const A = DIR.map(d => far(lo, d)), B = DIR.map(d => far(hi, d));
    DIR.forEach(([x, v], k) => { let up = 0; for (const p of mid) { const t = (p[2] + H) / WIDE; up = Math.max(up, Math.abs(p[0]) * Math.abs(x) + p[1] * v - A[k] * (1 - t) - B[k] * t); } A[k] += up; B[k] += up; });
    const loop = (h, add, w) => DIR.map((d, k) => {            // угол между гранями k и k + 1
      const e = DIR[(k + 1) % N], p = h[k] + add, q = h[(k + 1) % N] + add, D = d[0] * e[1] - d[1] * e[0];
      return put([(p * e[1] - q * d[1]) / D, (d[0] * q - e[0] * p) / D, w]);
    });
    // участок короче 9 мм (острый загривок) прижимаем глубже, чтобы лента не вывернулась
    const len = (h, k) => { const [d, e, g] = [DIR[(k + N - 1) % N], DIR[k], DIR[(k + 1) % N]], [p, q, r] = [h[(k + N - 1) % N], h[k], h[(k + 1) % N]].map(x => x + OUT), S = 2 * Math.PI / N, C = Math.cos(S); return (p + r - 2 * q * C) / Math.sin(S); };
    const flat = [A, B].map(h => { const q = [...h]; for (let z = 0; z < 3; z++) for (let k = 0; k < N; k++) { const need = 9 - len(q, k); if (need > 0) q[k] -= need * Math.tan(2 * Math.PI / N) / 2; } return q; });
    const a = loop(flat[0], OUT, -H), b = loop(flat[1], OUT, H), band = [], metal = [], body = [], dark = [], back = ([x, y, z]) => [x, (z - AT[1]) * c - (y - AT[0]) * s];
    // шерсть: точки у ленты отходят от шеи наружу, до обвода R на FUR выше неё; что и так дальше (грудь, челюсть), стоит на месте
    const mid0 = (A[0] - A[N / 2]) / 2, rimA = loop(A, FUR, 0).map(back), rimB = loop(B, FUR, 0).map(back);
    const reach = (R, dx, dv) => { for (let k = 0; k < N; k++) { const p = R[k], q = R[(k + 1) % N], ex = q[0] - p[0], ev = q[1] - p[1], D = dx * ev - dv * ex; if (Math.abs(D) < 1e-9) continue; const px = p[0], pv = p[1] - mid0, t = (px * ev - pv * ex) / D, u = (px * dv - pv * dx) / D; if (t > 0 && u >= -1e-6 && u <= 1 + 1e-6) return t; } return 0; };
    const puff = ([x, v, w]) => {
      const dv = v - mid0, r = Math.hypot(x, dv); if (r < 1) return [x, v, w];
      const t = Math.min(1, Math.max(0, (w + H) / WIDE)), to = reach(rimA, x / r, dv / r) * (1 - t) + reach(rimB, x / r, dv / r) * t, g = 1 - Math.min(1, Math.max(0, Math.abs(w) - H - TOP) / (ROLL - TOP)), k = 1 + Math.max(0, to - r) * g * g * (3 - 2 * g) / r;
      return [x * k, mid0 + dv * k, w];
    };
    for (let i = 0; i < n; i++) if (Math.abs(P[3 * i + 2]) < H + ROLL && near(P[3 * i + 1])) { const q = puff([P[3 * i], P[3 * i + 1], P[3 * i + 2]]); if (q[0] !== P[3 * i] || q[1] !== P[3 * i + 1]) { P[3 * i] = q[0]; P[3 * i + 1] = q[1]; moved[i] = 1; } }
    // шея: всё между краями убираем; срез — замкнутая ломаная, от неё к ленте идёт плоское кольцо
    const own = i => [P[3 * i], P[3 * i + 1], P[3 * i + 2]];
    const sides = [];                                          // край ленты по граням: точки шеи на нём, от угла до угла
    for (const [e, up, rim] of [[-H, -1, a], [H, 1, b]]) {
      const T3 = [], E = new Map(), at = new Map();                     // T3 — грани шеи: три точки и тёмная ли; край среза: откуда → куда; ребро, общее у двух оставшихся граней, не край
      for (let f = 0; f < F.length; f += 3) {
        const I = [F[f], F[f + 1], F[f + 2]], D = I.map(i => (P[3 * i + 2] - e) * up), Q = [];
        if (Math.max(...D) <= 0) continue;
        for (let k = 0; k < 3; k++) {
          const i = I[k], j = I[(k + 1) % 3], p = D[k], q = D[(k + 1) % 3];
          if (p >= 0) Q.push({key: 'v' + i, on: !p, p: p ? (moved[i] ? own(i) : null) : own(i), i});
          if (p * q < 0) { const [m, n] = i < j ? [i, j] : [j, i], A1 = own(m), B1 = own(n), t = (A1[2] - e) / (A1[2] - B1[2]); Q.push({key: m + '_' + n, on: true, p: [A1[0] + (B1[0] - A1[0]) * t, A1[1] + (B1[1] - A1[1]) * t, e]}); }
        }
        for (const q of Q) { q.w = at.get(q.key) || (q.p ? put(q.p) : [V[3 * q.i], V[3 * q.i + 1], V[3 * q.i + 2]]); if (q.on) at.set(q.key, q.w); }
        for (let k = 1; k < Q.length - 1; k++) T3.push([Q[0].w, Q[k].w, Q[k + 1].w, black.has(f / 3)]);
        Q.forEach((q, k) => { const r = Q[(k + 1) % Q.length]; if (!q.on || !r.on) return; if (E.get(r.key) === q.key) E.delete(r.key); else E.set(q.key, r.key); });
      }
      const L = []; let k = E.keys().next().value; const from = k;
      do { L.push(at.get(k)); k = E.get(k); } while (k !== undefined && k !== from && L.length <= E.size);
      if (k !== from || L.length !== E.size) return null;      // срез — не одна петля: шеи тут нет
      // срез садится на край ленты: каждая точка — по лучу от середины шеи; точки ближе 3 мм или идущие вспять — одна
      const Rb = rim.map(back), ang = p => { const q = back(p); return Math.atan2(q[0], q[1] - mid0); }, step = (p, q) => { const d = ang(q) - ang(p); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };
      const set = (p, q) => { p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; }, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
      if (L.reduce((t, p, i) => t + step(p, L[(i + 1) % L.length]), 0) < 0) L.reverse();
      for (const p of L) { const [x, v] = back(p), r = Math.hypot(x, v - mid0), t = reach(Rb, x / r, (v - mid0) / r); if (!t) return null; set(p, put([x / r * t, mid0 + (v - mid0) / r * t, e])); }
      const drop = (q, p) => { for (const t of T3) for (let k = 0; k < 3; k++) if (t[k] === q) t[k] = p; };
      for (let i = 0, ok = 0; ok < L.length && L.length > 8;) { const p = L[i], j = (i + 1) % L.length, q = L[j]; if (dist(p, q) < 3 || step(p, q) < .004) { drop(q, p); L.splice(j, 1); ok = 0; if (j < i) i--; } else { i = j; ok++; } }
      // угол ленты — тоже точка среза: ближайшую переставляем на него, а если она дальше 5 мм — делим грань шеи
      const corner = new Map();
      rim.forEach((c0, k) => {
        const near = L.filter(p => !corner.has(p)).reduce((m, p) => dist(p, c0) < dist(m, c0) ? p : m);
        if (dist(near, c0) < 5) { set(near, c0); corner.set(near, k); return; }
        const i = L.findIndex((p, i) => step(p, c0) >= 0 && step(c0, L[(i + 1) % L.length]) > 0 && step(p, L[(i + 1) % L.length]) < 2), p = L[i], q = L[(i + 1) % L.length], m = [...c0], f = T3.findIndex(t => t.includes(p) && t.includes(q));
        if (i < 0 || f < 0) return;
        const t = T3[f]; T3.splice(f, 1, t.map(x => x === q ? m : x), t.map(x => x === p ? m : x)); L.splice(i + 1, 0, m); corner.set(m, k);
      });
      if (corner.size !== N) return null;
      // лишние точки у края ближе 18 мм к соседней — в неё: иначе от ленты идут грани-иголки
      for (let i = 0; i < L.length;) { const p = L[i], q = [L[(i + 1) % L.length], L[(i + L.length - 1) % L.length]].reduce((m, x) => dist(p, x) < dist(p, m) ? x : m); if (!corner.has(p) && dist(p, q) < 18) { drop(p, q); L.splice(i, 1); } else i++; }
      for (const [p, q, r, d] of T3) if (p !== q && q !== r && r !== p) (d ? dark : body).push(...p, ...q, ...r);
      const S = rim.map(() => []); let i0 = L.findIndex(p => corner.has(p)), k0 = corner.get(L[i0]);
      for (let i = 0; i <= L.length; i++) { const p = L[(i0 + i) % L.length]; if (i && corner.has(p)) { S[k0].push(p); k0 = corner.get(p); if (i === L.length) break; S[k0].push(p); } else S[k0].push(p); }
      sides.push(S);
        }
    // лента: каждая грань плоская, на её краях — точки шеи
    const o = put([0, mid0, 0]), top = [loop(flat[0], OUT + THICK, -H), loop(flat[1], OUT + THICK, H)];
    for (let k = 0; k < N; k++) {
      const j = (k + 1) % N, [p, q] = top.map(t => [t[k], t[j]]);
      tri(p[0], p[1], q[1], o, band); tri(p[0], q[1], q[0], o, band);
      // боковинки: от края ленты вниз к точкам шеи
      sides.forEach((S, z) => { const c0 = S[k], t = top[z], h = (c0.length - 1) >> 1; for (let i = 0; i < c0.length - 1; i++) tri(c0[i], c0[i + 1], i < h ? t[k] : t[j], o, band); tri(t[k], t[j], c0[h], o, band); });
    }
    // петля на нижней грани: накрывает ленту поперёк, снизу из неё выходит кольцо
    const T = OUT + THICK, box = [], half = Math.min(LOOP.half, top[0][0][0] - .5, top[1][0][0] - .5);      // грань бывает узкой (31): петля не шире неё, иначе врежется в соседние
    for (const x of [-half, half]) for (const [h, w] of [[A[0] + T - 1, -H - LOOP.more], [A[0] + T + LOOP.out, -H - LOOP.more], [B[0] + T + LOOP.out, H + LOOP.more], [B[0] + T - 1, H + LOOP.more]]) box.push(put([x, h, w]));
    hull([[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]].map(f => f.map(i => box[i])), band);
    // кольцо висит отвесно, верх — внутри петли у нижнего края
    const [, y0, z0] = put([0, A[0] + T + LOOP.out - 2.5, -H + 4]), {r, wire, n: R, m: Q} = RING;
    const at = (i, j) => { const g = 2 * Math.PI * (i + .5) / R, q = 2 * Math.PI * j / Q, l = r + wire * Math.cos(q); return [l * Math.sin(g), y0 - r + l * Math.cos(g), z0 + wire * Math.sin(q)]; };
    for (let i = 0; i < R; i++) for (let j = 0; j < Q; j++) {
      const g = 2 * Math.PI * (i + 1) / R, o = [r * Math.sin(g), y0 - r + r * Math.cos(g), z0], f = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      tri(f[0], f[1], f[2], o, metal); tri(f[0], f[2], f[3], o, metal);
    }
    return {body, dark, band, metal};
  };
  return {mesh};
})();
if (typeof module !== 'undefined') module.exports = Collar;
