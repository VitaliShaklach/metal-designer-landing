// #199: линии по изломам модели коня → workshop-m3k8w/models/horse/lines.json (разметка мастерской). Модель только читается.
// node workshop-m3k8w/tools/horse/lines.js [ang=10] [minArea=1200] [tol=3] [minLen=0]
const fs=require('fs'),path=require('path'),vm=require('vm');
const NAME='Конь на стену.glb',ROOT=path.join(__dirname,'../../..');
const DEF={ang:10,minArea:1200,tol:3,minLen:0};   // градусы, мм², мм, мм; minLen 0 — ничего не отбрасываем

// сварка по положению: parseGLB отдаёт вершины как в файле, на стыках развёртки они раздвоены. Номера — по порядку обхода граней
function weld(V,F){const map=new Map(),P=[],G=new Int32Array(F.length),id=new Int32Array(V.length/3).fill(-1);
  for(let i=0;i<F.length;i++){const v=F[i];if(id[v]<0){const k=Math.round(V[v*3]*1000)+','+Math.round(V[v*3+1]*1000)+','+Math.round(V[v*3+2]*1000);let j=map.get(k);if(j===undefined){j=P.length/3;P.push(V[v*3],V[v*3+1],V[v*3+2]);map.set(k,j);}id[v]=j;}G[i]=id[v];}
  return {P:Float64Array.from(P),G};}

// области: рост по соседям, пока излом ребра < ang И нормаль отличается от средней нормали области меньше чем на ang
function regions(P,G,ang){const nt=G.length/3,nv=P.length/3,N=new Float64Array(nt*3),A=new Float64Array(nt);
  for(let t=0;t<nt;t++){const a=G[t*3]*3,b=G[t*3+1]*3,c=G[t*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],wx=P[c]-P[a],wy=P[c+1]-P[a+1],wz=P[c+2]-P[a+2],
      x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx,l=Math.hypot(x,y,z);A[t]=l/2;if(l){N[t*3]=x/l;N[t*3+1]=y/l;N[t*3+2]=z/l;}}
  const edge=new Map(),ea=[],eb=[],t1=[],t2=[],TE=new Int32Array(nt*3).fill(-1);
  for(let t=0;t<nt;t++)for(let k=0;k<3;k++){const a=G[t*3+k],b=G[t*3+(k+1)%3];if(a===b)continue;const key=a<b?a*nv+b:b*nv+a;let e=edge.get(key);
    if(e===undefined){e=ea.length;edge.set(key,e);ea.push(Math.min(a,b));eb.push(Math.max(a,b));t1.push(t);t2.push(-1);}else if(t2[e]<0&&t1[e]!==t)t2[e]=t;TE[t*3+k]=e;}
  const other=(e,t)=>t1[e]===t?t2[e]:t1[e],dot=(t,u)=>N[t*3]*N[u*3]+N[t*3+1]*N[u*3+1]+N[t*3+2]*N[u*3+2],cos=Math.cos(ang*Math.PI/180);
  const lab=new Int32Array(nt).fill(-1);let nl=0;const order=Array.from({length:nt},(_,t)=>t).sort((a,b)=>A[b]-A[a]||a-b),st=[];
  for(const s of order){if(lab[s]>=0)continue;lab[s]=nl;let x=N[s*3]*A[s],y=N[s*3+1]*A[s],z=N[s*3+2]*A[s];st.length=0;st.push(s);
    while(st.length){const t=st.pop();for(let k=0;k<3;k++){const e=TE[t*3+k];if(e<0)continue;const u=other(e,t);if(u<0||lab[u]>=0||dot(t,u)<=cos)continue;
        const l=Math.hypot(x,y,z)||1;if((N[u*3]*x+N[u*3+1]*y+N[u*3+2]*z)/l<=cos)continue;lab[u]=nl;st.push(u);x+=N[u*3]*A[u];y+=N[u*3+1]*A[u];z+=N[u*3+2]*A[u];}}
    nl++;}
  return {lab,nl,A,N,ea,eb,t1,t2,dot};}

