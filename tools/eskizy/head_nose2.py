# нос 2: рельеф сильнее, чем в жизни
PAIR=False
BOX=((-37,782,676),(37,836.5,720))
PTS={
 # край мочки, как на снимке
 'top':(0,839.6,699),'a':(11.8,836,696.5),'b':(19.2,827.6,693.5),'wing':(22.6,816.5,694.8),'d':(19.6,806.6,692.8),'e':(13.8,800.9,697.2),'f':(6,797.2,701.3),'bottom':(0,797.6,700.2),
 # желобок вокруг неё, на морде
 'gw':(25,817,687),'gd':(22.5,805,687),'ge':(15.6,798.4,690),'gz':(0,794.6,696),
 # крыша и перед
 'r0':(0,833,707.5),'r1':(10.8,830,705),'r2':(17.6,822.5,701.5),'u0':(0,823.5,711),
 # бороздка
 'v0':(0,812.5,707),'m':(0,804,702),'k':(3,804.2,705.6),
 # ноздря с прорезью, дно, крыло
 'ni':(5.6,814.8,709),'nt':(9.6,817.6,708),'no':(14.2,814.3,706),'w1':(14.4,808.2,704.5),'s':(18.4,806.4,695.6),'nb':(9.2,805,703.4),'nib':(4.4,808,707.2),'p':(8.4,800.4,693.5),'q':(19.4,811.4,702.8)}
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
