# Слить самых ровных соседей Бони 4 до N граней: python tools/bonya/slit.py golova 700 → tools/bonya/golova-700.txt (дальше sobrat.py выравнивает и проверяет)
# Все рёбра — изломы самой Бони: новых линий нет. Левая половина — зеркало правой. Глаза, нос, губы и бровь дороже остального: сливаются последними.
import sys,heapq;sys.path[:0]=['tools/bonya']
from plity import *;import styk,lapa
from sobrat import form
def half(V,F,eps=.6):                           # правая половина: режем по x=0, точки у середины — ровно на неё
    V=[np.array(v) for v in V];new={};out=[]
    for v in V:
        if abs(v[0])<=eps: v[0]=0
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in new: t=V[a][0]/(V[a][0]-V[b][0]);p=V[a]*(1-t)+V[b]*t;p[0]=0;new[k]=len(V);V.append(p)
        return new[k]
    for f in F:
        s=[np.sign(V[i][0]) for i in f]
        if max(s)<=0: continue
        if min(s)>=0: out.append(list(f));continue
        q=[]
        for k in range(3):
            a,b=f[k],f[(k+1)%3]
            if s[k]>=0: q.append(a)
            if s[k]*s[(k+1)%3]<0: q.append(mid(a,b))
        for k in range(1,len(q)-1): out.append([q[0],q[k],q[k+1]])
    V=np.array(V);k,i=np.unique(np.round(V,2),axis=0,return_inverse=True);F=[[int(i.ravel()[j]) for j in f] for f in out];return k,[f for f in F if len(set(f))==3]
def loops(V,F):                                 # открытый край без середины (x=0): цепочки точек по ходу обхода
    D={(f[k-1],f[k]) for f in F for k in range(3)};nx={a:b for a,b in D if (b,a) not in D and (V[a][0] or V[b][0])};L=[]
    st=[a for a in nx if a not in set(nx.values())]
    while nx:
        a=st.pop() if st else next(iter(nx));c=[a]
        while a in nx: b=nx.pop(a);c.append(b);a=b
        L.append(c)
    return L
def strip(V,A,B):                               # полоса треугольников между двумя цепочками от середины до середины: самая короткая сумма поперечных рёбер
    n,m=len(A),len(B);C=np.full((n,m),1e18);C[0,1]=0;P={}                     # концы у середины — грань с целым отрезком стыка, чтобы слить её с зеркальной
    d=lambda i,j:np.linalg.norm(V[A[i]]-V[B[j]])
    for i in range(n):
        for j in range(1,m-1):
            for a,b in ((i-1,j),(i,j-1)):
                if a<0 or b<1: continue
                c=C[a,b]+d(i,j)
                if c<C[i,j]: C[i,j]=c;P[i,j]=(a,b)
    T=[[A[0],B[0],B[1]],[A[-1],B[-2],B[-1]]];i,j=n-1,m-2
    while (i,j)!=(0,1): a,b=P[i,j];T.append([A[a],B[b],A[i]] if a<i else [A[a],B[b],B[j]]);i,j=a,b
    return T
def tube(V,A,B):                                # то же вокруг ноги: два замкнутых кольца, B — по ходу или против, начало — самая близкая пара
    A=A[:-1] if A[0]==A[-1] else A;best=None;V=np.array(V)
    for q in (A,B): P=V[q][:,[0,2]];V[q]=np.c_[(P-(P.max(0)+P.min(0))/2)/np.ptp(P,axis=0)*2,np.zeros(len(q))]      # нога и лапка смещены: сравниваем стороны света, а не места
    D=np.linalg.norm(V[A][:,None]-V[B][None],axis=2);i,j=np.unravel_index(D.argmin(),D.shape)
    for S in (1,-1):
        P=A[i:]+A[:i+1];Q=[B[(j+S*k)%len(B)] for k in range(len(B)+1)];n,m=len(P),len(Q);C=np.full((n,m),1e18);C[0,0]=0;W={}
        for a in range(n):
            for b in range(m):
                for c,d in ((a-1,b),(a,b-1)):
                    if c<0 or d<0: continue
                    e=C[c,d]+np.linalg.norm(V[P[a]]-V[Q[b]])
                    if e<C[a,b]: C[a,b]=e;W[a,b]=(c,d)
        T=[];a,b=n-1,m-1
        while (a,b)!=(0,0): c,d=W[a,b];T.append([P[c],Q[d],P[a]] if c<a else [P[c],Q[d],Q[b]]);a,b=c,d
        if best is None or C[-1,-1]<best[0]: best=(C[-1,-1],T)
    return best[1]