// области меньше minArea — к соседу с самым слабым средним изломом на общей границе, пока такие есть
function merge(R,minArea){const {lab,nl,A,ea,t1,t2,dot}=R,area=new Float64Array(nl),root=new Int32Array(nl).map((_,i)=>i);
  for(let t=0;t<lab.length;t++)area[lab[t]]+=A[t];
  const find=r=>{while(root[r]!==r){root[r]=root[root[r]];r=root[r];}return r;};
  const border=[];for(let e=0;e<ea.length;e++)if(t2[e]>=0&&lab[t1[e]]!==lab[t2[e]])border.push(e);
  const deg=border.map(e=>Math.acos(Math.max(-1,Math.min(1,dot(t1[e],t2[e])))));
  for(let round=0;round<60;round++){const adj=new Map();
    border.forEach((e,i)=>{const a=find(lab[t1[e]]),b=find(lab[t2[e]]);if(a===b)return;for(const [p,q] of [[a,b],[b,a]]){let m=adj.get(p);if(!m)adj.set(p,m=new Map());let s=m.get(q);if(!s)m.set(q,s={s:0,n:0});s.s+=deg[i];s.n++;}});
    const small=[...adj.keys()].filter(r=>area[r]<minArea).sort((x,y)=>area[x]-area[y]||x-y),busy=new Set(),grew=new Set();let did=0;
    for(const r of small){if(grew.has(r))continue;let best=-1,bd=Infinity;for(const [q,s] of adj.get(r)){const d=s.s/s.n;if(!busy.has(q)&&(d<bd||d===bd&&q<best)){bd=d;best=q;}}
      if(best<0)continue;root[r]=best;area[best]+=area[r];busy.add(r);grew.add(best);did++;}
    if(!did)break;}
  for(let t=0;t<lab.length;t++)lab[t]=find(lab[t]);}

// границы областей → цепочки номеров вершин от узла до узла (узел — где граничных рёбер не два); кольцо без узлов — {ring:true}
function chains(R){const {lab,ea,eb,t1,t2}=R,adj=new Map(),list=[];
  const add=(a,e)=>{let q=adj.get(a);if(!q)adj.set(a,q=[]);q.push(e);};
  for(let e=0;e<ea.length;e++)if(t2[e]<0||lab[t1[e]]!==lab[t2[e]]){list.push(e);add(ea[e],e);add(eb[e],e);}
  const used=new Set(),out=[],isNode=v=>adj.get(v).length!==2;
  const walk=(v,e)=>{const ids=[v];let cur=v;for(;;){used.add(e);cur=ea[e]===cur?eb[e]:ea[e];ids.push(cur);if(isNode(cur)||cur===v)break;const nx=adj.get(cur).find(x=>!used.has(x));if(nx===undefined)break;e=nx;}return ids;};
  for(const [v,es] of adj)if(es.length!==2)for(const e of es)if(!used.has(e)){const ids=walk(v,e);out.push({ids,free:es.length===1||adj.get(ids[ids.length-1]).length===1});}
  for(const e of list)if(!used.has(e))out.push({ids:walk(ea[e],e),ring:true});
  return out;}

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const pathLen=p=>{let s=0;for(let i=1;i<p.length;i++)s+=dist(p[i-1],p[i]);return s;};
// Дуглас — Пекер: точки не двигаются, только убираются лишние
function dp(l,tol){if(l.length<3)return l;const keep=new Uint8Array(l.length);keep[0]=keep[l.length-1]=1;const st=[[0,l.length-1]];
  while(st.length){const [a,b]=st.pop(),A=l[a],B=l[b],ab=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],L2=ab[0]**2+ab[1]**2+ab[2]**2;let bi=-1,bd=tol*tol;
    for(let i=a+1;i<b;i++){const p=l[i],t=L2?Math.max(0,Math.min(1,((p[0]-A[0])*ab[0]+(p[1]-A[1])*ab[1]+(p[2]-A[2])*ab[2])/L2)):0,d=(p[0]-A[0]-ab[0]*t)**2+(p[1]-A[1]-ab[1]*t)**2+(p[2]-A[2]-ab[2]*t)**2;if(d>bd){bd=d;bi=i;}}
    if(bi>=0){keep[bi]=1;st.push([a,bi],[bi,b]);}}
  return l.filter((_,i)=>keep[i]);}
