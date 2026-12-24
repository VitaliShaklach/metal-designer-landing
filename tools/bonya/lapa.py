# Лапка: брусок с четырьмя пальцами, 12 граней. У пальца ребро посередине (две грани), между пальцами впадина. python tools/bonya/lapa.py — строки точек для списка тела.
# Все стоячие рёбра пальцев идут в одну сторону d, верх и подошва срезаны плоскостями — поэтому каждая грань ровная сама собой.
# Перёд: P0…P4 — верхний край (P0 внутри, P4 снаружи), t1…t4 — гребни, g1…g3 — впадины; b… — то же на подошве; Hi, Ho — пятка. Зад: Z0…Z4, u, h, Ji, Jo
import numpy as np
def paw(x,z,ys,slope,yt,d,heel,nm,w):           # x, z — 9 мест подошвы от внутреннего края к наружному; ys — высота подошвы; верх: y=yt+slope·(z−z0); d — наклон пальцев (dy,dz)
    out=[];z0=min(z[0],z[-1])-d[1];k=[nm[0]+'0',nm[1]+'1',nm[2]+'1',nm[1]+'2',nm[2]+'2',nm[1]+'3',nm[2]+'3',nm[1]+'4',nm[0]+'4']
    for n,a,b in zip(k,x,z):                    # от подошвы вверх по d до верхней плоскости
        t=(yt+slope*(b-z0)-ys)/(-d[0]+slope*d[1]);top=(a,ys-d[0]*t,b-d[1]*t);out.append(f'* {n} ={top[0]:g},{top[1]:.2f},{top[2]:.2f} {w}');out.append(f'* b{n} ={a:g},{ys:g},{b:g} {w}')
    for n,(a,b) in zip(nm[3],heel): out.append(f'* {n} ={a:g},{ys:g},{b:g} {w}')
    return out
def faces(nm):
    k=[nm[0]+'0',nm[1]+'1',nm[2]+'1',nm[1]+'2',nm[2]+'2',nm[1]+'3',nm[2]+'3',nm[1]+'4',nm[0]+'4'];i,o=nm[3];b=['b'+q for q in k]
    return [' '.join(k),' '.join([i,o]+b[::-1]),f'{k[0]} {b[0]} {i}',f'{k[8]} {b[8]} {o}']+[f'{k[j]} {k[j+1]} {b[j+1]} {b[j]}' for j in range(8)]
FRONT=dict(x=(45.5,52.5,60,67.5,74.5,82,89.5,96.5,103.5),z=(304,318,311,333,321,330,311,315,301),ys=4.5,slope=-.13,yt=44,d=(-35,15),heel=((50,258),(97,258)),nm=('P','t','g',('Hi','Ho')),w=25)
HIND=dict(x=(61,68.5,76,83.5,91,98.5,106,113.5,121),z=(-467,-451,-458,-434,-446,-437,-453,-446,-466),ys=14,slope=-.226,yt=50,d=(-29,20),heel=((66,-506),(112,-506)),nm=('Z','u','h',('Ji','Jo')),w=25)
def claws(L,F,nm,up=.36,side=.46):              # коготь: у пальца срезан нижний передний угол — маленький тёмный треугольник, ещё 4 грани на лапку
    X={s.split()[1]:np.array([float(q) for q in s.split()[2][1:].split(',')]) for s in L};w=L[0].split()[-1];k=[nm[0]+'0',nm[1]+'1',nm[2]+'1',nm[1]+'2',nm[2]+'2',nm[1]+'3',nm[2]+'3',nm[1]+'4',nm[0]+'4'];L=[s for s in L if not s.split()[1].startswith('b'+nm[1])];F=[f.split() for f in F]
    for i in (1,3,5,7):
        t,b=k[i],'b'+k[i];n={'c'+t:X[b]+(X[t]-X[b])*up,'s'+t+'a':X[b]+(X['b'+k[i-1]]-X[b])*side,'s'+t+'b':X[b]+(X['b'+k[i+1]]-X[b])*side}
        L+=[f'* {q} ={p[0]:.2f},{p[1]:.2f},{p[2]:.2f} {w}' for q,p in n.items()];c,a,z=n
        for f in F:
            if b not in f: continue
            j=f.index(b)
            if t in f: f[j:j+1]=[c,a] if 'b'+k[i-1] in f and f[j-1]==t else [z,c] if 'b'+k[i+1] in f and f[(j+1)%len(f)]==t else [a,c] if 'b'+k[i-1] in f else [c,z]
            else: f[j:j+1]=[a,z] if f[j-1]=='b'+k[i-1] or f[j-1]=='s'+k[i-2]+'b' else [z,a]
        F.append([c,a,z])
    return L,[' '.join(f) for f in F]
if __name__=='__main__':
    for n,p in (('передняя',FRONT),('задняя',HIND)): print('# --- лапка',n);print('\n'.join(paw(**p)))
    for n,p in (('передняя',FRONT),('задняя',HIND)): print('# --- лапка',n);print('\n'.join(faces(p['nm'])))
