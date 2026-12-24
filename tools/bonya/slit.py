# Слить самых ровных соседей Бони 4 до N граней: python tools/bonya/slit.py golova 700 → tools/bonya/golova-700.txt (дальше sobrat.py выравнивает и проверяет)
# Все рёбра — изломы самой Бони: новых линий нет. Левая половина — зеркало правой. Глаза, нос, губы и бровь дороже остального: сливаются последними.
import sys,heapq;sys.path[:0]=['tools/bonya']
from plity import *;import styk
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
def base(kind,trim=9.):                         # правая половина части с ровным стыком: у среза грани Бони сняты, вместо них полоса до точек стыка
    V,F=half(*form(kind));h=(V-styk.AT)@styk.NRM*(1 if kind=='golova' else -1);R=styk.ring()
    G=[f for f in F if min(h[f])>trim];keep=[]   # убрать кусочки, что отвалились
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
class Merge:                                    # области — наборы треугольников правой половины; mid — область слита со своим зеркалом через середину
    def __init__(s,V,G,wt,dmax,dl=7.):              # wt — цена треугольника, dmax — насколько ему можно отойти от общей плоскости
        s.V,s.G,s.wt,s.dl,s.dmax=V,G,wt,dl,dmax;T=V[np.array(G)];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0])/2;s.a=np.linalg.norm(n,axis=1);s.n=n/(s.a[:,None]+1e-12);s.c=T.mean(1);s.T=T
        s.R={i:[i] for i in range(len(G))};s.mid=set();s.own=list(range(len(G)));s.ver=Counter();E={}
        for i,f in enumerate(G):
            for k in range(3): E.setdefault(frozenset((f[k-1],f[k])),[]).append(i)
        s.E=E;s.nb={i:set() for i in s.R};s.touch=set()
        for e,l in E.items():
            if len(l)==2: s.nb[l[0]].add(l[1]);s.nb[l[1]].add(l[0])
            elif all(V[i][0]==0 for i in e): s.touch.add(l[0])
        s.c0={i:0. for i in s.R}
    def count(s): return sum(1 if i in s.mid else 2 for i in s.R)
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
        N/=L;d=np.abs((s.T[t]-C)@N);
        if (d.max(1)>s.dmax[t]).any() or (s.n[t]@N).min()<.45: return None
        r=s.rim(t)
        if r is None: return None
        if mid:
            z=[s.V[i][0]==0 for i in r];k=sum(z[j]!=z[j-1] for j in range(len(z)))
            if k>2: return None
        e=(a*s.wt[t]*(((s.n[t]-N)**2).sum(1)+((d**2).mean(1))/s.dl**2)).sum();P=s.V[r]
        if mid: P=np.r_[P,P*[-1,1,1]]
        x=np.cross(N,[0,1,.1] if abs(N[1])<.9 else [1,0,0]);x/=np.linalg.norm(x);y=np.cross(N,x);Q=np.c_[P@x,P@y];A=abs(area(s.V[r])@N)*(2 if mid else 1);h,p=hull(Q);return e,r,A/(h+1e-9),4*np.pi*h/(p*p+1e-9)
    def op(s,i,j):                              # цена слияния i и j (j==i — через середину), на одну убранную грань
        mid=i in s.mid or j in s.mid or i==j;t=s.R[i]+(s.R[j] if i!=j else []);c=s.cost(t,mid)
        if c is None: return None
        e,r,cv,iso=c;d=e-s.c0[i]-(s.c0[j] if i!=j else 0);d=max(d,0)+.02
        if cv<.93: d*=1+6*(.93-cv)
        if cv<.7: return None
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
        s.ver[i]+=1;s.ver[j]+=1
        if H is not None:
            for k in s.nb[i]: s.push(H,i,k)
            if i in s.touch and i not in s.mid: s.push(H,i,i)
    def run(s,N):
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
        return s.count()
def importance(kind,V,G):                       # во сколько раз дороже сливать: глаза, нос, губы, бровь; дешевле — то, чего не видно
    T=V[np.array(G)];c=T.mean(1);w=np.ones(len(G));x,y,z=c.T
    if kind=='golova':
        box=lambda *b:(x>b[0])&(x<b[1])&(y>b[2])&(y<b[3])&(z>b[4])&(z<b[5])
        w[z>575]=1.6;w[z>672]=8;w[box(0,68,796,846,540,600)]=20;w[y>960]=2.5;w[box(0,60,700,745,555,700)]*=1.4
    return w*np.clip(seen(V,G)*2.2,.12,1)
def freedom(kind,V,G):                          # глазу и носу почти нельзя гнуться
    c=V[np.array(G)].mean(1);return np.array([1.2 if kind=='golova' and eye(p) else 2 if kind=='golova' and nose(p) else 4. for p in c])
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
        out.append((P,m))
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
def build(kind,N,**k):
    V,G,rg,ch=base(kind);G=G+strip(V,ch[0],rg);V=np.array(V)
    T=V[np.array(G)];a=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1)/2;G=[f for f,q in zip(G,a) if q>.02]
    M=Merge(V,G,importance(kind,V,G),freedom(kind,V,G),**k)
    for e in ((rg[0],rg[1]),(rg[6],rg[7])):     # у стыка на горле и холке грань одна на обе половины
        i=M.E[frozenset(e)][0]
        if i in M.touch: M.join(i,i)
        else: print('у стыка грань не доходит до середины',e)
    return M,rg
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
def write_list(kind,N,Q,X,rg,V,fn,wfun):        # список граней в том же виде, что golova-200.txt
    nm={rg[k]:f'R{k}' for k in range(1,7)};k=0;L=['# %s до %d граней: слиты самые ровные соседи Бони 4 (tools/bonya/slit.py). Точки — её вершины: x от середины, y вверх, z вперёд, вес.'%({'golova':'Голова','telo':'Тело'}[kind],N)]
    for P,m in Q:
        for v in P:
            if v not in nm: k+=1;nm[v]=f'p{k}';p=X[v];L.append('* %s %s %g'%(nm[v],','.join('%g'%round(float(q),1) for q in p),wfun(p)))
    for P,m in Q: L.append('? '+' '.join([nm[v] for v in P]+([nm[v]+"'" for v in P[::-1] if X[v][0]!=0] if m else [])))
    open(fn,'w',encoding='utf-8',newline='\n').write('\n'.join(L)+'\n');return nm
def eye(p): return 0<p[0]<70 and 796<p[1]<848 and 540<p[2]<602
def nose(p): return p[2]>672 and p[1]>730
if __name__=='__main__':
    kind,N=sys.argv[1],int(sys.argv[2]);M,rg=build(kind,N);print('треугольников половины',len(M.G),'граней до слияния',M.count(),end=' ');print('→',M.run(N),'последняя цена %.2f'%getattr(M,'last',0))
    s=(700/N)**.5;Q=polys(M,set(rg[1:7]),lambda p:.5 if eye(p) or nose(p) else 1.6*s,0);Q,X=finish(M.V,Q,set(rg[1:7]),lambda p:1.5 if eye(p) or nose(p) else 4*s);Q=chips(Q,X,lambda p:1.9 if eye(p) or nose(p) else 3.4)
    write_list(kind,N,Q,X,rg,M.V,f'tools/bonya/{kind}-{N}.txt',lambda p:60 if eye(p) else 40 if nose(p) or p[1]>940 else 15);print('граней в списке',sum(1 if m else 2 for _,m in Q),'точек',len(X))
