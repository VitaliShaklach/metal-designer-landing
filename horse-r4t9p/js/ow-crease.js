/* ---------- #193 «Изломы» (план docs/superpowers/plans/2026-12-03-ws-creases.md): рёбра модели, где соседние треугольники стоят под углом ----------
   Один раз на модель — owCreaseEdges (сварка вершин по положению, угол каждого ребра); при смене порогов — только owCreaseSeg (отбор, цепочки, длина) и owCreaseFree («Только без линии»).
   Отрезки — пары точек (6 чисел), как seg у mkSnap; в .nrm — нормаль поверхности у каждой точки (лента поднимается по ней, обратная сторона отсекается) */
// хеш трёх целых (координаты ×1000 или номера вершин) → ячейка таблицы mask+1
const owCrH=(x,y,z,mask)=>(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791))&mask;
const owCrPow2=n=>{let c=1024;while(c<n)c*=2;return c;};
/* сварка по положению — как weld в tools/horse/lines.js (#199): координата ×1000 с округлением, у Meshy на стыках развёртки вершины раздвоены.
   Номера — по порядку обхода граней. Таблица на типизированных массивах: у коня 1,28 млн треугольников, Map со строками — секунды. → {P: Float32Array xyz, G: Uint32Array — F в новых номерах} */
function owCreaseWeld(V,F){const nv=V.length/3,id=new Int32Array(nv).fill(-1),cap=owCrPow2(nv*2),mask=cap-1,H=new Int32Array(cap).fill(-1),Q=new Int32Array(nv*3),P=new Float32Array(nv*3),G=new Uint32Array(F.length);let np=0;
  for(let i=0;i<F.length;i++){const v=F[i];if(id[v]<0){const x=Math.round(V[v*3]*1000),y=Math.round(V[v*3+1]*1000),z=Math.round(V[v*3+2]*1000);let h=owCrH(x,y,z,mask),j;
      for(;;){j=H[h];if(j<0){j=np++;H[h]=j;Q[j*3]=x;Q[j*3+1]=y;Q[j*3+2]=z;P[j*3]=V[v*3];P[j*3+1]=V[v*3+1];P[j*3+2]=V[v*3+2];break;}if(Q[j*3]===x&&Q[j*3+1]===y&&Q[j*3+2]===z)break;h=(h+1)&mask;}
      id[v]=j;}G[i]=id[v];}
  return {P:P.slice(0,np*3),G};}
/* углы рёбер: рёбра ровно с двумя треугольниками (край модели — один, «не многообразие» — три и больше — не входят; ребро вырожденного треугольника — тоже).
   Вырожденный — синус угла при вершине меньше 1e-6 (три точки на одной прямой, игла): его нормаль не считается. lo — рёбра положе lo° не хранятся (у страницы — нижний предел поля «Угол от»).
   → {P, a, b: Uint32Array — концы рёбер (номера в P), ang: Float32Array — угол между нормалями, °, n: Float32Array — средняя нормаль ребра (xyz)} */
