/* ---------- снимок резов с номерами (#206, план docs/superpowers/plans/2026-12-01-horse-cuts.md, Task 4). Только для разработки, на сайт не влияет ----------
   node shepherd-v6j3w/tools/cuts-shot.js <N> <out-dir> [разметка.json]   (из корня репозитория; нужен node_modules/playwright)
   Берёт плиты tools/lineplates/horsep<N>.json и horsep1.json, номера резов marks/horsep<N>-cuts.json, линии Виталия (по умолчанию вход .15).
   Рисует SVG (плиты с заливкой по свету, только грани лицом к камере, от дальних к ближним; линии Виталия зелёные, резы оранжевые с номерами,
   узкие детали < 8 мм, иголки, самопересечения и протыкания — красные «к…», места из комментариев #206 — синие «м…»), снимает Playwright → <out-dir>/206-*.png.
   Только бок x ≥ 0 и ось: другой бок — зеркало. Цифры и списки для отчёта — <out-dir>/206-shots.json. */
'use strict';
const fs=require('fs'),path=require('path');
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dist=(a,b)=>Math.hypot(...sub(a,b)),mir=p=>[-p[0],p[1],p[2]];
const cen=(V,Q)=>Q.reduce((s,i)=>s.map((x,t)=>x+V[i][t]/Q.length),[0,0,0]);
function newell(X,Q){const m=[0,0,0];Q.forEach((i,k)=>{const a=X[i],b=X[Q[(k+1)%Q.length]];m[0]+=(a[1]-b[1])*(a[2]+b[2]);m[1]+=(a[2]-b[2])*(a[0]+b[0]);m[2]+=(a[0]-b[0])*(a[1]+b[1]);});return m;}
const width=(V,Q)=>{let per=0;Q.forEach((i,k)=>{per+=dist(V[Q[(k+1)%Q.length]],V[i]);});return per?Math.hypot(...newell(V,Q))/per:0;};   // 2·площадь/периметр, как lpWidth
const segDist=(p,a,b)=>{const ab=sub(b,a),L=ab[0]**2+ab[1]**2+ab[2]**2,t=L?Math.max(0,Math.min(1,(sub(p,a)[0]*ab[0]+sub(p,a)[1]*ab[1]+sub(p,a)[2]*ab[2])/L)):0;return dist(p,a.map((x,k)=>x+ab[k]*t));};

/* камера: ортогональная, yaw — поворот вокруг y, el — наклон. pr(p) → [x вправо, y вниз, d к зрителю]; yaw 0 — смотрим с +z (на морду).
   front(V,P,flip) → [грань лицом к камере]; flip — если грани фигуры вывернуты (объём < 0) */
function camera({yaw,el}){const cy=Math.cos(yaw),sy=Math.sin(yaw),ce=Math.cos(el),se=Math.sin(el);
  const rot=q=>{const x=q[0]*cy+q[2]*sy,z0=-q[0]*sy+q[2]*cy;return [x,q[1]*ce-z0*se,q[1]*se+z0*ce];};
  const pr=q=>{const r=rot(q);return [r[0],-r[1],r[2]];};
  const front=(V,P,flip)=>P.map(Q=>{const R=Q.map(i=>rot(V[i])),m=newell(R,Q.map((_,k)=>k));return flip?m[2]<0:m[2]>0;});
  return {yaw,el,rot,pr,front};}

/* видимость точки: ни одна грань (в проекции под точкой) не стоит ближе к зрителю больше чем на tol мм → vis(p) → true/false */
function visible(V,P,cam,tol=4){
  const F=P.map(Q=>{const R=Q.map(i=>cam.rot(V[i])),m=newell(R,Q.map((_,k)=>k));let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;R.forEach(r=>{x0=Math.min(x0,r[0]);x1=Math.max(x1,r[0]);y0=Math.min(y0,r[1]);y1=Math.max(y1,r[1]);});
    return {R,m,x0,x1,y0,y1};}).filter(f=>Math.abs(f.m[2])>1e-6*Math.hypot(...f.m));
  const inside=(x,y,R)=>{let r=false;for(let i=0,j=R.length-1;i<R.length;j=i++){const a=R[i],b=R[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])r=!r;}return r;};
  return p=>{const q=cam.rot(p);return !F.some(f=>{if(q[0]<f.x0||q[0]>f.x1||q[1]<f.y0||q[1]>f.y1||!inside(q[0],q[1],f.R))return false;
    const a=f.R[0],d=a[2]-(f.m[0]*(q[0]-a[0])+f.m[1]*(q[1]-a[1]))/f.m[2];return d>q[2]+tol;});};}

