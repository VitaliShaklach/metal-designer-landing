# «Боня» для «Эскизов»: 41 сетка models/bonya-<вид>.json, хвосты-заплатки hvosty.json и ноги nogi.json. Что в файлах — README.md.
# python tools/eskizy/bonya.py — собрать и проверить (~1 мин), … bonya.py check — только проверить; код выхода 1 — что-то не так.
# Вид: 0…37 и 33.2 — варианты; prev и lips — прежние морды «как была» и «опущенная» на теле 27. Сетки вариантов лежат в ESKIZY_BONYA: seichas.json — вариант 0,
# дальше v1.json … v27.json; 28–37 — без файлов, их считает src(). Новый вариант — v38.json в ту же папку и строка в TELO.
import json,os,subprocess,sys,numpy as np
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
from scipy.spatial import cKDTree
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
import morda,nogi
from chk import inter
SRC=os.environ.get('ESKIZY_BONYA','C:/Work/StartUp/landing-232/.superpowers/golova-21-12/page/m/')
OUT=os.path.join(HERE,'../../eskizy-t8w2k/')
TELO={**{str(n):'25' for n in range(26)},'26':'26','27':'27','28':'25','29':'25','30':'25','31':'25','32':'25','33':'33','33.2':'33.2','34':'33','35':'33','36':'33','37':'37'}      # вариант → чьё у него тело: от тела зависят заплатки хвостов
LOKOT={'31':19,'32':5,'33':5,'33.2':5,'34':5,'35':5,'36':5,'37':5}                                     # на сколько мм локоть уходит назад против варианта 30: с этого числа начинает ползунок «Локоть», у остальных — с нуля
GLAZ={v:int(v in ('36','37')) for v in morda.DESYAT}                         # у кого есть ползунок «Глаз» и с какого положения начинает: 0 — яма, 1 — как у коня, 2 — с веком, 3 — выпуклый, 4 — тёмный, 5–8 — пластина (morda.py)
PUSK={'37':{'krup':{'asis':22,'show':22,'show2':22},'dlina':30}}      # с каких чисел начинают ползунки, если не с вылепленного: «Круп» — по стойкам (какой нет — 0), «Длина ног» — одно на все, мм. В файле — поле start; рядом tupDo — докуда идёт «Корень выше» сабли: без язычка с 75 мм под хвостом заворачиваются грани
STAN=('33','33.2','37');HVOST=[-28,-10]                                                     # у тела 33 (33.2 и 37 — оно же без язычка под хвостом) круп другой: край хвоста и сам хвост ниже и дальше назад, мм (y, z)
OLD=('prev','lips');TAILS=('live','down','out','bonya');HVOSTY=('sabre',*TAILS)

# ---------- общее
mesh=lambda M:(np.array(M['V'],float).reshape(-1,3),np.array(M['F'],int).reshape(-1,3))
# 33.2, хвост «ползунками»: растёт из всего края крупа, как сабля (Bonya.cut). Нижний край у сабли свисает язычком, в «Выставке 2» он торчал между бёдрами: точки края (номер в hv → место) и нижняя точка заплатки подняты к телу
POD=([0,372.2,-403.5],{4:(-20,371.4,-388.4),8:(-16,369.6,-389.7),9:(0,355.5,-383),10:(-8.5,365.6,-392.7),11:(8.5,365.6,-392.7),12:(16,369.6,-389.7),13:(0,360,-397)})
def src(n):                                                        # исходная сетка варианта; 28 — это 25, у которого горло отходит назад, как у 27; 29 — 28 с другими лапами, 31 — 30 с правками по фото, 32 — 31 стройнее, 33 — 32 со станом собаки с фото, 34 — 33 с мордой по линиям фото, 35 — 34 со станом самой Бони, 36 — 35 с краем ушей от 33 и глазами, 37 — 36 без язычка под хвостом (круп и ноги у неё сдвинуты ползунками, PUSK)
    if n=='33.2': return src('33')                                # тело то же, что у 33; другой у него только хвост «ползунками»
    if n=='30': return src('29')                                  # у 30 то же тело, что у 29; хвост к нему пришивает страница
    if n in ('29','31','32'):                                      # lapy29.json, lapy31.json, lapy32.json: точка прежнего варианта (28, 30, 31) и её сдвиг, мм
        M=src(str(int(n)-1));V=mesh(M)[0];L=np.array(json.load(open(os.path.join(HERE,f'lapy{n}.json'))));d,j=cKDTree(L[:,:3]).query(V);m=d<.02;assert len(set(j[m]))==len(L);V[m]+=L[j[m],3:];return {**M,'V':V.ravel().tolist()}
    if n in ('33','34','35','36','37'):                            # lapy33.json … lapy37.json: d — точка прежнего варианта (32, 33, 34, 35, 36) и её сдвиг, rebra — рёбра между двумя гранями, которые повёрнуты на другую диагональ, по порядку; glaza — места точек глаз для ползунка «Глаз»
        M=src(str(int(n)-1));(V,F),L=mesh(M),json.load(open(os.path.join(HERE,f'lapy{n}.json')));T=cKDTree(V);at=lambda P:(lambda q:(q[1],q[0].max()<.02))(T.query(np.array(P)))
        A=np.array(L['d']);i,good=at(A[:,:3]);assert good and len(set(i))==len(A);W=V.copy();W[i]+=A[:,3:]
        for e in L['rebra']: (p,q),good=at([e[:3],e[3:]]);assert good;F=flip(F,int(p),int(q))
        return {**M,'V':W.ravel().tolist(),'F':F.ravel().tolist(),**({'glaza':L['glaza']} if 'glaza' in L else {})}
    if n!='28': return json.load(open(os.path.join(SRC,('v'+n if n!='0' else 'seichas')+'.json')))
    M=src('25');V,W=mesh(M)[0],mesh(src('27'))[0];g=(V[:,1]>480)&(V[:,2]>300)&(W[:,2]<V[:,2]-.005);V[g,2]=W[g,2];return {**M,'V':V.ravel().tolist()}
