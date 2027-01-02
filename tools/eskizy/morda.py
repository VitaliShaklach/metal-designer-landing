# Поля для ползунков морды: их дописывают bonya.py и bylo.py, читают morph.js и bonya.js. Точки и грани самой собаки здесь не меняются.
# guba — край верхней губы («Губы раздельно»), skladka — что движется вместе с ним, gubyDo — докуда ходит ползунок, если не до 12; nos — верх морды и её горбинка («Горбинка убрать») у голов, где таблицы morph.js не подходят;
# glaza — места точек глаза в положениях 0–4 «Глаза»; plita — заплатки глазницы для положений 5–8, с пластиной и без («Пластина в глазу»).
# P везде — точки в координатах формул morph.js: стойка «Бони» плюс 50 мм по высоте.
import heapq,math,numpy as np
from chk import inter

# ---------- край верхней губы: от угла рта к середине идём по рёбрам, острое ребро короче тупого. Угол и середина — таблица: они у разных голов в разных местах; дальше — через что ещё пройти (у 1 поиск сбивается на нижний край)
ROT={'0':((30,750,610),(0,766,658)),'prezh':((42,770,591),(0,781,692)),'1':((44,757,590),(0,759,668),(43,752,611),(36,744,636),(23,748,654),(9,755,665)),**{str(n):((44,757,590),(0,760,667)) for n in range(2,12)},**{str(n):((40,741,591),(0,761,663)) for n in range(12,15)}}      # prezh — прежняя голова: «Было», «Оригинал», «как была», «опущенная»
ROT0=((38,741,585),(0,760,664))                                     # 15–37
def guba(P,F,v):                                                    # номера точек края: справа от угла к середине, потом слева
    N=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]);N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);E={};G={}
    for f,t in enumerate(F.tolist()):
        for a,b in zip(t,t[1:]+t[:1]): E.setdefault((min(a,b),max(a,b)),[]).append(f)
    for (a,b),(f,g) in E.items():
        ang=math.degrees(math.acos(max(-1,min(1,N[f]@N[g]))));w=np.linalg.norm(P[a]-P[b])*(1.02-min(ang,90)/90)**2
        for i,j in ((a,b),(b,a)): G.setdefault(i,[]).append((w,j))
    near=lambda q:int(np.linalg.norm(P-np.array(q),axis=1).argmin());out=[]
    def put(s,a,end):                                               # кратчайший путь от a до end по своей стороне
        D={a:0};back={};H=[(0,a)]
        while H:
            d,i=heapq.heappop(H)
            if i==end: break
            if d>D[i]: continue
            for w,j in G[i]:
                if P[j,0]*s>-.5 and d+w<D.get(j,1e9): D[j]=d+w;back[j]=i;heapq.heappush(H,(D[j],j))
        c=[end]
        while c[-1]!=a: c.append(back[c[-1]])
        return c[::-1]
    ugol,mid,*via=ROT.get(v,ROT0)
    for s in (1,-1):
        q=[near((s*x,y,z)) for x,y,z in (ugol,*via,mid)];out.append([q[0]]+[i for a,b in zip(q,q[1:]) for i in put(s,a,b)[1:]])
    assert len(out[0])==len(out[1]),f'{v}: край губы справа и слева разный'
    return out[0]+out[1][:-1]
# у 0 рот — складка в миллиметр: её точки уходят вместе с краем, иначе губа проходит сквозь неё. И до какого числа «Губы раздельно» не заворачивают граней у рта ни при каких других ползунках морды (сверх 12 — у всех остальных)
SKLADKA={'0':((9,761,661),(19,752,649),(18,752,643),(24,746,624),(26,749,615))}
GUBY={'0':10,'prezh':7,**{str(n):8 for n in range(6,12)},'12':11,'13':11}
def rot(P,F,v):                                                     # поля рта: guba, у кого надо — skladka и gubyDo
    near=lambda q:int(np.linalg.norm(P-np.array(q),axis=1).argmin());S=[near((s*x,y,z)) for s in (1,-1) for x,y,z in SKLADKA.get(v,())]
    return {'guba':guba(P,F,v),**({'skladka':S} if S else {}),**({'gubyDo':GUBY[v]} if v in GUBY else {})}

