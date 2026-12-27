/* ---------- «Нож с боковинами» ползунком (#304): что где стоит при положении v от 0 до 6 ----------
   Семь отметок — семь рисунков BAR_STEPS (bar3d.js). Размеры — из barSizes (sharp.js), как у рисунков и DXF; порядок — как на рисунках: вся первая сторона, потом переворот и вторая.
   Точка — [x, y, z] ножа, как в bar3d.js. Сторона 0 — с гравировкой (z > 0), сторона 1 — такая же, отражённая по z: всё, что на ней, задано так же, как на первой */
const BAR_SECS=[2.5,4.5,2.5,6.5,4.5,4.5],BAR_TURN=160;   // секунды на отрезок; вокруг какого x нож переворачивают
const BAR_L=HANDLE.BLADE_TO-HANDLE.BLADE_FROM;
// швы одной стороны для электрода: [сзади, торец у клыка, торец у оси] и [спереди]
function barSeams(o){const {b,u0,u1,h,t,q}=barSizes(o),e=HANDLE.W/2,[F,T]=BLADE(),yb=e-u1-q*.4,zb=h+q*.4,yf=e-(b+u0)/2,zf=h+t*.3,ze=h+t*.4,end=(x,d)=>({from:[x,e-u1,ze],to:[x,e-u0,ze],dir:[d*.5,.75,.35],len:BAR_W,w:45});
  return [[{from:[F,yb,zb],to:[T,yb,zb],dir:[.7,-.45,.4],len:BAR_L},end(T+q*.35,1),end(F-q*.35,-1)],[{from:[T,yf,zf],to:[F,yf,zf],dir:[.75,.5,.35],len:BAR_L}]];}
// когда что делают на стороне: [сзади и торцы с, по, спереди с, по]
const BAR_WELD=[[1.12,1.9,2.12,2.9],[3.48,3.76,3.82,3.94]],BAR_CUT=[[4.64,4.93],[4.1,4.42]],BAR_SHARP=[[5.08,5.3],[5.46,5.68]];
/* place — полоски: 0 — рядом с ножом, 1 — на месте; clamp — струбцины {side, on}; weld — швы по сторонам, мм; turn — нож перевёрнут; mark — линия размечена с другой стороны;
   warn — то, что снимать, стало жёлтым; cut, sharp — докуда снят угол и наточено, мм от BLADE_FROM; grip — рукоять; rod {side, tip, dir, on}, grinder {side, x, sharp, on} — инструмент или null */
function barPlay(o,v){const [rear,front]=barSeams(o);let rod=null,clamp=null,grinder=null;
  const weld=BAR_WELD.map(([a,b,c,d],side)=>{const A=seamRun(rear,span(v,a,b)),B=seamRun(front,span(v,c,d)),gap=.03;
    // на первой стороне электрод виден и на отметке, как на рисунках 3 и 4
    [[A,a,side?b:2],[B,c,side?d:3]].forEach(([r,p,q])=>{const on=shown(v,p,q,gap);if(on>0)rod={side,tip:r.tip,dir:r.dir,on};});
    return {back:A.len[0],endT:A.len[1],endF:A.len[2],front:B.len[0]};});
  [[.7,.95,1,1.08],[3.34,3.39,3.41,3.445]].forEach(([a,b,c,d],side)=>{const on=Math.min(span(v,a,b),1-span(v,c,d));if(on>0)clamp={side,on};});
  const along=T=>T.map(([a,b])=>BAR_L*span(v,a,b)),cut=along(BAR_CUT),sharp=along(BAR_SHARP);
  [[BAR_CUT,cut,false],[BAR_SHARP,sharp,true]].forEach(([T,L,s])=>T.forEach(([a,b],side)=>{const on=shown(v,a,!s&&!side?5:b,.035);if(on>0)grinder={side,x:HANDLE.BLADE_FROM+L[side],sharp:s,on};}));
  return {place:[glide(v,.12,.7),glide(v,3.24,3.34)],clamp,weld,mark:span(v,3.19,3.24),warn:glide(v,4,4.08),cut,sharp,rod,grinder,
    turn:glide(v,3.07,3.19)-glide(v,4.46,4.58)+glide(v,5.34,5.42)-glide(v,5.72,5.8),grip:glide(v,5.83,5.96)};}
/* камера: углы — как у рисунков (view3: лезвие вниз, ось справа). Пока варят, точат и снимают угол — ближе и вслед за инструментом; на отметке — кадр рисунка */
function barCam(o,v){const p=firstKnife(o),L=p.len*10,cam=(yaw,pitch,dist,[x,y,z])=>({yaw,el:-pitch,dist,at:[-x,-y,z]}),turnX=(m,x)=>m>0?x:2*BAR_TURN-x;
  // m = −1 — нож перевёрнут: тот же вид, отражённый
  const blade=m=>cam(34*m,28,640,[BAR_TURN,0,0]),far=cam(0,20,1000,[BAR_TURN,0,0]),whole=cam(38,24,L*1.5,[L/2-20,0,0]);
  const near=(m,yaw,pitch,dist,x)=>w=>{const s=barPlay(o,w),q=x??(s.rod?s.rod.tip[0]:s.grinder?s.grinder.x:BAR_TURN);return cam(yaw*m,pitch,dist,[turnX(m,mix(BAR_TURN,q,.8)),0,o.k/2*m]);};
  const [F,T]=BLADE(),weld=(m,[a,b,c,d])=>{const D=b-a,at=k=>a+D*k,spine=near(m,34,-30,440),ends=[near(m,-40,-22,360,T),near(m,42,-20,360,F)];
    return [[at(0),near(m,34,-30,440,F)],[at(.04),spine],[at(.55),spine],[at(.66),ends[0]],[at(.78),ends[0]],[at(.9),ends[1]],[at(1),ends[1]],...(m>0?[[2,cam(34,-30,640,[BAR_TURN,0,0])]]:[]),[c,near(m,34,28,440,T)],[c+.01,near(m,34,28,440)],[d,near(m,34,28,440)]];};
  const work=(m,[a,b],yaw)=>[[a,near(m,yaw,30,500,F)],[b,near(m,yaw,30,500,T)]];
  return camAt([[0,cam(20,34,L*1.67,[L/2-20,20,0])],[.12,cam(20,34,L*1.67,[L/2-20,20,0])],[.6,blade(1)],[1,blade(1)],...weld(1,BAR_WELD[0]),[3,blade(1)],[3.13,far],[3.2,blade(-1)],[3.4,blade(-1)],...weld(-1,BAR_WELD[1]),[4,blade(-1)],
    ...work(-1,BAR_CUT[1],34),[4.52,far],...work(1,BAR_CUT[0],34),[5,blade(1)],...work(1,BAR_SHARP[0],30),[5.38,far],...work(-1,BAR_SHARP[1],30),[5.76,far],[5.84,whole],[6,whole]],v);}
