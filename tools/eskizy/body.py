# «Было» с другими ногами и хвостом: корпус на месте, у корня хвоста нет излома. python body.py <id> … — смотрит .superpowers/eskizy/mesh-<id>.json
import sys,os,json,numpy as np
from scipy.spatial import cKDTree
from stance import mesh,PAGE
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
V0,_=mesh(HERE+'base.json')
def moved(V,legs,tail,muz):                                       # исходные точки вне разрешённых зон, от которых новая сетка дальше 1 мм
    x,y,z=V0.T;ok=np.zeros(len(V0),bool)
    if legs!='asis': ok|=(y<560)&(z<-120)                         # задние ноги и бёдра
    if legs in('step','step2'): ok|=(y<560)&(z>70)&(abs(x)>12)    # передние ноги
    if tail!='down': ok|=(abs(x)<90)&(z<-360)&(y<620)       # хвост и его корень
    if muz=='deep': ok|=z>560
    d=np.where(ok,0,cKDTree(V).query(V0)[0]);i=int(np.argmax(d));return (d>1).sum(),d[i],V0[i].round().astype(int).tolist()
def top(V,F,z):                                                   # верх силуэта сбоку на этом z
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);a,b=V[e[:,0]],V[e[:,1]];m=(a[:,2]<=z)&(b[:,2]>z);a,b=a[m],b[m]
    return (a[:,1]+(z-a[:,2])/(b[:,2]-a[:,2])*(b[:,1]-a[:,1])).max()
def kink(V,F):                                                    # наибольший перелом верхней линии у корня хвоста, градусы
    h=np.array([top(V,F,z) for z in range(-320,-561,-10)]);s=np.degrees(np.arctan2(h[:-3]-h[3:],30));return abs(s[3:]-s[:-3]).max()
if __name__=='__main__':
    bad=0
    for i in sys.argv[1:]:
        _,legs,tail,muz=i.split('-');V,F=mesh('.superpowers/eskizy/mesh-%s.json'%i);no=[]
        k,d,at=moved(V,legs,tail,muz)
        if k: no.append('корпус сдвинут: точек %d, до %.1f мм, у %s'%(k,d,at))
        if tail!='down':
            a,b=kink(V,F),kink(*mesh(PAGE+'models/step2-%s-orig.json'%tail))
            if a>b+3: no.append('излом у корня хвоста %.0f°, у образца %.0f°'%(a,b))
        bad+=bool(no);print(i,'; '.join(no) or 'ок')
    sys.exit(bool(bad))