# ---------- верх морды по оси и горбинка: у голов 1–36 он один, его таблицы в morph.js. Здесь — то же, снятое с самой головы: горбинка от излома под лбом до мочки, глубина — как у остальных
HUMP=((0,0),(45/76,-3.8),(68/76,-1.9),(1,0))
def nos(P):
    T=sorted((round(float(z),1),round(float(y),1)) for x,y,z in P if abs(x)<1 and z>560 and y>820);a=next(z for z,_ in T if z>600);b=T[-1][0] if T[-1][0]<700 else T[-2][0]
    return {'top':[list(q) for q in T],'hump':[[round(a+(b-a)*t,1),h] for t,h in HUMP]}

# ---------- глаза. Формы 5–8: cut — срезать углы (наружный, у носа, верх), мм; dt — куда смотрит срез сверху; r — круг, lid — срез его верха, slope — наклон среза; mid — круг ближе к середине глазницы, а не там, где влезает больший
NOVYE=[{},{'cut':(4,6,0)},{'cut':(4,6,4.5),'dt':(.25,1)},{'r':9,'lid':4}]                       # глазница 34–36
STARYE=[{},{'cut':(3,3,0)},{'cut':(3,4,3)},{'r':6.5,'lid':3.5,'mid':True}]                      # глазница 28–33 и 33.2: меньше и другой формы
SLOPE=.2;KRUG=28
PLITA=dict(up=2,tilt=.35,scale=None);YAMA=dict(up=9,tilt=0,scale=.85)                          # пластина: верх на 2 мм ниже края, книзу глубже на 0,35 мм на каждый мм, краями на 1 мм под край; яма: дно на 9 мм ниже края, контур сжат к середине
def plita(V,F,I,o,d):
    """заплатка обеих глазниц: I — точки глаз, o — форма, d — PLITA или YAMA. Ответ: cut — какие грани убрать, V — новые точки, F — новые грани (−1−k — новая точка k), dark — сколько последних граней тёмные"""
    P=[np.array(q,float) for q in V];n0=len(P);I=set(I);face={f:[t] for f,t in enumerate(F.tolist())};cut=[f for f,t in enumerate(F.tolist()) if I&set(t)];add=[];deep=[]
    for f in cut: del face[f]
    for s in (-1,1):
        nx={}
        for f in cut:
            t=F[f].tolist()
            if P[t[0]][0]*s<0: continue
            for a,b in zip(t,t[1:]+t[:1]):
                if not {a,b}&I: nx[a]=b
        L=[next(iter(nx))]
        while nx[L[-1]]!=L[0]: L.append(nx[L[-1]])
        assert len(L)==len(nx)
        Q=np.array([P[i] for i in L]);m=Q.mean(0);N=np.cross(Q-m,np.roll(Q,-1,0)-m).sum(0);N/=np.linalg.norm(N);u=np.array([0,1.,0])-N*N[1];u/=np.linalg.norm(u);w=np.cross(u,N);out=s*(1 if w[0]>0 else -1)      # плоскость края: u — вверх, w — вбок, out — знак w в сторону от носа
        flat=lambda i:np.array([(P[i]-m)@w,(P[i]-m)@u])
        def new(x,y,h): P.append(m+w*x+u*y-N*h);return len(P)-1     # h — глубина под плоскостью края
        R=np.array([flat(i) for i in L]);sg=1 if (R[:,0]*np.roll(R[:,1],-1)-R[:,1]*np.roll(R[:,0],-1)).sum()>0 else -1
        def split(a,b,t):                                           # точка на ребре края: соседнюю грань снаружи (или уже срезанный угол) делим ею же, чтобы не было щели
            P.append(P[a]+(P[b]-P[a])*t);e=len(P)-1
            for T in (*face.values(),add):
                for k,r in enumerate(T):
                    for q in range(3):
                        if r[q]==b and r[(q+1)%3]==a: z=r[(q+2)%3];T[k:k+1]=[[b,e,z],[e,a,z]];return e
            raise AssertionError('нет соседней грани')
        def ring(A,B):                                              # полоса между краем A и контуром B внутри: сторона A — к ближней к ней точке B, углы A — веером
            a,b=[np.array([flat(i) for i in C]) for C in (A,B)];n,k=len(A),len(B);e=[]
            for i in range(n): r=a[(i+1)%n]-a[i];e.append(int(np.argmax(np.round(b@(sg*r[1],-sg*r[0]),9))))
            for i in range(n):
                add.append([A[i],A[(i+1)%n],B[e[i]]]);j=e[i-1]
                while j!=e[i]: add.append([A[i],B[(j+1)%k],B[j]]);j=(j+1)%k
        if 'r' in o:
            X,Y=np.meshgrid(np.arange(-14,14.01,.25),np.arange(-14,14.01,.25),indexing='ij');E=np.roll(R,-1,0)-R;D=np.min([sg*(e[0]*(Y-q[1])-e[1]*(X-q[0]))/np.hypot(*e) for q,e in zip(R,E)],0)
            k=np.where(D>=o['r']+.3,np.hypot(X,Y),1e9).argmin() if o.get('mid') and D.max()>=o['r']+.3 else D.argmax()
            cx,cy=X.flat[k],Y.flat[k];r=min(o['r'],D.flat[k]-.3);C=[(cx+r*math.cos(t),cy+r*math.sin(t)) for t in (sg*2*math.pi*i/KRUG for i in range(KRUG))];h=lambda p:p[1]-(cy+r-o['lid'])+out*SLOPE*(p[0]-cx);K=[]
            for p,q in zip(C,C[1:]+C[:1]):
                a,b=h(p),h(q)
                if a<=0: K.append(p)
                if a*b<0: K.append(tuple(x+(y-x)*a/(a-b) for x,y in zip(p,q)))
            S=np.array([[*flat_,(q-m)@N] for i,j in zip(L,L[1:]+L[:1]) for t in np.arange(10)/10 for q in [P[i]+(P[j]-P[i])*t] for flat_ in [((q-m)@w,(q-m)@u)]])      # край не совсем плоский: вокруг круга закрываем вровень с ним
            def level(x,y): g=1/(.05+(x-S[:,0])**2+(y-S[:,1])**2)**1.5;return (g*S[:,2]).sum()/g.sum()
            O=[new(x,y,-level(x,y)) for x,y in K];ring(L,O)
        else:
            O=L
            for (x,y),mm in zip(((1,0),(-.82,-.57),o.get('dt',(0,1))),o.get('cut',())):
                if not mm: continue
                k=np.array([flat(i) for i in O])@(np.array([out*x,y])/math.hypot(x,y));k-=k.max()-mm;K=[];C=[]
                for i,v in enumerate(O):
                    j=(i+1)%len(O);(K if k[i]<=0 else C).append(v)
                    if k[i]*k[j]<0: e=split(v,O[j],k[i]/(k[i]-k[j]));K.append(e);C.append(e)
                best=None                                          # срезанный угол закрываем вровень: начинаем с той точки, где складка меньше
                for z in range(len(C)):
                    D=C[z:]+C[:z];G=np.array([np.cross(P[D[i]]-P[D[0]],P[D[i+1]]-P[D[0]]) for i in range(1,len(D)-1)]);G/=np.maximum(np.linalg.norm(G,axis=1,keepdims=True),1e-9);f=(G@G[0]).min()
                    if best is None or f>best[0]: best=f,D
                D=best[1];add+=[[D[0],D[i],D[i+1]] for i in range(1,len(D)-1)];O=K
        R=np.array([flat(i) for i in O]);top=R[:,1].max();n=len(O)
        if d['scale']: B=R.mean(0)+(R-R.mean(0))*d['scale']
        else:                                                       # каждая сторона — на 1 мм наружу
            E=np.roll(R,-1,0)-R;E/=np.linalg.norm(E,axis=1,keepdims=True);M=sg*np.c_[-E[:,1],E[:,0]];c=(M*R).sum(1)-1;B=np.array([np.linalg.solve([M[i-1],M[i]],[c[i-1],c[i]]) for i in range(n)])
        base=[new(x,y,d['up']+d['tilt']*(top-y)) for x,y in B];(deep if d['scale'] else add).extend(t for i in range(n) for j in [(i+1)%n] for t in ([O[i],O[j],base[j]],[O[i],base[j],base[i]]));(deep if d['scale'] else add).extend([base[0],base[i],base[i+1]] for i in range(1,n-1))
    gone=sorted(cut+[f for f,t in face.items() if len(t)>1]);G=[t for f in gone if f in face for t in face[f]]+add+deep
    return {'cut':gone,'V':[round(float(x),3)+0. for q in P[n0:] for x in q],'F':[int(i) if i<n0 else int(n0-1-i) for t in G for i in t],'dark':len(deep)}
