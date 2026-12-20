# нос 1: точно по фото
PAIR=False
BOX=((-37,782,676),(37,836.5,720))
PTS={
 # край мочки, как на снимке
 'top':(0,838.2,697.5),'a':(11.4,834.6,694.5),'b':(18.6,826.8,691.5),'wing':(21.9,816.5,693),'d':(19.2,806.8,692),'e':(13.6,801,696.8),'f':(6,797.2,701),'bottom':(0,796.6,700.5),
 # желобок вокруг неё, на морде
 'gw':(24.2,817,689),'gd':(21.9,805.4,688.5),'ge':(15.3,798.8,691.5),'gz':(0,794.8,697),
 # крыша и перед
 'r0':(0,831.5,705),'r1':(10.5,828.4,702.3),'r2':(17,821.5,698.3),'u0':(0,823,709),
 # бороздка
 'v0':(0,812.5,707),'m':(0,804,702.8),'k':(2.8,804.2,704.1),
 # ноздря с прорезью, дно, крыло
 'ni':(5.8,814.3,706.8),'nt':(9.5,816.8,705.5),'no':(13.4,813.8,703.2),'w1':(13.8,808.6,701.5),'s':(18,806.6,695),'nb':(9,805.4,703.2),'nib':(4.6,808.4,705.6),'p':(8.4,799.6,694),'q':(18.4,811.2,699.2)}
TRI='''top r0 r1  top r1 a  a r1 r2  a r2 b  b r2 wing  r2 q wing
b wing gw  wing d gd  wing gd gw  d e ge  d ge gd  e f gz  e gz ge  f bottom gz
r0 u0 r1  u0 nt r1  u0 ni nt  r1 nt r2  nt no r2  r2 no q  no w1 q  w1 s q  q s wing  s d wing
s e d  nb e s  nb f e  nib k nb  k f nb
u0 v0 ni  v0 nib ni  v0 m k  v0 k nib  m f k  m bottom f
nt ni p  no nt p  w1 no p  s w1 p  nb s p  nib nb p  ni nib p'''
RIM='top a b gw gd ge gz'
LINES={'nose':'top a b wing d e f bottom','nostril':'nt ni nib nb w1 no nt'}
def SIZES(p):
    x=[p[k][0] for k in ('ni','nt','no','w1','nb','nib')]
    return [('высота мочки',(p['top']-p['bottom'])@(-.03,.984,-.178),40,3),('ширина мочки',2*p['wing'][0],43,3),('центр ноздри от середины',(min(x)+max(x))/2,9.5,1)]