LEGS=(('P',lapa.FRONT,lambda c:c[2]>120,84),('Z',lapa.HIND,lambda c:(c[2]<-380)&(c[0]>30),128))    # лапки свои: ногу Бони режем на этой высоте
def base(kind,trim=9.):                         # правая половина части с ровным стыком: у среза грани Бони сняты, вместо них полоса до точек стыка
    V,F=half(*form(kind));h=(V-styk.AT)@styk.NRM*(1 if kind=='golova' else -1);R=styk.ring()
    G=[f for f in F if min(h[f])>trim]
    if kind=='telo': G=[f for f in G if not any(at(V[f].mean(0)) and min(V[f][:,1])<y for _,_,at,y in LEGS)]
    # убрать кусочки, что отвалились
    E={}
    for i,f in enumerate(G):
        for k in range(3): E.setdefault(frozenset((f[k-1],f[k])),[]).append(i)
    r=list(range(len(G)))
    def g(i):
        while r[i]!=i:r[i]=r[r[i]];i=r[i]
        return i
    for l in E.values():
        for j in l[1:]: r[g(l[0])]=g(j)
    c=Counter(g(i) for i in range(len(G))).most_common(1)[0][0];G=[f for i,f in enumerate(G) if g(i)==c]
    V=[*V];rg=[len(V)+i for i in range(8)];V+=[(R['R1']*[0,1,1])]+[R[f'R{i}'] for i in range(1,7)]+[R['R6']*[0,1,1]];V=np.array(V)
    ch=loops(V,G)
    if kind=='telo':                            # концы края у середины (горло, холка) подвинуть так, чтобы грань у стыка встала к направляющей
        A=next(c for c in ch if c[0]!=c[-1]);gd=styk.guides()
        for a,b in ((A[-1],rg[1]),(A[0],rg[6])):
            c,m,k=gd[frozenset(("R1","R1'") if a==A[-1] else ("R6","R6'"))];w=V[a]-c;x=np.degrees(np.arctan2(w@m,-(w@styk.NRM)))-k          # наклон грани через середину
            if abs(x)>6: r=np.radians(k+6*np.sign(x));u=-np.cos(r)*styk.NRM+np.sin(r)*m;V[a]=c+u*(w@u)
    return V,G,rg,ch
def seen(V,G,m=150):                            # видна ли грань снаружи: доля направлений, с которых её ничто не закрывает (0…1)
    T=V[np.array(G)];T=np.r_[T,T[:,::-1]*[-1,1,1]];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;c=T.mean(1)
    k=np.arange(m)+.5;p=np.arccos(1-2*k/m);a=np.pi*(1+5**.5)*k;D=np.c_[np.cos(a)*np.sin(p),np.cos(p),np.sin(a)*np.sin(p)];A=T[:,0];u,v=T[:,1]-A,T[:,2]-A;out=[]
    for i in range(len(G)):
        d=D[D@n[i]>.15];o=c[i]+n[i]*.05;hit=np.zeros(len(d),bool);h=np.cross(d[:,None],v[None]);q=(h*u).sum(-1);ok=np.abs(q)>1e-9;f=1/np.where(ok,q,1);s=o-A;x=f*(h*s).sum(-1);w=np.cross(s,u);y=f*(d[:,None]*w).sum(-1);r=f*(v*w).sum(-1)
        z=ok&(x>=0)&(y>=0)&(x+y<=1)&(r>.05);z[:,i]=False;out.append(1-z.any(1).mean() if len(d) else 0)
    return np.array(out)
def hull(P):                                    # площадь и обвод выпуклой оболочки точек на плоскости
    P=sorted(map(tuple,P));cr=lambda o,a,b:(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);H=[]
    for S in (P,P[::-1]):
        h=[]
        for p in S:
            while len(h)>1 and cr(h[-2],h[-1],p)<=0: h.pop()
            h.append(p)
        H+=h[:-1]
    H=np.array(H);K=np.roll(H,-1,0);return (abs((H[:,0]*K[:,1]-H[:,1]*K[:,0]).sum())/2,np.linalg.norm(H-K,axis=1).sum()) if len(H)>2 else (0,1)
def sharp(P):                                   # самый острый угол контура, градусы
    Q=[P[0]]
    for p in P[1:]:
        if np.linalg.norm(p-Q[-1])>1e-6: Q.append(p)
    P=np.array(Q);u=np.roll(P,1,0)-P;v=np.roll(P,-1,0)-P;c=(u*v).sum(1)/(np.linalg.norm(u,axis=1)*np.linalg.norm(v,axis=1)+1e-9);return float(np.degrees(np.arccos(np.clip(c.max(),-1,1))))
