# Ноги «Бони»: позы поверх стойки. Скелет — в боковой плоскости (z, y), сетка та же: двигаются только точки ног, бёдер, паха и плеча. Голова, хвост
# и край у хвоста на месте, все четыре лапы на полу. Собирает nogi.json скрипт bonya.py.
# Нога в позе — своя у каждого тела: и форма, и суставы, и длина костей, и стопа; поза с углами самой стойки (rest) ничего не двигает.
# Поправить позу: числа в POSE, потом python tools/eskizy/bonya.py. Где на ноге какая точка, решаем по телу 27: суставы и рёбра лап ниже — на нём.
import numpy as np
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
rot=lambda a,p:np.stack([p[...,0]*np.cos(a)-p[...,1]*np.sin(a),p[...,0]*np.sin(a)+p[...,1]*np.cos(a)],-1)   # + — низ уходит вперёд
ang=lambda v:np.arctan2(v[1],v[0]);cr=lambda a,b:a[...,0]*b[...,1]-a[...,1]*b[...,0]
down=lambda a:np.array([np.sin(a),-np.cos(a)])                   # куда смотрит кость под углом a от отвеса
turn=lambda a,b,A,B:(ang(b-a)-ang(B-A)+np.pi)%(2*np.pi)-np.pi    # на сколько повернулась кость AB, став ab
FLOOR=-27.                                                       # пол у тела 27, у остальных — 0
FOOT=27.                                                         # сустав лапы выше пола на столько: под ним стопа, она плоская и не мнётся
TIGHT=24.                                                        # бедро ушло вперёд — задний край голени над пяткой подтянут, мм при повороте на 22°: на снимке 9902 голень тоньше, чем в стойке
# суставы на теле 27 (z, y): таз, колено, скакательный, лапа; локоть, запястье, пясть. У другого тела сустав сдвинут вместе со своим поясом точек (joints)
J27=dict(H=(-345,515),K=(-315,285),C=(-545,195),N=(-549,0),E=(236,345),W=(243,97),Q=(262,20))
# рёбра лап сбоку, сверху вниз: сзади и спереди (задняя — ZB и ZE, передняя — PB и PE)
ZB=np.array([(-447,397),(-441,356),(-440,316),(-449,287),(-471,262),(-505,246),(-541,232),(-572,217),(-579,190),(-577,135),(-576,80),(-575,50),(-571,30)],float)
ZE=np.array([(-239,397),(-249,359),(-261,316),(-288,277),(-323,239),(-375,214),(-430,198),(-480,189),(-516,166),(-529,120),(-531,73),(-530,44),(-527,29)],float)
PB=np.array([(190,396),(179,349),(185,268),(203,160),(212,107),(209,81),(224,54),(239,12)],float);PE=np.array([(329,410),(298,340),(286,249),(275,164),(276,110),(276,91),(279,68),(284,28)],float)
# позы: зад — [бедро, плюсна] ближней ноги (b, x<0) и дальней (d), ° от отвеса, + — низ вперёд; голень выходит сама, чтобы лапа стояла на полу. None — нога как в стойке.
# перед — дальняя нога (f) и ближняя (n): [на сколько локоть впереди, мм; предплечье, пясть, ° от отвеса]; нет ключа — нога как в стойке
POSE={
 'step': dict(b=(27,26),d=(27,44),f=(86,24,35)),                 # «шаг» — снимок 9902; бедро там закрыто: у дальней ноги оно как у «Было», у ближней — какое выходит при голени и плюсне со снимка
 'show': dict(b=None,d=(22.5,41.3)),                             # «выставочная»: дальняя — под углами ног «Было», на снимке 01-15-23 её не видно
 'stand':dict(b=(29,20),d=(27,32),f=(0,5,22),n=(0,8,24)),        # «стойка как на фото» — снимок 9901; скакательный дальней задней там закрыт ближней, она — под углами ног «Было»
}
def rib(P,B,E):                                                  # место точки на лапе: вдоль — номер ребра с долей, поперёк — доля от заднего края
    r=np.full((len(P),2),np.nan)
    for i,p in enumerate(P):
        best=None
        for k in range(len(B)-1):
            f=lambda t:cr((E[k]*(1-t)+E[k+1]*t)-(B[k]*(1-t)+B[k+1]*t),p-(B[k]*(1-t)+B[k+1]*t))
            a,b=(0. if k else -.6),(1. if k<len(B)-2 else 1.8);fa,fb=f(a),f(b)
            if fa*fb>0: continue
            for _ in range(34):
                c=(a+b)/2;fc=f(c)
                if fa*fc<=0: b=c
                else: a,fa=c,fc
            t=(a+b)/2;b0,e0=B[k]*(1-t)+B[k+1]*t,E[k]*(1-t)+E[k+1]*t;u=(p-b0)@(e0-b0)/((e0-b0)@(e0-b0));q=max(0,-u,u-1)
            if best is None or q<best[0]: best=(q,k+t,u)
        if best is not None: r[i]=best[1:]
    return r
