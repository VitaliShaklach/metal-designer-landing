// #199: сверка lines.json со швами на текстуре модели (тёмные пиксели) и с самой моделью. Ничего не меняет.
// node workshop-m3k8w/tools/horse/verify.js <texture.bmp 24 бит> [out.json]
// texture.bmp — картинка из horse.glb, пересохранённая в BMP (PowerShell System.Drawing); out.json — куски для снимков (shoot.js)
const fs=require('fs'),path=require('path'),vm=require('vm');
const {loadModel,creaseStrokes}=require('./lines.js');
const DARK=60,NEAR=2,CONFIRM=.7,MISS=5,OFF=3,CELL=2;   // порог шва по светлоте; «шов в пределах», мм; доля длины; шов без штриха дальше, мм; отход, мм

function readBmp(f){const b=fs.readFileSync(f),off=b.readUInt32LE(10),W=b.readInt32LE(18),H=b.readInt32LE(22),bpp=b.readUInt16LE(28);if(bpp!==24)throw new Error('нужен BMP 24 бит');
  const h=Math.abs(H),row=(W*3+3)&~3,data=new Uint8Array(W*h*4);
  for(let y=0;y<h;y++){const src=off+(H>0?h-1-y:y)*row;for(let x=0;x<W;x++){const s=src+x*3,d=(y*W+x)*4;data[d]=b[s+2];data[d+1]=b[s+1];data[d+2]=b[s];data[d+3]=255;}}
  return {W,H:h,data};}
const key=(x,y,z)=>((x+1024)*2048+(y+1024))*2048+(z+1024);
const cells=pts=>{const G=new Map();for(let i=0;i<pts.length;i+=3){const k=key(Math.floor(pts[i]/CELL),Math.floor(pts[i+1]/CELL),Math.floor(pts[i+2]/CELL));let q=G.get(k);if(!q)G.set(k,q=[]);q.push(i);}return {G,pts};};
function within(C,p,r){const R=Math.ceil(r/CELL),c=p.map(x=>Math.floor(x/CELL)),r2=r*r;for(let x=-R;x<=R;x++)for(let y=-R;y<=R;y++)for(let z=-R;z<=R;z++){const q=C.G.get(key(c[0]+x,c[1]+y,c[2]+z));if(!q)continue;
  for(const i of q)if((C.pts[i]-p[0])**2+(C.pts[i+1]-p[1])**2+(C.pts[i+2]-p[2])**2<=r2)return true;}return false;}
// точки штриха через CELL мм
function sample(s){const P=s.closed?[...s.pts,s.pts[0]]:s.pts,out=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/CELL));for(let k=0;k<n;k++)out.push(a.map((x,j)=>x+(b[j]-x)*(k+.5)/n));}return out;}
const mirror=p=>[-p[0],p[1],p[2]];