class Merge:                                    # области — наборы треугольников правой половины; mid — область слита со своим зеркалом через середину
    def __init__(s,V,G,wt,dmax,dl=7.):              # wt — цена треугольника, dmax — насколько ему можно отойти от общей плоскости
        s.V,s.G,s.wt,s.dl,s.dmax=V,G,wt,dl,dmax;T=V[np.array(G)];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])/2;s.a=np.linalg.norm(n,axis=1);s.n=n/(s.a[:,None]+1e-12);s.c=T.mean(1);s.T=T
        s.R={i:[i] for i in range(len(G))};s.mid=set();s.own=list(range(len(G)));s.ver=Counter();E={}
        for i,f in enumerate(G):
            for k in range(3): E.setdefault(frozenset((f[k-1],f[k])),[]).append(i)
        s.E=E;s.nb={i:set() for i in s.R};s.touch=set();s.extra=0;s.guide={};s.cvmin,s.tip,s.bw=.7,0,0;s.N={i:s.n[i] for i in s.R}
        for e,l in E.items():
            if len(l)==2: s.nb[l[0]].add(l[1]);s.nb[l[1]].add(l[0])
            elif all(V[i][0]==0 for i in e): s.touch.add(l[0])
        s.c0={i:0. for i in s.R}
    def count(s): return s.extra+sum(1 if i in s.mid else 2 for i in s.R)
    def rim(s,t):                               # контур области: направленные рёбра без пары внутри; None — не один контур
        D={(s.G[i][k-1],s.G[i][k]) for i in t for k in range(3)};nx={}
        for a,b in D:
            if (b,a) in D: continue
            if a in nx: return None
            nx[a]=b
        a=next(iter(nx));L=[a];b=nx[a]
        while b!=L[0]:
            L.append(b);b=nx.get(b)
            if b is None: return None
        return L if len(L)==len(nx) else None
    def cost(s,t,mid):                          # (цена, контур, плоскость) или None
        t=np.array(t);a=s.a[t];N=(a[:,None]*s.n[t]).sum(0);C=(a[:,None]*s.c[t]).sum(0)/a.sum()
        if mid: N[0]=0;C[0]=0
        L=np.linalg.norm(N)
        if L<.35*a.sum(): return None
        N/=L
        g=[i for i in t if i in s.guide]
        if g:                                   # у стыка: плоскость идёт через ребро стыка и держится не дальше 6,5° от направляющей
            if len(g)>1 and not mid: return None
            c,m,k=s.guide[g[0]];w=C-c;e=np.cross(m,styk.NRM);n=np.cross(e,w-(w@e)*e);n*=np.sign(n@N);n/=np.linalg.norm(n)+1e-12;C=c;N=n
            if len(t)>1 and abs(np.degrees(np.arctan2(N@styk.NRM,N@m))-k)>6.5: return None
        d=np.abs((s.T[t]-C)@N)
        if (d.max(1)>s.dmax[t]).any() or (s.n[t]@N).min()<.45: return None
        r=s.rim(t)
        if r is None: return None
        if mid:
            z=[s.V[i][0]==0 for i in r];k=sum(z[j]!=z[j-1] for j in range(len(z)))
            if k>2: return None
        e=(a*s.wt[t]*(((s.n[t]-N)**2).sum(1)+((d**2).mean(1))/s.dl**2)).sum();P=s.V[r]
        if mid: P=np.r_[P,P*[-1,1,1]]
        x=np.cross(N,[0,1,.1] if abs(N[1])<.9 else [1,0,0]);x/=np.linalg.norm(x);y=np.cross(N,x);Q=np.c_[P@x,P@y];A=abs(area(s.V[r])@N)*(2 if mid else 1);h,p=hull(Q);return e,r,A/(h+1e-9),4*np.pi*h/(p*p+1e-9)
    def bend(s,t,N,mid):                        # соседи области → цена излома: две ровные грани встречаются по прямой, поэтому кривая граница между ними — будущая ошибка
        t=set(t);r=s.rim(t);out={}
        if r is None: return out
        n=len(r);K=[]
        for k in range(n):
            a,b=r[k],r[(k+1)%n];l=[i for i in s.E[frozenset((a,b))] if i not in t];K.append(s.own[l[0]] if l else ('mid' if s.V[a][0]==0 and s.V[b][0]==0 else ('край',a,b)))
        st=next((k for k in range(n) if K[k]!=K[k-1]),None)
        if st is None: return out
        k=0
        while k<n:
            q=K[(st+k)%n];c=[r[(st+k)%n]]
            while k<n and K[(st+k)%n]==q: k+=1;c.append(r[(st+k)%n])
            if len(c)<3 or isinstance(q,tuple) or (q=='mid' and mid): continue
            P=s.V[c];d=P[-1]-P[0];L=np.linalg.norm(d);h=np.linalg.norm(np.cross(P[1:-1]-P[0],d/(L+1e-9)),axis=1).max() if L>1e-6 else np.linalg.norm(P-P[0],axis=1).max();M=N*[-1,1,1] if q=='mid' else s.N[q]
            out[q]=out.get(q,0)+.67*h*max(L,h)*2*max(0,1-float(N@M))*(1+(h/s.dl)**2)
        return out
    def op(s,i,j):                              # цена слияния i и j (j==i — через середину), на одну убранную грань
        mid=i in s.mid or j in s.mid or i==j;t=s.R[i]+(s.R[j] if i!=j else []);c=s.cost(t,mid)
        if c is None: return None
        e,r,cv,iso=c;d=e-s.c0[i]-(s.c0[j] if i!=j else 0)
        if s.bw:
            a=s.a[t];N=(a[:,None]*s.n[t]).sum(0)
            if mid: N[0]=0
            N/=np.linalg.norm(N);w0=float((a*s.wt[t]).sum()/a.sum());p=s.bend(s.R[i],s.N[i],i in s.mid);q=s.bend(s.R[j],s.N[j],j in s.mid) if i!=j else {}
            d+=s.bw*w0*(sum(s.bend(t,N,mid).values())-sum(p.values())-sum(q.values())+(p.get(j,0) if i!=j else 0))
        d=max(d,0)+.02
        if cv<.93: d*=1+6*(.93-cv)
        if cv<s.cvmin: return None
        if s.tip: d*=1+2*max(0,1-sharp(s.V[r])/s.tip)                                # острый клин — неохотно
        d*=1+1.5*max(0,.55-iso)/.55                                                  # длинные полосы — неохотно
        w=min(width(s.V[s.rim(s.R[k])]) for k in {i,j});d*=np.clip(w/7,.25,1)       # щепку сливаем раньше
        return (d*(2 if i==j or (i in s.mid)==(j in s.mid)==True else 1)),e
    def push(s,H,i,j):
        r=s.op(i,j)
        if r: heapq.heappush(H,(r[0],i,j,s.ver[i],s.ver[j]))
    def join(s,i,j,H=None):
        mid=i in s.mid or j in s.mid or i==j;c=s.cost(s.R[i]+(s.R[j] if i!=j else []),mid);s.c0[i]=c[0] if c else s.c0[i]
        if mid: s.mid.add(i)
        if i!=j:
            s.R[i]=s.R[i]+s.R.pop(j);s.mid.discard(j);s.nb[i]|=s.nb.pop(j);s.nb[i]-={i,j}
            if j in s.touch: s.touch.add(i);s.touch.discard(j)
            for k in s.nb[i]: s.nb[k].discard(j);s.nb[k].add(i)
        for q in s.R[i]: s.own[q]=i
        t=s.R[i];N=(s.a[t][:,None]*s.n[t]).sum(0)
        if i in s.mid: N[0]=0
        s.N[i]=N/(np.linalg.norm(N)+1e-12);s.ver[i]+=1;s.ver[j]+=1
        if H is not None:
            for k in s.nb[i]: s.push(H,i,k)
            if i in s.touch and i not in s.mid: s.push(H,i,i)
    def run(s,N):
        for easy in range(9):                   # пары кончились, а граней ещё много — разрешаем граням отойти чуть дальше
            H=[]
            for i in s.R:
                for j in s.nb[i]:
                    if i<j: s.push(H,i,j)
                if i in s.touch and i not in s.mid: s.push(H,i,i)
            while s.count()>N and H:
                c,i,j,a,b=heapq.heappop(H)
                if i not in s.R or j not in s.R or s.ver[i]!=a or s.ver[j]!=b: continue
                if i==j and i in s.mid: continue
                s.last=c;s.join(i,j,H)
            if s.count()<=N or not s.bw: break
            s.dmax=s.dmax*1.2;s.cvmin-=.02
        s.easy=easy;return s.count()