def where(U,hold):
    """U — стойка тела 27, hold — точки, которые стоят на месте (край у хвоста и сабля) → место каждой точки на задней и на передней лапе
    (nan — не лапа, стопа — дальше последнего ребра) и расстояние до того, что стоит на месте"""
    x,y,z=U.T;ax=np.abs(x);near=np.min(np.linalg.norm(U[:,None]-U[hold][None],axis=2),axis=1);out=[]
    for m,B,E,low in ((ax>1)&(z<-235)&(z>-600)&(y<330)&(near>1),ZB,ZE,26),((ax>28)&(z>150)&(z<375)&(y<352),PB,PE,12):
        r=np.full((len(U),2),np.nan);r[m]=rib(U[m][:,[2,1]],B,E);r[m&((y<low)|np.isnan(r[:,0]))]=len(B),1;out.append(r)
    return *out,near
def joints(V,U,at):                                              # суставы тела V: сустав едет вместе со своим поясом точек
    x,y,z=U.T;t,p=at[0][:,0],at[1][:,0];D=(V-U)[:,[2,1]];J={k:np.array(v,float) for k,v in J27.items()};J['H']+=np.median(D[(np.abs(z+345)<70)&(np.abs(y-515)<60)&(np.abs(x)>12)],0)
    for k,m in dict(K=(t>=2)&(t<=4.6),C=(t>=6)&(t<=8.6),N=t==13,E=p<=1.5,W=(p>=4)&(p<=5.5),Q=p==8).items(): J[k]+=D[m].mean(0)
    J['N'][1]=V[t==13,1].min()+FOOT;return J
def rest(J):                                                     # углы самой стойки — строкой, как в POSE
    a=lambda i,j:float(np.degrees(np.arctan2(J[j][0]-J[i][0],J[i][1]-J[j][1])));h,f=(a('H','K'),a('C','N')),(0.,a('E','W'),a('W','Q'));return dict(b=h,d=h,f=f,n=f)
def hind(J,p,floor):                                             # задняя нога: бедро и плюсна под углами p, лапа на полу → колено, скакательный, лапа
    L=[np.linalg.norm(J[a]-J[b]) for a,b in ('HK','KC','CN')];f,t=np.radians(p);k=J['H']+L[0]*down(f);h=floor+FOOT+L[2]*np.cos(t);q=np.arcsin(np.clip((k[1]-h)/L[1],-1,1));c=k-L[1]*np.array([np.cos(q),np.sin(q)]);return k,c,c+L[2]*down(t)
def fore(J,p):                                                   # передняя: локоть впереди на p[0], предплечье и пясть под углами, лапа на полу → локоть, запястье, пясть
    f,g=np.radians(p[1:]);a,b=(np.linalg.norm(J[u]-J[v]) for u,v in ('EW','WQ'));e=np.array([J['E'][0]+p[0],J['Q'][1]+a*np.cos(f)+b*np.cos(g)]);w=e+a*down(f);return e,w,w+b*down(g)
