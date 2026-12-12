// smoke мастерской гоняет фигуру, раскрой и DXF только у последнего круга «Плиты N» (решение Виталия 13.12, .claude/rules/smoke.md)
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const SRC=fs.readFileSync(path.join(__dirname,'../../workshop-m3k8w/tools/smoke.js'),'utf8');

test('циклы по кругам (S7 — Овчарка 7, HP — Конь, SP — Овчарка плюс) берут только последний: .slice(-1)',()=>{
  const loops=[...SRC.matchAll(/for\(const \w+ of (S7|HP|SP)\b(\.slice\(-1\))?/g)].map(m=>m[1]+(m[2]||''));
  assert.ok(loops.length>=2,'циклы по кругам не найдены — проверка устарела: '+JSON.stringify(loops));
  assert.deepStrictEqual(loops.filter(l=>!l.endsWith('.slice(-1)')),[],'старые круги снова в smoke — их не гоняем, см. .claude/rules/smoke.md');
});
