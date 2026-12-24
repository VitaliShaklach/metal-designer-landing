# Боня из малого числа граней (#288–#290): точки и грани правой половины — списком имён (golova-<N>.txt, telo-<N>.txt), левая половина — зеркало.
# Здесь общее: чтение списка, сборка, выравнивание граней, проверка, запись models/bonya/<часть>-<N>.json. Запуск — tools/bonya/README.md
import json,re,sys,numpy as np
from collections import Counter
MODELS='workshop-m3k8w/models/bonya/'
# ---------- список: «* имя точка [вес]» — точка; «номер[,номер зеркальной] имя имя …» — грань; # — пояснение. Имя с ' — зеркальная точка
def read(fn):
    P,W,G={},{},[]
    for s in open(fn,encoding='utf-8'):
        s=s.split('#')[0].strip()
        if not s: continue
        t=s.split()
        if t[0]=='*': P[t[1]]=t[2];W[t[1]]=float(t[3]) if len(t)>3 else None
        else: G.append((tuple(int(x) for x in t[0].split(',')) if re.fullmatch(r'\d+(,\d+)?',t[0]) else None,t[1:] if re.fullmatch(r'\d+(,\d+)?|\?',t[0]) else t))
    return P,W,G
def write(fn,G):      # раздать номера граням без номера: новая грань — новый номер, старые не трогаем
    top=max([max(n) for n,_ in G if n]+[0]);out=[];it=iter(G)
    for s in open(fn,encoding='utf-8'):
        b=s.split('#')[0].strip()
        if not b or b.startswith('*'): out.append(s);continue
        n,p=next(it)
        if n is None:
            side=not center(p);n=(top+1,top+2) if side else (top+1,);top=max(n)
            s=','.join(map(str,n))+' '+s.lstrip('? ')
        out.append(s)
    open(fn,'w',encoding='utf-8',newline='\n').writelines(out)
def center(p): return {q.rstrip("'") for q in p if q.endswith("'")}!=set()   # грань через середину
class Part:                                     # часть собаки: точки обеих половин, грани, номера
    def __init__(s,fn,at,ring):                 # at(строка точки) → место; ring — точки стыка {имя: место}
        s.fn=fn;s.P,s.W,s.G=read(fn);s.ix={};V=[];s.hold={}
        for k in list(ring)+[k for k in s.P if k not in ring]:
            p=np.array(ring[k] if k in ring else at(s.P[k]),float);p[0]=max(p[0],0) if abs(p[0])>.6 else 0
            s.ix[k]=len(V);V.append(p)
            if p[0]>0: s.ix[k+"'"]=len(V);V.append(p*[-1,1,1])
            else: s.ix[k+"'"]=s.ix[k]
        s.V0=np.array(V);s.V=s.V0.copy();s.ring=[k for k in ring];n=len(V);s.mir=np.arange(n)
        for k in s.ix:
            if not k.endswith("'"): s.mir[s.ix[k]],s.mir[s.ix[k+"'"]]=s.ix[k+"'"],s.ix[k]
        s.nm={v:k for k,v in s.ix.items() if not k.endswith("'") or s.ix[k]!=s.ix[k[:-1]]};s.Pl=[];s.N=[];s.half=[]
        for n,p in s.G:
            i=[s.ix[q] for q in p];s.Pl.append(i);s.N.append(n[0] if n else 0);s.half.append(len(s.Pl)-1)
            if not center(p): s.Pl.append([s.mir[j] for j in i][::-1]);s.N.append(n[1] if n and len(n)>1 else 0)
        s.w=np.array([1e4 if s.nm[i].rstrip("'") in ring else (s.W.get(s.nm[i].rstrip("'")) or .4) for i in range(len(V))])
def normal(X): c=X-X.mean(0);return np.linalg.svd(c)[2][2]
def area(X): return np.cross(X,np.roll(X,-1,0)).sum(0)/2            # вектор площади многоугольника
def ears(X):                                    # треугольники плоского (может быть вогнутого) многоугольника
    n=area(X);n/=np.linalg.norm(n)+1e-12;I=list(range(len(X)));T=[]
    cr=lambda a,b,c: np.cross(X[b]-X[a],X[c]-X[a])@n
    while len(I)>3:
        best=None
        for k in range(len(I)):
            a,b,c=I[k-1],I[k],I[(k+1)%len(I)];s=cr(a,b,c)
            if s<=1e-9: continue
            if any(cr(a,b,q)>=-1e-9 and cr(b,c,q)>=-1e-9 and cr(c,a,q)>=-1e-9 for q in I if q not in (a,b,c)): continue
            L=max(np.linalg.norm(X[a]-X[b]),np.linalg.norm(X[b]-X[c]),np.linalg.norm(X[c]-X[a]));sc=s/L/L
            if best is None or sc>best[0]: best=(sc,k,(a,b,c))
        if best is None: return [(I[0],I[j],I[j+1]) for j in range(1,len(I)-1)]+T
        T.append(best[2]);I.pop(best[1])
    return T+[tuple(I)]