def smooth(s,sweeps=8,lam=.35):                 # разгладить границы: треугольник у края переходит к соседу, если так ровнее, прямее и короче
    mean=lambda t,mid:(lambda n:n/(np.linalg.norm(n)+1e-12))((s.a[t][:,None]*s.n[t]).sum(0)*([0,1,1] if mid else [1,1,1]));per=lambda r:sum(np.linalg.norm(s.V[r[k]]-s.V[r[k-1]]) for k in range(len(r)))
    def en(t,A,N):                              # цена области с её границами
        mid=A in s.mid
        if mid and not any(i in s.edge0 for i in t): return None
        c=s.cost(t,mid)
        if c is None: return None
        e,r,cv,iso=c;b=s.bend(t,N,mid);w=float((s.a[t]*s.wt[t]).sum()/s.a[t].sum());return e*(1+8*max(0,.95-cv))+300*w*max(0,.9-cv)+lam*w*per(r)+s.bw*w*sum(b.values())/2
    s.edge0={l[0] for e,l in s.E.items() if len(l)==1 and all(s.V[i][0]==0 for i in e)};moved=0
    for _ in range(sweeps):
        n=0
        for e,l in s.E.items():
            if len(l)<2: continue
            for i,j in (l,l[::-1]):
                A,B=s.own[i],s.own[j]
                if A==B or i in s.guide or len(s.R[A])==1: continue
                ta=[k for k in s.R[A] if k!=i];tb=s.R[B]+[i];o1,o2=en(s.R[A],A,s.N[A]),en(s.R[B],B,s.N[B])
                if o1 is None or o2 is None: continue
                Na,Nb=mean(ta,A in s.mid),mean(tb,B in s.mid);keep=(s.N[A],s.N[B]);s.own[i]=B;s.N[A],s.N[B]=Na,Nb;p=en(ta,A,Na);q=en(tb,B,Nb) if p is not None else None
                if q is None or p+q>o1+o2-1: s.own[i]=A;s.N[A],s.N[B]=keep;continue
                s.R[A],s.R[B]=ta,tb;n+=1
        moved+=n
        if n<3: break
    nb={i:set() for i in s.R};s.touch=set()
    for e,l in s.E.items():
        if len(l)==2:
            a,b=s.own[l[0]],s.own[l[1]]
            if a!=b: nb[a].add(b);nb[b].add(a)
        elif all(s.V[i][0]==0 for i in e): s.touch.add(s.own[l[0]])
    s.nb=nb
    for i in s.R: c=s.cost(s.R[i],i in s.mid);s.c0[i]=c[0] if c else s.c0[i];s.ver[i]+=1
    return moved
