# «Было» и «Оригинал» для ползунков: 48 файлам models/{was,original}-<ноги>-<хвост>-orig.json дописывает поля, как у «Бони». Сами точки и грани те же, меняется только их порядок.
# python tools/eskizy/bylo.py — дописать и проверить (~1 мин), … bylo.py check — только проверить; код выхода 1 — что-то не так. Повторный запуск ничего не меняет.
# tail — где точки хвоста (идут последними, грани с ними — тоже), hv — точки тела у хвоста в том же порядке, что у «Бони», telo 'bylo', pol −50, hvost [50, 0]: тело на 50 мм выше «Бони»;
# ot — на сколько точка ушла от своего места в стойке «Бони»: по этому месту её ищут ползунки (morph.js). В стойке это (0, 50, 0), в позе ногу возвращаем в стойку по осям костей из mkvar.py;
# guba, nos — край губы и верх носа для ползунков морды (morda.py); tlen … tup — с чего начинают ползунки сабли: у «Было» она как есть; live — у файлов с саблей: заплатка крупа под хвост «ползунками», как в hvosty.json.
import json,os,subprocess,sys,tempfile,numpy as np
from scipy.optimize import linear_sum_assignment
from scipy.spatial import cKDTree
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
import morda
from chk import inter
OUT=os.path.join(HERE,'../../eskizy-t8w2k/');MODELS=('was','original');LEGS=('asis','step2','step','show','show2','stand');TAILS=('sabre','down','out','bonya')      # сабля — первой: по ней видно, где у остальных хвост
START=dict(tlen=100,tthick=100,twide=100,tbend=0,troot=100,tup=0);UP=np.array([0,50.,0])
rd=lambda f:json.load(open(OUT+f));mesh=lambda M:(np.array(M['V'],float).reshape(-1,3),np.array(M['F'],int).reshape(-1,3));name=lambda m,l,t:f'models/{m}-{l}-{t}-orig.json'
num=lambda A:[int(v) if v==int(v) else float(v) for v in (np.round(np.ravel(A),2)+0.).tolist()]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def match(A,B): i,j=linear_sum_assignment(np.linalg.norm(A[:,None]-B[None],axis=2));o=np.empty(len(B),int);o[j]=i;return o      # какая точка A стоит на месте каждой точки B, по одной на каждую

# ---------- поза: те же кости и веса, что в step_blender.py. Оси стойки — HS и FS, оси позы — mkvar.py
HS=[(-330,500),(-315,330),(-488,212),(-517,115),(-500,55),(-440,15)];HN=[(-.25,-.97),(-.5,-.87),(0,-1),(.2,-1)]
FS=[(245,540),(234,390),(226,110),(275,45),(335,15)];FN=[(0,-1),(.3,-1),(.6,-.8)];FR=(70,26,20)
def flood(nb,seed,ok):
    s={seed};q=[seed]
    while q:
        for j in nb[q.pop()]:
            if j not in s and ok[j]: s.add(j);q.append(j)
    r=np.zeros(len(nb),bool);r[list(s)]=True;return r
def posed(U,F,C):                                                  # стойка с опущенным хвостом → она же в позе C; второй ответ — где хвост
    n=len(U);x,y,z=U.T;nb=[set() for _ in U];sm=np.zeros((n,3));tot=np.zeros(n)
    for t in F.tolist():
        for i in range(3): nb[t[i]].update((t[i-1],t[i-2]))
    far=lambda m:int(np.argmin(np.where(m,y,1e9)));tail=flood(nb,far((abs(x)<25)&(z<-500)),(y<345)&(z<-380));leg={s:flood(nb,far((x*s>50)&(z<-400)),(y<345)&(z<-150)) for s in (-1,1)}
    zb=np.interp(y,[330,400,440,480,520,560,600],[-440,-432,-430,-425,-420,-410,-380]);tw=np.where(tail,1.,np.where((y>=285)&~leg[1]&~leg[-1],ss(600,430,y)*ss(62,36,abs(x))*ss(zb+25,zb-15,z),0))
    def chain(s,S,T,N,R,w,sc):
        nonlocal sm,tot
        S,T=np.array(S,float),np.array(T,float);k=len(S)-1;P=U[:,[2,1]];c=[w]
        for i in range(1,k): d=np.array(N[i-1])/np.linalg.norm(N[i-1]);c.append(c[-1]*ss(-R[i-1],R[i-1],(P-S[i])@d))
        for i in range(k):
            q=c[i]-(c[i+1] if i+1<k else 0);a,b=S[i+1]-S[i],T[i+1]-T[i];la,lb=np.linalg.norm(a),np.linalg.norm(b);a,b=a/la,b/lb
            v=T[i]+(P-S[i])@(lb/la*np.outer(a,b)+sc[i]*np.outer((-a[1],a[0]),(-b[1],b[0])));sm+=q[:,None]*np.c_[sc[i]*x+85*s*(1-sc[i]),v[:,1],v[:,0]];tot+=q
    for s,zad,per in ((-1,'зад_бл_','пер_бл_'),(1,'зад_дал_','пер_дал_')):
        if zad in C['legs']: chain(s,HS,C['legs'][zad],HN,(60,56 if s>0 else 40,30 if s>0 else 26,20),np.where(leg[s],1.,np.where(~tail&(x*s>0),ss(560,350,y)*ss(14,48,x*s)*ss(-165,-260,z)*(1-tw),0)),C['thick'])
        if per in C['legs']: chain(s,FS,C['legs'][per],FN,FR,ss(560,400,y)*ss(12,45,x*s)*ss(70,190,z)*ss(430,330,z),C.get('thickF',(1,1,1.05,1.12)))
    R=(sm+np.maximum(0,1-tot)[:,None]*U)/np.maximum(1,tot)[:,None]
    for s in (-1,1):                                               # лапы на пол
        for m in (z>150,z<-380): m=m&(x*s>30)&(y<140)&~tail;R[m,1]-=R[m,1].min()*ss(140,60,R[m,1])
    return R,tail
