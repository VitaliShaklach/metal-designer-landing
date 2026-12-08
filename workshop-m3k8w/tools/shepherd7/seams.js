// #228: швы текстуры овчарки в 3D с мерой чёткости. Ничего не меняет.
// Шов — пиксель светлее OW_SEAM[1] (как облако кальки «Текстура», owSeamCloud). Чёткость — по картинке: у чёткого шва край резкий (светлота прыгает с гипса ≈100 до белого за 1–2 пикселя),
// у размытой полосы край плавный (шаг ≈ 25 на пиксель). Каждому пикселю шва — крутизна ближайшей кромки шва: наибольший шаг светлоты между соседними пикселями в радиусе EDGE_R от
// пикселя кромки (у него сосед — не шов), разнесённая внутрь шва волной. Шов шириной хоть 10 пикселей, но с резким краем — чёткий; полоса с мягким краем — размытая целиком.
const STEEP=60,EDGE_R=2;   // крутизна кромки (светлота на пиксель) — порог чёткого шва; радиус поиска шага от кромки, пикселей

function lum(px){const n=px.W*px.H,L=new Uint8Array(n);for(let i=0;i<n;i++)L[i]=Math.max(px.data[i*4],px.data[i*4+1],px.data[i*4+2]);return L;}
// → Uint8Array: крутизна ближайшей кромки для пикселей шва (L ≥ lim), 0 — не шов
function edgeSteep(L,W,H,lim){const N=W*H,g=new Uint8Array(N),st=new Uint8Array(N),seen=new Uint8Array(N),br=i=>L[i]>=lim;let fr=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;g[i]=Math.max(x<W-1?Math.abs(L[i+1]-L[i]):0,y<H-1?Math.abs(L[i+W]-L[i]):0);}
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(!br(i))continue;if(x>0&&x<W-1&&y>0&&y<H-1&&br(i-1)&&br(i+1)&&br(i-W)&&br(i+W))continue;
    let s=0;for(let a=-EDGE_R;a<=EDGE_R;a++)for(let b=-EDGE_R;b<=EDGE_R;b++){const X=x+b,Y=y+a;if(X<0||Y<0||X>=W||Y>=H)continue;const v=g[Y*W+X];if(v>s)s=v;}
    st[i]=Math.max(1,s);seen[i]=1;fr.push(i);}
  while(fr.length){const nx=[];for(const i of fr){const x=i%W;for(const q of [x>0?i-1:-1,x<W-1?i+1:-1,i-W,i+W])if(q>=0&&q<N&&!seen[q]&&br(q)){seen[q]=1;st[q]=st[i];nx.push(q);}}fr=nx;}
  return st;}

// облако как owSeamCloud страницы (центр пикселя внутри треугольника uv → точка по барицентрическим), пиксели светлее lo; с пикселем и светлотой → {P, X, L}
function texelCloud(V,T,F,px,Lum,lo){const {W,H}=px,P=[],X=[],LL=[],lim=lo*255-1e-9;
  for(let t=0;t<F.length;t+=3){const a=F[t],b=F[t+1],c=F[t+2],xa=T[a*2]*W-.5,ya=(1-T[a*2+1])*H-.5,xb=T[b*2]*W-.5,yb=(1-T[b*2+1])*H-.5,xc=T[c*2]*W-.5,yc=(1-T[c*2+1])*H-.5;
    const d=(xb-xa)*(yc-ya)-(xc-xa)*(yb-ya);if(Math.abs(d)<1e-12)continue;
    const x0=Math.max(0,Math.ceil(Math.min(xa,xb,xc)-1e-7)),y0=Math.max(0,Math.ceil(Math.min(ya,yb,yc)-1e-7)),x1=Math.min(W-1,Math.floor(Math.max(xa,xb,xc)+1e-7)),y1=Math.min(H-1,Math.floor(Math.max(ya,yb,yc)+1e-7));
    if(x0>x1||y0>y1)continue;
    const A=a*3,B=b*3,C=c*3,ux=V[B]-V[A],uy=V[B+1]-V[A+1],uz=V[B+2]-V[A+2],wx=V[C]-V[A],wy=V[C+1]-V[A+1],wz=V[C+2]-V[A+2];
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const k=y*W+x;if(Lum[k]<lim)continue;
      const s=((x-xa)*(yc-ya)-(xc-xa)*(y-ya))/d,r=((xb-xa)*(y-ya)-(x-xa)*(yb-ya))/d;if(s<-1e-7||r<-1e-7||s+r>1+1e-7)continue;
      P.push(V[A]+ux*s+wx*r,V[A+1]+uy*s+wy*r,V[A+2]+uz*s+wz*r);X.push(k);LL.push(Lum[k]);}}
  return {P:new Float32Array(P),X:Uint32Array.from(X),L:Uint8Array.from(LL)};}

// сетка клеток cs мм над точками P (xyz подряд)
function grid(P,cs){const n=P.length/3,K=new Float64Array(n);for(let i=0;i<n;i++)K[i]=((Math.floor(P[i*3]/cs)+1024)*4096+Math.floor(P[i*3+1]/cs)+1024)*4096+Math.floor(P[i*3+2]/cs)+1024;
  const ord=Uint32Array.from({length:n},(_,i)=>i).sort((a,b)=>K[a]-K[b]),m=new Map();for(let j=0;j<n;){const k=K[ord[j]];let e=j;while(e<n&&K[ord[e]]===k)e++;m.set(k,[j,e]);j=e;}
  return {P,cs,ord,m};}
// fn(i, d²) для точек сетки в шаре (p, r)
function each(G,p,r,fn){const {P,cs,ord,m}=G,R=Math.ceil(r/cs),c=[0,1,2].map(k=>Math.floor(p[k]/cs)+1024),r2=r*r;
  for(let x=-R;x<=R;x++)for(let y=-R;y<=R;y++)for(let z=-R;z<=R;z++){const s=m.get(((c[0]+x)*4096+c[1]+y)*4096+c[2]+z);if(!s)continue;
    for(let j=s[0];j<s[1];j++){const i=ord[j],d2=(P[i*3]-p[0])**2+(P[i*3+1]-p[1])**2+(P[i*3+2]-p[2])**2;if(d2<=r2)fn(i,d2);}}}

/* швы модели: px — текстура, seam — OW_SEAM ([полутон, шов]). → {G: сетка 1 мм по всем точкам светлее seam[0], kind: Uint8Array на точку — 2 чёткий шов, 1 размытый шов, 0 полутон (бледный след)} */
function seamCloud(V,T,F,px,seam){const L=lum(px),hi=seam[1]*255-1e-9,st=edgeSteep(L,px.W,px.H,hi),C=texelCloud(V,T,F,px,L,seam[0]);
  const kind=new Uint8Array(C.X.length);for(let i=0;i<kind.length;i++)kind[i]=C.L[i]>=hi?(st[C.X[i]]>=STEEP?2:1):0;
  return {G:grid(C.P,1),P:C.P,kind};}

module.exports={seamCloud,edgeSteep,texelCloud,grid,each,lum,STEEP,EDGE_R};