def importance(kind,V,G):                       # во сколько раз дороже сливать: глаза, нос, губы, бровь; дешевле — то, чего не видно
    T=V[np.array(G)];c=T.mean(1);w=np.ones(len(G));x,y,z=c.T
    if kind=='golova':
        box=lambda *b:(x>b[0])&(x<b[1])&(y>b[2])&(y<b[3])&(z>b[4])&(z<b[5])
        w[z>575]=1.6;w[z>672]=8;w[box(0,68,796,846,540,600)]=20;w[y>960]=2.5;w[box(0,60,700,745,555,700)]*=1.4
    else: w[(y<330)&(x>30)]=2                    # ноги тонкие: там каждый миллиметр виднее
    return w*np.clip(seen(V,G)*2.2,.12,1)
FOLDS=((45,395,330,55,2.5),(45,330,232,45,3),(85,185,-432,45,3))              # складки тела — подмышка, локоть изнутри, скакательный сустав изнутри: x, y, z, радиус, сколько мм можно; иначе грани протыкают друг друга
SOFT=3000.                                      # телу можно отойти на SOFT/N мм; меняется четвёртым словом команды
def freedom(kind,V,G,N):                        # глазу и носу почти нельзя гнуться; телу — тем меньше, чем больше граней
    c=V[np.array(G)].mean(1)
    if kind=='golova': return np.array([1.2 if eye(p) else 2 if nose(p) else 4. for p in c])
    d=np.full(len(G),SOFT/N)*np.where((c[:,1]<330)&(c[:,0]>30),.7,1)
    for x,y,z,r,q in FOLDS: k=np.linalg.norm(c-[x,y,z],axis=1)<r;d[k]=np.minimum(d[k],q)
    return d
def fold(p): return any(np.linalg.norm(p-np.array(f[:3]))<f[3] for f in FOLDS)
def polys(M,fixed,tol,small):                   # области → многоугольники: углы там, где сходятся три, и где край ломается сильнее tol
    V=M.V;own={t:i for i,l in M.R.items() for t in l};B={}
    for v_t,f in enumerate(M.G):
        for v in f: B.setdefault(v,set()).add(own[v_t])
    for i in list(B):
        if V[i][0]==0: B[i]|={-1-r for r in B[i] if r not in M.mid}                  # у середины считаем и зеркальные
    edge=Counter()
    for e,l in M.E.items():
        if len(l)==1:
            for v in e: edge[v]+=not all(V[i][0]==0 for i in e)
    K={v for v,s in B.items() if len(s)>2 or v in fixed or (edge[v] and len(s)>1)};rims={i:M.rim(l) for i,l in M.R.items()};done={}
    def dp(c):
        if len(c)<3: return []
        a,b=V[c[0]],V[c[-1]];u=b-a;L=np.linalg.norm(u);d=[np.linalg.norm(np.cross(V[i]-a,u))/L if L>1e-6 else np.linalg.norm(V[i]-a) for i in c[1:-1]];k=int(np.argmax(d))+1
        return dp(c[:k+1])+[c[k]]+dp(c[k:]) if d[k-1]>tol(V[c[k]]) else []
    out=[]
    for i,r in rims.items():
        r=[v for v in r];mid=i in M.mid
        if mid:                                 # точки на середине у слитой через середину грани — не углы, кроме концов
            z=[k for k in range(len(r)) if V[r[k]][0]==0]
            if len(z)>1:
                s0=next((k for k in range(len(r)) if V[r[k]][0]==0 and V[r[(k+1)%len(r)]][0]!=0),0);r=r[s0:]+r[:s0];e0=next(k for k in range(1,len(r)) if V[r[k]][0]==0);r=r[:e0+1]
        ks=[k for k in range(len(r)) if r[k] in K]
        if mid: ends=[0,len(r)-1];ks=sorted(set(ks)|set(ends))
        if not ks: ks=[0]
        P=[]
        for a,b in zip(ks,ks[1:]+([ks[0]+len(r)] if not mid else [])):
            c=[r[k%len(r)] for k in range(a,b+1)];key=(min(c[0],c[-1]),max(c[0],c[-1]),frozenset(c[1:-1]))
            if key not in done: q=dp(c if c[0]<=c[-1] else c[::-1]);done[key]=set(q)
            P+=[c[0]]+[v for v in c[1:-1] if v in done[key]]
        if mid: P.append(r[-1])
        out.append((P,mid))
    return out
