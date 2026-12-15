# blender -b -P step_blender.py -- in.json variant.json out.json [file.blend]
# скелет ног и хвоста в Blender; поза задаётся точками суставов в боковой плоскости (z вперёд, y вверх)
import bpy,sys,json,numpy as np
from mathutils import Matrix,Vector
a=sys.argv[sys.argv.index('--')+1:];M=json.load(open(a[0]));C=json.load(open(a[1],encoding='utf8'))
V=np.array(M['V'],float).reshape(-1,3);F=np.array(M['F'],int).reshape(-1,3)
K={};idx=np.array([K.setdefault(tuple(np.round(v,2)),len(K)) for v in V]);n=len(K);U=np.zeros((n,3));U[idx]=V;G=idx[F]
UV=np.array(M['T'],float).reshape(-1,2)[F]
ss=lambda e0,e1,x:(lambda t:t*t*(3-2*t))(np.clip((x-e0)/(e1-e0),0,1))
x,y,z=U.T.copy()
# --- метки: заливка от лап и от кончика хвоста ниже Y0
nb=[set() for _ in range(n)]
for t in G:
    for i in range(3): nb[t[i]].update((t[(i+1)%3],t[(i+2)%3]))
def flood(seed,ok):
    s=set(seed);q=list(seed)
    while q:
        for j in nb[q.pop()]:
            if j not in s and ok[j]: s.add(j);q.append(j)
    r=np.zeros(n,bool);r[list(s)]=True;return r
Y0=345
tail=flood([int(np.argmin(np.where((abs(x)<25)&(z<-500),y,1e9)))],(y<Y0)&(z<-380))
leg={s:flood([int(np.argmin(np.where((x*s>50)&(z<-400),y,1e9)))],(y<Y0)&(z<-150)) for s in (-1,1)}
print('хвост',tail.sum(),'ноги',leg[-1].sum(),leg[1].sum(),'пересечение',(tail&(leg[1]|leg[-1])).sum())
NB=[np.array(sorted(q)) for q in nb]
def taubin(U,w,it):                                               # сглаживание без усадки
    U=U.copy()
    for _ in range(it):
        for l in (.55,-.57): U+=l*w[:,None]*(np.array([U[q].mean(0) for q in NB])-U)
    return U
if C.get('smooth'):
    w=(leg[1]|leg[-1])*ss(55,95,y)+(~tail&~leg[1]&~leg[-1]&(z<-200)&(abs(x)>45))*ss(440,350,y);U=taubin(U,np.clip(w,0,1),C['smooth']);x,y,z=U.T.copy()
# хвост выше Y0: полоса по центру сзади
tw=np.where(tail,1.0,0.0);up=(~tail)&(y>=Y0-60)&~leg[1]&~leg[-1]
zb=np.interp(y,[330,400,440,480,520,560,600],[-440,-432,-430,-425,-420,-410,-380])      # передняя граница хвоста
tw=np.where(up,ss(600,430,y)*ss(62,36,abs(x))*ss(zb+25,zb-15,z),tw)
W={}                                                            # кость -> вес
def chain(name,S,T,nrm,rad,w,sc):
    """S,T — суставы; nrm — нормали плоскостей раздела; w — вес цепи"""
    S=np.array(S,float);T=np.array(T,float);k=len(S)-1;s=[np.ones(n)]
    for i in range(1,k):
        d=np.array(nrm[i-1],float);d/=np.linalg.norm(d);s.append(ss(-rad[i-1],rad[i-1],(z-S[i,0])*d[0]+(y-S[i,1])*d[1]))
    for i in range(k):
        q=w.copy()
        for j in range(i+1): q=q*s[j]
        if i+1<k: q=q*(1-s[i+1])
        W[name+str(i)]=(q,S[i],S[i+1],T[i],T[i+1],sc[i])
HS=[[-330,500],[-315,330],[-488,212],[-517,115],[-500,55],[-440,15]];HN=[[-.25,-.97],[-.5,-.87],[0,-1],[.2,-1]];HR=[60,34,26,20]
for s,nm in ((-1,'зад_бл_'),(1,'зад_дал_')):
    w=np.where(leg[s],1.0,0.0);o=(~leg[s])&~tail&(x*s>0);w=np.where(o,ss(560,350,y)*ss(14,48,x*s)*ss(-165,-260,z)*(1-tw),w)
    if nm in C['legs']: chain(nm,HS,C['legs'][nm],HN,([60,56,30,20] if s>0 else [60,40,26,20]),w,C.get('thick',[1,1,1.1,1.15,1.15]))
