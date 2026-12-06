// плиты → разметка (#216): node --test workshop-m3k8w/tools/plates-to-markup.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),os=require('os'),path=require('path'),{spawnSync}=require('child_process');
const T=path.join(__dirname,'horse','plates-to-markup.js');
const {platesToLines,distStat}=require(T);
const O={wallZ:-392,eps:0.05};
const sq=(x,y,z,s)=>[[x,y,z],[x+s,y,z],[x+s,y+s,z],[x,y+s,z]];
const plates=(...Q)=>{const V=[],P=[];for(const q of Q){P.push(q.map(v=>V.push(v)-1));}return {V,P};};

test('shared edge once',()=>{const r=platesToLines(plates(sq(0,0,0,10),sq(10,0,0,10)),O);
  assert.strictEqual(r.stat.edges,8);assert.strictEqual(r.stat.shared,1);assert.strictEqual(r.mk.length,7);});

test('wall edges dropped',()=>{const r=platesToLines(plates([[0,0,-392],[10,0,-392],[10,10,-380],[0,10,-380]]),O);
  assert.strictEqual(r.mk.length,3);assert.strictEqual(r.stat.wall,1);});

test('left half dropped, axis kept once',()=>{const r=platesToLines(plates(sq(0,0,0,10),sq(-10,0,0,10)),O);
  assert.strictEqual(r.mk.length,4);assert.strictEqual(r.stat.left,3);
  assert.strictEqual(r.mk.filter(m=>m.pts.every(p=>Math.abs(p[0])<1e-9)).length,1);});

test('line format',()=>{const r=platesToLines(plates(sq(0,0,0,10),sq(10,0,0,10)),O);
  for(const m of r.mk){assert.strictEqual(m.k,'line');assert.strictEqual(m.pts.length,2);for(const p of m.pts){assert.strictEqual(p.length,3);assert.ok(p.every(Number.isFinite));}}});

test('real horsep9 lies on .21',()=>{const E=require('./lineplates/horsep9.json'),M=require('../markup/horse/Конь на стену.21.json');
  const r=platesToLines(E,O),d=distStat(r.mk,M.mk);
  assert.ok(r.mk.length>=300&&r.mk.length<=700,'линий '+r.mk.length);assert.ok(d.median<=5,'медиана '+d.median);});

test('refuses existing',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'p2m-')),f=path.join(dir,'Конь на стену.22.json');
  fs.writeFileSync(f,'{"keep":1}');
  const r=spawnSync(process.execPath,[T,'horsep9','22','из плит 9','--dir',dir],{encoding:'utf8'});
  assert.strictEqual(r.status,1);assert.match(r.stderr,/Конь на стену\.22\.json уже есть — не перезаписываю/);
  assert.strictEqual(fs.readFileSync(f,'utf8'),'{"keep":1}');});

test('writes file and index',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'p2m-'));
  const r=spawnSync(process.execPath,[T,'horsep9','22','из плит 9','--dir',dir],{encoding:'utf8'});
  assert.strictEqual(r.status,0,r.stderr);const J=JSON.parse(fs.readFileSync(path.join(dir,'Конь на стену.22.json'),'utf8'));
  assert.deepStrictEqual({type:J.type,v:J.v,ow:J.ow,name:J.name,note:J.note},{type:'md-art',v:1,ow:{src:'file',id:'Конь на стену.glb',name:'Конь на стену'},name:'Конь на стену',note:'из плит 9'});
  assert.ok(J.mk.length>=300);const I=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
  assert.deepStrictEqual(I.map(e=>[e.n,e.base,e.file]),[[22,'horse_orig','Конь на стену.22.json']]);});
