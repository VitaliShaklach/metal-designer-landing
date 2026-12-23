# Ноги «Бони» на теле 27: четыре позы поверх стойки. Скелет — в боковой плоскости (z, y), сетка та же: двигаются только точки ног, бёдер, паха
# и плеча, кости той же длины. Голова, хвост и край у хвоста на месте, все четыре лапы на полу. Собирает nogi.json скрипт bonya.py.
# Ноги у тела 28 — те же, что у 27 (pose28): тело своё, лапы короче на 2,7 см, чтобы рост остался как в стойке.
# Поправить позу: числа в POSE, потом python tools/eskizy/bonya.py. Сменилось тело — сначала новые суставы и рёбра лап ниже.
import numpy as np
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
rot=lambda a,p:np.stack([p[...,0]*np.cos(a)-p[...,1]*np.sin(a),p[...,0]*np.sin(a)+p[...,1]*np.cos(a)],-1)   # + — низ уходит вперёд
ang=lambda v:np.arctan2(v[1],v[0]);cr=lambda a,b:a[...,0]*b[...,1]-a[...,1]*b[...,0]
FLOOR=-27.
# суставы на теле 27 (z, y): таз, колено, скакательный, пясть; локоть, запястье, пясть
H,K,C,N=map(np.array,((-345.,515.),(-315.,285.),(-545.,195.),(-552.,28.)));E,W,Q=map(np.array,((236.,345.),(243.,97.),(262.,20.)))
Lf,Ls,Lm=np.linalg.norm(K-H),np.linalg.norm(C-K),np.linalg.norm(N-C);La,Lp=np.linalg.norm(W-E),np.linalg.norm(Q-W)
# рёбра лап сбоку, сверху вниз: сзади и спереди (задняя — ZB и ZE, передняя — PB и PE)
ZB=np.array([(-447,397),(-441,356),(-440,316),(-449,287),(-471,262),(-505,246),(-541,232),(-572,217),(-579,190),(-577,135),(-576,80),(-575,50),(-571,30)],float)
ZE=np.array([(-239,397),(-249,359),(-261,316),(-288,277),(-323,239),(-375,214),(-430,198),(-480,189),(-516,166),(-529,120),(-531,73),(-530,44),(-527,29)],float)
PB=np.array([(190,396),(179,349),(185,268),(203,160),(212,107),(209,81),(224,54),(239,12)],float);PE=np.array([(329,410),(298,340),(286,249),(275,164),(276,110),(276,91),(279,68),(284,28)],float)
# позы: зад — [пясть z, наклон плюсны вперёд, °] ближней (b, x<0) и дальней (d); перед (f) — дальней лапы: [сдвиг локтя z, y, наклон предплечья, °]
POSE={
 'step2':dict(b=(-378,28),d=(-256,47),f=(86,-34,20)),            # «шаг, как на фото» — снимок 9902
 'step': dict(b=(-398,20),d=(-276,42),f=(94,-38,25)),            # «шаг»
 'show': dict(b=None,d=(-335,36)),                               # «выставочная»: ближняя — как в стойке
 'stand':dict(b=(-408,24),d=(-348,35)),                          # «стойка как на фото» — снимок 9901
}
def rib(P,B,E):                                                  # место точки вдоль лапы: номер ребра с долей
    r=np.full(len(P),np.nan)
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
            if best is None or q<best[0]: best=(q,k+t)
        if best is not None: r[i]=best[1]
    return r
def hind(pz,tilt,drop):                                          # лапа: где пясть и наклон плюсны вперёд, ° → колено, скакательный, пясть
    n=np.array([pz,N[1]+drop]);t=np.radians(tilt);c=n+Lm*np.array([-np.sin(t),np.cos(t)]);v=c-H;d=np.linalg.norm(v);a=np.arccos((Lf*Lf+d*d-Ls*Ls)/(2*Lf*d));k=H+Lf*np.array([np.cos(ang(v)+a),np.sin(ang(v)+a)]);return k,c,n