FS=[[245,540],[234,390],[226,110],[275,45],[335,15]];FN=[[0,-1],[.3,-1],[.6,-.8]];FR=[70,26,20]
for s,nm in ((-1,'пер_бл_'),(1,'пер_дал_')):
    w=ss(560,400,y)*ss(12,45,x*s)*ss(70,190,z)*ss(430,330,z)
    if nm in C['legs']: chain(nm,FS,C['legs'][nm],FN,FR,w,C.get('thickF',[1,1,1.05,1.12]))
TS=[[-440,540],[-478,420],[-510,310],[-545,205],[-572,125]]
if 'tail' in C: chain('хвост',TS,C['tail'],[[-.3,-.95]]*3,[55,50,45],tw,C['tailw'])
# --- арматура
bpy.ops.wm.read_factory_settings(use_empty=True)
B=lambda p:Vector((p[0],-p[2],p[1]))                              # x, y вверх, z вперёд → Blender (z вверх, морда на -y)
me=bpy.data.meshes.new('овчарка');me.from_pydata([B(p) for p in U],[],G.tolist());ob=bpy.data.objects.new('овчарка',me);bpy.context.collection.objects.link(ob)
ar=bpy.data.armatures.new('скелет');ao=bpy.data.objects.new('скелет',ar);bpy.context.collection.objects.link(ao);bpy.context.view_layer.objects.active=ao
xb=lambda nm:0 if nm[0]=='х' else (-85 if '_бл_' in nm else 85)
bpy.ops.object.mode_set(mode='EDIT')
b=ar.edit_bones.new('тело');b.head=B((0,500,-200));b.tail=B((0,600,200))
for nm,(q,s0,s1,t0,t1,sc) in W.items(): b=ar.edit_bones.new(nm);b.head=B((xb(nm),s0[1],s0[0]));b.tail=B((xb(nm),s1[1],s1[0]))
bpy.ops.object.mode_set(mode='POSE')
tot=sum((q for q,*_ in W.values()),np.zeros(n));vg=ob.vertex_groups.new(name='тело')
for i in range(n):
    if tot[i]<1-1e-6: vg.add([i],float(max(0,1-tot[i])),'REPLACE')
for nm,(q,*_) in W.items():
    g=ob.vertex_groups.new(name=nm)
    for i in np.nonzero(q>1e-5)[0]: g.add([int(i)],float(q[i]),'REPLACE')
for nm,(q,s0,s1,t0,t1,sc) in W.items():
    # сегмент s0→s1 в t0→t1: поворот в боковой плоскости, растяжение вдоль, толщина поперёк
    us=(s1-s0);ls=np.linalg.norm(us);us/=ls;ut=(t1-t0);lt=np.linalg.norm(ut);ut/=lt;k=lt/ls
    ps=np.array([-us[1],us[0]]);pt=np.array([-ut[1],ut[0]]);A=k*np.outer(ut,us)+sc*np.outer(pt,ps);d=np.array(t0)-A@np.array(s0)
    X=xb(nm)*(1-sc)+(C.get('dx',{}).get(nm[:-1],0));R=Matrix(((sc,0,0,X),(0,A[0,0],-A[0,1],-d[0]),(0,-A[1,0],A[1,1],d[1]),(0,0,0,1)))
    pb=ao.pose.bones[nm];pb.matrix=R@pb.bone.matrix_local
    bpy.context.view_layer.update();e=(pb.matrix-(R@pb.bone.matrix_local));m=max(abs(v) for r in e for v in r)
    if m>.05: print('!! кость',nm,'сдвиг разошёлся на',round(m,2))
md=ob.modifiers.new('скелет','ARMATURE');md.object=ao
bpy.ops.object.mode_set(mode='OBJECT');bpy.context.view_layer.update()
ev=ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data;P=np.array([[v.co.x,v.co.z,-v.co.y] for v in ev.vertices])
# --- форма корпуса: спина/круп/загривок, воротник
x,y,z=U.T
def smooth(D,it,keep=None):                                       # сдвиг размывается по соседям — без ступенек
    for _ in range(it): D=.4*D+.6*np.array([D[list(nb[i])].mean(0) for i in range(n)])
    return D
D=np.zeros((n,3))
if 'back' in C:                                                   # спина и загривок: верхняя линия тянется к заданной
    tz,ty=map(np.array,zip(*C['top0']));wz,wy=map(np.array,zip(*C['back']));d=np.interp(z,wz,wy)-np.interp(z,tz,ty)
    D[:,1]+=d*ss(190,20,np.interp(z,tz,ty)-y)*ss(-500,-440,z)*ss(470,425,z)*ss(80,55,(abs(x)-30)*(z>380))