def flip(F,a,b):                                                   # ребро a–b двух граней → ребро между их третьими точками
    F=F.copy();k=[i for i in np.nonzero((F==a).any(1))[0] if b in F[i]];assert len(k)==2;t=F[k[0]].tolist();p,q=(a,b) if t[(t.index(a)+1)%3]==b else (b,a);c,d=(next(x for x in F[i].tolist() if x not in (a,b)) for i in k)
    F[k[0]]=p,d,c;F[k[1]]=d,q,c;return F
opened=lambda F:sum(1 for n in Counter(map(tuple,np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1).tolist())).values() if n!=2)
def posing(U,F,hold):                                              # тело 27 → функция «тело, строка POSE → точки в позе»; hold — точки, которые стоят на месте: край у хвоста и сабля
    nb=[set() for _ in U]
    for t in F.tolist():
        for i in range(3): nb[t[i]].update((t[i-1],t[i-2]))
    at,nb=nogi.where(U,hold),[np.array(sorted(s)) for s in nb];foot={};return lambda V,p=None:nogi.pose(V,U,at,nb,p or nogi.rest(nogi.joints(V,U,at)),foot)      # без строки — углы самой стойки

# ---------- проверка: всё читаем с диска, как это сделает страница
def sew(M,T):                                                      # то же, что Bonya.sew в bonya.js
    V,F=mesh(M)
    if T is None: return V,F
    hv=np.array(M['hv']);n=len(V);V=np.vstack([V,np.array(T['V']).reshape(-1,3)])
    for k,*p in np.array(T['P']).reshape(-1,4): V[hv[int(k)]]=p
    G=np.array(T['F']).reshape(-1,3);return V,np.vstack([F[:len(F)-T['cut']],np.where(G<0,hv[np.clip(-1-G,0,len(hv)-1)],n+G)])
def one(job):                                                      # пересечения граней при пяти хвостах: всю собаку считаем один раз, дальше только зад (хвосты стоят позади z −360)
    n,S=job;zad=lambda W,G:G[W[G][:,:,2].min(1)<-300];a=len(inter(*S[0]));b=[len(inter(W,zad(W,G))) for W,G in S];return n,[a-b[0]+k for k in b]
VIDY13=[(k,1) for k in range(5)]+[(k,p) for k in range(5,9) for p in (1,0)]                     # все виды глаза: положение и «Пластина в глазу»
def eyes(job):                                                     # пересечения граней головы и открытые рёбра во всех видах глаза
    M,V,F=job;S=[morda.look(V,F,M,*q) for q in VIDY13];return [len(inter(W,G[W[G][:,:,2].min(1)>400])) for W,G in S],[opened(G) for _,G in S]
