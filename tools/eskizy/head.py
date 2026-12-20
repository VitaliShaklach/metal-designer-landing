# «Голова Бони»: в готовую сетку страницы вшиваются новые части по числам из head_<элемент>.py, старые грани на их месте вырезаются.
#   python tools/eskizy/head.py bonya-asis-down-head[n] [элемент] → .superpowers/eskizy/mesh-<id>.json, «ок» или список ошибок (код 1)
# n — пробный вариант (head_<элемент>n.py); элемент — над чем работаем, по умолчанию последний, у которого есть файл. Из корня, PYTHONPATH=.superpowers/py
# Файл элемента: PAIR — парный (всё для x > 0, слева зеркало); BOX — режем старые грани, у которых в коробке все три точки; PTS — точки половины, x = 0 — на оси;
# TRI — тройки имён, снаружи против часовой стрелки; RIM — край, которым новое пришито к старому; LINES — что сверять со снимками; SIZES(p) — [(имя, есть, нужно, допуск)]
import sys,os,re,json,subprocess,importlib.util,numpy as np
HERE=os.path.dirname(os.path.abspath(__file__))+'/';PAGE=HERE+'../../eskizy-t8w2k/models/';OUT='.superpowers/eskizy/'
sys.path.insert(0,HERE)
from chk import report
ELEMENTS=['nose','lips','brow','ears']                            # порядок установки; файла ещё нет — пропускаем
BASE='bonya-asis-down'
arr=lambda M:(np.array(M['V'],float).reshape(-1,3),np.array(M['F'],int).reshape(-1,3))
def load(path): return arr(json.load(open(path)))
def save(path,V,F): json.dump(dict(V=np.round(V,1).ravel().tolist(),F=np.asarray(F).ravel().tolist()),open(path,'w'))
def part(name,n=''):                                              # числа элемента; нет файла — None
    p=HERE+'head_%s%s.py'%(name,n)
    if not os.path.exists(p): return None
    s=importlib.util.spec_from_file_location('head_'+name+n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);m.name=name;return m
def parts(n='',el=None):                                          # что ставим: у элемента, над которым работаем, — файл варианта n
    el=el or next((e for e in ELEMENTS[::-1] if part(e,n) or part(e)),ELEMENTS[0]);r=[part(e,n if e==el else '') for e in ELEMENTS]
    if el not in [e.name for e in r if e]: sys.exit('нет файла head_%s%s.py'%(el,n))
    return [e for e in r if e],el

# ---------- шов (из step_blender.py: тот файл работает внутри Блендера)
def zip_(A,B,X):                                                  # полоса между двумя ломаными (номера вершин): самые короткие перемычки; обход — вдоль A
    a_,b_=len(A),len(B);D_=np.full((a_,b_),1e18);S_={};D_[0,0]=0;L_=lambda i,j:np.linalg.norm(X[i]-X[j])+1e-3
    for i in range(a_):
        for j in range(b_):
            if i and D_[i-1,j]+L_(A[i],B[j])<D_[i,j]: D_[i,j]=D_[i-1,j]+L_(A[i],B[j]);S_[i,j]=(i-1,j)
            if j and D_[i,j-1]+L_(A[i],B[j])<D_[i,j]: D_[i,j]=D_[i,j-1]+L_(A[i],B[j]);S_[i,j]=(i,j-1)
    o=[];i,j=a_-1,b_-1
    while (i,j)!=(0,0):
        k=S_[i,j];t=(A[k[0]],A[i],B[j]) if k[0]<i else (A[i],B[j],B[k[1]])
        if len(set(t))==3: o.append(t)
        i,j=k
    return o
def loop_(F_):                                                    # граница вырезанного куска одним обходом
    e=[(t[i],t[(i+1)%3]) for t in F_ for i in range(3)];s_=set(e);nx={};q=[k for k in e if (k[1],k[0]) not in s_]
    for a_,b_ in q:
        if a_ in nx: raise ValueError('край выреза касается сам себя')
        nx[a_]=b_
    if not q: raise ValueError('в зоне нет ни одной грани')
    r=[q[0][0]]
    while nx[r[-1]]!=r[0]: r.append(nx[r[-1]])
    if len(r)!=len(q): raise ValueError('вырез не одной петлёй: %d точек из %d'%(len(r),len(q)))
    return r
def halves(r,i0,i1):                                              # обход → две ломаные от i0 до i1: первая по ходу, вторая против
    k=r.index(i0);r=r[k:]+r[:k];j=r.index(i1);return r[:j+1],[r[0]]+r[j:][::-1]

# ---------- сборка
def inbox(P,box,m=0): return ((P>=np.array(box[0])-m)&(P<=np.array(box[1])+m)).all(-1)
def boxes(e):
    (a,b,c),(d,f,g)=e.BOX
    return [e.BOX,((-d,b,c),(-a,f,g))] if e.PAIR else [e.BOX]
