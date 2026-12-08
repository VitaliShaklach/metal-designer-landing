// #228: node --test workshop-m3k8w/tools/shepherd7/lines.test.js — черновик линий «Овчарка 7 — оригинал» (.15)
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),os=require('os'),path=require('path'),vm=require('vm');
const S=require('./seams.js'),L=require('./lines.js'),{readPng,writePng,ctx}=require('./model.js');

// картинка 60 × 20: гипс 100; чёткий шов — столбцы 10–12 сразу 240; размытая полоса — светлота растёт и падает по 25 на пиксель, пик 250 у столбца 40
function img(){const W=60,H=20,d=new Uint8Array(W*H*4),col=x=>x>=10&&x<=12?240:Math.max(100,250-25*Math.abs(x-40));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const o=(y*W+x)*4;d[o]=d[o+1]=d[o+2]=col(x);d[o+3]=255;}return {W,H,data:d};}

test('чёткость шва: резкая кромка — чёткий, плавная полоса — размытый, гипс — не шов',()=>{const p=img(),Lm=S.lum(p),st=S.edgeSteep(Lm,p.W,p.H,.8*255);
  for(const x of [10,11,12])assert.ok(st[5*p.W+x]>=S.STEEP,'чёткий '+x+': '+st[5*p.W+x]);
  for(const x of [38,39,40,41,42])if(Lm[x]>=204)assert.ok(st[5*p.W+x]>0&&st[5*p.W+x]<S.STEEP,'размытый '+x+': '+st[5*p.W+x]);
  assert.strictEqual(st[5*p.W+25],0);});

test('PNG: записали и прочитали — те же пиксели',()=>{const p=img(),f=path.join(os.tmpdir(),'s7-'+process.pid+'.png');writePng(f,p);const q=readPng(f);fs.unlinkSync(f);
  assert.strictEqual(q.W,p.W);assert.strictEqual(q.H,p.H);assert.deepStrictEqual(Array.from(q.data),Array.from(p.data));});

test('кусок пути: cut берёт концы на звеньях и точки между ними',()=>{const P=[[0,0,0],[10,0,0],[10,10,0]];
  assert.deepStrictEqual(L.cut(P,.5,1.5),[[5,0,0],[10,0,0],[10,5,0]]);assert.ok(Math.abs(L.sample(P).length-10)<=1);});

const FILE=path.join(L.OUT,L.FILE);
test('.15: формат как у .14, mkLoad без потерь, половина x ≥ 0, pen — от 3 точек; .14 на месте',()=>{const j=JSON.parse(fs.readFileSync(FILE,'utf8'));
  assert.strictEqual(j.type,'md-art');assert.deepStrictEqual(j.ow,{src:'fig',id:'shepherd7_orig',name:'Овчарка 7 — оригинал'});assert.strictEqual(j.name,'Овчарка 7 — оригинал');assert.strictEqual(j.note,L.NOTE);
  assert.ok(j.mk.length>100);const c=ctx();c.raw=JSON.stringify(j.mk);assert.strictEqual(vm.runInContext('mkLoad(raw).length',c),j.mk.length);
  for(const s of j.mk){assert.strictEqual(s.k,s.pts.length>2?'pen':'line');assert.ok(s.pts.every(p=>p[0]>=-.01),'x ≥ 0');}
  const ix=JSON.parse(fs.readFileSync(path.join(L.OUT,'index.json'),'utf8'));assert.deepStrictEqual(ix.map(e=>e.n),[14,15]);
  assert.ok(fs.existsSync(path.join(L.OUT,'Овчарка 7 — оригинал.14.json')));});

test('каждая линия .15 на поверхности модели и на чётком белом шве ≥ 70 % длины; зеркальная копия — на модели и на изломе другой половины',()=>{
  const v=require('./verify.js').verify(FILE);
  for(const r of v.res){assert.strictEqual(r.surface,1,'штрих '+(r.i+1)+' уходит с модели');assert.ok(r.seam>=L.CONFIRM,'штрих '+(r.i+1)+' на шве '+r.seam.toFixed(2));}
  assert.ok(v.sum.mirSurface>=.99,'зеркало на модели '+v.sum.mirSurface);assert.ok(v.sum.mirCrease>=.9,'зеркало на изломе '+v.sum.mirCrease);});

test('отчёт для снимков: списки «нечёткий шов» и «шов без излома» с номерами по порядку',()=>{const r=JSON.parse(fs.readFileSync(L.REPORT,'utf8'));
  for(const k of ['drawn','fuzzy','noCrease']){assert.ok(Array.isArray(r[k])&&r[k].length>0,k);r[k].forEach((x,i)=>assert.strictEqual(x.n,i+1));}
  assert.ok(r.fuzzy.every(x=>x.soft>=.5));});
