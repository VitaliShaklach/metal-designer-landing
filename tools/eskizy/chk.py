# проверка сетки: открытые рёбра, вывернутые и схлопнутые грани, самопересечения треугольников (задние ноги, хвост)
import sys,json,numpy as np
def load(f):
    M=json.load(open(f));V=np.array(M['V']).reshape(-1,3);F=np.array(M['F']).reshape(-1,3);K={};i=np.array([K.setdefault(tuple(np.round(v,2)),len(K)) for v in V]);U=np.zeros((len(K),3));U[i]=V;return U,i[F]
def seg_tri(p,q,a,b,c):
    d=q-p;n=np.cross(b-a,c-a);den=(d*n).sum(-1);ok=abs(den)>1e-9;t=np.where(ok,((a-p)*n).sum(-1)/np.where(ok,den,1),-1);h=p+t[:,None]*d
    s=[(np.cross(b-a,h-a)*n).sum(-1),(np.cross(c-b,h-b)*n).sum(-1),(np.cross(a-c,h-c)*n).sum(-1)];e=1e-6
    return ok&(t>1e-4)&(t<1-1e-4)&(s[0]>e)&(s[1]>e)&(s[2]>e)
def inter(U,G):
    lo=U[G].min(1);hi=U[G].max(1);P=set()
    for i in range(len(G)):
        c=np.nonzero(((lo<=hi[i]).all(1))&((hi>=lo[i]).all(1)))[0];c=c[[not set(G[j])&set(G[i]) for j in c]] if len(c) else c
        if not len(c): continue
        T=U[G[c]]
        for k in range(3):
            p=np.repeat(U[G[i,k]][None],len(c),0);q=np.repeat(U[G[i,(k+1)%3]][None],len(c),0);r=seg_tri(p,q,T[:,0],T[:,1],T[:,2])
            for j in c[r]: P.add(tuple(sorted((i,int(j)))))
    return P
def report(f):                                                      # open — открытых рёбер, cross — где пересечения, tiny — граней мельче 2 мм², vol — объём, л
    U,G=load(f);A=np.linalg.norm(np.cross(U[G[:,1]]-U[G[:,0]],U[G[:,2]]-U[G[:,0]]),axis=1)/2;P=inter(U,G);c=[U[G[a]].mean(0).round().astype(int).tolist() for a,b in P]
    e=np.sort(np.concatenate([G[:,[0,1]],G[:,[1,2]],G[:,[2,0]]]),1);opened=int((np.unique(e,axis=0,return_counts=True)[1]==1).sum())
    vol=np.einsum('ij,ij->i',U[G[:,0]],np.cross(U[G[:,1]],U[G[:,2]])).sum()/6
    return dict(open=opened,cross=c,tiny=int((A<2).sum()),vol=float(abs(vol)/1e6))
if __name__=='__main__':
    for f in sys.argv[1:]:
        R=report(f);print(f,'открытых рёбер',R['open'],'пересечений',len(R['cross']),'граней <2 мм²',R['tiny'],'объём %.1f л'%R['vol'],R['cross'][:14])
