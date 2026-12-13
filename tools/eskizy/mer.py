# mer.py m1 m2 ... : замеры сбоку в мм — снимок сбоку (DSC9902) и модели одинаковым способом
import sys
from stance import *
CZ=[10.75857,9.8,0.0003076923,0.7000587,743.9378,517.72]          # камера замеров: одна навсегда, иначе числа поедут. На странице у моделей свои
MASK=cv2.imread(SIDE['m'],0)>128
def ph_raster(x,z0=-1100,z1=800,y1=1000):                          # маска фото, пересчитанная в плоскость x=const: 1 px = 1 мм
    zz,yy=np.meshgrid(np.arange(z0,z1),np.arange(y1,-20,-1));P=np.stack([np.full(zz.size,x),yy.ravel(),zz.ravel()],1).astype(float)
    q=np.round(proj(P,CZ)).astype(int);h,w=MASK.shape;ok=(q[:,0]>=0)&(q[:,0]<w)&(q[:,1]>=0)&(q[:,1]<h);o=np.zeros(len(q),bool);o[ok]=MASK[q[ok,1],q[ok,0]];return o.reshape(zz.shape)
def md_raster(V,F,z0=-1100,z1=800,y1=1000):
    Q=np.stack([V[:,2]-z0,y1-V[:,1]],1);return sil(Q,F,(z1-z0,y1+20))>0
def chord(R,z,y,ang=None,z0=-1100,y1=1000):                         # самая короткая хорда через точку (или под углом)
    best=None
    for a in (np.arange(0,180,3) if ang is None else [ang]):
        d=np.array([np.cos(np.radians(a)),np.sin(np.radians(a))]);e=[]
        for s in (1,-1):
            t=0
            while t<200:
                c=int(round(z+s*t*d[0]-z0));r=int(round(y1-(y+s*t*d[1])))
                if not(0<=r<R.shape[0] and 0<=c<R.shape[1]) or not R[r,c]: break
                t+=1
            e.append(t)
        if best is None or sum(e)<best[0]: best=(sum(e),int(a),[round(z+(e[0]-e[1])/2*d[0]),round(y+(e[0]-e[1])/2*d[1])])
    return best
def row(R,y,z,z0=-1100,y1=1000):                                   # горизонтальная ширина
    r=R[int(y1-y)];c=int(z-z0)
    if not r[c]: 
        k=np.nonzero(r)[0]
        if not len(k): return None
        c=k[np.argmin(abs(k-c))]
    a=b=c
    while r[a]:a-=1
    while r[b]:b+=1
    return b-a-1,int(a+1+z0),int(b-1+z0)
def col(R,z,z0=-1100,y1=1000):                                     # верх и низ корпуса
    k=np.nonzero(R[:,int(z-z0)])[0];a=k[0];b=a
    while b<R.shape[0] and R[b,int(z-z0)]: b+=1
    return int(y1-a),int(y1-b+1)
if __name__=='__main__':
    Zt=[290,223,175,125,60,0,-60,-125,-190,-250,-315,-370,-410];Zb=[160,110,60,0,-60,-120,-170,-200]
    def rep(nm,R0,Rn,Rf,J):
        print('==',nm);print(' верх',' '.join('%d:%d'%(z,col(R0,z)[0]) for z in Zt));print(' низ ',' '.join('%d:%d'%(z,col(R0,z)[1]) for z in Zb))
        print(' пер.дальняя y: ширина[зад..перед]',' '.join('%d:%s'%(y,row(Rf,y,J['fw'](y))) for y in (360,325,270,215,160,130,100,75,50)))
        print(' пер.ближняя',' '.join('%d:%s'%(y,row(Rn,y,J['nw'](y))) for y in (325,270,215,160,130,100,75,50)))
        for s,R in (('бл',Rn),('дал',Rf)): print(' зад.'+s,' '.join('%s:%s'%(k,chord(R,*p)) for k,p in J[s].items()))
    g=lambda a:(lambda y:np.interp(y,[15,50,110,390],a))
    print('фото');
    a,b,c=[ph_raster(x) for x in (0,-85,85)]
    J=dict(fw=g([520,470,410,290]),nw=g([330,275,226,234]),бл={'сустав':(-445,165),'плюсна':(-420,100)},дал={'сустав':(-375,155),'плюсна':(-320,95)})
    rep('снимок сбоку',a,b,c,J)
    for m in sys.argv[1:]:
        V,F=mesh(m);cx=V[F].mean(1)[:,0];low=V[F][:,:,1].min(1)
        rep(m,md_raster(V,F),md_raster(V,F[cx<0]),md_raster(V,F[cx>0]),J)
