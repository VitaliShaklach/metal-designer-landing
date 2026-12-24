// «Боня — собрать» (#288): любая голова на любом теле. node --test workshop-m3k8w/tools/sobrat.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const JS=__dirname+'/../js/',DIR=__dirname+'/../',c={console,Math,Buffer,TextDecoder,Blob};vm.createContext(c);
vm.runInContext(['mesh','models-poly','figures','tlines','ow-core','sobrat'].map(f=>fs.readFileSync(JS+f+'.js','utf8')).join('\n;\n'),c);
const run=s=>vm.runInContext(s,c),J=x=>JSON.parse(JSON.stringify(x)),S=J(run('FIGURES.bonya_sobrat.parts')),part=(k,n)=>JSON.parse(fs.readFileSync(DIR+S.dir+k+'-'+n+'.json','utf8'));
const sub=(a,b)=>a.map((x,k)=>x-b[k]),dot=(a,b)=>a.reduce((s,x,k)=>s+x*b[k],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>Math.hypot(...a);

test('в списках — все головы и тела, что лежат в models/bonya',()=>{const have=k=>fs.readdirSync(DIR+S.dir).map(f=>new RegExp('^'+k+'-(\\d+)\\.json$').exec(f)).filter(Boolean).map(m=>+m[1]).sort((a,b)=>a-b);
  assert.deepStrictEqual(S.golova,have('golova'));assert.deepStrictEqual(S.telo,have('telo'));assert.strictEqual(run(`FIGURES['${S.was}'].file.url`),'models/bonya/bonya-30.glb');});

for(const [k,mark] of [['golova','г'],['telo','т']])for(const n of S[k])test(`${k}-${n}: не больше ${n} граней, все плоские, номера свои у каждой`,()=>{const M=part(k,n);
  assert.ok(M.P.length<=n,`граней ${M.P.length}`);assert.strictEqual(M.ring.length,12);assert.strictEqual(new Set(M.N).size,M.P.length);assert.ok(M.N.every(x=>Number.isInteger(x)&&x>0));
  assert.strictEqual(M.F.length,M.P.reduce((a,p)=>a+p.length-2,0));let i=0;M.P.forEach(p=>{for(let j=0;j<p.length-2;j++)assert.ok(M.F[i++].every(v=>p.includes(v)),'треугольники идут по порядку граней');});
  M.P.forEach((p,f)=>{const Q=p.map(v=>M.V[v]);let N=[0,0,0];Q.forEach((q,j)=>{const a=Q[(j+1)%Q.length];N=N.map((x,m)=>x+cross(q,a)[m]);});const l=len(N);N=N.map(x=>x/l);const d=Q.map(q=>dot(sub(q,Q[0]),N));
    assert.ok(Math.max(...d)-Math.min(...d)<.3,`${mark}${M.N[f]}: гнётся на ${(Math.max(...d)-Math.min(...d)).toFixed(2)} мм`);});});

test('любая пара: стык общий, у каждого ребра ровно две грани, объём наружу, номера г… и т…',()=>{for(const g of S.golova)for(const t of S.telo){const H=part('golova',g),T=part('telo',t);
    H.ring.forEach((a,i)=>assert.ok(len(sub(H.V[a],T.V[T.ring[i]]))<.01,`${g}+${t}: щель на стыке`));
    const X=J(run(`sbJoin(${JSON.stringify(H)},${JSON.stringify(T)})`)),E={};assert.strictEqual(X.V.length,H.V.length+T.V.length-12);assert.deepStrictEqual(X.n,[H.P.length,T.P.length]);
    X.P.forEach(p=>p.forEach((v,j)=>{const w=p[(j+1)%p.length],e=Math.min(v,w)+'_'+Math.max(v,w);(E[e]=E[e]||[]).push(v<w);}));
    Object.entries(E).forEach(([e,l])=>{assert.strictEqual(l.length,2,`${g}+${t}: ребро ${e} у ${l.length} граней`);assert.notStrictEqual(l[0],l[1],`${g}+${t}: обход граней разный`);});
    assert.ok(X.F.reduce((s,f)=>s+dot(X.V[f[0]],cross(X.V[f[1]],X.V[f[2]])),0)>0);assert.strictEqual(new Set(X.N).size,X.P.length);assert.ok(X.N[0].startsWith('г')&&X.N[X.N.length-1].startsWith('т'));}});

test('кадр пары — тот же, что у «Бони 4»: «Что было» стоит ровно под новой',()=>{c.buf=fs.readFileSync(DIR+'models/bonya/bonya-30.glb').buffer.slice(0);const b=fs.readFileSync(DIR+'models/bonya/bonya-30.glb');c.buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
  const a=J(run('owMesh(parseGLB(buf)).frame')),f=J(run('sbFrame(FIGURES.bonya_sobrat.parts)'));assert.ok(Math.abs(a.s-f.s)<1e-6,`${a.s} ${f.s}`);a.d.forEach((x,k)=>assert.ok(Math.abs(x-f.d[k])<.01,`${a.d} ${f.d}`));});

test('выбор: файл → адрес → память → первая; чужой адрес и число не из списка не годятся',()=>{const P='{golova:[100,200],telo:[140,200]}',pick=s=>J(run(`sbPick(${P},${s})`));
  assert.deepStrictEqual(pick('null,null,null'),[100,140]);assert.deepStrictEqual(pick('null,[200,0],[100,200]'),[200,200]);assert.deepStrictEqual(pick('[200,200],[100,140]'),[200,200]);assert.deepStrictEqual(pick('[999,140]'),[100,140]);
  assert.deepStrictEqual(J(run("sbHash('#f=bonya_sobrat&g=200&t=140','bonya_sobrat')")),[200,140]);assert.strictEqual(run("sbHash('#f=bonya4&g=200&t=140','bonya_sobrat')"),null);assert.strictEqual(run("sbHash('','bonya_sobrat')"),null);});

test('место номера — внутри грани, и у вогнутой тоже',()=>{const s=J(run('sbSpot([[0,0,0],[100,0,0],[100,10,0],[10,10,0],[10,100,0],[0,100,0]],[0,0,1])'));   // уголок шириной 10
  assert.ok(s.r>4.5&&s.r<8.5,'радиус '+s.r);const [x,y]=s.p;assert.ok(x>0&&y>0&&(x<10||y<10),s.p.join());assert.strictEqual(s.p[2],0);});

test('«Сохранить»: в файле «Бони — собрать» — голова и тело, у любой другой фигуры файл разметки прежний',()=>{const src=/\nfunction owJSON\(\)\{[^\r\n]*/.exec(fs.readFileSync(JS+'owork.js','utf8'))[0];
  const save=fig=>{const sb={};vm.createContext(sb);vm.runInContext(['mesh','models-poly','figures','tlines','ow-core','sobrat'].map(f=>fs.readFileSync(JS+f+'.js','utf8')).join('\n;\n')+`;var OW={on:true,src:'fig',id:'${fig}',fig:'${fig}',name:'Имя'},ST={name:'Рисунок',mk:[1]},mkSave=x=>JSON.stringify(x);SB.fig=FIGURES['${fig}'].parts?'${fig}':'';SB.golova=200;SB.telo=300;`+src,sb);return vm.runInContext('JSON.stringify(owJSON())',sb);};
  ['shepherd7_orig','bonya4'].forEach(id=>assert.strictEqual(save(id),JSON.stringify({type:'md-art',v:1,ow:{src:'fig',id,name:'Имя'},name:'Рисунок',mk:[1]})));
  assert.deepStrictEqual(JSON.parse(save('bonya_sobrat')).sobrat,{fig:'bonya_sobrat',golova:200,telo:300});});