def nearest(q,T):                                                  # ближайшее к q место на каждом из треугольников T: доли трёх вершин и расстояние
    A,a,b=T[:,0],T[:,1]-T[:,0],T[:,2]-T[:,0];dot=lambda u,v:(u*v).sum(1);p=q-A;aa,bb,ab=dot(a,a),dot(b,b),dot(a,b);D=np.maximum(aa*bb-ab*ab,1e-9);v,w=(bb*dot(a,p)-ab*dot(b,p))/D,(aa*dot(b,p)-ab*dot(a,p))/D
    c=[np.stack([1-v-w,v,w],1)];ok=[(c[0]>=0).all(1)]
    for i,j in ((0,1),(0,2),(1,2)): e=T[:,j]-T[:,i];t=np.clip(dot(q-T[:,i],e)/np.maximum(dot(e,e),1e-9),0,1);k=np.zeros((len(T),3));k[:,i],k[:,j]=1-t,t;c.append(k);ok.append(np.ones(len(T),bool))
    c=np.stack(c);d=np.where(ok,np.linalg.norm((c[...,None]*T).sum(2)-q,axis=2),1e9);k=d.argmin(0);i=np.arange(len(T));return c[k,i],d[k,i]
def home(Q,U,F,C):
    """точки позы Q → где они в стойке: доля вдоль кости и отступ от неё те же. U, F — стойка с опущенным хвостом. Вторым — у каких точек пара в стойке есть (перед и стопы: там сетку не прореживали) и сколько до неё было"""
    R,tail=posed(U,F,C);W=Q.copy();mv=np.nonzero(cKDTree(U).query(Q)[0]>.15)[0];G=F[~tail[F].any(1)];TR,TU=R[G],U[G];side=np.sign(TU[:,:,0].mean(1));norm=lambda T:(lambda n:n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9))(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]));NR,NU=norm(TR),norm(TU)
    for i in mv:                                                   # нога могла подойти к другой вплотную: ищем только на своей стороне
        k=np.nonzero(side==np.sign(Q[i,0]))[0] if abs(Q[i,0])>12 else np.arange(len(G));c,d=nearest(Q[i],TR[k]);j=int(d.argmin());t=k[j];W[i]=c[j]@TU[t]+d[j]*np.sign((Q[i]-c[j]@TR[t])@NR[t])*NU[t]
    left=np.nonzero(cKDTree(Q).query(U)[0]>.15)[0];left=left[~tail[left]];gap=0
    for m in (Q[mv,2]>70,(Q[mv,2]<=70)&(Q[mv,1]<50)):
        i=mv[m]
        if not len(i): continue
        a,b=linear_sum_assignment(np.linalg.norm(W[i][:,None]-U[left][None],axis=2));d=np.linalg.norm(W[i[a]]-U[left[b]],axis=1);gap=max(gap,d.max());W[i[a]]=U[left[b]]
    for s in (-1,1):                                               # стопа в позе ложится на пол чуть иначе, чем в стойке: её низ считаем от пола позы, иначе «Высота лап» отрывает лапу от пола или топит
        for e in (-1,1):
            i=mv[(W[mv,0]*s>0)&(W[mv,2]*e>0)&(Q[mv,1]<24)]
            if len(i): W[i,1]+=ss(24,4,Q[i,1])*(W[i,1].min()+Q[i,1]-Q[i,1].min()-W[i,1])
    return W,gap