def pose(V,U,at,nb,p):
    """V — точки тела в стойке; U — те же точки на теле 27, at — where(U), nb — соседи каждой точки; p — строка POSE → новые точки"""
    x,y,z=U.T;ax=np.abs(x);tz,uz=at[0].T;tp,near=at[1][:,0],at[2];P=V[:,[2,1]];R=P.copy();J=joints(V,U,at);H,K,C,N,E,W,Q=(J[k] for k in 'HKCNEWQ');floor=V[:,1].min();free=near>1
    for s,k in ((-1,'b'),(1,'d')):
        if p.get(k) is None and N[1]-FOOT-floor<.5: continue     # у вариантов до 31 задние лапы в стойке на 11 мм выше пола: такую ногу опускаем, бедро и плюсна под своими углами
        side=x*s>0;leg=side&~np.isnan(tz);ks,cs,ns=hind(J,p.get(k) or rest(J)[k],floor);tf,ts,tm=turn(H,ks,H,K),turn(ks,cs,K,C),turn(cs,ns,C,N)
        # бедро и круп: поворот вокруг таза, сверху вниз от 0 до полного; впереди тянет пах и живот, у края хвоста и посередине гаснет
        w=ss(505,330,y)*ss(10,46,ax)*np.where(z>-235,np.clip((z+70)/(-235+70),0,1)*ss(470,400,y),ss(0,55,near));q=side&~leg&free&(z<-70)&(y>=330)&((z>-452)|(ax>62));R[q]=H+rot(w[q]*tf,P[q]-H)
        # ниже: задний край голени подтянут, потом доли голени (a), плюсны (b) и стопы (c)
        i=np.nonzero(leg)[0];t=tz[i];n=(ZE-ZB)[np.clip(np.round(t).astype(int),0,12)];g=TIGHT*np.clip(np.degrees(tf)/22,0,1.2)*np.interp(t,(.6,2.2,3.6,5,6.4),(0,.75,1,.75,0))*ss(.62,0,uz[i]);S=P[i]+(g/np.linalg.norm(n,axis=1))[:,None]*n
        a,b,c=ss(2,4.6,t),ss(6.3,8.8,t),np.interp(t,(10.6,11.6,12,12.9,13),(0,.05,.15,.6,1))
        v=ks+rot(tf+(ts-tf)*a,S-K);v=np.where((b>0)[:,None],cs+rot(ts+(tm-ts)*b,S-C),v);R[i]=np.where((c>0)[:,None],ns+rot(tm*(1-c),S-N),v)
    for s,k in ((1,'f'),(-1,'n')):
        if p.get(k) is None: continue
        side=x*s>0;leg=side&~np.isnan(tp);es,ws,qs=fore(J,p[k]);tf,tm=turn(es,ws,E,W),turn(ws,qs,W,Q)
        w=ss(540,360,y)*ss(18,58,ax)*ss(70,185,z)*ss(455,330,z);q=side&~leg&(y>=300)&(z>60)&(z<470);R[q]+=w[q,None]*(es-E)
        i=np.nonzero(leg)[0];t=tp[i];a,b,c=ss(.7,2.4,t),ss(3.6,5.4,t),ss(6.1,7.3,t)
        v=es+rot(tf*a,P[i]-E);v=np.where((b>0)[:,None],ws+rot(tf+(tm-tf)*b,P[i]-W),v);v=np.where((c>0)[:,None],qs+rot(tm*(1-c),P[i]-Q),v)
        R[i]=P[i]+(v-P[i])*(1-(1-ss(18,58,ax[i]))*ss(328,356,y[i]))[:,None]                              # под мышкой — плавно к груди
    # кожа тянется вместе с соседями: изнанка бедра у хвоста — до конца, пах и подмышка — слегка
    D=R-P;mean=lambda i:np.array([D[nb[k]].mean(0) for k in i]);i=np.nonzero(free&(ax>2)&(z<-330)&(y>=318)&(y<440)&((ax<40)|(near<52)))[0]
    for _ in range(300): D[i]=mean(i)
    m=np.where(z>0,(y>=300)*np.exp(-(((z-270)/110)**2+((y-385)/75)**2)),(y>=330)*free*np.exp(-(((z+205)/80)**2+((y-405)/70)**2)))[:,None]
    for _ in range(5): D=D+m*(mean(range(len(D)))-D)*.6
    return np.c_[V[:,0],(P+D)[:,::-1]]