def sew(V,F,p):                                                     # сетка с заплаткой — то же, что Bonya.eye в bonya.js
    n=len(V);G=np.array(p['F']).reshape(-1,3);return np.vstack([V,np.array(p['V']).reshape(-1,3)]),np.vstack([np.delete(F,p['cut'],0),np.where(G<0,n-1-G,G)])
def golova(V,F,y): return F[(V[F].mean(1)[:,2]>530)&(V[F].mean(1)[:,1]>y)]

# положения 0–4: четыре точки внутри каждой глазницы переставлены, места подобраны на 36 (lapy36.json). У 28–33 и 33.2 край глазницы другой, на прежних местах глаз его задевает:
# SDVIG — на сколько весь глаз сдвинут внутрь и к наружному углу, мм (x — от середины головы)
POSLE=('34','35','36','37');DESYAT=('28','29','30','31','32','33','33.2',*POSLE)
SDVIG={1:(-.2,.04,-.46),2:(.92,0,-.4),3:(.72,.04,-.86),4:(.15,1.14,-2.16)}
def glaza(v,V,F,mesta,own):
    """поля глаз вида v: glaz — с какого положения начинает ползунок (own), glaza — точки i, их сдвиги d в положениях 0–4 от вылепленного (у своего — null), T — грани глазного яблока, rebra — грани с рёбрами,
    повёрнутыми на другую диагональ, по четыре числа: номер грани и её точки (глаз — ровная площадка, а яма у 28–35 сложена веером от верхнего края); plita — восемь заплаток: формы 5–8, у каждой пластина и яма"""
    M=np.array(mesta,float);dy=0 if v in POSLE or v.startswith('33') else -20;I=[int(np.linalg.norm(V-q,axis=1).argmin()) for q in M[own]+[0,dy,0]];P=M+[0,dy,0];assert np.abs(V[I]-P[own]).max()<=.02,v+': точки глаз не там'
    if v not in POSLE:
        for k,d in SDVIG.items(): P[k]+=np.c_[np.sign(M[k][:,0]),np.ones((8,2))]*d
    R=[];T=[];index={frozenset(t):f for f,t in enumerate(F.tolist())}
    for q in (I[:4],I[4:]):
        a,b,c,d=q;yab=[frozenset((d,b,c)),frozenset((d,a,b))]
        if yab[0] not in index:
            c0=next(i for i in F[np.isin(F,q).any(1)].ravel().tolist() if i not in q and {frozenset((i,a,b)),frozenset((i,b,c)),frozenset((i,d,a))}<=set(index))
            s=[F[index[frozenset((c0,b,c))]].tolist()];turn=(s[0].index(c)-s[0].index(b))%3==1      # обход граней: b → c → край или наоборот
            new=[(c0,d,c),(d,b,c),(d,a,b)];old=[(c0,b,c),(c0,a,b),(c0,d,a)]
            for o,n in zip(old,new): f=index[frozenset(o)];R+=[f,*(n if turn else n[::-1])];T+=[f]*(n[0]==d)
        else: T+=[index[y] for y in yab]
    forms=NOVYE if v in POSLE else STARYE
    return {'glaz':own,'glaza':{'i':I,'d':[None if k==own else [round(float(x),2)+0. for x in (p-P[own]).ravel()] for k,p in enumerate(P)],'T':sorted(T),**({'rebra':R} if R else {}),'plita':[plita(V,F,I,o,d) for o in forms for d in (PLITA,YAMA)]}}
def look(V,F,g,k,plate=1):                                          # собака с глазом k — то же, что ползунок на странице
    if k>4: return sew(V,F,g['glaza']['plita'][2*(k-5)+1-plate])
    W,H=V.copy(),F.copy();d=g['glaza']['d'][k];R=np.array(g['glaza'].get('rebra',[]),int).reshape(-1,4)
    if d: W[g['glaza']['i']]+=np.array(d).reshape(-1,3)
    if k: H[R[:,0]]=R[:,1:]
    return W,H