function owCreaseEdges(V,F,lo=0){const {P,G}=owCreaseWeld(V,F),nt=G.length/3,N=new Float32Array(nt*3),bad=new Uint8Array(nt);
  for(let t=0;t<nt;t++){const a=G[t*3]*3,b=G[t*3+1]*3,c=G[t*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],wx=P[c]-P[a],wy=P[c+1]-P[a+1],wz=P[c+2]-P[a+2],
      x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx,l=Math.hypot(x,y,z);if(!(l>1e-6*Math.hypot(ux,uy,uz)*Math.hypot(wx,wy,wz))){bad[t]=1;continue;}N[t*3]=x/l;N[t*3+1]=y/l;N[t*3+2]=z/l;}
  const cap=owCrPow2(G.length*2),mask=cap-1,H=new Int32Array(cap).fill(-1),EA=new Int32Array(G.length),EB=new Int32Array(G.length),T1=new Int32Array(G.length),T2=new Int32Array(G.length),K=new Uint8Array(G.length);let ne=0;
  for(let t=0;t<nt;t++)for(let k=0;k<3;k++){let a=G[t*3+k],b=G[t*3+(k+1)%3];if(a===b)continue;if(a>b){const s=a;a=b;b=s;}let h=owCrH(a,b,0,mask),e;
    for(;;){e=H[h];if(e<0){e=ne++;H[h]=e;EA[e]=a;EB[e]=b;T1[e]=t;K[e]=0;break;}if(EA[e]===a&&EB[e]===b)break;h=(h+1)&mask;}
    if(K[e]===1)T2[e]=t;if(K[e]<3)K[e]++;if(bad[t])K[e]=3;}
  const k=Math.cos(lo*Math.PI/180),out=[];
  for(let e=0;e<ne;e++){if(K[e]!==2)continue;const p=T1[e]*3,q=T2[e]*3,d=N[p]*N[q]+N[p+1]*N[q+1]+N[p+2]*N[q+2];if(lo>0&&d>k)continue;out.push(e);}
  const n=out.length,A=new Uint32Array(n),B=new Uint32Array(n),ang=new Float32Array(n),EN=new Float32Array(n*3);
  out.forEach((e,i)=>{const p=T1[e]*3,q=T2[e]*3,d=N[p]*N[q]+N[p+1]*N[q+1]+N[p+2]*N[q+2];A[i]=EA[e];B[i]=EB[e];ang[i]=Math.acos(Math.max(-1,Math.min(1,d)))*180/Math.PI;
    let x=N[p]+N[q],y=N[p+1]+N[q+1],z=N[p+2]+N[q+2],l=Math.hypot(x,y,z);if(l<1e-6){x=N[p];y=N[p+1];z=N[p+2];l=1;}EN[i*3]=x/l;EN[i*3+1]=y/l;EN[i*3+2]=z/l;});
  return {P,a:A,b:B,ang,n:EN};}
/* изломы под порог: рёбра с углом ≥ ang°, связанные общими вершинами в цепочки; цепочка короче minLen мм (сумма длин её рёбер) выброшена — на скруглениях Meshy россыпь мелких углов.
   → Float32Array отрезков (6 чисел), .nrm — нормаль ребра у обеих точек */
function owCreaseSeg(E,ang,minLen){const {P,a,b}=E,nv=P.length/3,sel=[];for(let i=0;i<a.length;i++)if(E.ang[i]>=ang)sel.push(i);
  const R=new Int32Array(nv).fill(-1),find=v=>{let r=v;while(R[r]>=0)r=R[r];while(R[v]>=0){const n=R[v];R[v]=r;v=n;}return r;},L=new Float64Array(nv),len=i=>{const p=a[i]*3,q=b[i]*3;return Math.hypot(P[p]-P[q],P[p+1]-P[q+1],P[p+2]-P[q+2]);};
  for(const i of sel){const x=find(a[i]),y=find(b[i]);if(x!==y)R[y]=x;}
  for(const i of sel)L[find(a[i])]+=len(i);
  const keep=sel.filter(i=>L[find(a[i])]>=minLen),S=new Float32Array(keep.length*6),M=new Float32Array(keep.length*6);
  keep.forEach((i,j)=>{const p=a[i]*3,q=b[i]*3,o=j*6;S[o]=P[p];S[o+1]=P[p+1];S[o+2]=P[p+2];S[o+3]=P[q];S[o+4]=P[q+1];S[o+5]=P[q+2];for(let k=0;k<6;k++)M[o+k]=E.n[i*3+k%3];});
  S.nrm=M;return S;}
/* «Только без линии»: отрезки изломов, у которых середина дальше gap мм от линий разметки (grid — owLineGrid, #207) → Float32Array с .nrm, как у owCreaseSeg */
function owCreaseFree(seg,grid,gap){const keep=[],p=[0,0,0];for(let o=0;o<seg.length;o+=6){p[0]=(seg[o]+seg[o+3])/2;p[1]=(seg[o+1]+seg[o+4])/2;p[2]=(seg[o+2]+seg[o+5])/2;if(!owNearLine(grid,p,gap))keep.push(o);}
  const S=new Float32Array(keep.length*6),M=new Float32Array(keep.length*6);keep.forEach((o,j)=>{S.set(seg.subarray(o,o+6),j*6);if(seg.nrm)M.set(seg.nrm.subarray(o,o+6),j*6);});S.nrm=M;return S;}