def finish(V,Q,fixed,lmin):                     # точки середины на прямой у зеркальных граней — долой, короткие рёбра — в точку
    full=[]
    for P,mid in Q:
        if mid:                                 # концы на середине лишние: ребро идёт прямо к зеркальной точке, если там не угол
            full.append((P,True))
        else: full.append((P,False))
    use=Counter(v for P,m in full if not m for v in P if V[v][0]==0);out=[]
    for P,m in full:
        if m: P=[v for k,v in enumerate(P) if not (k in (0,len(P)-1) and V[v][0]==0 and v not in use)]
        if len(P)>=(2 if m else 3): out.append((P,m))      # щепка, у которой оба края спрямились в одно ребро, исчезает
    ch=True;X={v:np.array(V[v]) for P,_ in out for v in P}
    while ch:
        ch=False;Ed=sorted({(round(float(np.linalg.norm(X[a]-X[b])),3),min(a,b),max(a,b)) for P,m in out for a,b in zip(P,P[1:]+([P[0]] if not m else []))})
        for L,a,b in Ed:
            if L>=lmin((X[a]+X[b])/2): continue
            if a in fixed and b in fixed: continue
            if b in fixed or (V[b][0]==0 and V[a][0]!=0): a,b=b,a
            if a in fixed or V[a][0]==0 or V[b][0]!=0 or True:
                both=[k for k,(P,m) in enumerate(out) if a in P and b in P]
                if any(len(P)==3 and not m and a in P and b in P for P,m in out) and len(both)>2: continue
                if a not in fixed and not (V[a][0]==0 and V[b][0]!=0): X[a]=(X[a]+X[b])/2
                N=[]
                for P,m in out:
                    P=[a if v==b else v for v in P];P=[v for k,v in enumerate(P) if k==0 or v!=P[k-1]]
                    if not m and len(P)>1 and P[0]==P[-1]: P=P[:-1]
                    if len(P)<(3 if not m else 2): continue
                    N.append((P,m))
                out=N;ch=True;break
    return out,X
def build(kind,N):                              # → слияние, имена постоянных точек, готовые строки лапок
    V,G,rg,ch=base(kind);nm={rg[k]:f'R{k}' for k in range(1,7)};paws=([],[]);T=strip(V,next(c for c in ch if c[0]!=c[-1]),rg if kind=='golova' else rg[::-1]);V=list(V)        # край тела идёт от холки к горлу
    if kind=='telo':
        for c in (c for c in ch if c[0]==c[-1]):
            _,p,_,_=next(l for l in LEGS if l[2](np.array(V)[c].mean(0)));L,F=lapa.paw(**p),lapa.faces(p['nm'])
            if N>=300: L,F=lapa.claws(L,F,p['nm'])
            at={s.split()[1]:[float(q) for q in s.split()[2][1:].split(',')] for s in L};k=p['nm'];R=[k[0]+'0',k[0]+'4',k[3][1],k[3][0]];r=[len(V)+i for i in range(4)];V+=[np.array(at[q]) for q in R];nm|=dict(zip(r,R));T+=tube(np.array(V),c,r);paws[0].extend(L);paws[1].extend(F)
    G=G+T;V=np.array(V);A=V[np.array(G)];a=np.linalg.norm(np.cross(A[:,1]-A[:,0],A[:,2]-A[:,0]),axis=1)/2;G=[f for f,q in zip(G,a) if q>.02]
    M=Merge(V,G,importance(kind,V,G),freedom(kind,V,G,N),7. if kind=='golova' else 14.);M.extra=2*len(paws[1])
    if kind=='telo':
        M.cvmin,M.tip,M.bw=.78,32,1
        for a,b in zip(rg,rg[1:]):
            q=[nm.get(a,"R1'"),nm.get(b,"R6'")];M.guide[M.E[frozenset((a,b))][0]]=styk.guides()[frozenset(q)]
    for e in ((rg[0],rg[1]),(rg[6],rg[7])):     # у стыка на горле и холке грань одна на обе половины
        i=M.E[frozenset(e)][0]
        if i in M.touch: M.join(i,i)
        else: print('у стыка грань не доходит до середины',e)
    return M,nm,paws
