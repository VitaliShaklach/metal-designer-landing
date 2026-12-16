# Прототип: тело «Бони» без хвоста + описание хвоста. python tools/prototip/strip.py  (PYTHONPATH=.superpowers/py, Блендер не нужен)
# Из готовых сеток «Эскизов» bonya-<ноги>-bonya-<морда> вырезает «Хвост Бони», дыру закрывает веером; пишет prototip-r6x3d/{tail.json,body/*.json,photo/*}
import json, os, shutil, subprocess, sys, tempfile
import numpy as np
from collections import Counter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'eskizy-t8w2k')
OUT = os.path.join(ROOT, 'prototip-r6x3d')
LEGS = ['asis', 'step2', 'step', 'show', 'stand']
MUZ = ['orig', 'deep']
EXACT = .3        # вершина сетки совпала с рассчитанной точкой хвоста (мм)
NEAR = 20         # корневые точки Блендер потом сдвигает («rel»): берём ближайшую вершину не дальше (мм)


def tail_desc():
    """tail2 так, как его отдаёт mkvar.py (после sit); хвост один на все ноги и морды — assert"""
    ids = ['bonya-%s-bonya-%s' % (l, z) for l in LEGS for z in MUZ]
    with tempfile.TemporaryDirectory() as d:
        subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'eskizy', 'mkvar.py'), d, *ids], check=True, stdout=subprocess.DEVNULL)
        T = [json.load(open(os.path.join(d, 'var-%s.json' % i), encoding='utf8'))['tail2'] for i in ids]
    assert all(t == T[0] for t in T), 'хвост не одинаков у всех ног и морд'
    t = T[0]
    return {k: t[k] for k in ('ax', 'tip', 'ch', 's0', 's1', 'jit', 'sm')}


def expected(T):
    """точки хвоста — тот же расчёт, что в step_blender.py:210–228 (ось, сечения, цепочки по углам) + кончик"""
    AX = np.array(T['ax'], float)
    ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(AX[:, :2], axis=0), axis=1))]
    fs = np.linspace(0, 1, 200)
    cu = np.array([[np.interp(t * ln[-1], ln, AX[:, k]) for k in range(4)] for t in fs])
    for _ in range(T['sm']):
        cu[1:-1] = (cu[:-2] + cu[2:]) / 2 * .6 + cu[1:-1] * .4

    def sec(t):
        c = np.array([np.interp(t, fs, cu[:, k]) for k in range(4)])
        a0, a1 = [np.array([np.interp(np.clip(t + h, 0, 1), fs, cu[:, k]) for k in range(2)]) for h in (-.04, .04)]
        d = (a1 - a0) / np.linalg.norm(a1 - a0)
        n = np.array([d[1], -d[0]])
        return c[:2], (n if -d[0] > 0 else -n), c[2], c[3]

    def pt(t, ang, drop=0):
        c, n, hh, hw = sec(t)
        g = np.radians(ang)
        v = c + n * (np.sin(g) * hh - drop)
        return [np.cos(g) * hw, v[1], v[0]]

    pts = []
    for a, ts in T['ch'].items():
        a = int(a)
        b0 = T['s0'] + (T['s1'] - T['s0']) * (1 - np.sin(np.radians(a))) / 2
        for sg in ((1,) if abs(a) == 90 else (1, -1)):
            for k, t in enumerate(ts):
                tt, drop = (t, 0) if np.isscalar(t) else (t[0], t[1])
                g = a + (0 if abs(a) == 90 or k == 0 else T['jit'] * (1 if (k % 2 == 0) == (a > 0) else -1))
                pts.append(pt(b0 + (1 - b0) * tt, g if sg > 0 else 180 - g, drop))
    pts.append([0, T['tip'][1], T['tip'][0]])
    return np.array(pts)


def strip(M, E):
    V = np.array(M['V'], float).reshape(-1, 3)
    F = np.array(M['F']).reshape(-1, 3)
    dm = np.linalg.norm(V[:, None, :] - E[None], axis=2)
    tv = set()
    for i in range(len(E)):
        k = int(dm[:, i].argmin())
        assert dm[k, i] < (EXACT if dm[:, i].min() < EXACT else NEAR), 'вершина хвоста не нашлась в сетке'
        tv.add(k)
    assert len(tv) == len(E), 'две точки хвоста попали в одну вершину'
    keep = np.array([not any(v in tv for v in f) for f in F])
    G = F[keep].tolist()
    ed = Counter()
    for f in G:
        for i in range(3):
            ed[(f[i], f[(i + 1) % 3])] += 1
    assert max(ed.values()) == 1, 'ребро в двух гранях одного направления'
    bd = [e for e in ed if (e[1], e[0]) not in ed]
    nx = {}
    for a, b in bd:
        assert a not in nx, 'край дыры касается сам себя'
        nx[a] = b
    loop = [bd[0][0]]
    while nx[loop[-1]] != loop[0]:
        loop.append(nx[loop[-1]])
    assert len(loop) == len(bd), 'дыра не одна: петля %d из %d рёбер' % (len(loop), len(bd))
    c = V[loop].mean(0)
    V = np.vstack([V, c])
    for a in loop:
        G.append([nx[a], a, len(V) - 1])      # ребро (a→b) в петле: новая грань идёт навстречу, (b, a, центр)
    G = np.array(G)
    used = np.unique(G)
    new = {int(o): i for i, o in enumerate(used)}
    Vn = V[used]
    Fn = np.vectorize(new.get)(G)
    return Vn, Fn, V[sorted(tv)]


def main():
    T = tail_desc()
    E = expected(T)
    os.makedirs(os.path.join(OUT, 'body'), exist_ok=True)
    os.makedirs(os.path.join(OUT, 'photo'), exist_ok=True)
    cut = None
    for l in LEGS:
        for z in MUZ:
            M = json.load(open(os.path.join(SRC, 'models', 'bonya-%s-bonya-%s.json' % (l, z))))
            Vn, Fn, TV = strip(M, E)
            if cut is None:
                cut = TV
            json.dump({'V': [round(float(v), 1) for v in Vn.ravel()], 'F': [int(i) for i in Fn.ravel()]},
                      open(os.path.join(OUT, 'body', '%s-%s.json' % (l, z)), 'w'), separators=(',', ':'))
            print(l, z, 'вершин', len(Vn), 'граней', len(Fn))
    lo, hi = cut.min(0), cut.max(0)       # габарит вырезанных вершин: x, y, z → пишем как [z, y, x]
    T['box'] = [[round(float(lo[2]), 1), round(float(lo[1]), 1), round(float(lo[0]), 1)], [round(float(hi[2]), 1), round(float(hi[1]), 1), round(float(hi[0]), 1)]]
    json.dump(T, open(os.path.join(OUT, 'tail.json'), 'w'), separators=(',', ':'))
    for f in ('g-b3.jpg', 's-b3.jpg'):
        shutil.copyfile(os.path.join(SRC, 'photo', f), os.path.join(OUT, 'photo', f))
    print('хвост: box', T['box'])


if __name__ == '__main__':
    main()
