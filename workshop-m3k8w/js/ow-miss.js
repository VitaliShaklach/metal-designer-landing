/* ---------- #207 «Где нет линии» (план docs/superpowers/plans/2026-12-03-ws-miss-seams.md): куски шва текстуры, рядом с которыми нет линии разметки ----------
   Облако швов (owSeamCloud, xyz кадра фигуры, мм) → точки дальше gap от линий → клетки cell мм → связные куски (26 соседей) → длина, номер, точка для камеры.
   owLineGrid / owNearLine — общие и для #193, #204: «есть ли рядом линия разметки». Образец — horse-h8m2q/tools/verify.js (#199), там то же в Node */
const OW_LK=(x,y,z)=>((x+1024)*2048+(y+1024))*2048+(z+1024);   // ключ клетки: до ±1024 клеток по оси
/* точки всех линий (k:'line'|'pen'; при sym — и их зеркал, mkMirror) через step мм по хордам между точками штриха, в сетке клеток cs мм. Зачёркивание швы не покрывает.
   → {cs, m: Map(ключ → [x,y,z,…])} */
function owLineGrid(mk,sym,step=2){const cs=4,m=new Map(),put=(x,y,z)=>{const k=OW_LK(Math.floor(x/cs),Math.floor(y/cs),Math.floor(z/cs));let q=m.get(k);if(!q)m.set(k,q=[]);q.push(x,y,z);};
  const L=mk.filter(s=>(s.k==='line'||s.k==='pen')&&s.pts&&s.pts.length),all=sym?L.concat(L.map(mkMirror).filter(Boolean)):L;
  all.forEach(s=>{const P=s.closed?s.pts.concat([s.pts[0]]):s.pts;if(P.length===1)put(...P[0]);
    for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/step));for(let k=0;k<=n;k++){const t=k/n;put(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t);}}});
  return {cs,m};}
// есть ли точка линии ближе r мм к p (p — [x,y,z])
function owNearLine(grid,p,r){const {cs,m}=grid;if(!m.size)return false;const R=Math.ceil(r/cs),cx=Math.floor(p[0]/cs),cy=Math.floor(p[1]/cs),cz=Math.floor(p[2]/cs),r2=r*r;
  for(let x=-R;x<=R;x++)for(let y=-R;y<=R;y++)for(let z=-R;z<=R;z++){const q=m.get(OW_LK(cx+x,cy+y,cz+z));if(!q)continue;
    for(let i=0;i<q.length;i+=3){const dx=q[i]-p[0],dy=q[i+1]-p[1],dz=q[i+2]-p[2];if(dx*dx+dy*dy+dz*dz<r2)return true;}}return false;}
/* куски шва без линии: o = {len — кусок от, мм; gap — линия дальше, мм; cell — клетка связности, мм (3)}.
   Длина куска — наибольшее расстояние между его точками (двойной обход «самая дальняя от самой дальней»: для полоски шва — точно, для пятна — снизу не больше чем в √3 раз).
   → [{no, pts: Float32Array xyz, len, at: точка куска, ближайшая к его центру}] по убыванию длины, no с 1 */
function owMissPieces(cloud,grid,o={}){const len=o.len??15,gap=o.gap??3,cell=o.cell||3,cells=new Map(),p=[0,0,0];
  for(let i=0;i<cloud.length;i+=3){p[0]=cloud[i];p[1]=cloud[i+1];p[2]=cloud[i+2];if(owNearLine(grid,p,gap))continue;
    const k=OW_LK(Math.floor(p[0]/cell),Math.floor(p[1]/cell),Math.floor(p[2]/cell));let q=cells.get(k);if(!q)cells.set(k,q=[]);q.push(i);}
  const seen=new Set(),out=[],M=2048*2048;
  for(const k0 of cells.keys()){if(seen.has(k0))continue;seen.add(k0);const st=[k0],idx=[];
    while(st.length){const k=st.pop();idx.push(...cells.get(k));const z=k%2048,y=Math.floor(k/2048)%2048,x=Math.floor(k/M);
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let d=-1;d<=1;d++){const n=((x+a)*2048+(y+b))*2048+(z+d);if(cells.has(n)&&!seen.has(n)){seen.add(n);st.push(n);}}}
    const far=j=>{let best=j,bd=-1;for(const i of idx){const d=(cloud[i]-cloud[j])**2+(cloud[i+1]-cloud[j+1])**2+(cloud[i+2]-cloud[j+2])**2;if(d>bd){bd=d;best=i;}}return [best,Math.sqrt(bd)];};
    const [A]=far(idx[0]),[,L]=far(A);if(L<len)continue;
    const pts=new Float32Array(idx.length*3),c=[0,0,0];idx.forEach((i,j)=>{for(let k=0;k<3;k++){pts[j*3+k]=cloud[i+k];c[k]+=cloud[i+k]/idx.length;}});
    let at=idx[0],ad=Infinity;for(const i of idx){const d=(cloud[i]-c[0])**2+(cloud[i+1]-c[1])**2+(cloud[i+2]-c[2])**2;if(d<ad){ad=d;at=i;}}
    out.push({no:0,pts,len:L,at:[cloud[at],cloud[at+1],cloud[at+2]]});}
  out.sort((a,b)=>b.len-a.len);out.forEach((q,i)=>{q.no=i+1;});return out;}
/* ---------- #207 тёмные швы (у коня): та же owSeamCloud по перевёрнутой яркости — светлота шва max(r,g,b) < 60 → после переворота ≥ 195 ----------
   px — как getImageData → новый {W, H, data}: каждый канал = 255 − max(r,g,b), альфа 255 (как horse-h8m2q/tools/verify.js); исходная картинка не меняется */
const OW_DARK=60;
function owPxInvert(px){const {W,H,data}=px,d=new Uint8ClampedArray(data.length);for(let i=0;i<data.length;i+=4){const v=255-Math.max(data[i],data[i+1],data[i+2]);d[i]=d[i+1]=d[i+2]=v;d[i+3]=255;}return {W,H,data:d};}
// порог для owSeamCloud: тёмные — по перевёрнутой картинке, светлые — как облако кальки «Текстура» (OW_SEAM в owork.js)
function owMissThr(dark){return dark?(255-OW_DARK)/255:OW_SEAM[1];}
/* искать тёмные швы? Галочку «Тёмные швы» на этой модели не трогали (store('ow-seam-dark:<id>') пуст) — по модели (fig.seam === 'dark'), иначе — её значение.
   Ключ — свой у каждой модели (id — фигура или имя файла): галочка, поставленная на коне, не переключает овчарку */
function owSeamDark(fig,id){const v=store('ow-seam-dark'+(id?':'+id:''));return v===null||v===undefined?(fig||{}).seam==='dark':v==='1';}