def bends(Q,X,fixed,hmax,emax,flat=7.):             # две ровные грани встречаются только по прямой: излом между двумя гранями — слить их, выпрямить или разрезать одну
    Q=[(list(P),m) for P,m in Q];full=lambda P,m:np.array([X[v] for v in P]+([X[v]*[-1,1,1] for v in P[::-1] if X[v][0]!=0] if m else []));nrm=lambda P,m:(lambda n:n/(np.linalg.norm(n)+1e-12))(area(full(P,m)))
    def solid(P,m): Y=full(P,m);n=nrm(P,m);x=np.cross(n,[0,1,.1] if abs(n[1])<.9 else [1,0,0]);x/=np.linalg.norm(x);y=np.cross(n,x);return np.linalg.norm(area(Y))/(hull(np.c_[Y@x,Y@y])[0]+1e-9)
    def off(P): Y=np.array([X[v] for v in P]);return np.abs((Y-Y.mean(0))@normal(Y)).max()
    did=Counter();go=True
    while go:
        go=False;at={}
        for k,(P,m) in enumerate(Q):
            for v in P: at.setdefault(v,[]).append(k)
        for v,l in at.items():
            if v in fixed: continue
            if X[v][0]==0:                      # середина: грань встречается со своим зеркалом тоже по прямой
                if len(l)!=1 or Q[l[0]][1]: continue
                A=Q[l[0]][0];i=A.index(v);a,b=A[i-1],A[(i+1)%len(A)]
                if X[a][0] or X[b][0] or len(A)<4: continue
                d=X[b]-X[a];h=np.linalg.norm(np.cross(X[v]-X[a],d))/(np.linalg.norm(d)+1e-9);N=nrm(A,False)
                if h*np.sqrt(max(0,1-(1-2*N[0]**2)**2))<emax or h<hmax: Q[l[0]]=([u for u in A if u!=v],False);did['середина']+=1;go=True;break
                continue
            if len(l)!=2: continue
            (A,ma),(B,mb)=Q[l[0]],Q[l[1]];i=A.index(v);a,b=A[i-1],A[(i+1)%len(A)];d=X[b]-X[a];h=np.linalg.norm(np.cross(X[v]-X[a],d))/max(np.linalg.norm(d),np.linalg.norm(X[v]-X[a]),np.linalg.norm(X[v]-X[b]))
            if np.degrees(np.arccos(np.clip(nrm(A,ma)@nrm(B,mb),-1,1)))<flat and not (ma and mb):       # почти одна плоскость — одна грань
                if ma: A,B,ma,mb=B,A,mb,ma                                                        # A — обычная, B может идти через середину
                i=A.index(v);j=B.index(v);p,q=1,1
                while A[(i+p)%len(A)]==B[j-p] and p<len(A)-1: p+=1
                while A[i-q]==B[(j+q)%len(B)] and q<len(A)-1: q+=1
                p-=1;q-=1;e,s0=A[(i+p)%len(A)],A[i-q];n=len(A);rest=[A[(i+p+t)%n] for t in range(1,n-p-q)]                              # A: … s0 (цепочка) e rest…; B: … e (цепочка) s0 …
                ie,js=B.index(e),B.index(s0)
                if not set(rest)&set(B) and (ie<js or not mb):
                    R=B[:ie+1]+rest+B[js:] if ie<js else B[js:ie+1]+rest
                    if solid(R,mb)>.78: Q=[q for t,q in enumerate(Q) if t not in l]+[(R,mb)];did['слито']+=1;go=True;break
            sn=np.sqrt(max(0,1-float(nrm(A,ma)@nrm(B,mb))**2))
            if h<hmax or h*sn<emax or len(A)==3 and len(B)==3:                                                  # почти прямо — точка лишняя
                Q=[([u for u in P if u!=v],m) if k in l else (P,m) for k,(P,m) in enumerate(Q)];Q=[(P,m) for P,m in Q if len(P)>=(2 if m else 3)];did['выпрямлено']+=1;go=True;break
            best=None
            for k in l:                                                                            # разрезать одну из двух граней от излома к её углу
                P,m=Q[k];i=P.index(v);n=nrm(P,m)
                for j in range(len(P)):
                    if j==i or (not m and (abs(i-j) in (1,len(P)-1))) or (m and abs(i-j)==1): continue
                    s0,e=min(i,j),max(i,j);one=P[s0:e+1];two=P[:s0+1]+P[e:]
                    if len(one)<3 or len(two)<(2 if m else 3) or (m and len(two)==2 and all(X[u][0]==0 for u in two)): continue
                    if nrm(one,False)@n<.6 or nrm(two,m)@n<.6 or solid(one,False)<.75 or solid(two,m)<.75: continue
                    c=off(one)+(off(two) if not m else 0)+15*max(0,.3-width(np.array([X[u] for u in one]))/60)
                    if best is None or c<best[0]: best=(c,k,one,two,m)
            if best: _,k,one,two,m=best;Q=[q for t,q in enumerate(Q) if t!=k]+[(one,False),(two,m)];did['разрезано']+=1;go=True;break
            Q=[([u for u in P if u!=v],m) if k in l else (P,m) for k,(P,m) in enumerate(Q)];Q=[(P,m) for P,m in Q if len(P)>=(2 if m else 3)];did['спрямлено грубо']+=1;go=True;break
    return Q,did
