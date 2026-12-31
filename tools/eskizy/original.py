# основа «Оригинала» для Блендера: base.json, у которой голова и грудь — как у «Оригинала» на странице. python original.py куда.json
# Ноги «Оригинала»: BASE=куда.json bash tools/eskizy/build.sh was-<ноги>-<хвост>-orig, потом add.py original-<ноги>-<хвост>-orig
import sys,os,json,numpy as np
from scipy.spatial import cKDTree
from stance import PAGE
HERE=os.path.dirname(os.path.abspath(__file__))+'/';rd=lambda f:json.load(open(f));xyz=lambda M:np.array(M['V'],float).reshape(-1,3)
A,B=(rd(PAGE+f'models/{m}-asis-sabre-orig.json') for m in ('was','original'));assert A['F']==B['F'];D=xyz(B)-xyz(A)      # у них одна сетка, сдвинуты только точки
M=rd(HERE+'base.json');V=xyz(M);d,j=cKDTree(xyz(A)).query(V);hit=d<=.15;assert set(np.nonzero(np.abs(D).max(1)>.01)[0])<=set(j[hit])      # все сдвинутые точки в основе есть
V[hit]+=D[j[hit]];json.dump({**M,'V':V.round(2).ravel().tolist()},open(sys.argv[1],'w'))