// замкнутый путь (первая точка повторена в конце) — упрощаем двумя половинами, иначе схлопнется
function dpLoop(l,tol){let m=0,md=-1;for(let i=1;i<l.length-1;i++){const d=dist(l[i],l[0]);if(d>md){md=d;m=i;}}return m?dp(l.slice(0,m+1),tol).concat(dp(l.slice(m),tol).slice(1)):l;}
// куски пути в половине x ≥ 0; точка перехода — на самом ребре модели
function half(p){const out=[];let cur=[];const cut=(a,b)=>{const t=a[0]/(a[0]-b[0]);return [0,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];};
  for(let i=0;i<p.length;i++){const q=p[i],r=p[i-1];if(r&&(r[0]<0)!==(q[0]<0)){const c=cut(r,q);if(r[0]<0)cur=[c];else{cur.push(c);out.push(cur);cur=[];}}if(q[0]>=0)cur.push(q);}
  if(cur.length)out.push(cur);
  return out.map(s=>s.filter((q,i)=>!i||dist(q,s[i-1])>1e-6)).filter(s=>s.length>1);}

function creaseStrokes(V,F,opt){const o={...DEF,...opt},{P,G}=weld(V,F),R=regions(P,G,o.ang);merge(R,o.minArea);
  const out=[],pt=i=>[P[i*3],P[i*3+1],P[i*3+2]];
  for(const c of chains(R)){let path3=c.ids.map(pt);const loop=c.ids[0]===c.ids[c.ids.length-1];
    let parts=half(path3);const whole=parts.length===1&&parts[0].length===path3.length;
    // кольцо, разрезанное серединой, начато с произвольной вершины — склеить конец с началом
    if(loop&&parts.length>1){const a=parts[0],z=parts[parts.length-1];if(dist(a[0],path3[0])<1e-9&&dist(z[z.length-1],path3[0])<1e-9){parts[0]=z.concat(a.slice(1));parts.pop();}}
    for(const s of parts){if(c.free&&pathLen(s)<o.minLen)continue;
      // у «line» мастерская зачёркивает по одной стороне, у «pen» — штрих целиком: кривая из десятков сторон должна уходить одним взмахом
      if(loop&&whole){const q=dpLoop(s,o.tol).slice(0,-1);if(q.length>2)out.push({k:'pen',pts:q,closed:true});else if(q.length===2)out.push({k:'line',pts:q});}
      else{const q=dp(s,o.tol);if(q.length>1)out.push({k:q.length>2?'pen':'line',pts:q});}}}
  return out;}

// модель в кадре мастерской — теми же функциями, что у страницы
function loadModel(){const c={console,Math,TextDecoder,Blob};vm.createContext(c);for(const f of ['mesh','tlines','markup','ow-core'])vm.runInContext(fs.readFileSync(path.join(ROOT,'workshop-m3k8w/js',f+'.js'),'utf8'),c);
  const b=fs.readFileSync(path.join(ROOT,'workshop-m3k8w/models/horse/horse.glb'));c.buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
  return {c,...vm.runInContext('(()=>{const m=parseGLB(buf),o=owMesh(m);return {V:o.V,F:o.F,T:o.T,img:m.img};})()',c)};}
function artFile(c,mk){c.mk=mk;return JSON.stringify({type:'md-art',v:1,ow:{src:'file',id:NAME,name:NAME.replace(/\.glb$/,'')},name:NAME.replace(/\.glb$/,''),mk:JSON.parse(vm.runInContext('mkSave(mk)',c))});}

module.exports={creaseStrokes,loadModel,artFile,weld,NAME,DEF};

if(require.main===module){const [ang,minArea,tol,minLen]=process.argv.slice(2).map(Number),opt={...DEF};
  Object.entries({ang,minArea,tol,minLen}).forEach(([k,v])=>{if(Number.isFinite(v))opt[k]=v;});
  // removed.json — кривые, которые Виталий велел удалить (по точкам: номера после удаления сдвигаются)
  const rem=new Set(JSON.parse(fs.readFileSync(path.join(ROOT,'workshop-m3k8w/models/horse/removed.json'),'utf8')).map(s=>JSON.stringify(s.pts)));
  console.time('всего');const m=loadModel(),mk=creaseStrokes(m.V,m.F,opt).filter(s=>!rem.has(JSON.stringify(s.pts.map(p=>p.map(x=>Math.round(x*100)/100)))));
  fs.writeFileSync(path.join(ROOT,'workshop-m3k8w/models/horse/lines.json'),artFile(m.c,mk));console.timeEnd('всего');
  console.log(JSON.stringify(opt),'штрихов',mk.length,'точек',mk.reduce((s,q)=>s+q.pts.length,0),'длина, м',(mk.reduce((s,q)=>s+pathLen(q.closed?[...q.pts,q.pts[0]]:q.pts),0)/1000).toFixed(1));}
