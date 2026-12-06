/* ---------- плиты → разметка коня (#216): node workshop-m3k8w/tools/horse/plates-to-markup.js horsep9 22 "из плит 9" [--dir <каталог>] ----------
   Вход — tools/lineplates/<имя>.json сборщика плит: он уже в кадре модели коня, как и разметка (horsep9-xf.json), координаты не переводим.
   Каждое ребро плиты правой половины → линия {k:'line', pts:[a,b]}: общие рёбра соседних плит один раз, срез задней стенки (z = wallZ) и левая половина (x < −eps) выкидываются, ось остаётся.
   Пишет <dir>/Конь на стену.<N>.json (по умолчанию markup/horse) и пересобирает index.json; существующий файл не трогает (код 1). Печатает stat и distStat до предыдущей версии. */
'use strict';
const fs=require('fs'),path=require('path'),{writeIndex,ROOT}=require('../markup-index.js');
const NAME='Конь на стену',OW={src:'file',id:'Конь на стену.glb',name:'Конь на стену'};
const key=p=>p.map(c=>Math.round(c*100)).join(',');
function platesToLines(E,o){const eps=o.eps,wz=o.wallZ,seen=new Map(),st={edges:0,shared:0,wall:0,left:0,zero:0,kept:0},mk=[];
  for(const P of E.P)for(let i=0;i<P.length;i++){const a=E.V[P[i]],b=E.V[P[(i+1)%P.length]],ka=key(a),kb=key(b);st.edges++;
    if(ka===kb){st.zero++;continue;}const k=ka<kb?ka+'|'+kb:kb+'|'+ka;if(seen.has(k)){st.shared++;continue;}seen.set(k,[a,b]);}
  for(const [a,b] of seen.values()){if(wz!=null&&Math.abs(a[2]-wz)<=eps&&Math.abs(b[2]-wz)<=eps){st.wall++;continue;}if(a[0]<-eps||b[0]<-eps){st.left++;continue;}
    mk.push({k:'line',pts:[a.map(c=>+c.toFixed(2)),b.map(c=>+c.toFixed(2))]});}
  st.kept=mk.length;return {mk,stat:st};}
function segDist(p,a,b){const d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],w=[p[0]-a[0],p[1]-a[1],p[2]-a[2]],L=d[0]*d[0]+d[1]*d[1]+d[2]*d[2];
  const t=L>0?Math.max(0,Math.min(1,(w[0]*d[0]+w[1]*d[1]+w[2]*d[2])/L)):0;return Math.hypot(w[0]-t*d[0],w[1]-t*d[1],w[2]-t*d[2]);}
function distStat(mkA,mkB){const S=[];for(const m of mkB)for(let i=0;i+1<m.pts.length;i++)S.push([m.pts[i],m.pts[i+1]]);
  const D=[];for(const m of mkA)for(const p of m.pts){let best=Infinity;for(const [a,b] of S){const d=segDist(p,a,b);if(d<best)best=d;}D.push(best);}
  D.sort((x,y)=>x-y);const q=f=>D.length?+D[Math.min(D.length-1,Math.floor(f*D.length))].toFixed(2):NaN;return {median:q(0.5),p90:q(0.9),max:D.length?+D[D.length-1].toFixed(2):NaN};}
module.exports={platesToLines,distStat};
if(require.main===module){const A=process.argv.slice(2),di=A.indexOf('--dir'),dir=di>=0?path.resolve(A[di+1]):path.join(ROOT,'horse');if(di>=0)A.splice(di,2);
  const [src,n,note]=A;if(!src||!/^\d+$/.test(n||'')){console.error('plates-to-markup: node workshop-m3k8w/tools/horse/plates-to-markup.js <horsepN> <N> ["пометка"] [--dir <каталог>]');process.exit(1);}
  const out=path.join(dir,`${NAME}.${n}.json`);if(fs.existsSync(out)){console.error(`${NAME}.${n}.json уже есть — не перезаписываю`);process.exit(1);}
  const E=JSON.parse(fs.readFileSync(path.join(__dirname,'..','lineplates',src+'.json'),'utf8')),r=platesToLines(E,{wallZ:-392,eps:0.05});
  fs.writeFileSync(out,JSON.stringify({type:'md-art',v:1,ow:OW,name:NAME,...(note?{note}:{}),mk:r.mk})+'\n');writeIndex(dir);
  console.log(`${NAME}.${n}.json: ${r.mk.length} линий`,JSON.stringify(r.stat));
  const prev=path.join(dir,`${NAME}.${n-1}.json`);if(fs.existsSync(prev))console.log(`до ${NAME}.${n-1}, мм:`,JSON.stringify(distStat(r.mk,JSON.parse(fs.readFileSync(prev,'utf8')).mk)));}