def tris(V,Pl):
    F=[];o=[]
    for k,p in enumerate(Pl):
        for t in ears(V[p]): F.append([p[j] for j in t]);o.append(k)
    return np.array(F),np.array(o)
def orient(V,Pl,ring=()):                       # один обход у всех граней, наружу; ring — разрешённый край (стык)
    Pl=[list(p) for p in Pl];E={}
    for i,p in enumerate(Pl):
        for k in range(len(p)): E.setdefault(frozenset((p[k-1],p[k])),[]).append(i)
    bad=[(tuple(e),len(l)) for e,l in E.items() if len(l)!=2 and not (len(l)==1 and e<=set(ring))];seen={0};st=[0]
    while st:
        i=st.pop();p=Pl[i];D={(p[k-1],p[k]) for k in range(len(p))}
        for k in range(len(p)):
            for j in E[frozenset((p[k-1],p[k]))]:
                if j in seen: continue
                q=Pl[j]
                if D&{(q[m-1],q[m]) for m in range(len(q))}: Pl[j]=q[::-1]
                seen.add(j);st.append(j)
    c=V.mean(0);s=sum(area(V[p])@(V[p].mean(0)-c) for p in Pl)
    if s<0: Pl=[p[::-1] for p in Pl]
    return Pl,bad,len(seen)
# ---------- ближайшая точка поверхности: треугольники T (n,3,3), точки X → точка, номер треугольника, барицентры, расстояние
def closest(T,X,chunk=1500):                     # точный перебор, но только тех треугольников, что могут оказаться ближайшими (по шару вокруг треугольника)
    from scipy.spatial.distance import cdist
    out=[];c=T.mean(1);r=np.linalg.norm(T-c[:,None],axis=2).max(1);d=lambda a,b:np.einsum('ij,ij->i',a,b)
    for s in range(0,len(X),chunk):
        x0=X[s:s+chunk];L=cdist(x0,c);ub=np.minimum(L.min(1),cdist(x0,T.reshape(-1,3)).min(1));i,j=np.nonzero(L-r<=ub[:,None]+1e-9);x=x0[i];A,B,C=T[j,0],T[j,1],T[j,2];ab,ac,bc=B-A,C-A,C-B;ab2,ac2,bc2,abc=d(ab,ab),d(ac,ac),d(bc,bc),d(ab,ac)
        ap=x-A;d1,d2=d(ab,ap),d(ac,ap);den=np.maximum(ab2*ac2-abc**2,1e-12);v=(ac2*d1-abc*d2)/den;w=(ab2*d2-abc*d1)/den;inn=(v>=0)&(w>=0)&(v+w<=1)
        t1=np.clip(d1/np.maximum(ab2,1e-12),0,1);t2=np.clip(d2/np.maximum(ac2,1e-12),0,1);t3=np.clip(d(bc,x-B)/np.maximum(bc2,1e-12),0,1);z=0*t1
        S=np.stack([np.stack([1-v-w,v,w],-1),np.stack([1-t1,t1,z],-1),np.stack([1-t2,z,t2],-1),np.stack([z,1-t3,t3],-1)])       # (4,пара,3)
        q=S[...,0,None]*A+S[...,1,None]*B+S[...,2,None]*C;D=((q-x)**2).sum(-1);D[0][~inn]=1e18;k=D.argmin(0);p=np.arange(len(i));D=D[k,p];st=np.r_[0,np.nonzero(np.diff(i))[0]+1];m=np.minimum.reduceat(D,st);h=np.nonzero(D==m[i])[0];h=h[np.r_[True,np.diff(i[h])>0]]
        out.append((q[k[h],h],j[h],S[k[h],h],np.sqrt(D[h])))
    return [np.concatenate(o) for o in zip(*out)]
