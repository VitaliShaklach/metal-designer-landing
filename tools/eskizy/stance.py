# совмещение силуэта модели с фото: подбор камеры (поворот, наклон, перспектива, масштаб, сдвиг) по корпусу
import os,sys,json,numpy as np,cv2
PAGE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../eskizy-t8w2k/')
from scipy.optimize import minimize
def mesh(p):
    m=json.load(open(p));return np.array(m['V'],float).reshape(-1,3),np.array(m['F'],int).reshape(-1,3)
def proj(V,c,o=(0,400,0)):
    # c: yaw°, pitch°, 1/D (1/мм), масштаб px/мм, X0, Y0 ; морда вправо (камера со стороны -x), o — точка, вокруг которой крутим
    yaw,pit,iD,s,X0,Y0=c;a,b=np.radians(yaw),np.radians(pit)
    P=V-np.array(o);x,y,z=P.T
    u=z*np.cos(a)+x*np.sin(a); w=-x*np.cos(a)+z*np.sin(a)   # w — к камере
    v=y*np.cos(b)-w*np.sin(b); d=w*np.cos(b)+y*np.sin(b)
    k=s/(1-d*iD);return np.stack([X0+u*k,Y0-v*k],1)
def sil(Q,F,wh,ss=8):
    m=np.zeros((wh[1],wh[0]),np.uint8);T=np.round(Q[F]*ss).astype(np.int32)
    for t in T: cv2.fillConvexPoly(m,t,1,cv2.LINE_8,3)
    return m
def iou(a,b,r): 
    a=a&r;b=b&r;return (a&b).sum()/max(1,(a|b).sum())
def reg(shape,polys):
    r=np.zeros(shape,np.uint8)
    for p in polys: cv2.fillPoly(r,[np.array(p,np.int32)],1)
    return r
SIDE=dict(m=PAGE+'photo/side-mask.png',r=[[(405,0),(1379,0),(1379,270),(1200,270),(1120,310),(1120,560),(405,560)]],     # r — где сверяем: корпус без хвоста и лап
    c0=[7.55613264,9.8,0.000307692308,0.717959762,733.599701,524.395366])                                       # откуда подгоняем: наклон и расстояние — из EXIF и горизонта снимка
def fit_side(V,F,free=(1,0,0,1,1,1),scale=.5):
    p=SIDE;M=(cv2.imread(p['m'],0)>128).astype(np.uint8);h,w=M.shape;S=(int(w*scale),int(h*scale));m=cv2.resize(M,S,interpolation=cv2.INTER_AREA);r=cv2.resize(reg(M.shape,p['r']),S,interpolation=cv2.INTER_NEAREST)
    c0=np.array(p['c0'],float);st=np.array([8,4,6e-5,.04,20,20]);fr=np.array(free,bool)
    def f(q):
        c=c0.copy();c[fr]+=q*st[fr]
        if not (1/12000<=c[2]<=1/2500) or not (0<=c[1]<=10): return 2
        Q=proj(V,c)*scale;return -iou(m,sil(Q,F,S),r)
    best=None
    for s0 in (1,-1):
        x=minimize(f,np.zeros(fr.sum()),method='Nelder-Mead',options=dict(maxiter=500,xatol=1e-3,fatol=1e-5,initial_simplex=np.vstack([np.zeros(fr.sum()),np.eye(fr.sum())*s0])))
        if best is None or x.fun<best.fun: best=x
    c=c0.copy();c[fr]+=best.x*st[fr];return c,-best.fun
# морда спереди: контур головы выше носа (ниже — открытая пасть и воротник) и кончик носа модели на нос снимка.
# без носа контур такой же, но морда смотрит мимо
def fit_head(V,F,w,nose=(470,760),scale=.25):
    M=(cv2.imread(PAGE+'photo/head-mask.png',0)>128).astype(np.uint8);M=cv2.resize(M,None,fx=scale,fy=scale,interpolation=cv2.INTER_AREA)
    H,W=M.shape;yb=int(w['low']*scale);b=M[:yb]>0;cz,cy,lim=w['cut'];T=V[F].mean(1);F=F[cz*T[:,2]+cy*T[:,1]>lim]
    tip=(V[np.argmax(V[:,2])]*[0,1,1])[None];to=np.array(nose)*scale;st=np.array([10,10,0,.3,30,30]);best=None
    def cont(c): a=sil(proj(V,c,w['o']),F,(W,H))[:yb]>0;return (a&b).sum()/(a|b).sum()
    for yaw in (80,90,100):
        for pit in (-10,5,20):
            c0=np.array([yaw,pit,1/4000,1.6*scale*2,W*.5,H*.5])
            def g(q):
                c=c0+q*st
                if abs(c[1])>35 or c[3]<.2: return 2
                n=proj(tip,c,w['o'])[0]-to;return -cont(c)+.0008*(n@n)
            x=minimize(g,np.zeros(6),method='Nelder-Mead',options=dict(maxiter=600,xatol=1e-3,fatol=1e-5,initial_simplex=np.vstack([np.zeros(6),np.eye(6)])))
            if best is None or x.fun<best[0]: best=(x.fun,c0+x.x*st)
    c=best[1];q=cont(c);c[3:]/=scale;return c,q