if 'ruff' in C:
    q=(z-250)*.7+(y-640)*.71;D[:,0]+=np.sign(x)*C['ruff']*ss(-70,130,q)*ss(300,225,q)*ss(8,70,abs(x))*ss(910,850,y)*ss(130,230,z)
if 'chest' in C: D[:,0]+=x*C['chest']*ss(300,440,y)*ss(800,640,y)*ss(-260,60,z)
face=ss(0,40,(z-520)*.95+(y-800)*.3)
D=smooth(D,3)*(1-face)[:,None];D[y<320]=0
if 'flank' in C:                                                  # бедро вперёд — закрыть клин в паху
    g=np.exp(-(((z+225)/75)**2+((y-400)/75)**2))*ss(15,45,abs(x))*ss(-330,-250,z);E=np.zeros((n,3));E[:,2]=C['flank'][0]*g;E[:,1]=C['flank'][1]*g;D+=smooth(E,1)
if 'muz' in C:                                                    # морда глубже: только низ морды и челюсть
    m=ss(585,640,z);E=np.zeros((n,3));ax=np.interp(z,[560,735],[842,803]);E[:,1]=np.where(y<ax,(y-ax)*C['muz']*m,(y-ax)*C['muz']*.3*m);D+=E
P+=D
for nm,T in C['legs'].items():                                    # скакательный сустав: убрать уступ спереди
    if nm[0]!='з': continue
    sd=-1 if '_бл_' in nm else 1;c=np.array(T[2]);m=leg[sd];w=m*np.exp(-(((P[:,2]-c[0]-14)/62)**2+((P[:,1]-c[1]+18)/62)**2)/1.0);w=np.where(w>.15,np.minimum(1,w*1.3),0);P=taubin(P,w,C.get('hock',7))
if C.get('shelf'):
    ws=np.clip(ss(300,360,y)*ss(600,520,y)*ss(-20,70,z)*ss(430,370,z)*ss(25,50,abs(x)),0,1);Q=P.copy()
    for _ in range(C['shelf']): Q+=.6*ws[:,None]*np.array([1,.35,.35])*(np.array([Q[q].mean(0) for q in NB])-Q)
    P=Q
# --- «Овчарка плюс 2» (план 2026-12-13): живот, плечо, профиль передних ног, пятка. Ключей нет — вариант как раньше
fore=np.maximum(0,ss(560,400,y)*ss(12,45,abs(x))*ss(70,190,z)*ss(430,330,z));hindw=np.where(leg[1]|leg[-1],1.0,ss(560,350,y)*ss(14,48,abs(x))*ss(-165,-260,z)*(1-tw))
if 'belly' in C:                                                  # нижняя линия вниз: [z, на сколько]
    q,d=map(np.array,zip(*C['belly']));yb=np.interp(z,[-223,-74,27,90,164,230],[428,369,348,334,342,361]);E=np.zeros((n,3))
    E[:,1]=-np.interp(z,q,d,left=0,right=0)*ss(190,40,y-yb)*(1-ss(.55,1,np.clip(fore+hindw,0,1)))*(~tail);P+=smooth(E,1)
if 'arm' in C:                                                    # плечо от линии груди: [y, вперёд]
    q,d=map(np.array,zip(*C['arm']));E=np.zeros((n,3));E[:,2]=np.interp(P[:,1],q,d,left=0,right=0)*ss(285,350,P[:,2])*ss(15,40,abs(x))*ss(0,.3,fore)*np.where(x>0,1,.3);P+=E
for nm,(cz,pr) in C.get('prof',{}).items():                       # ширина передней ноги по высоте: cz [y, ось z], pr [y, множитель, сдвиг вперёд, множитель по x]
    sd=-1 if '_бл_' in nm else 1;m=(x*sd>12)&(fore>.45)&(P[:,1]<420)&(P[:,2]>150);cy,cc=map(np.array,zip(*cz));py,pf,ps_,px=map(np.array,zip(*pr));h=P[:,1]
    xm=P[m&(h>60)&(h<320),0].mean();c=np.interp(h,cy,cc);w=m*ss(415,350,h)
    P[:,2]+=w*((P[:,2]-c)*(np.interp(h,py,pf)-1)+np.interp(h,py,ps_));P[:,0]+=w*(P[:,0]-xm)*(np.interp(h,py,px)-1)