def near(T,X,C):                                # то же, но только среди треугольников C[i] — быстро внутри подгонки
    A,B,D_=T[C,0],T[C,1],T[C,2];x=X[:,None];ab,ac,bc=B-A,D_-A,D_-B;d=lambda a,b:np.einsum('...i,...i',a,b);ab2,ac2,bc2,abc=d(ab,ab),d(ac,ac),d(bc,bc),d(ab,ac)
    ap=x-A;d1,d2=d(ab,ap),d(ac,ap);den=np.maximum(ab2*ac2-abc**2,1e-12);v=(ac2*d1-abc*d2)/den;w=(ab2*d2-abc*d1)/den;inn=(v>=0)&(w>=0)&(v+w<=1);t1=np.clip(d1/np.maximum(ab2,1e-12),0,1);t2=np.clip(d2/np.maximum(ac2,1e-12),0,1);t3=np.clip(d(bc,x-B)/np.maximum(bc2,1e-12),0,1);z=0*t1
    S=np.stack([np.stack([1-v-w,v,w],-1),np.stack([1-t1,t1,z],-1),np.stack([1-t2,z,t2],-1),np.stack([z,1-t3,t3],-1)]);q=S[...,0,None]*A+S[...,1,None]*B+S[...,2,None]*D_;D=((q-x)**2).sum(-1);D[0][~inn]=1e18
    n,k=D.shape[1:];D=D.transpose(1,0,2).reshape(n,-1);j=D.argmin(1);i=np.arange(n);a,b=j//k,j%k;return q[a,i,b],C[i,b],S[a,i,b],np.sqrt(D[i,j])
def cand(T,X,K=14):                             # ближайшие K треугольников к точке — по самим треугольникам
    from scipy.spatial.distance import cdist
    out=[];K=min(K,len(T));Q=np.concatenate([T,T.mean(1,keepdims=True),(T+np.roll(T,1,1))/2],1)         # углы, середины сторон, середина
    for s in range(0,len(X),2000): D=cdist(X[s:s+2000],Q.reshape(-1,3)).reshape(-1,len(T),Q.shape[1]).min(-1);out.append(np.argpartition(D,K-1,1)[:,:K])
    return np.concatenate(out)
def sample(V,F,m,seed=1):
    r=np.random.default_rng(seed);T=V[F];n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);a=np.linalg.norm(n,axis=1);j=r.choice(len(T),m,p=a/a.sum());u=r.random((m,2));f=u.sum(1)>1;u[f]=1-u[f]
    return T[j,0]+(T[j,1]-T[j,0])*u[:,:1]+(T[j,2]-T[j,0])*u[:,1:],n[j]/(a[j,None]+1e-12)
# ---------- выравнивание: форма тянет грани к себе, грани становятся плоскими, крепкие точки стоят, половины зеркальны
def edges_ring(S,guides):                       # грани, что стоят на ребре стыка: (номер грани, середина, нормаль среза, наклон)
    out=[]
    for i,p in enumerate(S.Pl):
        for k in range(len(p)):
            g=guides.get(frozenset((S.nm[p[k-1]],S.nm[p[k]])))
            if g: out.append((i,{p[k-1],p[k]},*g))
    return out