def chips(Q,X,wmin):                            # щепка уже wmin — в соседа по самой длинной стороне
    Q=[(list(P),m) for P,m in Q];go=True
    while go:
        go=False
        for k,(P,m) in enumerate(Q):
            if m or len(P)<3: continue
            Y=np.array([X[v] for v in P])
            if width(Y)>=wmin(Y.mean(0)): continue
            for i in sorted(range(len(P)),key=lambda i:-np.linalg.norm(X[P[i]]-X[P[i-1]])):
                a,b=P[i-1],P[i];rest=P[i+1:]+P[:i-1] if i else P[1:-1]                      # щепка: a→b→rest→a, у соседа это ребро b→a
                hit=[(q,j) for q,(R,z) in enumerate(Q) if q!=k for j in range(len(R)) if R[j]==a and R[j-1]==b and not (z and j==0)]
                if not hit or set(rest)&set(Q[hit[0][0]][0]): continue
                q,j=hit[0];R,z=Q[q];Q[q]=(R[:j]+rest+R[j:],z);Q.pop(k);go=True;break
            if go: break
    return Q
def write_list(kind,N,Q,X,nm,paws,fn,wfun):     # список граней в том же виде, что golova-200.txt
    nm=dict(nm);k=0;L=['# %s до %d граней: слиты самые ровные соседи Бони 4 (tools/bonya/slit.py). Точки — её вершины: x от середины, y вверх, z вперёд, вес.'%({'golova':'Голова','telo':'Тело'}[kind],N)]+paws[0]
    for P,m in Q:
        for v in P:
            if v not in nm: k+=1;nm[v]=f'p{k}';p=X[v];L.append('* %s %s %g'%(nm[v],','.join('%g'%round(float(q),1) for q in p),wfun(p)))
    for P,m in Q: L.append('? '+' '.join([nm[v] for v in P]+([nm[v]+"'" for v in P[::-1] if X[v][0]!=0] if m else [])))
    if paws[1]: L+=['# --- лапки: четыре пальца, у пальца ребро посередине и срез-коготь']+['? '+f for f in paws[1]]
    open(fn,'w',encoding='utf-8',newline='\n').write('\n'.join(L)+'\n');return nm
def eye(p): return 0<p[0]<70 and 796<p[1]<848 and 540<p[2]<602
def nose(p): return p[2]>672 and p[1]>730
def go(kind,N,fn,log=print):
    M,nm,paws=build(kind,N);a=M.count()
    if kind=='telo':
        for k in (1.45,1.2,1.07):
            if N*k<a: M.run(int(N*k));log('разглажено',smooth(M),end=' ')
    log('треугольников половины',len(M.G),'граней до слияния',a,'→',M.run(N),'последняя цена %.2f'%getattr(M,'last',0))
    if kind=='telo': log('разглажено',smooth(M))
    s=(700/N)**.5;near=(lambda p:eye(p) or nose(p)) if kind=='golova' else fold;tol,lm,ch=(1.6*s,4*s,3.4) if kind=='golova' else (3*s,8*s,9.);aim=N
    while True:
        Q=polys(M,set(nm),lambda p:.5 if near(p) else tol,0);Q,X=finish(M.V,Q,set(nm),lambda p:1.5 if near(p) else lm);Q=chips(Q,X,lambda p:(1.9 if kind=='golova' else 4) if near(p) else ch)
        if kind=='golova': break
        Q,did=bends(Q,X,set(nm),2*s,5*s);n=M.extra+sum(1 if m else 2 for _,m in Q);log('изломы:',dict(did),'граней',n)
        if n<=N: break
        aim-=max(3,int(1.3*(n-N)));M.run(aim);smooth(M,3)
    w=(lambda p:60 if eye(p) else 40 if nose(p) or p[1]>940 else 15) if kind=='golova' else (lambda p:40 if fold(p) else 10)
    write_list(kind,N,Q,X,nm,paws,fn,w);log('граней в списке',M.extra+sum(1 if m else 2 for _,m in Q),'точек',len(X))
if __name__=='__main__':
    if len(sys.argv)>3: SOFT=float(sys.argv[3])
    go(sys.argv[1],int(sys.argv[2]),f'tools/bonya/{sys.argv[1]}-{sys.argv[2]}.txt')