if 'elbow' in C:                                                  # локоть: задняя точка назад и наружу
    ez,ey,db,dx_=C['elbow']
    for sd in (-1,1):
        g=np.exp(-(((P[:,2]-ez)/38)**2+((P[:,1]-ey)/42)**2))*(P[:,0]*sd>62);P[:,2]-=db*g;P[:,0]+=sd*dx_*g
for nm,(dz,dy,fb,ff,rad,fx) in C.get('heel',{}).items():          # скакательный сустав: растяжка по биссектрисе назад (fb) и вперёд (ff)
    sd=-1 if '_бл_' in nm else 1;T=[np.array(t,float) for t in C['legs'][nm]];c=T[2];e=-((T[1]-c)/np.linalg.norm(T[1]-c)+(T[4]-c)/np.linalg.norm(T[4]-c));e/=np.linalg.norm(e);c=c+[dz,dy]
    q=P[:,[2,1]]-c;g=leg[sd]*np.exp(-((q**2).sum(1)/rad**2));t=q@e;k=g*np.where(t>0,t*(fb-1),t*(ff-1));xm=P[leg[sd]&(abs(P[:,1]-c[1])<60),0].mean()
    P[:,2]+=k*e[0];P[:,1]+=k*e[1];P[:,0]+=g*(P[:,0]-xm)*(fx-1)
for nm,(it_,w_) in C.get('crease',{}).items():                    # сгиб спереди сустава: сгладить уступ
    sd=-1 if '_бл_' in nm else 1;T=[np.array(t,float) for t in C['legs'][nm]];c=T[2];e=-((T[1]-c)/np.linalg.norm(T[1]-c)+(T[4]-c)/np.linalg.norm(T[4]-c));e/=np.linalg.norm(e);q=P[:,[2,1]]-c;w=leg[sd]*ss(5,-22,q@e)*np.exp(-((q**2).sum(1)/58**2))*w_
    for _ in range(it_): P=P+w[:,None]*(np.array([P[k].mean(0) for k in NB])-P)
for nm,(k_,t0_,t1_) in C.get('ach',{}).items():                  # голень сзади над пяткой уже
    sd=-1 if '_бл_' in nm else 1;T=[np.array(t,float) for t in C['legs'][nm]];u_=T[2]-T[1];l_=np.linalg.norm(u_);u_/=l_;nn=np.array([-u_[1],u_[0]]);nn=nn if nn[0]<0 else -nn;q=P[:,[2,1]]-T[1];t=q@u_/l_;p_=q@nn
    k=-p_*(p_>0)*k_*ss(t0_,(t0_+t1_)/2,t)*ss(t1_,(t0_+t1_)/2,t)*leg[sd];P[:,2]+=k*nn[0];P[:,1]+=k*nn[1]
for nm,h_ in C.get('tipheel',{}).items():
    sd=-1 if '_бл_' in nm else 1;T=[np.array(t,float) for t in C['legs'][nm]];c=T[2];e=-((T[1]-c)/np.linalg.norm(T[1]-c)+(T[4]-c)/np.linalg.norm(T[4]-c));e/=np.linalg.norm(e);t=np.where(leg[sd]&(abs(P[:,1]-c[1])<60),(P[:,[2,1]]-c)@e,-1e9)
    i_=int(np.argmax(t));g=leg[sd]*np.exp(-((P-P[i_])**2).sum(1)/22**2);print('пятка',nm,P[i_].round().tolist());P[:,2]+=g*h_*e[0];P[:,1]+=g*h_*e[1]
if 'slim' in C:                                                   # «Боня»: грудь уже, передние ноги идут за ней; голова и круп на месте
    q=C['slim'];P[:,0]*=1-q['w']*ss(800,640,y)*ss(-260,60,z)*ss(540,470,z)
    P[:,2]-=q['prow']*ss(330,420,z)*ss(330,400,y)*ss(720,600,y)*ss(540,470,z)
# --- лапы на землю; ноги не трогали — и лапы как в исходной сетке (задние у неё на 6 мм выше)
for s in (-1,1) if C['legs'] else ():
    for f,c in ((1,z>150),(0,z<-380)):
        m=(x*s>30)&(y<140)&c&~tail;g=P[m,1].min();P[:,1]-=np.where(m,g*ss(140,60,y),0)
if C.get('len'):                                                  # корпус длиннее: растяжка между передними и задними ногами
    P[:,2]-=C['len']*np.clip((130-P[:,2])/300,0,1)
