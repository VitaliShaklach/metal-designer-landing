# собранная сетка → на страницу: python add.py <id> mesh.json — пишет eskizy-t8w2k/models/<id>.json (только точки и грани)
# камеры снимков (cams.json): python add.py cams <модель> mesh.json — новой модели; python add.py head mesh.json — если сменился снимок головы
import sys
from stance import *
def pack(M):
    K={};ix=[]
    for i in range(0,len(M['V']),3): ix.append(K.setdefault(tuple(round(v,1)+0. for v in M['V'][i:i+3]),len(K)))
    F=[ix[i] for i in M['F']];F=[v for i in range(0,len(F),3) if len(set(F[i:i+3]))==3 for v in F[i:i+3]]
    return dict(V=[int(v) if v==int(v) else v for k in K for v in k],F=F)
def cams(C):
    row=lambda d:',\n'.join('  %s:%s'%(json.dumps(k),json.dumps(v,separators=(',',':'))) for k,v in d.items())
    open(PAGE+'cams.json','w',newline='\n').write('{\n "views":{\n%s\n },\n "models":{\n%s\n }\n}\n'%(row(C['views']),row(C['models'])))
short=lambda c:[float('%.7g'%x) for x in c]
if __name__=='__main__':
    if sys.argv[1]=='cams':                                        # новая модель: камера сбоку своя, морды спереди — общая
        m,f=sys.argv[2:4];C=json.load(open(PAGE+'cams.json'));c,q=fit_side(*mesh(f));head=next(iter(C['models'].values()))['head']
        C['models'][m]=dict(side=short(c),head=head);cams(C);print(m,'сбоку: корпус с ногами %.3f'%q)
    elif sys.argv[1]=='head':                                      # сменился снимок головы: одна камера на все модели
        C=json.load(open(PAGE+'cams.json'));c,q=fit_head(*mesh(sys.argv[2]),C['views']['head'])
        for v in C['models'].values(): v['head']=short(c)
        cams(C);print('голова: контур %.3f'%q,short(c))
    else:
        i,f=sys.argv[1:3];M=pack(json.load(open(f)));json.dump(M,open(PAGE+'models/%s.json'%i,'w'),separators=(',',':'))
        if i not in json.load(open(PAGE+'list.json',encoding='utf8')).get('ready',[]): print('осталось: «%s» в ready (list.json)'%i)
