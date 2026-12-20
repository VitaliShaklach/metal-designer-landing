# нос 3: крупные грани — 16 пластин по 0,6–1,5 см² и две ноздри; u0 ni no r и u0 bottom e nb ni плоские
PAIR=False
BOX=((-37,782,676),(37,836.5,720))
PTS={
 # край мочки, как на снимке
 'top':(0,838.5,698.5),'b':(17.2,829.2,694.5),'wing':(22,815,693.8),'d':(18.5,804.4,690.8),'e':(8,798,701.6),'bottom':(0,796.4,699.5),
 # уступ под ней и с боков, на морде
 'gw':(24.6,815,688),'gd':(21.5,803.2,688.5),'ge':(9,795.8,695.6),'gz':(0,794.6,696.5),
 # крыша, перед, ноздря
 'r':(12,825,705),'u0':(0,823,708),'ni':(5,814.5,706.3),'no':(13.2,814.5,704.2),'nb':(6.5,806.8,704.1),'p':(9,800.2,693.5)}
TRI='''top u0 r  top r b  b r no  b no wing  no d wing  u0 ni no  u0 no r
u0 bottom e  u0 e nb  u0 nb ni  nb e d
b wing gw  wing d gd  wing gd gw  d e ge  d ge gd  e bottom gz  e gz ge
d no p  nb d p  ni nb p  no ni p'''
RIM='top b gw gd ge gz'
LINES={'nose':'top b wing d e bottom','nostril':'ni nb d no ni'}
def SIZES(p):
    x=[p[k][0] for k in ('ni','no','nb')]
    return [('высота мочки',(p['top']-p['bottom'])@(-.03,.984,-.178),40,3),('ширина мочки',2*p['wing'][0],43,3),('центр ноздри от середины',(min(x)+max(x))/2,9.5,1)]