# --- новая топология: хвост, крупные грани, выгрузка с UV
import bmesh
R0=U
def mk(name,P,G,uv):
    m=bpy.data.meshes.new(name);m.from_pydata([B(p) for p in P],[],[list(map(int,t)) for t in G]);l=m.uv_layers.new(name='UV')
    for k,q in enumerate(np.asarray(uv).reshape(-1,2)): l.data[k].uv=q
    o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);return o
def ap(o):                                                        # применить модификаторы
    d=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.modifiers.clear();o.data=d
keep=np.ones(len(G),bool)
if 'loft' in C or 'tail2' in C:                                  # старый хвост убрать, дыру закрыть
    u0=R0;X_=abs(u0[:,0]);tv=tail|((~leg[1])&(~leg[-1])&(((X_<48)&(u0[:,1]>250)&(u0[:,1]<465)&(u0[:,2]<-440))|((X_<45)&(u0[:,1]>250)&(u0[:,1]<380)&(u0[:,2]<-418))))
    keep=tv[G].sum(1)==0;print('хвост: вершин',int(tv.sum()),'граней снято',int((~keep).sum()))
def zip_(A,B,X):                                                 # полоса между двумя ломаными (номера вершин): самые короткие перемычки
    a_,b_=len(A),len(B);D_=np.full((a_,b_),1e18);S_={};D_[0,0]=0;L_=lambda i,j:np.linalg.norm(X[i]-X[j])+1e-3
    for i in range(a_):
        for j in range(b_):
            if i and D_[i-1,j]+L_(A[i],B[j])<D_[i,j]: D_[i,j]=D_[i-1,j]+L_(A[i],B[j]);S_[i,j]=(i-1,j)
            if j and D_[i,j-1]+L_(A[i],B[j])<D_[i,j]: D_[i,j]=D_[i,j-1]+L_(A[i],B[j]);S_[i,j]=(i,j-1)
    o=[];i,j=a_-1,b_-1
    while (i,j)!=(0,0):
        k=S_[i,j];t=(A[k[0]],A[i],B[j]) if k[0]<i else (A[i],B[k[1]],B[j])
        if len(set(t))==3: o.append(t)
        i,j=k
    return o
def loop_(F_):                                                    # граница вырезанного куска одним обходом
    e=[(t[i],t[(i+1)%3]) for t in F_ for i in range(3)];s_=set(map(tuple,e));nx={};q=[k for k in e if (k[1],k[0]) not in s_]
    for a_,b_ in q: assert a_ not in nx,'край касается сам себя';nx[a_]=b_
    r=[q[0][0]]
    while nx[r[-1]]!=r[0]: r.append(nx[r[-1]])
    assert len(r)==len(q),'дыра не одна: %d из %d'%(len(r),len(q));return r
def halves(r,X,i0,i1):                                            # обход → две ломаные от i0 до i1
    k=r.index(i0);r=r[k:]+r[:k];j=r.index(i1);return r[:j+1],[r[0]]+r[j:][::-1]
P2,G2,UV2=P.copy(),G[keep].copy(),UV[keep].copy();TAIL2=None
if 'keel' in C:                                                   # живот: средняя полоса заново, снизу пряди
    c=P2[G2];X_=abs(c[:,:,0]).max(1);sel=(X_<62)&(c[:,:,2].min(1)>C['keel']['z'][0])&(c[:,:,2].max(1)<C['keel']['z'][1])&(c[:,:,1].max(1)<450)&(abs(c[:,:,0]).min(1)<3)
    r=loop_(G2[sel].tolist());i0=max((i for i in r if abs(P2[i,0])<6),key=lambda i:P2[i,2]);i1=min((i for i in r if abs(P2[i,0])<6),key=lambda i:P2[i,2]);Ka,Kb=halves(r,P2,i0,i1)
    print('живот: снято',int(sel.sum()),'край',len(r),'концы',P2[i0].round().tolist(),P2[i1].round().tolist());uv0=UV2[sel].mean(1)[0]
    k0=len(P2);P2=np.vstack([P2,[[0,q[1],q[0]] for q in C['keel']['p']]]);Kc=[i0]+list(range(k0,len(P2)))+[i1];N=zip_(Ka,Kc,P2)+zip_(Kb,Kc,P2)
    G2=np.vstack([G2[~sel],N]);UV2=np.concatenate([UV2[~sel],np.repeat(np.repeat(uv0[None],3,0)[None],len(N),0)]);print('живот: новых граней',len(N))
