# Стык головы и тела (#288): плоскость ошейника через горло, наклон 42° (как AT и TILT у ошейника «Бони 3»), на срезе шеи 12 точек — по 6 на половину.
# Эти точки одинаковы у всех голов и тел, поэтому любая голова встаёт на любое тело. python tools/bonya/styk.py — проверка
import json,struct,numpy as np
AT=np.array([0,591.,452.]);TILT=np.radians(42);NRM=np.array([0,np.cos(TILT),np.sin(TILT)]);UP=np.array([0,np.sin(TILT),-np.cos(TILT)])
GLB='workshop-m3k8w/models/bonya/bonya-30.glb'
RING=dict(R1=(27.1,-5.6),R2=(66.7,23.3),R3=(92.4,66.9),R4=(93.2,116.4),R5=(70.4,179.8),R6=(23.8,225.1))   # x и место вдоль среза от горла к холке, мм: отрезки идут по середине настоящего среза, он гуляет вокруг них на ±3,4 мм
# Направляющие: насколько грань у каждого ребра стыка наклонена к срезу, градусы. Голова и тело держатся к ней в пределах 7,5° — тогда перелом у любой пары не больше 15°.
# Шея у стыка самая тонкая: к голове её расширяет воротник (−12…13°), к груди — грудь и холка (5…32°), направляющая посередине
GUIDE=(("R1'",'R1',20.6),('R1','R2',8.6),('R2','R3',-0.4),('R3','R4',0),('R4','R5',4.3),('R5','R6',9.3),('R6',"R6'",11.8));LIM=7.5
def guides():                                   # ребро → (середина, нормаль среза наружу, наклон)
    R=ring();R|={k+"'":p*[-1,1,1] for k,p in R.items()};out={}
    for a,b,t in GUIDE:
        for f in ('',"'"):
            x,y=[(k+f).replace("''","") for k in (a,b)]
            if frozenset((x,y)) in out: continue
            e=R[y]-R[x];m=np.cross(e/np.linalg.norm(e),NRM);c=(R[x]+R[y])/2;m*=np.sign(m@(c-AT-UP*108));out[frozenset((x,y))]=(c,m,t)
    return out
def ring(): return {k:np.array([x,0,0])+AT+UP*s for k,(x,s) in RING.items()}
def glb(fn=GLB):                                # точки и треугольники простого GLB (одна сетка, без сжатия)
    b=open(fn,'rb').read();n=struct.unpack('<I',b[12:16])[0];J=json.loads(b[20:20+n]);o=20+n+8;p=J['meshes'][0]['primitives'][0]
    def acc(i): a=J['accessors'][i];v=J['bufferViews'][a['bufferView']];T={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']];k={'SCALAR':1,'VEC3':3}[a['type']];return np.frombuffer(b,T,a['count']*k,o+v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,k)
    V=acc(p['attributes']['POSITION']).astype(float);F=acc(p['indices']).ravel().astype(int) if 'indices' in p else np.arange(len(V))
    q,i=np.unique(np.round(V,3),axis=0,return_inverse=True);return q,i.ravel()[F].reshape(-1,3)
def cut(V,F):                                   # разрезать по плоскости стыка → (голова, тело), каждая — (точки, треугольники), края открыты
    h=(V-AT)@NRM;W=[list(v) for v in V];new={};out=([],[])
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in new: t=h[a]/(h[a]-h[b]);new[k]=len(W);W.append(V[a]*(1-t)+V[b]*t)
        return new[k]
    for f in F:
        s=[h[i]>=0 for i in f]
        if all(s): out[0].append(list(f));continue
        if not any(s): out[1].append(list(f));continue
        k=next(i for i in range(3) if s[i]!=s[i-1] and s[i]!=s[(i+1)%3]);a,b,c=f[k],f[(k+1)%3],f[(k+2)%3];p,q=mid(a,b),mid(a,c);one,two=(0,1) if s[k] else (1,0)
        out[one].append([a,p,q]);out[two].extend([[p,b,c],[p,c,q]])
    W=np.array(W);return tuple((W,np.array(o)) for o in out)
if __name__=='__main__':
    import sys;sys.path[:0]=['tools/bonya'];from plity import *
    V,F=glb();print('Боня 4:',len(V),'точек',len(F),'граней, габарит',np.ptp(V,0).round(1));H,B=cut(V,F);print('голова',len(H[1]),'тело',len(B[1]))
    R=ring();P=np.array(list(R.values()));q,_,_,d=closest(V[F],P);print('точки стыка до поверхности:',dict(zip(R,d.round(2))));L=np.r_[P,P[::-1]*[-1,1,1]]
    X=[]                                        # щель: насколько 12 отрезков отходят от настоящего среза
    for i in range(len(L)): X+=[L[i-1]+(L[i]-L[i-1])*t for t in np.linspace(0,1,12)]
    print('отрезки стыка до поверхности: хуже всех %.1f мм'%closest(V[F],np.array(X))[3].max())
