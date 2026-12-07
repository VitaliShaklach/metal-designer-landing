// Свободное вращение камеры мастерской (#220, план docs/superpowers/plans/2026-12-07-ws-xray-free-rotate.md, Task 1): rotFree в mesh.js
// node --test workshop-m3k8w/tools/free-rotate.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm');
const c={console,TextDecoder,Math,Blob};vm.createContext(c);vm.runInContext(fs.readFileSync(__dirname+'/../js/mesh.js','utf8'),c);
const run=s=>JSON.parse(JSON.stringify(vm.runInContext(s,c)));
const len=a=>Math.hypot(a[0],a[1],a[2]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
// сравнение с допуском 1e-6·|off| (у off) и 1e-6 (у единичного up)
function near(a,b,tol){const t=tol==null?1e-6*Math.max(1,len(b)):tol;a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<=t,`[${a}] ≠ [${b}] (допуск ${t})`));}

test('вправо на четверть высоты — камера на четверть оборота влево вокруг «вверх», «вверх» не меняется',()=>{
  const r=run('rotFree([0,0,1000],[0,1,0],250,0,1000)');near(r.off,[-1000,0,0]);near(r.up,[0,1,0]);});
test('вниз на четверть высоты — камера сверху, «вверх» смотрит от зрителя',()=>{
  const r=run('rotFree([0,0,1000],[0,1,0],0,250,1000)');near(r.off,[0,1000,0]);near(r.up,[0,0,-1]);});
test('через полюс без упора: вниз на полвысоты — камера сзади, фигура вверх ногами',()=>{
  const r=run('rotFree([0,0,1000],[0,1,0],0,500,1000)');near(r.off,[0,0,-1000]);near(r.up,[0,-1,0]);});
test('вверх на четверть высоты — камера снизу (под подбородком), «вверх» смотрит к зрителю',()=>{
  const r=run('rotFree([0,0,1000],[0,1,0],0,-250,1000)');near(r.off,[0,-1000,0]);near(r.up,[0,0,1]);});
test('100 случайных протяжек подряд: |off| тот же, up единичный и перпендикулярен off',()=>{
  let s=12345;const rnd=()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648;};
  let off=[300,-200,900],up=[0,1,0];const L=len(off);
  {const d=dot(up,off)/(L*L);up=[up[0]-off[0]*d,up[1]-off[1]*d,up[2]-off[2]*d];const l=len(up);up=up.map(x=>x/l);}
  for(let i=0;i<100;i++){c.o=off;c.u=up;const r=run(`rotFree(o,u,${(rnd()-.5)*400},${(rnd()-.5)*400},800)`);off=r.off;up=r.up;
    assert.ok(Math.abs(len(off)-L)<=1e-6*L,'|off| '+len(off)+' ≠ '+L);assert.ok(Math.abs(len(up)-1)<=1e-9,'|up| '+len(up));
    assert.ok(Math.abs(dot(up,off))<=1e-6*L,'up·off '+dot(up,off));}});
// тикет #220: «вбок крутится как раньше, фигура не заваливается» — правая ось камеры (up × off) остаётся горизонтальной, высота камеры над целью та же
test('вбок с взгляда сверху под углом (как «3D») — без крена: правая ось горизонтальна, off.y не меняется',()=>{
  let off=[1120,747,2116],up=[0,1,0];
  for(let i=0;i<10;i++){c.o=off;c.u=up;const r=run('rotFree(o,u,37,0,900)');off=r.off;up=r.up;
    const rt=[up[1]*off[2]-up[2]*off[1],up[2]*off[0]-up[0]*off[2],up[0]*off[1]-up[1]*off[0]];
    assert.ok(Math.abs(rt[1])/len(rt)<1e-9,'крен: right.y '+rt[1]/len(rt));assert.ok(Math.abs(off[1]-747)<1e-6,'off.y '+off[1]);}});
test('вверх ногами (после полюса) вбок — тоже без крена, фигура идёт за мышью',()=>{
  let r=run('rotFree([0,0,1000],[0,1,0],0,500,1000)');c.o=r.off;c.u=r.up;r=run('rotFree(o,u,250,0,1000)');
  // камера сзади вверх ногами (off −Z, up −Y): правая сторона экрана — +X мира; тянешь вправо — камера уходит влево по экрану, в −X, как и в ровном виде
  near(r.off,[-1000,0,0]);near(r.up,[0,-1,0]);});
// ревью #220: up параллелен off (вырожденный случай) — up не обнуляется, камера не ломается
test('up параллелен off — up остаётся единичным, без NaN',()=>{
  const r=run('rotFree([0,1000,0],[0,1,0],30,100,1000)');assert.ok(Math.abs(len(r.up)-1)<1e-9,'|up| '+len(r.up));assert.ok(r.off.concat(r.up).every(Number.isFinite));assert.ok(Math.abs(len(r.off)-1000)<1e-6,"|off| "+len(r.off));});
test('без движения — всё на месте',()=>{
  const r=run('rotFree([10,20,30],[0,1,0],0,0,500)');near(r.off,[10,20,30]);});