ob2=mk('Овчарка плюс',P2,G2,UV2)
if 'tail2' in C:                                                  # один вырез: старый хвост, карман под ним и место корня; сшивка с новым хвостом и промежностью
    Q=C['tail2'];RT=Q.get('root');q0=UV[tail[G].all(1)].reshape(-1,2).mean(0);X,H,W2=P2,G2,UV2   # RT — сшивка «Было» и «Бони» (ключ только у их хвостов): прежние модели идут как раньше
    iv=(abs(X[:,0])<Q['cut'][0])&(X[:,1]>Q['cut'][1])&(X[:,1]<Q['cut'][2])&(X[:,2]<-380);sel=iv[H].any(1);bpy.data.objects.remove(ob2)
    if RT:                                                        # вырез одним куском: вершина у края коробки, все соседи которой снаружи, снимала свой веер граней отдельной дыркой — такие куски возвращаем
        Rf=np.vstack([G[~keep],H[sel]]);fi=np.r_[np.full(int((~keep).sum()),-1),np.nonzero(sel)[0]];pa=list(range(len(Rf)));em={}
        def fd(a_):
            while pa[a_]!=a_: pa[a_]=pa[pa[a_]];a_=pa[a_]
            return a_
        for f_,t in enumerate(Rf.tolist()):
            for i_ in range(3): ed=frozenset((t[i_],t[(i_+1)%3]));pa[fd(f_)]=fd(em.setdefault(ed,f_))
        cm=np.array([fd(f_) for f_ in range(len(Rf))]);assert (cm[fi<0]==cm[0]).all(),'старый хвост снят несколькими кусками'
        lone=(cm!=cm[0])&(fi>=0);bk=fi[lone];sel[bk]=False         # lone — грани коробки вне куска со старым хвостом
        if len(bk): pz=np.unique(cm[lone],return_counts=True)[1];print('корень: вернул граней',len(bk),'кусками',pz.tolist());assert pz.max()<=12,'вырез не связан со старым хвостом: кусок %d граней'%pz.max()
    e=[(t[i_],t[(i_+1)%3]) for t in H[~sel].tolist() for i_ in range(3)];cn={}
    for k in e: cn[frozenset(k)]=cn.get(frozenset(k),0)+1
    op=[k for k in e if cn[frozenset(k)]==1];nx={}
    for a_,b_ in op: assert a_ not in nx,'край касается сам себя: %s'%X[a_];nx[a_]=b_
    r=[max(nx,key=lambda i_:X[i_,1])]
    while nx[r[-1]]!=r[0]: r.append(nx[r[-1]])
    assert len(r)==len(op),'дыра не одна: %d из %d'%(len(r),len(op))
    print('корень: снято',int(sel.sum()),'край',[X[i_].round().astype(int).tolist() for i_ in r])
    AX=np.array(Q['ax'],float);tp=np.array(Q['tip'],float);ln=np.r_[0,np.cumsum(np.linalg.norm(np.diff(AX[:,:2],axis=0),axis=1))];LN=ln[-1];fs=np.linspace(0,1,200);cu=np.array([[np.interp(t*LN,ln,AX[:,k]) for k in range(4)] for t in fs])
    for _ in range(Q.get('sm',60)): cu[1:-1]=(cu[:-2]+cu[2:])/2*.6+cu[1:-1]*.4
    def sec(t):                                                   # центр, нормаль вверх, полувысота, полуширина
        c=np.array([np.interp(t,fs,cu[:,k]) for k in range(4)]);a0,a1=[np.array([np.interp(np.clip(t+h,0,1),fs,cu[:,k]) for k in range(2)]) for h in (-.04,.04)];d=(a1-a0)/np.linalg.norm(a1-a0);return c[:2],np.array([d[1],-d[0]]) if -d[0]>0 else -np.array([d[1],-d[0]]),c[2],c[3]
    def pt(t,ang,drop=0):
        c,nn,hh,hw=sec(t);g=np.radians(ang);s_=np.sin(g);v=c+nn*(s_*hh-drop);return [np.cos(g)*hw,v[1],v[0]]
    XX=X.tolist();add=lambda p:(XX.append(list(map(float,p))),len(XX)-1)[1];s0,s1=Q['s0'],Q['s1'];CH={}
    for up in ((1,0) if RT else ()):                              # верх и низ выреза — точки на средней линии, по ним край делится на стороны; у «Было» низ выреза — ребро поперёк x=0: делим его
        XA=np.array(XX);cand=[(XA[i_,1],k) for k,i_ in enumerate(r) if abs(XA[i_,0])<6]+[((XA[a_,1]+XA[b_,1])/2,k+.5) for k,(a_,b_) in enumerate(zip(r,r[1:]+r[:1])) if XA[a_,0]*XA[b_,0]<0 and min(abs(XA[a_,0]),abs(XA[b_,0]))>=6]   # (высота, место в петле): вершина на средней линии — целое, ребро поперёк неё — с половинкой
        k=(max(cand) if up else min(cand))[1]
        if k==int(k): continue
        k=int(k);a_,b_=r[k],r[(k+1)%len(r)];t_=XA[a_,0]/(XA[a_,0]-XA[b_,0]);m=add(XA[a_]+t_*(XA[b_]-XA[a_]));XX[m][0]=0.
        f_,i_=next((j,q) for j in np.nonzero(~sel)[0] for q in range(3) if (H[j][q],H[j][(q+1)%3])==(a_,b_));c3=H[f_][(i_+2)%3];w_=W2[f_].copy();wm=w_[i_]+t_*(w_[(i_+1)%3]-w_[i_])   # грань с этим ребром края, место ребра в ней
        H=np.vstack([H,[[m,b_,c3]]]);W2=np.concatenate([W2,[[wm,w_[(i_+1)%3],w_[(i_+2)%3]]]]);sel=np.r_[sel,False];H[f_]=[a_,m,c3];W2[f_]=[w_[i_],wm,w_[(i_+2)%3]];r.insert(k+1,m)
        print('корень:','верх' if up else 'низ','выреза — новая точка',np.round(XX[m]).astype(int).tolist())
    for a_,ts in Q['ch'].items():
        a_=int(a_);b0=s0+(s1-s0)*(1-np.sin(np.radians(a_)))/2
        for sg in ((1,) if abs(a_)==90 else (1,-1)): CH[(a_,sg)]=[add(pt(b0+(1-b0)*t if len(np.atleast_1d(t))==1 else b0+(1-b0)*t[0],(lambda g_:g_ if sg>0 else 180-g_)(a_+(0 if abs(a_)==90 or k_==0 else Q.get('jit',0)*(1 if (k_%2==0)==(a_>0) else -1))),0 if np.isscalar(t) else t[1])) for k_,t in enumerate(ts)]
    if RT:                                                        # промежность — по прямой от низа хвоста до низа выреза, точка через ~RT['pr'] мм (точки pr прежних моделей у «Было» ложатся впереди низа выреза — складка)
        e1=add([0,tp[1],tp[0]]);XA=np.array(XX);a3=XA[CH[(-90,1)][0]];b3=XA[min((i_ for i_ in r if abs(XA[i_,0])<6),key=lambda i_:XA[i_,1])];npr=max(0,int(round(np.linalg.norm(a3-b3)/RT['pr']))-1)   # a3 — низ хвоста, b3 — низ выреза (он же i1 ниже)
        PR=[add([0,*(a3+(b3-a3)*(j+1)/(npr+1))[1:]]) for j in range(npr)];ks=sorted({k[0] for k in CH},reverse=True);TG=[]
    else: e1=add([0,tp[1],tp[0]]);PR=[add([0,q[1],q[0]]) for q in Q['pr']];ks=sorted({k[0] for k in CH},reverse=True);TG=[]
    for sg in (1,-1):
        cc=[CH.get((a_,sg),CH.get((a_,1))) for a_ in ks]
        for a_,b_ in zip(cc,cc[1:]): TG+=zip_(a_+[e1],b_+[e1],np.array(XX))
        ring=[c_[0] for c_ in cc]+PR;XA=np.array(XX);cen=[i for i in r if abs(XA[i,0])<6];i0=max(cen,key=lambda i:XA[i,1]);i1=min(cen,key=lambda i:XA[i,1]);h=halves(r,XA,i0,i1);h=h[0] if (XA[h[0],0].mean()>0)==(sg>0) else h[1];TG+=zip_(h,ring+[i1],XA)
    H=np.vstack([H[~sel],TG]);W2=np.concatenate([W2[~sel],np.repeat(np.repeat(q0[None],3,0)[None],len(TG),0)]);print('хвост: новых граней',len(TG))
    XA=np.array(XX);rs=sorted({c_[0] for k,c_ in CH.items() if abs(k[0])!=90});nb_={i_:sorted({int(j_) for t in H if i_ in t for j_ in t}-{i_}) for i_ in rs}
    for _ in range(Q.get('rel',2)):                               # боковые точки корня — в плавную линию между крупом и хвостом
        nw_={i_:.4*XA[i_]+.6*XA[nb_[i_]].mean(0) for i_ in rs}
        for i_,q in nw_.items(): XA[i_]=q
    XX=XA.tolist();ob2=mk('Овчарка плюс',np.array(XX),H,W2)