def tilt(V,p,c,m,NRM): n=area(V[p]);n/=np.linalg.norm(n);return np.degrees(np.arctan2(n@NRM,n@m))
def fit(S,form,m=5000,it=34,wf=1.6,reach=40,guides=None,NRM=None,lim=7.2,wp0=1.,grow=1.3,mu=3.,gr=1.2):   # mu — не дальше от прошлого шага
    FV,FF=form;k=FV[FF].mean(1)[:,0]>=-1;X,XN=sample(FV,FF[k],m);V=S.V.copy();n=len(V);Pl=S.Pl;F,own=tris(V,Pl);half=set(S.half)
    ED=sorted({tuple(sorted((p[k-1],p[k]))) for p in Pl for k in range(len(p))});RE=edges_ring(S,guides) if guides else []
    for s in range(it):
        if s%6==0: q,t,ba,_=closest(V[F],X);CA=np.c_[cand(V[F],X),t]
        else: q,t,ba,_=near(V[F],X,CA)
        N=np.array([area(V[p]) for p in Pl]);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;nn=N[own[t]]
        ok=(np.abs(((X-q)*nn).sum(1))<reach)&((XN*nn).sum(1)>.3);A=np.zeros((3*n,3*n));b=np.zeros(3*n)
        def add(ids,co,y,w):                    # строка: Σ co_i·x_i = y с весом w
            j=(3*np.asarray(ids)[:,None]+np.arange(3)).ravel();c=np.asarray(co).ravel();A[np.ix_(j,j)]+=w*w*np.outer(c,c);b[j]+=w*w*c*y
        g=wf*np.sqrt(n*3/max(1,ok.sum()));I=np.nonzero(ok)[0];TT=F[t[I]];J=(3*TT[:,:,None]+np.arange(3)).reshape(len(I),9);C=(ba[I][:,:,None]*nn[I][:,None]).reshape(len(I),9);Y=(X[I]*nn[I]).sum(1)
        np.add.at(A,(J[:,:,None].repeat(9,2),J[:,None].repeat(9,1)),g*g*C[:,:,None]*C[:,None]);np.add.at(b,J,g*g*C*Y[:,None])
        d=np.repeat(S.w**2,3);A[np.arange(3*n),np.arange(3*n)]+=d+mu*mu;b+=d*S.V0.ravel()+mu*mu*V.ravel()
        wp=wp0*grow**s
        for i,k in ED:
            L=np.linalg.norm(S.V0[i]-S.V0[k]);we=min(4,60/L)
            for c in range(3): e=np.zeros(3);e[c]=1;add([i,k],[e,-e],S.V0[i,c]-S.V0[k,c],we*.5)
        for p in Pl:
            if len(p)<4: continue
            nv=normal(V[p]);M=np.eye(len(p))-1/len(p)
            for r in M: add(p,r[:,None]*nv,0,wp)
        for i,e,c,mm,t in RE:                   # у стыка — не дальше lim от направляющей
            a=tilt(V,Pl[i],c,mm,NRM);a2=np.radians(a+np.clip(np.clip(a,t-lim,t+lim)-a,-4,4))   # не больше 4° за шаг: иначе грань уводит соседей
            if abs(a-np.degrees(a2))<1e-6: continue
            nv=np.cos(a2)*mm+np.sin(a2)*NRM
            for j in Pl[i]:
                if j not in e: add([j],[nv],nv@c,1.2*gr**s)
        V=np.linalg.solve(A,b).reshape(-1,3);V=(V+V[S.mir]*[-1,1,1])/2
    V[S.w>1e3]=S.V0[S.w>1e3]                    # точки стыка — ровно на место: голова и тело встают без щели
    for _ in range(4000):                       # дотянуть до ровного (обычно хватает сотни): малый шаг к плоскости, крепкие почти не двигаются
        D=np.zeros_like(V);c=np.zeros(n)+1e-9;mx=0
        for p in Pl:
            if len(p)<4: continue
            nv=normal(V[p]);h=(V[p]-V[p].mean(0))@nv;w=1/S.w[p];mx=max(mx,np.abs(h).max());co=(w*h).sum()/w.sum();D[p]-=(h[:,None]*nv);c[p]+=1
        if mx<.004: break
        st=D/np.maximum(c,1)[:,None]*1.0;st[S.w>1e3]=0;V=V+st;V=(V+V[S.mir]*[-1,1,1])/2
    S.V=V;return V
def bent(V,Pl): return np.array([np.abs((V[p]-V[p].mean(0))@normal(V[p])).max() if len(p)>3 else 0 for p in Pl])
def width(X):                                   # самое узкое место грани (по высотам к сторонам)
    n=area(X);n/=np.linalg.norm(n)+1e-12;w=1e9
    for k in range(len(X)):
        e=X[k]-X[k-1];L=np.linalg.norm(e)
        if L<1e-6: continue
        w=min(w,np.abs((X-X[k])@np.cross(n,e/L)).max())
    return w
def inter(V,F):                                 # пары граней, которые протыкают друг друга
    T=V[F];n=len(F);lo,hi=T.min(1),T.max(1);R=[]
    for i in range(n):
        c=np.nonzero((lo[i+1:]<=hi[i]).all(1)&(hi[i+1:]>=lo[i]).all(1))[0]+i+1
        for j in c:
            if set(F[i])&set(F[j]): 
                if len(set(F[i])&set(F[j]))==2: continue
            for a,b in ((i,j),(j,i)):
                A=T[b];nn=np.cross(A[1]-A[0],A[2]-A[0]);L=np.linalg.norm(nn)
                if L<1e-9: continue
                nn/=L;hit=False
                for k in range(3):
                    p,q=T[a][k],T[a][k-2]
                    if F[a][k] in F[b] or F[a][k-2] in F[b]: continue
                    x,y=(p-A[0])@nn,(q-A[0])@nn
                    if x*y>=0 or min(abs(x),abs(y))<.02: continue
                    r=p+(q-p)*x/(x-y);s=[np.cross(A[(m+1)%3]-A[m],r-A[m])@nn for m in range(3)]
                    if min(s)>-1e-6: hit=True;break
                if hit: R.append((i,j));break
    return R
