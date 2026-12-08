// #228: сверка разметки .15 овчарки с моделью и швами текстуры. Ничего не меняет.
// node workshop-m3k8w/tools/shepherd7/verify.js [файл разметки, по умолчанию .15]
// Для каждого штриха: доля длины на поверхности модели (≤ OFF мм), доля на чётком белом шве (≤ NEAR мм, как в lines.js), зеркальная копия — на модели и на изломе левой половины.
const fs=require('fs'),path=require('path'),vm=require('vm');
const {creaseStrokes}=require('../horse/lines.js'),{loadModel,readPng}=require('./model.js'),S=require('./seams.js'),L=require('./lines.js');
const OFF=3,MIR_CREASE=4;   // мм: штрих на поверхности; зеркальная копия у излома левой половины

function verify(file=path.join(L.OUT,L.FILE)){const j=JSON.parse(fs.readFileSync(file,'utf8')),mk=j.mk,M=loadModel(),c=M.c,Q=S.seamCloud(M.V,M.T,M.F,readPng(M.tex),c.OW_SEAM);
  c.V=M.V;c.F=M.F;vm.runInContext('G=owGrid(V,F)',c);const near=(p,r)=>{c.p=p;c.r=r;return vm.runInContext('owNear(G,p,r)',c);};
  // изломы левой половины: модель, отражённая по x (обход переворачивается); её половина x ≥ 0 — левая половина модели, сложенная на правую: штрих должен лежать и на ней
  const MV=Float32Array.from(M.V,(v,i)=>i%3?v:-v),MF=Uint32Array.from(M.F);for(let t=0;t<MF.length;t+=3){const x=MF[t+1];MF[t+1]=MF[t+2];MF[t+2]=x;}
  const lp=[];for(const s of creaseStrokes(MV,MF,{...L.DEF,tol:.5}))for(const x of L.sample(s.closed?[...s.pts,s.pts[0]]:s.pts))lp.push(...x.p);const LG=S.grid(Float32Array.from(lp),2);
  const res=mk.map((s,i)=>{const P=s.closed?[...s.pts,s.pts[0]]:s.pts,X=L.sample(P);let on=0,seam=0,mOn=0,mCr=0;
    for(const x of X){const h=near(x.p,OFF);if(h)on++;if(L.seamAt(Q,h?h.p:x.p)===2)seam++;const m=[-x.p[0],x.p[1],x.p[2]];if(near(m,OFF))mOn++;let hit=false;S.each(LG,x.p,MIR_CREASE,()=>{hit=true;});if(hit)mCr++;}
    const n=X.length||1;return {i,k:s.k,np:s.pts.length,len:X.length*L.STEP,surface:on/n,seam:seam/n,mirSurface:mOn/n,mirCrease:mCr/n};});
  const tot=res.reduce((a,r)=>a+r.len,0),w=f=>+(res.reduce((a,r)=>a+r[f]*r.len,0)/tot).toFixed(3);
  return {j,res,sum:{strokes:mk.length,lengthM:+(tot/1000).toFixed(1),surface:w('surface'),seam:w('seam'),minSeam:+Math.min(...res.map(r=>r.seam)).toFixed(2),mirSurface:w('mirSurface'),mirCrease:w('mirCrease'),
    belowConfirm:res.filter(r=>r.seam<L.CONFIRM).length}};}

module.exports={verify,OFF,MIR_CREASE};
if(require.main===module){console.time('сверка');const v=verify(process.argv[2]);console.timeEnd('сверка');console.log(JSON.stringify(v.sum,null,1));
  const bad=v.res.filter(r=>r.seam<L.CONFIRM||r.surface<1||r.mirCrease<.7);if(bad.length)console.log('под вопросом:',bad.map(r=>`#${r.i+1} шов ${r.seam.toFixed(2)} поверхность ${r.surface.toFixed(2)} зеркало-излом ${r.mirCrease.toFixed(2)}`).join('; '));}
