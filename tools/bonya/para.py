# Голова и тело вместе: python tools/bonya/para.py [головы] [тела] — перелом на стыке, дыры, пересечения у каждой пары. Номера через запятую; без них — все, что есть в models/bonya
import sys,json,glob,re;sys.path[:0]=['tools/bonya']
from plity import *;import styk
def load(kind,n):
    J=json.load(open(f'{MODELS}{kind}-{n}.json',encoding='utf-8'));return np.array(J['V']),J['P'],J
def have(kind): return sorted(int(re.search(r'-(\d+)\.json$',f)[1]) for f in glob.glob(f'{MODELS}{kind}-*.json'))
def join(h,t):                                  # одна сетка: 12 точек стыка общие
    (V,P,J),(W,Q,K)=h,t;a,b=J['ring'],K['ring'];gap=np.abs(V[a]-W[b]).max();m={j:i for i,j in zip(a,b)};nx=len(V);X=list(V)
    for j in range(len(W)):
        if j not in m: m[j]=len(X);X.append(W[j])
    return np.array(X),P+[[m[i] for i in p] for p in Q],gap,len(P)
def check(h,t):
    V,P,gap,k=join(h,t);E={}
    for i,p in enumerate(P):
        for j in range(len(p)): E.setdefault(frozenset((p[j-1],p[j])),[]).append(i)
    N=np.array([area(V[p]) for p in P]);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;r=h[2]['ring'];turn=[np.degrees(np.arccos(np.clip(N[l[0]]@N[l[1]],-1,1))) for l in (E[frozenset((r[i-1],r[i]))] for i in range(len(r)))]
    F,o=tris(V,P);R=[(a,b) for a,b in inter(V,F) if (o[a]<k)!=(o[b]<k)];return dict(gap=float(gap),turn=float(max(turn)),holes=sum(len(l)!=2 for l in E.values()),inter=len(R),n=len(P)),V,P
if __name__=='__main__':
    a=[[int(x) for x in s.split(',')] for s in sys.argv[1:] if s[0].isdigit()];H=a[0] if a else have('golova');T=a[1] if len(a)>1 else have('telo');hs={n:load('golova',n) for n in H};ts={n:load('telo',n) for n in T};bad=0
    for x in H:
        for y in T:
            c,_,_=check(hs[x],ts[y]);ok=c['gap']<.01 and c['turn']<=15.05 and not c['holes'] and not c['inter'];bad+=not ok
            print('голова %d + тело %d = %d граней: перелом на стыке до %.1f°, щель %.3f мм, дыр %d, пересечений %d'%(x,y,c['n'],c['turn'],c['gap'],c['holes'],c['inter']),'' if ok else '← ПЛОХО')
    print('пар',len(H)*len(T),'плохих',bad)
