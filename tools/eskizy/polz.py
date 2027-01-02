# ползунки «Бони» на краях: нет ли новых пересечений и вывернутых граней. python tools/eskizy/polz.py [что искать в названии] (всё сразу — долго); код выхода 1 — нашлись.
# Дыр не бывает: ползунки только двигают точки. «Новые» — которых нет у той же сетки без ползунков (у углов с «Локтем» — с ним одним: он проверен отдельно). «Корень выше» поворачивает две грани у корня хвоста — так и надо, это не складка.
# У каждого глаза грани внутри глазницы свои, поэтому вид с другим глазом — отдельная сетка («36 sabre глаз 6 без пластины»): ползунки морды сравниваем с ней же. Сами глаза проверяет bonya.py.
# Хвост «ползунками» с «Пышностью» на краях строится заново, номера граней у него каждый раз свои: у него сравниваем число пересечений — с самим собой и с телом — с тем же положением при 100 %.
# У 33.2 (и у 37, пока остальные ползунки на старте) хвост не задевает ног вовсе, поэтому там пересечений нет и при 100 % (zero).
# Игла тоньше 0,3 мм и до ползунка, и после — тоже не складка: куда она повёрнута, глазом не видно
import json,os,subprocess,sys,numpy as np
from concurrent.futures import ProcessPoolExecutor
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from chk import seg_tri
def cross(V,F,m):                                                  # как chk.inter, но сразу для всех пар, где хоть одна грань из m (сдвинулась): пары, где не двигалась ни одна, — те же, что были
    T=V[F];lo,hi=T.min(1),T.max(1);m=np.asarray(m);on=np.zeros(len(F),bool);on[m]=True;P=set()
    for part in np.array_split(m,max(1,len(m)//400)):
        i,j=np.nonzero(((lo[part][:,None]<=hi[None]).all(2))&((hi[part][:,None]>=lo[None]).all(2)));i=part[i];ok=(i!=j)&(~on[j]|(i<j));i,j=i[ok],j[ok];ok=~(F[i][:,:,None]==F[j][:,None,:]).any((1,2));i,j=i[ok],j[ok]
        hit=np.zeros(len(i),bool)
        for a,b in ((i,j),(j,i)):
            for k in range(3): hit|=seg_tri(T[a,k],T[a,(k+1)%3],T[b,0],T[b,1],T[b,2])
        P|={(int(min(a,b)),int(max(a,b))) for a,b in zip(i[hit],j[hit])}
    return P
def one(job):
    n,V,B,F=job;V,B=(np.array(x,float).reshape(-1,3) for x in (V,B));N=lambda X:np.cross(X[F][:,1]-X[F][:,0],X[F][:,2]-X[F][:,0]);m=np.nonzero((np.abs(V-B).max(1)>1e-6)[F].any(1))[0];thin=lambda X:np.linalg.norm(N(X),axis=1)<.3*np.linalg.norm(X[F]-X[F][:,[1,2,0]],axis=2).max(1)
    return n,cross(V,F,m)-cross(B,F,m) if len(m) else set(),np.nonzero(((N(V)*N(B)).sum(1)<0)&~(thin(V)&thin(B)))[0].tolist(),[int(x) for x in m]
def tail(o):
    U,i=np.unique(np.array(o['P']).reshape(-1,3).round(2),axis=0,return_inverse=True);F=i.reshape(-1,3);return [U[F[b]].mean(0).round().astype(int).tolist() for _,b in sorted(cross(U,F,np.arange(o['body'],len(F))))]
if __name__=='__main__':
    J={'out':[],'live':[]}
    for l in subprocess.run(['node',os.path.join(HERE,'polz.js'),*sys.argv[1:2]],stdout=subprocess.PIPE,check=True).stdout.splitlines():
        for k,o in json.loads(l).items():
            for q in ('V','P'):                                    # положений ~25 тысяч: списком чисел они не помещаются в память, массивом — в разы меньше
                if k!='F' and q in o: o[q]=np.array(o[q],float)
            J.setdefault(k,o) if k=='F' else J[k].append(o)
    F={k:np.array(f).reshape(-1,3) for k,f in J['F'].items()};B={(o['k'],o['pose'],o['what']):o['V'] for o in J['out']};base=lambda o:B[o['k'],o['pose'],o['from']]
    fit=lambda o:not sys.argv[1:] or sys.argv[1].lower() in ' '.join((o['k'],o['pose'],o['what'])).lower();O=[o for o in J['out'] if o['what'] and fit(o)];L=[o for o in J['live'] if fit(o) or o['what']==o['from']];bad=0
    with ProcessPoolExecutor(6) as ex: R=list(ex.map(one,((i,o['V'],base(o),F[o['k']]) for i,o in enumerate(O)),chunksize=8));X=list(ex.map(tail,L,chunksize=8))
    was={(o['k'],o['pose'],o['what']):len(x) for o,x in zip(L,X)}
    for o,x in zip(L,X):
        n=0 if o['zero'] else was[o['k'],o['pose'],o['from']]
        if len(x)>n: bad+=1;print('НЕ ТАК:',o['k'],o['pose'],'|',o['what'],'| новых пересечений',len(x)-n,x[:4])
    # Допуск: у «Было» и «Оригинала» в двух «шагах» дальнее плечо вынесено вперёд, и в углах «тело и ноги» одна-две грани под ним завалены на 91–104,5°. Одних «Грудь меньше» 30 и «Шея тоньше» −15 для этого мало: нужны и другие ползунки ног и тела на краях. Пересечений там нет.
    # Пропускаем только грани в этом месте (PLECHO — середина грани, от и до); любая другая вывернутая — замечание
    PLECHO=np.array([[20,490,375],[55,520,390]]);step=lambda w,k:k.split()[0] in ('was-step','was-step2','original-step','original-step2') and w.startswith('тело и ноги')
    def extra(o,turn):                                             # вывернутые грани сверх разрешённых: «Корень выше» поворачивает две у корня хвоста
        if step(o['what'],o['k']): c=np.array(o['V']).reshape(-1,3)[F[o['k']][turn]].mean(1) if turn else np.zeros((0,3));return [f for f,q in zip(turn,c) if not ((q>=PLECHO[0])&(q<=PLECHO[1])).all()]
        return turn if len(turn)>(2 if o['what'].startswith('Корень выше') else 0) else []
    for (i,new,turn,_),o in zip(R,O):
        turn=extra(o,turn)
        if new or turn:
            U=np.array(o['V']).reshape(-1,3);G=F[o['k']];at=lambda f:U[G[f]].mean(0).round().astype(int).tolist();bad+=1
            print('НЕ ТАК:',o['k'],o['pose'],'|',o['what'],'| новых пересечений',len(new),[at(a) for a,_ in sorted(new)][:4],'| вывернуто',len(turn),[at(a) for a in turn[:3]])
    print('положений',len(O)+sum(o['what']!=o['from'] for o in L),'| с замечаниями',bad);sys.exit(1 if bad else 0)
