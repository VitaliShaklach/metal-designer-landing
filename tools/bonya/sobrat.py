# Собрать часть Бони по списку граней: python tools/bonya/sobrat.py golova 100 [--put] [--it N]. Печатает проверку; --put — записать в мастерскую (models/bonya)
import sys,os;sys.path[:0]=['tools/bonya']
from plity import *;import styk
CAP={('golova',100):100,('telo',140):140};SMALL=dict(golova=4,telo=12);NAME=dict(golova='голова',telo='тело')
ANCH=dict(golova='B S H2 H3 r4 U O L1 L2 D N1 NL NB NW L0 G9 G8 Et1 Et2 BR3 BI BM BT SB IC ir1 ir2 ir3 ir4 ir5 ir6 Wo Wi OC UE NX NZ np1 np2 np3 np4 np5 LA LB LC ET1 ET2'.split(),telo='PS T0 U0 TP HKo HKi WFo WRo WFi WRi t2 bt2 u2 bu2 Ho Jo'.split())
_f={}
def form(kind):                                 # Боня 4 до стыка (голова) или после (тело)
    if not _f: V,F=styk.glb();_f['all']=(V,F);_f['golova'],_f['telo']=styk.cut(V,F)
    return _f[kind]
def place(kind):                                # место точки: у вершины Бони ближе 2,5 мм — она сама, иначе — ближайшее место поверхности; «=» — как написано
    V,F=form(kind);from scipy.spatial import cKDTree;t=cKDTree(V[np.unique(F)]);U=V[np.unique(F)]
    def at(s):
        if s[0]=='=': return np.array([float(x) for x in s[1:].split(',')])
        p=np.array([float(x) for x in s.split(',')]);d,i=t.query(p)
        return U[i] if d<2.5 else closest(V[F],p[None])[0][0]
    return at
def make(kind,n,it=34,m=5000,wf=None,fn=None):
    S=Part(fn or f'tools/bonya/{kind}-{n}.txt',place(kind),styk.ring());S.Pl,bad,seen=orient(S.V,S.Pl,[S.ix[k] for k in styk.RING]+[S.ix[k+"'"] for k in styk.RING])
    if bad or seen<len(S.Pl): print('НЕ ЗАМКНУТО: рёбра не у двух граней',[('-'.join(S.nm[i] for i in e),k) for e,k in bad][:14],'обошли',seen,'из',len(S.Pl));return S,False
    fit(S,form(kind),m=m,it=it,wf=wf or dict(golova=3,telo=1.6)[kind],mu=dict(golova=1,telo=3)[kind],gr=1.3 if kind=='telo' and n>200 else 1.2,guides=styk.guides(),NRM=styk.NRM);return S,True
if __name__=='__main__':
    kind,n=sys.argv[1],int(sys.argv[2]);S,ok=make(kind,n)
    if ok:
        report(S,form(kind),CAP.get((kind,n),n),SMALL[kind],[a for a in ANCH[kind] if a in S.ix],styk.guides(),styk.NRM,styk.LIM)
        if '--put' in sys.argv: write(S.fn,S.G);S2=Part(S.fn,place(kind),styk.ring());S.N=S2.N;save(S,f'Боня: {NAME[kind]} {n}',f'{MODELS}{kind}-{n}.json');print('записано',f'{MODELS}{kind}-{n}.json')
        np.savez('.superpowers/m31/last-%s-%d.npz'%(kind,n),V=S.V,P=np.array(json.dumps([list(map(int,p)) for p in S.Pl])))