def pose(U,p,hv,nb,U27=None):
    """U — точки в стойке, ноги — тела 27; p — строка POSE, hv — точки, которые стоят на месте (край у хвоста и сабля), nb — соседи каждой точки → новые точки.
    U27 — те же точки на теле 27, если U — другое тело: где бедро, где пах, где лапа, решаем по нему"""
    x,y,z=(U if U27 is None else U27).T;P=U[:,[2,1]];R=P.copy();ax=np.abs(x);near=np.min(np.linalg.norm(U[:,None]-hv[None],axis=2),axis=1);keep=ss(0,55,near)      # у края хвоста — на месте
    for s,k in ((-1,'b'),(1,'d')):
        side=x*s>0;leg=side&(z<-235)&(z>-600)&(y<330)&(near>1);paw=leg&(y<26);low=FLOOR-U[paw,1].min()
        if p.get(k) is None: ks,cs,ns=K,C,N+[0,low]
        else: ks,cs,ns=hind(*p[k],low)
        tf,tsn,tm=ang(ks-H)-ang(K-H),ang(cs-ks)-ang(C-K),ang(ns-cs)-ang(N-C)
        wrap=lambda a:(a+np.pi)%(2*np.pi)-np.pi;tf,tsn,tm=map(wrap,(tf,tsn,tm))
        # бедро: поворот вокруг таза, сверху вниз от 0 до полного; впереди тянет пах и живот, у края хвоста и посередине гаснет
        w=ss(505,330,y)*ss(10,46,ax)*np.where(z>-235,np.clip((z+70)/(-235+70),0,1)*ss(470,400,y),1)*np.where(leg,1,keep)
        q=side&(z<-70)&(y>=330)&(near>1)&((z>-452)|(ax>62));d=H+rot(w[q]*tf,P[q]-H)-P[q];d[:,1]*=(1-ss(-255,-205,z[q]))*ss(435,330,y[q]);R[q]=P[q]+d        # перед бедром живот тянется вперёд, но не вверх
        if p.get(k) is not None:                                 # складка паха идёт вперёд вместе с коленом
            R[:,0]+=18*np.exp(-(((z+232)/60)**2+((y-385)/55)**2))*ss(18,60,ax)*side*(near>1)*np.clip(tf/np.radians(20),0,1.3)
        i=np.nonzero(leg)[0];t=rib(P[i],ZB,ZE);t=np.where(paw[i]|np.isnan(t),13.,t)
        a,b,c=ss(2,4.6,t),ss(6.3,8.8,t),ss(10.6,12.3,t)
        v=ks+rot(tf+(tsn-tf)*a,P[i]-K);v=np.where((b>0)[:,None],cs+rot(tsn+(tm-tsn)*b,P[i]-C),v);v=np.where((c>0)[:,None],ns+rot(tm*(1-c),P[i]-N),v);R[i]=v
    if p.get('f'):
        ez,ey,fa=p['f'];side=x>0;leg=side&(z>150)&(z<375)&(y<352)&(ax>28);paw=leg&(y<12);e2=E+[ez,ey];f=np.radians(fa);w2=e2+La*np.array([np.sin(f),-np.cos(f)]);dy=w2[1]-Q[1];g=np.arccos(min(1,dy/Lp));q2=np.array([w2[0]+Lp*np.sin(g),Q[1]])
        ta,tp=ang(w2-e2)-ang(W-E),ang(q2-w2)-ang(Q-W)
        w=ss(540,360,y)*ss(18,58,ax)*ss(70,185,z)*ss(455,330,z);q=side&(y>=352)&(z>60)&(z<470);R[q]+=w[q,None]*np.array([ez,ey])
        i=np.nonzero(leg)[0];t=rib(P[i],PB,PE);t=np.where(paw[i]|np.isnan(t),8.,t);a,b,c=ss(.7,2.4,t),ss(3.6,5.4,t),ss(6.1,7.3,t)
        v=e2+rot(ta*a,P[i]-E);v=np.where((b>0)[:,None],w2+rot(ta+(tp-ta)*b,P[i]-W),v);v=np.where((c>0)[:,None],q2+rot(tp*(1-c),P[i]-Q),v)
        k=1-(1-ss(18,58,ax[i]))*ss(328,356,y[i]);R[i]=P[i]+(v-P[i])*k[:,None]                            # под мышкой — плавно к груди
    # кожа в паху и под плечом тянется вместе с соседями — без острых складок
    m=(y>=330)*(near>1)*np.exp(-(((z+205)/80)**2+((y-405)/70)**2));m=np.where(z>0,(y>=300)*np.exp(-(((z-270)/110)**2+((y-385)/75)**2)),m);D=R-P
    for _ in range(5): D=D+m[:,None]*(np.array([D[q].mean(0) for q in nb])-D)*.6
    R=P+D
    return np.c_[U[:,0],R[:,1],R[:,0]]
def pose28(U,p,hv,nb,U26,U27):
    """U — точки тела 28 в стойке; U26 и U27 — те же точки на телах 26 и 27: разница между ними на лапах и есть «ноги 27» → новые точки"""
    x,y,z=U27.T;leg=(np.abs(x)>28)&(((z<-235)&(z>-600)&(y<365))|((z>150)&(z<375)&(y<420)))&(np.min(np.linalg.norm(U[:,None]-hv[None],axis=2),axis=1)>1)      # без сабли
    R=pose(U+(U27-U26)*leg[:,None],p,hv,nb,U27);R[:,1]-=FLOOR*(1-np.clip((R[:,1]-FLOOR)/(330-FLOOR),0,1))*leg;return R