plain=lambda M,V:V-(np.array(M['ot']).reshape(-1,3) if 'ot' in M else 0)+[0,50,0]              # точки в координатах формул morph.js
def check():
    rd=lambda f:json.load(open(OUT+f));B={v:rd(f'models/bonya-{v}.json') for v in (*OLD,*TELO)};HV,NG=rd('hvosty.json'),rd('nogi.json')
    bad=[];ok=lambda c,s:c or bad.append(s);jobs=[];part={}
    for v,M in B.items():
        V,F=mesh(M);a,n=M['tail'];tail=lambda t:None if t=='sabre' else HV[M['telo']][t]
        ok((a,n)==(len(V)-52,52) and ((F[-121:]>=a).any(1)).all() and (F[:-121]<a).all() and len(set(M['hv']))==20,v+': порядок точек или граней')
        ok(M.get('pol')==(-27 if M['telo']=='27' else None) and bool(M.get('T'))==(v=='20'),v+': пол или тёмные грани');ok(M.get('lokot',0)==LOKOT.get(v,0),v+': локоть');ok(M.get('hvost')==(HVOST if M['telo'] in STAN else None) and len(M.get('ot',V.ravel()))==V.size,v+': сдвиг хвоста или точек');ok((M.get('start'),M.get('tupDo'))==(PUSK.get(v),70 if v in PUSK else None),v+': начало ползунков')
        ok((M.get('glaz'),'glaza' in M)==(GLAZ.get(v),v in GLAZ),v+': глаза');P=plain(M,V);ok({k:M[k] for k in ('guba','skladka','gubyDo') if k in M}==morda.rot(P,F,'prezh' if v in OLD else v) and M.get('nos')==(morda.nos(P) if v in (*OLD,'0') else None),v+': край губы или верх носа')
        if v in TELO:                                              # вид с саблей — как исходный файл
            X,G=mesh(src(v));d,j=cKDTree(V).query(X);S=lambda F:Counter(tuple(sorted(t)) for t in F.tolist())
            ok(d.max()<=.01 and S(j[G])==S(F),v+': не такая, как исходная сетка');part[v]=d.max()
            if M.get('T'): ok(sorted(map(tuple,np.sort(j[G[src(v)['T']]],1)))==sorted(map(tuple,np.sort(F[M['T']],1))),v+': тёмные грани не те')
        five=[sew(M,tail(t)) for t in HVOSTY];jobs.append((v,five));[ok(opened(G)==0,f'{v} {t}: открытые рёбра') for t,(_,G) in zip(HVOSTY,five)]
        for p,N in NG.items():
            if v not in N: continue
            u=N[v] if isinstance(N[v],str) else v;i=np.array(N[u]);D=N.get('d'+u,N['d']);D=np.array(N[D] if isinstance(D,str) else D).reshape(-1,3);R=V.copy();R[i]+=D;still=set(M['hv'])|set(range(a,a+n))|set(np.nonzero(V[:,2]>480)[0])
            low=[R[(R[:,0]*s>0)&(R[:,2]*e>0)&(V[:,1]<30),1].min() for e in (1,-1) for s in (1,-1)];ok(len(i)==len(D) and not still&set(i.tolist()) and np.abs(np.array(low)-M.get('pol',0)).max()<=.5,f'{v} {p}: лапы не на полу или сдвинуты хвост, голова')
            five=[sew(M,tail(t)) for t in HVOSTY];jobs.append((f'{v} {p}',five))
            for W,_ in five: W[i]+=D
    # нога в позе своя: с углами стойки она остаётся как в стойке. У вариантов до 31 задние лапы в стойке выше пола — их поза ещё и опускает
    U,F=mesh(B['27']);go=posing(U,F,np.r_[B['27']['hv'],len(U)-52:len(U)]);zero=max(np.abs(go(V)-V).max() for V in (mesh(B[v])[0] for v in ('31','32','33','34','35','36')));ok(zero<=.01,f'31–36: поза с углами стойки двигает ноги на {zero:.2f} мм')
    # «Глаз»: 0 у 36 — яма точь-в-точь как у 35, со своим положением у всех — как вылеплено; грани глазного яблока — внутри глаз
    E={v:(B[v],*mesh(B[v])) for v in GLAZ};M,V,F=E['36'];i=M['glaza']['i'];ok(np.abs(morda.look(V,F,M,0)[0]-E['35'][1])[i].max()<=.02,'36: яма не как у 35')
    for v,(M,V,F) in E.items():
        g=M['glaza'];ok([k for k,d in enumerate(g['d']) if d is None]==[GLAZ[v]] and len(g['d'])==5 and len(g['plita'])==8,v+': положений глаза не девять')
        ok(len(set(g['T']))==4 and set(morda.look(V,F,M,4)[1][g['T']].ravel().tolist())==set(g['i']),v+': тёмные грани не в глазах');ok(all((p['dark']>0)==bool(k%2) for k,p in enumerate(g['plita'])),v+': тёмная не яма')
    with ProcessPoolExecutor(6) as ex:
        gl=ex.map(eyes,E.values());R=dict(ex.map(one,jobs));own={v:len(inter(*mesh(src(v)))) for v in TELO if R[v][0]}      # есть пересечения — сверяем с исходной сеткой: столько было и в ней
        gl=dict(zip(E,gl))
    for v,(x,h) in gl.items(): ok(not any(x+h),f'{v}: «Глаз», пересечений {x}, открытых рёбер {h}')
    for n,k in R.items(): ok(all(q<=own.get(n.split()[0],0)+3*(t=='down') for t,q in zip(HVOSTY,k)),f'{n}: пересечений {k}')
    kb=lambda *f:sum(os.path.getsize(OUT+x) for x in f)/1024;m,g=kb(*(f'models/bonya-{v}.json' for v in B)),kb('nogi.json');ok(m<=2700,'сетки тяжелее 2700 КБ');ok(g<=650,'nogi.json тяжелее 650 КБ')
    print('вид'.ljust(6),'точек граней тело  от исходной, мм  пересечений: саблей, ползунками, опущен, вытянут, Бони')
    for v,M in B.items(): print(v.ljust(6),str(len(M['V'])//3).ljust(5),str(len(M['F'])//3).ljust(6),M['telo'].ljust(5),(f'{part[v]:.4f}' if v in part else '—').ljust(16),*R[v],f'· в исходной {own[v]}' if v in own else '')
    for p,N in NG.items(): W=[v for v in (*TELO,*OLD) if v in N];ok(W==[*list(TELO)[0 if p in nogi.ALL else 27:],*OLD],p+': не у тех вариантов');print(p.ljust(6),'| пересечений у',', '.join(W)+':',*(' '.join(map(str,R[f'{v} {p}']))+' ·' for v in W))
    print('«Глаз», пересечений в 13 видах:',*(f'{v}: '+' '.join(map(str,x))+' ·' for v,(x,_) in gl.items()))
    print('поза с углами стойки у 31–36 двигает ноги на %.4f мм'%zero);print('сочетаний',5*len(R),'| сетки %.0f КБ, hvosty.json %.0f КБ, nogi.json %.0f КБ'%(m,kb('hvosty.json'),g));[print('НЕ ТАК:',b) for b in bad];return not bad

# ---------- сборка
def weld(V,F,t=.01):                                               # точки ближе t мм — одна; грани, которые от этого схлопнулись, убираем
    m=np.arange(len(V))
    for a,b in cKDTree(V).query_pairs(t): m[m==m[b]]=m[a]
    u,i=np.unique(m,return_inverse=True);G=i[F];ok=(G[:,0]!=G[:,1])&(G[:,1]!=G[:,2])&(G[:,2]!=G[:,0]);return V[u],G[ok],ok
def pairs(A,B,t,what):                                             # какая точка A стоит на месте каждой точки B
    d,j=cKDTree(A).query(B);assert d.max()<=t and len(set(j))==len(B),f'{what}: точки не совпали, {d.max():.3f} мм';return j
def telo26(V):                                                     # тело варианта 26 формулой: спина от холки ровная, горло отделено от груди, грудь шире. Нужна только шее прежних морд
    ss=nogi.ss;x,y,z=V.T;D=np.zeros_like(V)
    top=np.interp(z,*np.array([(-464,517),(-393,564),(-292,620),(-159,644),(-48,644),(84,652),(155,687),(226,705),(265,751),(326,777),(394,846),(457,898)]).T)
    D[:,1]+=np.interp(z,[-300,-200,-114,-48,21,84,155,226,265,326,390,430],[0,6,16,32,46,54,44,40,18,10,2,0])*ss(top-190,top-15,y)*(z>-300)*(z<430)
    fr=np.interp(y,[433,503,574,630,672,693],[391,445,494,522,551,591]);D[:,2]+=np.interp(y,[380,433,503,574,630,665,690,700],[0,8,-4,-40,-50,-34,-8,0])*ss(fr-170,fr-10,z)*(z>200)*(z<600)*(y>340)
    D[:,0]=x*ss(-60,80,z)*(1-ss(360,440,z))*ss(300,380,y)*(1-ss(620,740,y))*(1/.88-1);return D
def patches(P):
    """чем сетка с другим хвостом отличается от сетки с саблей. hv — точки тела, на которые хвосты встают (край и место под хвостом);
    хвост → (сколько граней убрать, новые точки, новые грани: ≥ 0 — новая точка, −1−k — точка hv[k]); under — две грани под хвостом, их убирает только «опущен»"""
    Vs,Fs=mesh(P['sabre-brow']);a,n=P['sabre-brow']['tail'];key=lambda t:tuple(sorted(map(int,t)));old={key(t) for t in Fs};tail=range(a,a+n);out={}
    for x in TAILS:
        Vx,Fx=mesh(P[x+'-brow']);d,j=cKDTree(Vs).query(Vx);far=np.nonzero(d>.01)[0];m=np.where(d<=.01,j,0);m[far]=len(Vs)+np.arange(len(far));G=m[Fx];new={key(t) for t in G}
        out[x]=([t for t in Fs if key(t) not in new],Vx[far],np.array([t for t in G if key(t) not in old]))
    sab=[t for t in Fs if set(map(int,t))&set(tail)];hv=sorted(({int(i) for t in sab for i in t}|{int(i) for _,_,G in out.values() for i in G.ravel() if i<len(Vs)})-set(tail));at={i:-1-k for k,i in enumerate(hv)}
    under=[t for t in out['down'][0] if not set(map(int,t))&set(tail)];assert len(sab)==121 and len(under)==2 and [len(out[x][0]) for x in TAILS]==[121,123,121,121] and len(hv)==20
    return hv,[[hv.index(i) for i in t] for t in under],{x:(len(R),N,np.array([[at[i] if i<len(Vs) else i-len(Vs) for i in map(int,t)] for t in G])) for x,(R,N,G) in out.items()}
def arrange(V,F,hv,tl,under,dark=()):                              # точки: тело, хвост. Грани: тело, две под хвостом, 121 грань сабли
    n=len(V)-len(tl);m=np.empty(len(V),int);m[np.r_[np.setdiff1d(np.arange(len(V)),tl),tl]]=np.arange(len(V));G=m[F];h=m[hv];low=[set(h[t].tolist()) for t in under]
    sab=(G>=n).any(1);un=np.array([set(t) in low for t in G.tolist()]);o=np.r_[np.nonzero(~sab&~un)[0],np.nonzero(un)[0],np.nonzero(sab)[0]];assert (sab.sum(),un.sum())==(121,2)
    W=np.empty_like(V);W[m]=V;return W,G[o],h,sorted(int(k) for k in np.nonzero(np.isin(o,list(dark)))[0])
def build():
    P=json.loads(subprocess.run(['node',os.path.join(HERE,'prezhnie.js')],capture_output=True,check=True).stdout);hv,under,PT=patches(P);Vs=mesh(P['sabre-brow'])[0];a,n=P['sabre-brow']['tail'];tail=np.arange(a,a+n);num=lambda A:[int(v) if v==int(v) else float(v) for v in (np.round(np.ravel(A),2)+0.).tolist()]
    def put(f,M):
        with open(OUT+f,'w',newline='\n') as w: json.dump(M,w,separators=(',',':'))
    # тело 25 — как у прежних сеток; у 26 и 27 та же сетка, что у 25, сдвинуты только точки. ref — где у тела край хвоста и сабля
    V25,F25=mesh(src('25'));at=pairs(V25,Vs[np.r_[hv,tail]],.02,'тело 25');ref={'25':Vs[np.r_[hv,tail]]};V={'25':V25}
    for t in ('26','27'):
        V[t],F=mesh(src(t));assert (F==F25).all();ref[t]=V[t][at]
    ref['33']=mesh(src('33'))[0][at];assert np.abs(ref['33']-ref['25']-[0,*HVOST]).max()<.02      # у 33 край хвоста и сабля уехали целиком
    ref['33.2']=ref['33'];ref['37']=mesh(src('37'))[0][at]
    # три точки тела под хвостом в 26 и 27 повёрнуты вместе с саблей: у других хвостов они на прежнем месте; новые точки у края идут вместе с краем
    turn=ref['26'][:20]-ref['25'][:20];back=(np.linalg.norm(turn,axis=1)>.3);HV={'sabre':num(P['sabre-brow']['raw'])}
    for t in ref:
        if t=='37': continue                                       # хвосты те же, что у 33: поднят только край
        own=t in ('26','27');rim=ref[t][:20]-(turn*back[:,None] if own else 0);D=rim-ref['25'][:20];HV[t]={}
        for x,(cut,N,G) in PT.items():
            on=np.unique(-1-G[G<0]);q,k=cKDTree(ref['25'][on]).query(N,k=4);w=1/(q+1);W=N+(D[on[k]]*w[...,None]).sum(1)/w.sum(1)[:,None]*(1-nogi.ss(0,220,q[:,0]) if own else np.ones(len(N)))[:,None]
            HV[t][x]={'cut':cut,'V':num(W),'F':G.ravel().tolist(),'P':[] if not own else [y for i in np.nonzero(back)[0] for y in (int(i),*num(rim[i]))]}
    HV['33.2']['live']['V'][:3]=POD[0];HV['33.2']['live']['P']=[y for k,p in POD[1].items() for y in (k,*p)]
    HV['37']=json.loads(json.dumps(HV['33']));HV['37']['live']['V'][:3]=POD[0]      # и нижняя точка заплатки — вместе с краем
    put('hvosty.json',HV)
    # прежние морды: точки тела — из варианта 27, шея у головы — формулой
    old={};mesta=json.load(open(os.path.join(HERE,'lapy36.json')))['glaza']['mesta'];D27=V['27']-V25
    for v,k in zip(OLD,('orig','lips')):
        W,F=mesh(P['sabre-'+k]);d,j=cKDTree(V25).query(W);old[v]=(W+np.where((d<=.02)[:,None],D27[j],telo26(W)),F)
    out={}
    for v in (*OLD,*TELO):
        t=TELO.get(v,'27');M={} if v in OLD else src(v);W,F,ok=weld(*(old[v] if v in OLD else mesh(M)));dark=np.zeros(len(ok),bool);dark[M.get('T',[])]=1
        j=pairs(W,ref[t],.02,v);W,F,h,T=arrange(W,F,j[:20],j[20:],under,np.nonzero(dark[ok])[0]);W=np.round(W,2);out[v]=(W,F,h)
        R=np.round(W-out['32'][0],2) if t in STAN else 0;P=W-R+[0,50,0]
        put(f'models/bonya-{v}.json',{'V':num(W),'F':F.ravel().tolist(),'hv':h.tolist(),'tail':[len(W)-n,n],'telo':t,**({'pol':int(nogi.FLOOR)} if t=='27' else {}),**({'lokot':LOKOT[v]} if v in LOKOT else {}),**({'start':PUSK[v],'tupDo':70} if v in PUSK else {}),**({'T':T} if T else {}),**({'hvost':HVOST,'ot':num(W-out['32'][0])} if t in STAN else {}),**morda.rot(P,F,'prezh' if v in OLD else v),**({'nos':morda.nos(P)} if v in (*OLD,'0') else {}),**(morda.glaza(v,W,F,mesta,GLAZ[v]) if v in GLAZ else {})})
    # ноги: сдвиги точек тела 27 и номера тех же точек у прежних морд; у поз из ALL ещё сдвиги тела 25 и номера у 0–24; у 28, 29, 31, 32, 33 и 35 тело другое — сдвиги свои
    U,F,h=out['27'];go=posing(U,F,np.r_[h,len(U)-n:len(U)]);NG={}
    def moved(V,q): D=go(V,q)-V;m=np.nonzero(np.abs(D).max(1)>.005)[0];return m,num(D[m])
    for p,q in nogi.POSE.items():
        if q.get('lapka'): go(out['33'][0],q)                        # таблицы лапок сняты на теле 33 — его первым
        m,d=moved(U,q);NG[p]={'d':d,'27':m.tolist(),**{v:pairs(out[v][0],U[m],.02,p+' '+v).tolist() for v in OLD}}
        for v in (*(('25','26') if p in nogi.ALL else ()),'28','29','31','32','33','35'):
            W,Fv,hw=out[v];assert ((Fv==F).all() or v in ('33','35')) and (hw==h).all();m,d=moved(W,q);NG[p].update({v:m.tolist(),'d'+v:d})
        if p in nogi.ALL: m=NG[p]['25'];NG[p].update({k:x for v in map(str,range(25)) for k,x in ((v,pairs(out[v][0],out['25'][0][m],.02,p+' '+v).tolist()),('d'+v,'d25'))})
        NG[p].update({'30':'29','33.2':'33','34':'33','36':'35','37':'35'})      # тело то же — и сдвиги ног те же
    put('nogi.json',NG)

if __name__=='__main__':
    if sys.argv[1:]!=['check']: build()
    sys.exit(0 if check() else 1)