def put(V,F,own,e):                                               # вырезать и вшить один элемент; own — грани уже поставленных элементов, их не режем
    names=list(e.PTS);H=np.array([e.PTS[k] for k in names],float);tri=[t.split() for t in re.split(r'\s{2,}|\n',e.TRI.strip()) if t.strip()];rim=e.RIM.split()
    n0=len(V);ax=(abs(H[:,0])<1e-9)&(not e.PAIR);nxt=n0+len(H);R={k:n0+i for i,k in enumerate(names)};L={}
    for i,k in enumerate(names): L[k]=R[k] if ax[i] else nxt;nxt+=not ax[i]
    X=np.vstack([V,H,H[~ax]*[-1,1,1]]);new=[[R[k] for k in t] for t in tri]+[[L[k] for k in t[::-1]] for t in tri]
    cut=np.zeros(len(F),bool);seam=[]
    for s,box in enumerate(boxes(e)):
        c=inbox(V[F],box).all(1)&~own;cut|=c;r=loop_([tuple(map(int,t)) for t in F[c]])
        if e.PAIR:
            ring=[(R,L)[s][k] for k in rim];hi,lo=(lambda q:max(q,key=lambda i:X[i][1])),(lambda q:min(q,key=lambda i:X[i][1]))
        else:                                                     # верх и низ — на оси
            ring=[R[k] for k in rim]+[L[k] for k in rim[1:-1][::-1]];mid=lambda q:[i for i in q if abs(X[i][0])<1]
            if len(mid(r))<2: raise ValueError('край выреза не проходит через ось')
            hi,lo=(lambda q:max(mid(q),key=lambda i:X[i][1])),(lambda q:min(mid(q),key=lambda i:X[i][1]))
        A,B=halves(r,hi(r),lo(r)),halves(ring,hi(ring),lo(ring));side=lambda p:np.mean([X[i][0] for i in p])
        if (side(A[0])>side(A[1]))!=(side(B[0])>side(B[1])): B=B[::-1]
        seam+=zip_(A[0],B[0],X)+[t[::-1] for t in zip_(A[1],B[1],X)]
    G=np.vstack([F[~cut],seam,new]);return X,G,np.r_[own[~cut],np.zeros(len(seam),bool),np.ones(len(new),bool)]
def tidy(V,F):                                                    # лишние точки убрать, числа до 0,1
    V=np.round(V,1);k,i=np.unique(F,return_inverse=True);return V[k],i.reshape(-1,3)
def build(n='',el=None):
    V,F=load(PAGE+BASE+'-orig.json');own=np.zeros(len(F),bool)
    for e in parts(n,el)[0]:
        try: V,F,own=put(V,F,own,e)
        except ValueError as x: raise ValueError('%s: %s'%(e.name,x))
    return tidy(V,F)

# ---------- проверка
def was():                                                        # прошлая принятая голова, нет её — нынешняя
    q=subprocess.run(['git','show','HEAD:eskizy-t8w2k/models/%s-head.json'%BASE],capture_output=True,cwd=HERE)
    return arr(json.loads(q.stdout)) if q.returncode==0 else load(PAGE+BASE+'-orig.json')
key=lambda V,F:{tuple(sorted(map(tuple,np.round(t,1)+0.))):t for t in V[F]}
def check(V,F,was,el,n='',path=None):
    no=[];path=path or OUT+'check.json';save(path,V,F);R,B=report(path),report(PAGE+BASE+'-orig.json')
    e=[(int(t[i]),int(t[(i+1)%3])) for t in F for i in range(3)]
    if R['open']: no.append('открытых рёбер %d'%R['open'])
    if len(set(e))<len(e): no.append('граней, вывернутых к соседу: рёбер %d'%(len(e)-len(set(e))))
    if len(R['cross'])>len(B['cross']): no.append('пересечений %d, у основы %d'%(len(R['cross']),len(B['cross'])))
    q=[c for c in R['cross'] if c[1]>740 and c[2]>380]
    if q: no.append('пересечения у головы: %s'%q[:6])
    if R['tiny']>B['tiny']: no.append('граней мельче 2 мм²: %d'%R['tiny'])
    P,_=parts(n,el);zone=lambda t,es,m=0:any(inbox(t,b,m).all() for e in es for b in boxes(e));now=key(V,F)
    q=[t for k,t in key(*load(PAGE+BASE+'-orig.json')).items() if k not in now and not zone(t,P)]
    if q: no.append('вне зон пропали старые грани: %d, у %s'%(len(q),q[0].mean(0).round().tolist()))
    old=key(*was);E=[x for x in P if x.name==el];q=[t for a,b in ((old,now),(now,old)) for k,t in a.items() if k not in b and not zone(t,E,15)]
    if q: no.append('вне зоны «%s» изменилось граней: %d, у %s'%(el,len(q),q[0].mean(0).round().tolist()))
    for x in P:
        for name,have,need,tol in x.SIZES({k:np.array(v,float) for k,v in x.PTS.items()}):
            if abs(have-need)>tol: no.append('%s %.1f мм, нужно %g ± %g'%(name,have,need,tol))
    return no

if __name__=='__main__':
    id,el=sys.argv[1],(sys.argv[2:] or [None])[0];m=re.fullmatch(BASE+r'-head(\d*)',id)
    if not m: sys.exit('собираем только %s-head[n]'%BASE)
    n=m[1];el=parts(n,el)[1];os.makedirs(OUT,exist_ok=True)
    try: V,F=build(n,el)
    except ValueError as x: sys.exit('%s: %s'%(id,x))
    no=check(V,F,was(),el,n,OUT+'mesh-%s.json'%id);print(id+':','; '.join(no) or 'ок');sys.exit(bool(no))