def faces(V,Pl,deg=1.):                         # сколько плоских граней: соседи положе 1° — одна
    N=np.array([area(V[p]) for p in Pl]);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;E={};r=list(range(len(Pl)))
    def f(i):
        while r[i]!=i: i=r[i]
        return i
    for i,p in enumerate(Pl):
        for k in range(len(p)): E.setdefault(frozenset((p[k-1],p[k])),[]).append(i)
    for l in E.values():
        if len(l)==2 and N[l[0]]@N[l[1]]>np.cos(np.radians(deg)): r[f(l[0])]=f(l[1])
    return len({f(i) for i in range(len(Pl))}),E,N
def otkhod(V,F,form,m=12000): X,_=sample(*form,m,7);return closest(V[F],X)[3],X
TOE=re.compile(r"(b?[tguh]\d|[cs][tu]\d[ab]?)'?$")                # точки пальцев: их грани узкие нарочно
def report(S,form,cap,small,anchors=(),guides=None,NRM=None,lim=7.5):
    V,Pl=S.V,S.Pl;F,own=tris(V,Pl);n,E,N=faces(V,Pl);b=bent(V,Pl);d,X=otkhod(V,F,form);mv=np.linalg.norm(V-S.V0,axis=1);R=inter(V,F);nm=lambda i:S.nm[i];W=[width(V[p]) for p in Pl];val=Counter(i for p in Pl for i in p)
    print('граней %d (плит в списке %d, потолок %d) | гнутых >0,3 мм: %d, хуже всех %.3f | пересечений %d %s'%(n,len(Pl),cap,(b>.3).sum(),b.max(),len(R),[('-'.join(map(nm,Pl[own[a]])),'-'.join(map(nm,Pl[own[c]]))) for a,c in R][:4]))
    print('отход: медиана %.1f, 95 %% %.1f, хуже всех %.1f у %s'%(np.median(d),np.quantile(d,.95),d.max(),X[d.argmax()].round().astype(int).tolist()))
    a=[(k,mv[S.ix[k]].round(1)) for k in anchors if mv[S.ix[k]]>1];print('опорные дальше 1 мм:',a or 'нет','| ушли дальше всех:',[(nm(i),mv[i].round(1)) for i in np.argsort(-mv) if not nm(i).endswith("'")][:8])
    th=[('-'.join(map(nm,Pl[i])),round(W[i],1)) for i in np.argsort(W) if W[i]<small and i in set(S.half) and not any(TOE.match(nm(j)) for j in Pl[i])];print('уже %g мм:'%small,th[:10] or 'нет','| в точке больше семи линий:',[(nm(i),c) for i,c in val.items() if c>7] or 'нет')
    if guides: T=[('-'.join(sorted(S.nm[j] for j in e)),round(float(tilt(V,Pl[i],c,mm,NRM)-t),1)) for i,e,c,mm,t in edges_ring(S,guides) if i in set(S.half)];print('у стыка от направляющей (можно %g°):'%lim,T,'| ДАЛЬШЕ:' if any(abs(x)>lim+.05 for _,x in T) else '| хорошо',[k for k,x in T if abs(x)>lim+.05] or '')
    return dict(n=n,bent=float(b.max()),inter=len(R),med=float(np.median(d)),q95=float(np.quantile(d,.95)),mx=float(d.max()))
def save(S,name,fn,extra=None):
    V,Pl=S.V,S.Pl;F,_=tris(V,Pl);d=np.ptp(V,0);J={'type':'md-art','v':1,'name':name,'dims':{'W':round(d[0]),'H':round(d[1]),'D':round(d[2])},'V':np.round(V,3).tolist(),'P':[list(map(int,p)) for p in Pl],'F':F.tolist(),'N':list(map(int,S.N)),'ring':[S.ix[k] for k in S.ring]+[S.ix[k+"'"] for k in S.ring][::-1]}
    J.update(extra or {});json.dump(J,open(fn,'w',encoding='utf-8',newline='\n'),ensure_ascii=False,separators=(',',':'))
