import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const compiled=ts.transpileModule(readFileSync('src/platform/intelligence-report-files.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
const {csv,pdf,xlsx}=await import('data:text/javascript;base64,'+Buffer.from(compiled).toString('base64'));
const report={department:'finance',label:'Financial Intelligence',version:'test',generatedAt:'2026-12-26T00:00:00Z',period:{start:'2026-11-01',end:'2026-11-30',previousStart:'2026-10-02',previousEnd:'2026-10-31'},metrics:[{id:'settled',label:'Settlement net',description:'Only reconciled amounts; not actual cash balance.',state:'available',kind:'period',unit:'pence',source:'settlements',current:1250,previous:1000,absolute:250,percent:25,series:[{date:'2026-11-01',value:1250}]}],insights:[{type:'change',headline:'Recorded increase',detail:'Not causal or significant.'}],gap:'Synthetic validation fixture',coverage:'Test data only',classification:'Internal confidential'};
test('CSV includes provenance and series; formula-like strings are escaped',()=>{
 const text=csv({...report,label:' =SUM(A1:A2)'});
 assert.match(text,/"' =SUM\(A1:A2\)"/);
 assert.match(text,/"1250"/);assert.match(text,/Synthetic validation fixture/);
});
test('PDF objects and cross-reference point to byte offsets',()=>{
 const text=Buffer.from(pdf(report)).toString('ascii');
 assert.ok(text.startsWith('%PDF-1.4'));
 assert.match(text,/NIGHTJAR INTELLIGENCE/);assert.match(text,/Settlement net/);
 const at=Number(text.match(/startxref\n(\d+)/)[1]);
 assert.equal(text.slice(at,at+4),'xref');
 const rows=text.slice(at).split('\n').slice(3);
 let i=1;
 for(const row of rows){const match=row.match(/^(\d{10}) 00000 n /);if(!match)break;assert.equal(text.slice(Number(match[1]),Number(match[1])+String(i).length+6),i+' 0 obj');i++;}
 assert.ok(i>5);
});
test('XLSX has an OOXML workbook with all four sheets and inline string cells',()=>{
 const bytes=Buffer.from(xlsx(report));let cursor=0;const files=new Map();
 while(bytes.readUInt32LE(cursor)===0x04034b50){
  const size=bytes.readUInt32LE(cursor+18),nameLength=bytes.readUInt16LE(cursor+26),extra=bytes.readUInt16LE(cursor+28);
  const name=bytes.toString('utf8',cursor+30,cursor+30+nameLength),start=cursor+30+nameLength+extra;
  files.set(name,bytes.toString('utf8',start,start+size));cursor=start+size;
 }
 assert.equal(files.size,8);assert.match(files.get('xl/workbook.xml'),/Daily trends/);
 assert.match(files.get('xl/worksheets/sheet2.xml'),/<c r="C2"><v>1250<\/v><\/c>/);
 assert.ok(![...files.values()].some(xml=>/<f[\s>]/.test(xml)));
 assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
});
