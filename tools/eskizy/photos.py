# снимки для страницы из оригиналов (в репозиторий оригиналы не идут): python photos.py head — вырез головы и её контур для наложения;
# python photos.py gallery — 7 крупных (g-*) и 7 миниатюр (s-*); python photos.py bonya — 25 крупных (g-b*) и 25 миниатюр (s-b*)
import os,sys,numpy as np,cv2
SRC=os.environ.get('ESKIZY_PHOTOS','C:/Work/StartUp/проекты/овчарка-фото/')
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../eskizy-t8w2k/photo/')
def read(n): return cv2.imdecode(np.fromfile(SRC+n,np.uint8),1)          # путь с кириллицей: cv2.imread его не откроет
def jpg(n,im,q): cv2.imwrite(OUT+n,im,[cv2.IMWRITE_JPEG_QUALITY,q])
def head():
    x0,y0,x1,y1=1120,160,2160,1400;W,H=x1-x0,y1-y0
    c=read('1_kobel_3-4_speredi_DSC0345.jpg')[y0:y1,x0:x1]
    c=cv2.warpAffine(c,cv2.getRotationMatrix2D((W/2,H/2),3,1),(W,H),borderMode=cv2.BORDER_REPLICATE)      # голова чуть наклонена — выпрямляем
    jpg('head.jpg',c,88)
    q=cv2.resize(c,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)                                         # контур ищем на половинном размере
    P=lambda l:[np.int32([((x-280)*2,(y-40)*2) for x,y in l])]                                            # подсказки — в координатах снимка, ужатого до 1000 px
    m=np.full(q.shape[:2],cv2.GC_PR_BGD,np.uint8);line=lambda l,v,w:cv2.polylines(m,P(l),False,v,w)
    line([(405,160),(405,230),(410,300)],cv2.GC_PR_FGD,260);line([(405,170),(405,230),(415,310)],cv2.GC_FGD,130)
    for e in ([(368,90),(365,140)],[(460,95),(462,150)]): line(e,cv2.GC_PR_FGD,90);line(e,cv2.GC_FGD,36)  # уши
    cv2.fillPoly(m,P([(402,40),(412,40),(418,122),(404,122)]),cv2.GC_BGD)                                 # просвет между ушами
    cv2.setRNGSeed(0);cv2.grabCut(q,m,None,np.zeros((1,65)),np.zeros((1,65)),8,cv2.GC_INIT_WITH_MASK)
    o=((m==cv2.GC_FGD)|(m==cv2.GC_PR_FGD)).astype(np.uint8);_,l,s,_=cv2.connectedComponentsWithStats(o)
    o=cv2.morphologyEx((l==1+np.argmax(s[1:,4])).astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5)))*255
    o=cv2.resize(o,(W,H),interpolation=cv2.INTER_CUBIC);cv2.imwrite(OUT+'head-mask.png',(o>127).astype(np.uint8)*255)
# раздел «Фото»: снимок и квадрат миниатюры (левый верх и сторона, в координатах снимка, ужатого до 500 px) — собака целиком
ALL={'9902':('2_Zara_profil_DSC9902',30,-52,385),'9901':('2_Zara_profil_3-4_DSC9901',0,-42,375),'9921':('2_Zara_anfas_DSC9921',0,172,306),
 '0345':('1_kobel_3-4_speredi_DSC0345',133,22,300),'0346':('1_kobel_3-4_sboku_DSC0346',62,120,255),'0347':('1_kobel_anfas_shag_DSC0347',113,65,268),'0367':('1_kobel_speredi_DSC0367',172,138,280)}
def pair(k,im,x,y,a,q,top,mini):
    """крупный g-k (до top px по длинной стороне, не больше исходного) и квадрат-миниатюра s-k; x, y, a — в пикселях снимка, умноженных на q"""
    h,w=im.shape[:2];f=lambda m:(round(w*m/max(h,w)),round(h*m/max(h,w)));big=f(min(top,max(h,w)))
    jpg('g-%s.jpg'%k,cv2.resize(im,big,interpolation=cv2.INTER_AREA) if big!=(w,h) else im,mini[0])
    x,y,a=(round(v*q) for v in (x,y,a));b=max(0,-y)                                                   # собака шире высоты снимка — сверху достраиваем отражением
    c=cv2.copyMakeBorder(im,b,0,0,0,cv2.BORDER_REFLECT)[y+b:y+b+a,x:x+a];assert min(c.shape[:2])>=a-q,(k,c.shape,a)
    jpg('s-%s.jpg'%k,cv2.resize(c,(160,160),interpolation=cv2.INTER_AREA),mini[0])
def gallery():
    for k,(n,x,y,a) in ALL.items():
        im=read(n+'.jpg');pair(k,im,x,y,a,max(im.shape[:2])/500,1600,(82,))
# раздел «Фото Бони»: снимок и квадрат миниатюры (левый верх и сторона) в пикселях самого снимка; крупные не увеличиваем
BONYA={'b1':('1_na_stole',0,185,820),'b2':('2_sidit',0,110,364),'b3':('3_sneg_vlevo',50,-75,577),'b4':('4_sneg_vpravo',40,0,589),
       'b5':('5_sneg_anfas',0,90,618),'b6':('6_lezhit',0,150,621),
       # 21.12: остальные из папки; photo_2026-12-17_02-19-46 и 02-20-06 — копии b5 и b6, их нет
       'b7':('7 боня.jpg',30,190,900),'b8':('8 боня.jpg',100,200,860),'b9':('photo_2026-12-17_02-20-20.jpg',0,150,588),
       'b10':('photo_2026-12-17_02-20-23.jpg',0,130,588),'b11':('photo_2026-12-17_02-20-27.jpg',0,240,835),'b12':('photo_2026-12-17_02-20-37.jpg',0,187,960),
       'b13':('photo_2026-12-21_01-15-12.jpg',0,220,960),'b14':('photo_2026-12-21_01-15-19.jpg',50,272,700),'b15':('photo_2026-12-21_01-15-23.jpg',70,213,820)}
# голова крупно, 21.12, снимки 720 × 1280: номер снимка и верх миниатюры. На b16…b21 ложится модель, их камеры — boni в cams.json
for k,(n,y) in {16:(6,90),17:(9,150),18:(1,200),19:(2,60),20:(3,180),21:(5,130),22:(4,190),23:(7,170),24:(8,20),25:(10,170)}.items():
    BONYA['b%d'%k]=('Боня морда/photo_%d_2026-12-21_23-09-09.jpg'%n,0,y,720)
def bonya():
    for k,(n,x,y,a) in BONYA.items(): pair(k,read('боня/'+(n if '.' in n else n+'.png')),x,y,a,1,1600,(88,))
if __name__=='__main__': {'head':head,'gallery':gallery,'bonya':bonya}[sys.argv[1]]()