if 'loft' in C:
    bm=bmesh.new();bm.from_mesh(ob2.data);bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    be=[e for e in bm.edges if e.is_boundary];r=bmesh.ops.triangle_fill(bm,edges=be,use_beauty=True);print('дыра: рёбер',len(be),'залито граней',sum(isinstance(g,bmesh.types.BMFace) for g in r['geom']))
    ul=bm.loops.layers.uv.active;q0=UV[tail[G].all(1)].reshape(-1,2).mean(0)
    for f in r['geom']:
        if isinstance(f,bmesh.types.BMFace):
            for l in f.loops: l[ul].uv=q0
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(ob2.data);bm.free()
    L=[[q[0]-C.get('len',0),*q[1:]] for q in C['loft']];C['tip'][0]-=C.get('len',0);K=C.get('sides',7);TP=[];TG=[]
    for i,(cz,cy,hh,hw) in enumerate(L):
        a0=np.array(L[max(i-1,0)][:2]);a1=np.array(L[min(i+1,len(L)-1)][:2]);t=(a1-a0)/np.linalg.norm(a1-a0);nn=np.array([-t[1],t[0]]);nn=nn if nn[1]>0 else -nn
        for k in range(K):
            g=2*np.pi*(k+(i%2)*.5)/K+np.pi/2;c=np.array([cz,cy])+nn*np.sin(g)*hh;TP.append([np.cos(g)*hw,c[1],c[0]])
    n_=len(L)
    for i in range(n_-1):
        for k in range(K):
            a_,b_=i*K+k,i*K+(k+1)%K;c_,d_=a_+K,b_+K
            TG+=[[a_,b_,c_],[b_,d_,c_]] if i%2==0 else [[a_,b_,d_],[a_,d_,c_]]
    e0=len(TP);TP.append([0,L[0][1],L[0][0]]);e1=len(TP);TP.append([0,C['tip'][1],C['tip'][0]])
    for k in range(K): TG.append([(k+1)%K,k,e0]);TG.append([(n_-1)*K+k,(n_-1)*K+(k+1)%K,e1])
    ot=mk('хвост',TP,TG,np.repeat(q0[None],3*len(TG),0))
    bm=bmesh.new();bm.from_mesh(ot.data);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(ot.data);bm.free()
    md=ob2.modifiers.new('b','BOOLEAN');md.operation='UNION';md.solver='EXACT';md.object=ot;ap(ob2);bpy.data.objects.remove(ot)
