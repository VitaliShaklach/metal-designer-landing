# «Было» и «Боня» с другими ногами и хвостом: корпус на месте, у корня хвоста нет излома; у «Бони» грудь по числам. python body.py <id> … — смотрит .superpowers/eskizy/mesh-<id>.json
import sys,os,json,numpy as np
from scipy.spatial import cKDTree
from stance import mesh,PAGE
HERE=os.path.dirname(os.path.abspath(__file__))+'/'
V0,_=mesh(HERE+'base.json')
ROOT={'out':9.99,'sabre':9.58,'bonya':9.58}                       # излом у корня хвоста у образцов, ° — прежние step2-out-orig и step2-sabre-orig (в git, коммит 1da9413)
CHEST=(245,12)                                                    # «Боня»: ширина груди, мм (у «Было» 263); низ груди выше, чем у «Было» с теми же ногами (у «как была» 334 → 346)
def moved(V,model,legs,tail,muz):                                 # исходные точки вне разрешённых зон, от которых новая сетка дальше 1 мм
    x,y,z=V0.T;ok=np.zeros(len(V0),bool)
    if legs!='asis': ok|=(y<560)&(z<-120)                         # задние ноги и бёдра
    if legs in('step','step2','show2'): ok|=(y<560)&(z>70)&(abs(x)>12)    # передние ноги
    if tail!='down': ok|=(abs(x)<90)&(z<-360)&(y<620)       # хвост и его корень
    if muz=='deep': ok|=z>560
    if model=='bonya': ok|=~((y>800)|((z<-270)&(y>560)))          # у «Бони» грудь и передние ноги другие: сверяем только голову и круп
    d=np.where(ok,0,cKDTree(V).query(V0)[0]);i=int(np.argmax(d));return (d>1).sum(),d[i],V0[i].round().astype(int).tolist()
def chest(V):                                                     # ширина груди и её низ
    x,y,z=V.T;m=(z>100)&(z<420)&(y>330)&(y<760)
    return x[m].max()-x[m].min(),y[(abs(z-100)<90)&(y>300)&(abs(x)<45)].min()
def top(V,F,z):                                                   # верх силуэта сбоку на этом z
    e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);a,b=V[e[:,0]],V[e[:,1]];m=(a[:,2]<=z)&(b[:,2]>z);a,b=a[m],b[m]
    return (a[:,1]+(z-a[:,2])/(b[:,2]-a[:,2])*(b[:,1]-a[:,1])).max()
def kink(V,F):                                                    # наибольший перелом верхней линии у корня хвоста, градусы
    h=np.array([top(V,F,z) for z in range(-320,-561,-10)]);s=np.degrees(np.arctan2(h[:-3]-h[3:],30));return abs(s[3:]-s[:-3]).max()
if __name__=='__main__':
    bad=0
    for i in sys.argv[1:]:
        model,legs,tail,muz=i.split('-');V,F=mesh('.superpowers/eskizy/mesh-%s.json'%i);no=[]
        k,d,at=moved(V,model,legs,tail,muz)
        if k: no.append('корпус сдвинут: точек %d, до %.1f мм, у %s'%(k,d,at))
        if model=='bonya':
            w,lo=chest(V);was=PAGE+'models/was-%s-down-orig.json'%legs   # эталон — «Было» с теми же ногами: шаг ставит передние ноги иначе, и низ груди у неё уже не 334; хвост и морда груди не касаются
            if not os.path.exists(was): sys.exit('нет эталона груди: '+was)
            _,lo0=chest(mesh(was)[0])
            if abs(w-CHEST[0])>3: no.append('ширина груди %.0f мм, нужно %d ± 3'%(w,CHEST[0]))
            if abs(lo-lo0-CHEST[1])>3: no.append('низ груди выше, чем у «Было», на %.0f мм, нужно %d ± 3'%(lo-lo0,CHEST[1]))
        if tail!='down':
            a,b=kink(V,F),ROOT[tail]
            if a>b+3: no.append('излом у корня хвоста %.0f°, у образца %.0f°'%(a,b))
        bad+=bool(no);print(i,'; '.join(no) or 'ок')
    sys.exit(bool(bad))