/* узкие детали (2·площадь/периметр < w) на боку x ≥ 0 и оси. cut — номер реза (по порядку), у конца которого (или его зеркала) ближе tol мм угол детали; null — из линий.
   Запрещённые резы (ban) в разметку не попали — их не считаем. Углы здесь — после выравнивания (line-cuts.js сравнивает по исходным точкам линий, там точнее) */
function narrowItems(E,cuts,o={}){const w=o.w??8,tol=o.tol??3,out=[];
  E.P.forEach((Q,k)=>{const at=cen(E.V,Q);if(at[0]<-0.5)return;const wd=width(E.V,Q);if(wd>=w)return;
    const c=cuts.find(c=>!c.ban&&[c.a,c.b,mir(c.a),mir(c.b)].some(A=>Q.some(i=>dist(E.V[i],A)<tol)));out.push({plate:k,w:wd,at,cut:c?c.no:null});});
  return out;}

module.exports={camera,visible,narrowItems};

/* Места из комментариев #206 (заметки Виталия 01.12): точка на коне (кадр модели, мм; бок x ≥ 0) — по описанию в комментариях, подобрано по снимку плит 4 */
const PLACES=[
  {id:'pinch',at:[128,832,110],txt:'защип за ухом: задний край уха сходится с головой, складка внутрь; Виталий — «стыкануть углы», основание уха ломаной «Г» (коммент. 1, 5)'},
  {id:'neck-side',at:[134,629,-40],txt:'«сгладить», не резать: большая плита на боку шеи под линиями гривы (коммент. 2.1)'},
  {id:'neck-jaw',at:[162,395,-203],txt:'«сгладить», не резать: широкая плита на шее сзади, за челюстью, у полос заднего края (коммент. 2.2)'},
  {id:'neck-top',at:[41,802,-306],txt:'«сгладить», не резать: излом на верху шеи сзади, широкая плита вдоль гривы над полосами задней стенки (коммент. 3)'},
  {id:'pocket',at:[90,766,-214],txt:'«карман»: ложбина вдоль гривы между гребнем и боком шеи, от задней стенки к уху (коммент. 6)'},
  {id:'forehead',at:[117,748,190],txt:'ложбина вдоль бокового края клина «лоб → нос», от уха вниз (коммент. 7)'},
  {id:'ear-crest',at:[39,895,79],txt:'красная полоса у основания уха: вдоль гребня от уха к лбу (коммент. 9.1; точка из пробы 3)'},
  {id:'ear-wedge',at:[80,873,24],txt:'красная полоса у основания уха: клин в углу основания (коммент. 9.2; точка из пробы 3)'},
  {id:'ear-front',at:[108,897,94],txt:'красная полоса у основания уха: вдоль переднего края уха (коммент. 9.3; точка из пробы 3)'}];

// ближайшая точка на плитах (веер треугольников) → {p, d, plate}
function snap(E,p){let best={d:Infinity};const sub3=sub,dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const tri=(a,b,c)=>{const ab=sub3(b,a),ac=sub3(c,a),n=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]],l=Math.hypot(...n);if(!l)return null;
    const u=n.map(x=>x/l),h=dot(sub3(p,a),u),q=p.map((x,k)=>x-h*u[k]),inside=[[a,b],[b,c],[c,a]].every(([s,e])=>{const m=sub3(e,s),w=sub3(q,s),x=[m[1]*w[2]-m[2]*w[1],m[2]*w[0]-m[0]*w[2],m[0]*w[1]-m[1]*w[0]];return dot(x,n)>=0;});
    if(inside)return q;let bq=null,bd=Infinity;[[a,b],[b,c],[c,a]].forEach(([s,e])=>{const m=sub3(e,s),L=dot(m,m),tt=L?Math.max(0,Math.min(1,dot(sub3(p,s),m)/L)):0,r=s.map((x,k)=>x+m[k]*tt),dd=dist(p,r);if(dd<bd){bd=dd;bq=r;}});return bq;};
  E.P.forEach((Q,k)=>{for(let i=1;i+1<Q.length;i++){const q=tri(E.V[Q[0]],E.V[Q[i]],E.V[Q[i+1]]);if(!q)continue;const d=dist(p,q);if(d<best.d)best={p:q,d,plate:k};}});return best;}