# ---------- сборка
def build():
    HV=rd('hvosty.json');B=rd('models/bonya-25.json');rim=mesh(B)[0][B['hv']]+UP;L=HV['25']['live'];assert not L['P'];raw=np.array(HV['sabre']).reshape(-1,3);gaps=[]
    live={**L,'V':num(np.array(L['V']).reshape(-1,3)+UP)}          # круп у «Было» тот же, что у тела 25, и край хвоста из тех же девятнадцати точек — в позах они только сдвинуты
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable,os.path.join(HERE,'mkvar.py'),tmp,*(f'was-{l}-sabre-orig' for l in LEGS[1:])],check=True,stdout=subprocess.DEVNULL);POSE={l:json.load(open(f'{tmp}/var-was-{l}-sabre-orig.json',encoding='utf8')) for l in LEGS[1:]}
    for m in MODELS:
        U,G=mesh(rd(name(m,'asis','down')));own=None                # own — собственный, опущенный хвост: в позах те же точки
        for l in LEGS:
            for t in TAILS:
                M=rd(name(m,l,t));V,F=mesh(M);n=len(V)
                if t=='sabre': tl=match(V,raw);body=V[np.setdiff1d(np.arange(n),tl)]
                elif t=='down' and own is not None: tl=np.sort(match(V,own))
                else: tl=np.nonzero(cKDTree(body).query(V)[0]>.15)[0];own=V[tl] if t=='down' else own
                tl=np.array(tl);o=np.r_[np.setdiff1d(np.arange(n),tl),tl];new=np.empty(n,int);new[o]=np.arange(n);a=n-len(tl);F=new[F];zad=(F>=a).any(1);F=np.r_[F[~zad],F[zad]];V=V[o]
                if l=='asis': W=V
                else: W=V.copy();W[:a],g=home(V[:a],U,G,POSE[l]);gaps.append(g)
                Z=np.array(M['V'],dtype=object).reshape(-1,3)[o].ravel().tolist()      # числа — как были в файле
                put=dict(V=Z,F=F.ravel().tolist(),hv=match(V[:a],rim).tolist(),tail=[a,len(tl)],telo='bylo',pol=-50,hvost=[50,0],ot=num(V-W+UP),**morda.rot(W,F,'prezh'),nos=morda.nos(W),**({**START,'live':{**live,'cut':int(zad.sum())}} if t=='sabre' else {}))
                with open(OUT+name(m,l,t),'w',newline='\n') as w: json.dump(put,w,separators=(',',':'))
    print('точки перед и стоп в позах: до своей точки в стойке было не дальше %.1f мм'%max(gaps))

# ---------- проверка: читаем с диска, как страница
def check():                                                       # общие точки позы и стойки — до 5 мм; подошва — до 8: её низ отсчитан от пола позы (home)
    bad=[];ok=lambda c,s:c or bad.append(s);key=lambda V,F:sorted(tuple(sorted(map(tuple,V[f].tolist()))) for f in F);edges=lambda F:{(int(a),int(b)) for t in F for a,b in zip(t,np.roll(t,-1))}
    for m in MODELS:
        st={t:mesh(rd(name(m,'asis',t)))[0] for t in TAILS}
        for l in LEGS:
            for t in TAILS:
                what=f'{m} {l} {t}';M=rd(name(m,l,t));V,F=mesh(M);a,n=M['tail'];tl=(F>=a).any(1);k=int(tl.sum());W=V-np.array(M['ot']).reshape(-1,3)+UP
                ok(a+n==len(V) and tl[-k:].all() and not tl[:-k].any() and len(set(M['hv']))==20 and max(M['hv'])<a,what+': порядок точек, граней или край хвоста')
                ok(set(F[tl].ravel().tolist())-set(range(a,a+n))<=set(M['hv']) or t=='down',what+': хвост держится не за край')
                ok((M['telo'],M['pol'],M['hvost'],{k:M[k] for k in START if k in M},'live' in M)==('bylo',-50,[50,0],*((START,True) if t=='sabre' else ({},False))),what+': поля')
                ok({k:M[k] for k in ('guba','gubyDo') if k in M}==morda.rot(W,F,'prezh') and M.get('nos')==morda.nos(W),what+': край губы или верх носа')
                e=edges(F);ok(all((b,c) in e for c,b in e),what+': открытые рёбра')
                d=cKDTree(st[t]).query(W)[0];near=(V[:,2]>70)|(V[:,1]<50)|(V[:,2]>-120)
                pol=V[:,1]<24;ok(d.max()<=.01 if l=='asis' else d[near&~pol].max()<=5 and d[pol].max()<=8,f'{what}: в стойке точка в {d[near].max():.1f} мм от своей')
                ok(all(W[(W[:,0]*s>0)&(W[:,2]*e>0)&(V[:,1]<20)&(np.arange(len(V))<a),1].max()<45 for s in (1,-1) for e in (1,-1)),what+': стопа в стойке не внизу')
                if t!='sabre': continue
                L=M['live'];c=np.array(L['F']).reshape(-1,3);hv=np.array(M['hv']);Q=np.vstack([V,np.array(L['V']).reshape(-1,3)]);H=np.r_[F[:len(F)-L['cut']],np.where(c<0,hv[np.clip(-1-c,0,19)],len(V)+c)];e=edges(H)
                ok(L['cut']==k and all((b,c_) in e for c_,b in e),what+': дыра в крупе под хвостом «ползунками»');x,y=len(inter(Q,H)),len(inter(V,F[:-k]));ok(x<=y,f'{what}: у заплатки крупа пересечений {x-y}')
    print('файлов',len(MODELS)*len(LEGS)*len(TAILS));[print('НЕ ТАК:',b) for b in bad];return not bad

if __name__=='__main__':
    if sys.argv[1:]!=['check']: build()
    sys.exit(0 if check() else 1)