if C.get('dec'):                                                  # крупные грани на задних ногах (и на шве хвоста)
    g=ob2.vertex_groups.new(name='мелко')
    from mathutils.kdtree import KDTree
    kd=KDTree(n)
    for i_ in range(n): kd.insert(B(P[i_]),i_)
    kd.balance()
    for v in ob2.data.vertices:
        _,i_,d_=kd.find(v.co);X,Y_,Z=R0[i_];h=P[i_,1]
        w=float(ss(62,90,h)*ss(440,380,h)) if d_<1 and not tail[i_] and abs(X)>30 and Z<-120 else 0
        if w>0: g.add([v.index],w,'REPLACE')
    md=ob2.modifiers.new('d','DECIMATE');md.ratio=1-C['dec']/len(ob2.data.polygons);md.vertex_group='мелко';md.use_collapse_triangulate=True;k0=len(ob2.data.polygons);ap(ob2);print('граней',k0,'->',len(ob2.data.polygons))
bm=bmesh.new();bm.from_mesh(ob2.data);bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3]);bmesh.ops.dissolve_degenerate(bm,dist=.5,edges=bm.edges);bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>3]);bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
print('граней',len(bm.faces),'вершин',len(bm.verts),'открытых рёбер',sum(e.is_boundary for e in bm.edges),'не-многообразных',sum(not e.is_manifold for e in bm.edges))
bm.to_mesh(ob2.data);bm.free();me2=ob2.data;l=me2.uv_layers.active.data;D={};VV=[];TT=[];FF=[]
for p in me2.polygons:
    for li in p.loop_indices:
        c=me2.vertices[me2.loops[li].vertex_index].co;q=l[li].uv;key=(round(c.x,3),round(c.z,3),round(-c.y,3),round(q.x,5),round(q.y,5))
        if key not in D: D[key]=len(D);VV+=key[:3];TT+=key[3:]
        FF.append(D[key])
M['V'],M['T'],M['F']=VV,TT,FF;json.dump(M,open(a[2],'w'))
ob.hide_set(True);ob.hide_render=True
if len(a)>3: bpy.ops.wm.save_as_mainfile(filepath=a[3])