async function main(){
  const vm=require('vm'),AV=process.argv.slice(2),[NS,OUTD,INF]=AV,ROOT=path.join(__dirname,'..','..'),LP=path.join(__dirname,'lineplates');
  if(!/^[1-9]\d*$/.test(NS||'')||!OUTD){console.error('node shepherd-v6j3w/tools/cuts-shot.js <N> <out-dir> [разметка.json]');process.exit(1);}
  const IN=INF||path.join(ROOT,'from-dev/art/tools/plates/src/horse-wall/horse-wall-lines-0112-15.json'),DBG=process.env.SHOT_DEBUG==='1';
  const rd=f=>JSON.parse(fs.readFileSync(f,'utf8')),E4=rd(path.join(LP,'horsep'+NS+'.json')),E1=rd(path.join(LP,'horsep1.json')),E3=fs.existsSync(path.join(LP,'horsep3.json'))?rd(path.join(LP,'horsep3.json')):null;
  const CUTS=rd(path.join(LP,'marks','horsep'+NS+'-cuts.json')),LINES=rd(IN).mk.filter(m=>m.pts&&m.pts.length>1);
  // check.js — правила фигуры на движке сайта (vm)
  const ctx={console,Math,TextDecoder,Buffer,Blob};ctx.window=ctx;vm.createContext(ctx);
  vm.runInContext(['mesh','edit','models-poly','figures','tlines','ow-core'].map(f=>fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8')).join('\n;\n'),ctx);
  const {checkFigure}=require('./check.js')(s=>vm.runInContext(s,ctx));
  const vol=E=>E.P.reduce((s,Q)=>{const m=newell(E.V,Q),c=cen(E.V,Q);return s+(c[0]*m[0]+c[1]*m[1]+c[2]*m[2]);},0);
  // цифры для таблицы отчёта
  const rep=id=>{const f=path.join(__dirname,'report-'+id+'.md');if(!fs.existsSync(f))return {};const t=fs.readFileSync(f,'utf8'),m=(re)=>{const x=t.match(re);return x?x.slice(1):null;};
    return {sxp:m(/Самопересечения \/ протыкания \| (\d+) \/ (\d+)/),parts:m(/Деталей → позиций на резку \| (\d+) → (\d+)/),mass:m(/Масса, сталь 2 мм \| ([\d,]+) кг/),seams:m(/Швы \(сварка\) \| ([\d,]+) м/)};};
  const stats=(id,E)=>{const R=checkFigure({V:E.V,P:E.P,S:[]},{sym:true}),s=E.stat;
    return Object.assign({id,plates:E.P.length,offMed:s.offMed,offP90:s.offP90,off3:s.edgeOff3,offN:s.offN,narrow8:E.P.filter(Q=>width(E.V,Q)<8).length,
      narrow15:R.narrow.length,needle:R.needle.length,selfX:R.selfX.length,pierce:R.pierce.length,edgesOne:s.edgesOne,edgesMany:s.edgesMany,sym:s.sym,R},rep(id));};
  const S4=stats('horsep'+NS,E4),S1=stats('horsep1',E1),S3=E3?stats('horsep3',E3):null;
  // места с номерами на плитах N: проблемы (красные «к…»)
  const R=S4.R,V=E4.V,P=E4.P,items=[],at=k=>cen(V,P[k]),right=k=>at(k)[0]>=-0.5,seen=new Set();
  // одна плита — один номер, все её беды в подписи
  const byPlate=new Map(),put=(k,kind,txt)=>{if(!byPlate.has(k))byPlate.set(k,{kind,plate:k,at:at(k),why:[]});const x=byPlate.get(k);if(!x.why.includes(txt))x.why.push(txt);};
  narrowItems(E4,CUTS,{w:8,tol:3}).forEach(x=>put(x.plate,'narrow',`узкая деталь ${x.w.toFixed(1)} мм — `+(x.cut?`от реза № ${x.cut}`:'из линий Виталия: раздвинуть до 10 мм')));
  const pl=(kind,list,txt)=>[...new Set(list.map(x=>Array.isArray(x)?x[0]:x))].filter(right).forEach(k=>put(k,kind,txt));
  pl('needle',R.needle,'иголка (угол < 5°)');pl('selfX',R.selfX,'самопересечение контура');pl('pierce',R.pierce,'протыкание соседней плиты');
  byPlate.forEach(x=>{x.txt=x.why.join('; ');items.push(x);});items.forEach((x,i)=>{x.no='к'+(i+1);});
  // места Виталия (синие «м…»): резали ли рядом (рез ближе 35 мм к точке)
  // через место проходит рез: середина хорды (без концов, по 15 мм с краю) ближе 35 мм; у места кончается рез: конец ближе 15 мм
  const through=(p,c)=>{const L=dist(c.a,c.b);if(L<40)return false;const u=sub(c.b,c.a).map(x=>x/L),A=c.a.map((x,k)=>x+u[k]*15),B=c.b.map((x,k)=>x-u[k]*15);return segDist(p,A,B)<35;};
  const ends=(p,c)=>dist(p,c.a)<15||dist(p,c.b)<15,nos=l=>l.map(c=>c.no+(c.ban?' (запрещён)':''));
  const places=PLACES.map((p,i)=>{const s=snap(E4,p.at);
    return Object.assign({no:'м'+(i+1)},p,{at:s.p,src:p.at,shift:+s.d.toFixed(1),plate:s.plate,cuts:nos(CUTS.filter(c=>through(s.p,c))),ends:nos(CUTS.filter(c=>!through(s.p,c)&&ends(s.p,c))),
      items:items.filter(x=>dist(x.at,s.p)<40).map(x=>x.no)});});
  // ---------- SVG ----------
  const VIEWS=[{id:'like-input',title:'как на картинке Виталия (бок x ≥ 0 зеркально — морда вправо, как на картинке)',yaw:-Math.PI/2+0.45,el:0.18,pic:true,mirror:true},
    {id:'front',title:'спереди',yaw:-0.25,el:0.12},
    {id:'ear',title:'ухо спереди-сбоку (крупно)',yaw:-0.75,el:0.35,focus:{c:[70,880,90],r:130}},
    {id:'muzzle',title:'морда снизу (крупно)',yaw:-0.9,el:-0.75,focus:{c:[40,230,300],r:190}},
    {id:'back',title:'сзади сверху (срез z = −392 — синий; шея и грива)',yaw:-Math.PI+0.75,el:0.5},
    {id:'neck',title:'шея сбоку сверху (грива, «карманы»)',yaw:-Math.PI/2-0.35,el:0.55,focus:{c:[90,620,-180],r:330}}];
  const flip4=vol(E4)<0,flip1=vol(E1)<0,COL={narrow:'#e01818',needle:'#e01818',selfX:'#e01818',pierce:'#e01818'};
  const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  function svg(E,view,o={}){const cam=camera(view),V=E.V,P=E.P,PV=V.map(cam.pr),fr=cam.front(V,P,o.flip),vis=visible(V,P,cam,o.tol||10),S=o.S||760;
    const pts=view.focus?V.filter(v=>dist(v,view.focus.c)<view.focus.r).map(cam.pr):PV;let mn=[1e9,1e9],mx=[-1e9,-1e9];
    pts.forEach(q=>{for(let k=0;k<2;k++){mn[k]=Math.min(mn[k],q[k]);mx[k]=Math.max(mx[k],q[k]);}});
    const sc=S*.88/Math.max(mx[0]-mn[0],mx[1]-mn[1]),fx=view.mirror?-1:1,T=q=>[+(S/2+fx*(q[0]-(mn[0]+mx[0])/2)*sc).toFixed(1),+(S/2+(q[1]-(mn[1]+mx[1])/2)*sc).toFixed(1)];
    const L0=[.35,.6,.7],ord=P.map((Q,i)=>[Q.reduce((s,v)=>s+PV[v][2],0)/Q.length,i]).filter(([,i])=>fr[i]).sort((a,b)=>a[0]-b[0]);
    let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}"><rect width="${S}" height="${S}" fill="#eceef1"/>`;
    ord.forEach(([,i])=>{const Q=P[i],m=newell(V,Q),l=Math.hypot(...m)||1,sh=.5+.5*Math.abs((m[0]*L0[0]+m[1]*L0[1]+m[2]*L0[2])/l),wall=o.wall!==undefined&&i===o.wall;
      const base=wall?[110,150,225]:[176,190,204],cl=base.map(x=>Math.round(x*sh));
      s+=`<polygon points="${Q.map(v=>T(PV[v]).join(',')).join(' ')}" fill="rgb(${cl})" stroke="#2c3440" stroke-width="0.6" stroke-linejoin="round"/>`;
      if(DBG&&cen(V,Q)[0]>=-0.5){const [x,y]=T(cam.pr(cen(V,Q)));s+=`<text x="${x}" y="${y}" font-size="8" fill="#000" text-anchor="middle">${i}</text>`;}});
    const seenIn=o.seen||{},mark=(no,p)=>{(seenIn[no]=seenIn[no]||[]).push(view.id);};
    if(o.lines)o.lines.forEach(m=>{const Q=m.pts.filter(p=>p[0]>=-0.5);if(Q.length<2)return;let d='';
      for(let k=1;k<Q.length;k++){if(!vis(Q[k-1])||!vis(Q[k]))continue;const a=T(cam.pr(Q[k-1])),b=T(cam.pr(Q[k]));d+=`M${a}L${b}`;}
      if(d)s+=`<path d="${d}" stroke="#14a04a" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;});
    let labels='';
    if(o.cuts)o.cuts.forEach(c=>{const mid=c.a.map((x,k)=>(x+c.b[k])/2),va=vis(c.a),vb=vis(c.b),vm=vis(mid);if(!vm&&!(va&&vb))return;
      const a=T(cam.pr(c.a)),b=T(cam.pr(c.b)),m=T(cam.pr(mid)),col=c.ban?'#8a8a8a':'#ff7a00',dash=c.ban||!c.laid?' stroke-dasharray="5 3"':'';mark(c.no);
      s+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${col}" stroke-width="2.6"${dash} stroke-linecap="round"/>`;
      labels+=`<g><circle cx="${m[0]}" cy="${m[1]}" r="8.5" fill="${col}" stroke="#fff" stroke-width="1.3"/><text x="${m[0]}" y="${(m[1]+3.4).toFixed(1)}" font-family="Arial" font-size="9.5" font-weight="700" fill="#fff" text-anchor="middle">${c.no}</text></g>`;});
    const dot=(p,no,fill)=>{if(!vis(p))return;const [x,y]=T(cam.pr(p));if(x<0||y<0||x>S||y>S)return;mark(no);
      labels+=`<g><rect x="${x-11}" y="${y-8}" width="22" height="16" rx="8" fill="${fill}" stroke="#fff" stroke-width="1.3"/><text x="${x}" y="${(y+3.6).toFixed(1)}" font-family="Arial" font-size="10" font-weight="700" fill="#fff" text-anchor="middle">${no}</text></g>`;};
    if(o.items)o.items.forEach(it=>dot(it.at,it.no,COL[it.kind]));
    if(o.places)o.places.forEach(p=>dot(p.at,p.no,'#1d5fd6'));
    return s+labels+`<text x="10" y="${S-12}" font-family="Arial" font-size="15" fill="#333">${esc(o.caption||view.title)}</text></svg>`;}
  const seenIn={},wall4=P.findIndex(Q=>Q.every(i=>Math.abs(V[i][2]+392)<0.5)),wall1=E1.P.findIndex(Q=>Q.every(i=>Math.abs(E1.V[i][2]+392)<0.5));
  const legend=`<div class="lg"><b>Плиты ${'«Конь — плиты '+NS+'»'}</b> (бок x ≥ 0 и ось; другой бок — зеркало). <span style="color:#14a04a">━</span> линии Виталия (вход .15);
    <span style="color:#ff7a00">━ <b>N</b></span> рез скрипта (сплошной — лёг ребром плит, пунктир — сеть его порвала, не лёг); <span style="color:#8a8a8a">┅ <b>N</b></span> рез запрещён (дал узкую деталь);
    <span class="b" style="background:#e01818">к…</span> узкая деталь &lt; 8 мм, иголка, самопересечение, протыкание; <span class="b" style="background:#1d5fd6">м…</span> место из заметок Виталия в #206. Показано только то, что видно с этого ракурса.</div>`;
  const page=(body)=>`<html><body style="margin:0;font-family:Arial;background:#fff"><div style="display:flex;gap:12px;padding:12px;align-items:flex-start">${body}</div>${legend}
    <style>.lg{font-size:13px;padding:0 12px 12px;color:#222;max-width:1530px}.b{color:#fff;padding:0 6px;border-radius:8px;font-weight:700}</style></body></html>`;
  const {chromium}=require(path.join(ROOT,'node_modules','playwright')),br=await chromium.launch(),pg=await br.newPage({viewport:{width:1560,height:900}});
  fs.mkdirSync(OUTD,{recursive:true});const out=[];
  const img='data:image/png;base64,'+fs.readFileSync(path.join(ROOT,'from-dev/art/tools/plates/src/horse-wall/horse-wall-input.png')).toString('base64');
  for(const v of VIEWS){const main=svg(E4,v,{flip:flip4,lines:LINES,cuts:CUTS,items,places,seen:seenIn,wall:wall4});
    const left=v.pic?`<div><img src="${img}" style="width:760px;height:760px;object-fit:contain;background:#eceef1"><div style="font-size:15px;color:#333">horse-wall-input.png — картинка Виталия</div></div>`
      :svg(E4,v,{flip:flip4,wall:wall4,caption:'те же плиты без пометок'});
    await pg.setContent(page(left+main));const f='206-'+v.id+(DBG?'-dbg':'')+'.png';await pg.screenshot({path:path.join(OUTD,f),fullPage:true});out.push(f);}
  const v0=VIEWS[0],cap=s=>`${s.id}: плит ${s.plates}, угол от линии медиана ${s.offMed} мм, p90 ${s.offP90}`;
  await pg.setContent(page(svg(E1,v0,{flip:flip1,wall:wall1,caption:'плиты 1 (вход (10)) — '+cap(S1)})+svg(E4,v0,{flip:flip4,wall:wall4,caption:'плиты '+NS+' (вход .15 + резы) — '+cap(S4)})));
  await pg.screenshot({path:path.join(OUTD,'206-p1-vs-p'+NS+'.png'),fullPage:true});out.push('206-p1-vs-p'+NS+'.png');
  await br.close();
  const strip=s=>{if(!s)return null;const o=Object.assign({},s);delete o.R;return o;};
  fs.writeFileSync(path.join(OUTD,'206-shots.json'),JSON.stringify({stats:[strip(S1),strip(S3),strip(S4)],items,places,cuts:CUTS.map(c=>Object.assign({},c,{views:seenIn[c.no]||[]})),
    seen:seenIn},null,1));
  console.log('снимки:',out.join(', '));console.log('к:',items.length,'м:',places.length,'резов не видно ни на одном ракурсе:',CUTS.filter(c=>!seenIn[c.no]).map(c=>c.no).join(',')||'нет',
    '; мест не видно:',[...items,...places].filter(x=>!seenIn[x.no]).map(x=>x.no).join(',')||'нет');}

if(require.main===module)main().catch(e=>{console.error(e);process.exit(1);});