function main(){const [tex,outF]=process.argv.slice(2);if(!tex){console.error('node verify.js <texture.bmp> [out.json]');process.exit(1);}
  const m=loadModel(),c=m.c,mk=JSON.parse(fs.readFileSync(path.join(__dirname,'../../models/horse/lines.json'),'utf8')).mk;
  // облако швов: owSeamCloud берёт светлые пиксели, поэтому картинку переворачиваем по яркости (светлота = max канала)
  const px=readBmp(tex);for(let i=0;i<px.data.length;i+=4){const v=255-Math.max(px.data[i],px.data[i+1],px.data[i+2]);px.data[i]=px.data[i+1]=px.data[i+2]=v;}
  c.V=m.V;c.F=m.F;c.T=m.T;c.px=px;c.thr=(255-DARK)/255;
  const cloud=vm.runInContext('owSeamCloud(V,T,F,px,thr,1)',c),seams=cells(cloud);
  vm.runInContext('G=owGrid(V,F)',c);
  const surf=p=>{c.p=p;return vm.runInContext('owNear(G,p,8)||owNear(G,p,60)',c);};
  let total=0,offLen=0;const res=mk.map((s,i)=>{const S=sample(s).map(p=>{const h=surf(p),q=h?h.p:p,off=!h||h.d>OFF;total+=CELL;if(off)offLen+=CELL;return {p:q,off,on:within(seams,q,NEAR)};});
    const share=S.filter(x=>x.on).length/(S.length||1);return {i,share,ok:share>=CONFIRM,S};});
  // зеркальная копия против швов левой половины
  let mirLen=0,mirOff=0;const mirBad=[];mk.forEach((s,i)=>{if(s.pts.every(p=>Math.abs(p[0])<=1))return;let bad=0,n=0;for(const p of sample(s)){const h=surf(mirror(p));n++;if(!h||!within(seams,h.p,NEAR+1))bad++;}mirLen+=n;mirOff+=bad;if(bad/n>.3)mirBad.push(i);});
  // зеркальная копия против изломов левой половины (модель, отражённая по x)
  const MV=Float32Array.from(m.V,(v,i)=>i%3?v:-v),MF=Uint32Array.from(m.F);for(let t=0;t<MF.length;t+=3){const x=MF[t+1];MF[t+1]=MF[t+2];MF[t+2]=x;}
  const left=[];for(const s of creaseStrokes(MV,MF,{tol:.5}))for(const p of sample(s))left.push(...p);
  const L=cells(left);let crLen=0,crOff=0;for(const s of mk){if(s.pts.every(p=>Math.abs(p[0])<=1))continue;for(const p of sample(s)){crLen++;if(!within(L,p,OFF))crOff++;}}
  // швы без штриха: точки облака в половине x ≥ 0 дальше MISS мм от любого штриха (и его зеркала) → клетки 3 мм → связные куски
  const drawn=[];for(const r of res)for(const x of r.S){drawn.push(...x.p);drawn.push(...mirror(x.p));}
  const D=cells(drawn),VX=3,miss=new Map(),all=new Set();
  for(let i=0;i<cloud.length;i+=3){if(cloud[i]<0)continue;const p=[cloud[i],cloud[i+1],cloud[i+2]],k=p.map(x=>Math.floor(x/VX)).join();all.add(k);if(!miss.has(k)&&!within(D,p,MISS))miss.set(k,p);}
  const seen=new Set(),pieces=[];for(const [k0] of miss){if(seen.has(k0))continue;seen.add(k0);const st=[k0],q=[];while(st.length){const k=st.pop(),[x,y,z]=k.split(',').map(Number);q.push(miss.get(k));
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let d=-1;d<=1;d++){const n=(x+a)+','+(y+b)+','+(z+d);if(miss.has(n)&&!seen.has(n)){seen.add(n);st.push(n);}}}
    const lo=[0,1,2].map(j=>q.reduce((s,p)=>Math.min(s,p[j]),Infinity)),hi=[0,1,2].map(j=>q.reduce((s,p)=>Math.max(s,p[j]),-Infinity)),len=Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);
    if(len>=15)pieces.push({len,at:q.reduce((s,p)=>s.map((v,j)=>v+p[j]/q.length),[0,0,0]),pts:q});}
  pieces.sort((a,b)=>b.len-a.len);
  const ok=res.filter(r=>r.ok).length,none=res.filter(r=>r.share<.3).length;
  const sum={strokes:mk.length,confirmed:ok,unconfirmed:mk.length-ok,noSeam:none,lengthM:+(total/1000).toFixed(1),
    confirmedLengthShare:+(res.reduce((s,r)=>s+r.S.filter(x=>x.on).length,0)*CELL/total).toFixed(3),offSurfaceShare:+(offLen/total).toFixed(3),
    mirrorOffCreaseShare:+(crOff/crLen).toFixed(3),mirrorOffSeamShare:+(mirOff/mirLen).toFixed(3),mirrorBad:mirBad.length,
    seamCells:all.size,missedCells:miss.size,missedShare:+(miss.size/all.size).toFixed(3),missedPieces:pieces.length,missedLengthM:+(pieces.reduce((s,p)=>s+p.len,0)/1000).toFixed(1)};
  console.log(JSON.stringify(sum,null,1));
  if(outF)fs.writeFileSync(outF,JSON.stringify({sum,strokes:res.map(r=>({i:r.i,ok:r.ok,share:+r.share.toFixed(2),pts:r.S.map(x=>x.p.map(v=>+v.toFixed(1)))})),
    missed:pieces.map(p=>({len:Math.round(p.len),at:p.at.map(v=>+v.toFixed(1)),pts:p.pts.map(q=>q.map(v=>+v.toFixed(1)))}))}));}
main();