# ---------- картинка: свет как у гипса в мастерской, линии — границы граней
def draw(V,Pl,az,el,c,w,S=700,H=None,lines=True,F=None,own=None,ids=None,ss=2,lw=1,back=(222,226,220)):
    import cv2
    H=H or S;S0,H0=S,H;S*=ss;H*=ss
    if F is None: F,own=tris(V,Pl)
    a,e=np.radians(az),np.radians(el);f=np.array([np.sin(a)*np.cos(e),np.sin(e),np.cos(a)*np.cos(e)]);r=np.array([np.cos(a),0,-np.sin(a)]);u=np.cross(f,r);s=S/w;Q=V-np.array(c,float);X=np.c_[S/2+Q@r*s,H/2-Q@u*s];D=Q@f;img=np.full((H,S,3),back,np.uint8);zb=np.full((H,S),-1e9)
    N=np.array([area(V[p]) for p in Pl]);N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12;L=f*.55+np.array([0,.8,0])+r*-.45;L/=np.linalg.norm(L);L2=f*.6+r*.8;L2/=np.linalg.norm(L2);sh=.2+.68*np.clip(N@L,0,1)+.2*np.clip(N@L2,0,1)
    for k in range(len(F)):
        t=F[k];o=own[k];p=X[t]
        if N[o]@f<=1e-4: continue
        x0,y0=np.maximum(np.floor(p.min(0)).astype(int),0);x1,y1=np.minimum(np.ceil(p.max(0)).astype(int)+1,(S,H))
        if x0>=x1 or y0>=y1: continue
        gx,gy=np.meshgrid(np.arange(x0,x1)+.5,np.arange(y0,y1)+.5);A=np.array([[p[1,0]-p[0,0],p[2,0]-p[0,0]],[p[1,1]-p[0,1],p[2,1]-p[0,1]]]);d=np.linalg.det(A)
        if abs(d)<1e-6: continue
        b1,b2=np.linalg.inv(A)@np.stack([gx.ravel()-p[0,0],gy.ravel()-p[0,1]]);ok=(b1>=-.005)&(b2>=-.005)&(b1+b2<=1.005);z=D[t[0]]+b1*(D[t[1]]-D[t[0]])+b2*(D[t[2]]-D[t[0]]);Z=zb[y0:y1,x0:x1];ok=ok.reshape(Z.shape)&(z.reshape(Z.shape)>Z);Z[ok]=z.reshape(Z.shape)[ok];img[y0:y1,x0:x1][ok]=np.clip(np.array([176,196,210])*sh[o],0,255)
    if lines:
        E={}
        for i,p in enumerate(Pl):
            for k in range(len(p)): E.setdefault((min(p[k-1],p[k]),max(p[k-1],p[k])),[]).append(i)
        m=np.zeros((H,S),np.uint8)
        for (i,j),l in E.items():
            if max(N[q]@f for q in l)<=1e-4 or (len(l)==2 and N[l[0]]@N[l[1]]>np.cos(np.radians(1))): continue
            n=max(2,int(np.linalg.norm(X[i]-X[j])*1.2));t=np.linspace(0,1,n)[:,None];q=X[i]*(1-t)+X[j]*t;z=D[i]*(1-t[:,0])+D[j]*t[:,0];xi,yi=q.astype(int).T;ok=(xi>=2)&(xi<S-2)&(yi>=2)&(yi<H-2);xi,yi,z=xi[ok],yi[ok],z[ok]
            if not len(xi): continue
            zz=np.min([zb[yi+dy,xi+dx] for dy in (-2,0,2) for dx in (-2,0,2)],0);v=z>zz-1.2
            for a_,b_ in zip(xi[v],yi[v]): cv2.circle(m,(int(a_),int(b_)),lw,255,-1)
        img[m>0]=(img[m>0]*.35+np.array([30,40,60])*.5).astype(np.uint8)
    img=cv2.resize(img,(S0,H0),interpolation=cv2.INTER_AREA)
    if ids:
        for o,p in enumerate(Pl):
            if N[o]@f<=.1: continue
            x=X[p].mean(0)/ss;d=D[p].mean();xi,yi=int(x[0]*ss),int(x[1]*ss)
            if 0<=xi<S and 0<=yi<H and d>zb[yi,xi]-6: cv2.putText(img,ids(o),(int(x[0])-8,int(x[1])+4),0,.34,(0,0,190),1,cv2.LINE_AA)
    return img
