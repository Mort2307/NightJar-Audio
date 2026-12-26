import type { Dashboard } from './firebase-intelligence';
export type ReportFormat='csv'|'json'|'pdf'|'xlsx';
const encode=new TextEncoder();
const dateRows=(report:Dashboard):unknown[][]=>[
 ['NightJar Intelligence',report.classification],['Department',report.label],['Generated UTC',report.generatedAt],['Metric version',report.version],
 ['Period start',report.period.start],['Period end',report.period.end],['Previous start',report.period.previousStart],['Previous end',report.period.previousEnd],
 ['Coverage',report.coverage],['Known gaps',report.gap],
];
const metricRows=(report:Dashboard):unknown[][]=>[
 ['Metric','State','Current','Previous','Absolute change','Percentage change','Unit','Scope','Source','Definition'],
 ...report.metrics.map(m=>[m.label,m.state,m.current,m.previous,m.absolute,m.percent,m.unit,m.kind,m.source,m.description])];
const seriesRows=(report:Dashboard):unknown[][]=>[['Metric','Date (UTC)','Value','Unit'],...report.metrics.flatMap(m=>m.series.map(p=>[m.label,p.date,p.value,m.unit]))];
const insightsRows=(report:Dashboard):unknown[][]=>[['Type','Headline','Evidence and limitations'],...(report.insights??[]).map(i=>[i.type,i.headline,i.detail])];
const safeCell=(value:unknown)=>{let s=String(value??'');if(typeof value!=='number'&&/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
export function csv(report:Dashboard){return [...dateRows(report),[],...metricRows(report),[],...seriesRows(report),[],...insightsRows(report)].map(r=>r.map(safeCell).join(',')).join('\r\n');}
// Minimal standards-based XLSX package. All user-visible strings are inline
// string cells, not formulas or external references.
const xml=(v:unknown)=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
function sheet(rows:unknown[][]){
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="'+ns+'"><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>{
  const ref=String.fromCharCode(65+j)+(i+1);
  return typeof v==='number'&&Number.isFinite(v)?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
 }).join('')+'</row>').join('')+'</sheetData></worksheet>';
}
function crc32(a:Uint8Array){let c=0xffffffff;for(const b of a){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function zip(files:Record<string,string>){
 const parts:Uint8Array[]=[],central:Uint8Array[]=[];let offset=0,bytes=0;
 for(const [name,text] of Object.entries(files)){
  const n=encode.encode(name),data=encode.encode(text),crc=crc32(data);
  const local=new Uint8Array(30+n.length),l=new DataView(local.buffer);
  l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(12,33,true);l.setUint32(14,crc,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,n.length,true);local.set(n,30);
  const dir=new Uint8Array(46+n.length),d=new DataView(dir.buffer);
  d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,data.length,true);d.setUint32(24,data.length,true);d.setUint16(28,n.length,true);d.setUint32(42,offset,true);dir.set(n,46);
  parts.push(local,data);central.push(dir);offset+=local.length+data.length;bytes+=dir.length;
 }
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,central.length,true);e.setUint16(10,central.length,true);e.setUint32(12,bytes,true);e.setUint32(16,offset,true);
 const result=new Uint8Array(offset+bytes+end.length);let cursor=0;
 for(const p of [...parts,...central,end]){result.set(p,cursor);cursor+=p.length;}
 return result;
}
export function xlsx(report:Dashboard){
 const sheets=[['Summary',dateRows(report)],['Metrics',metricRows(report)],['Daily trends',seriesRows(report)],['Analysis',insightsRows(report)]] as const;
 const rel='http://schemas.openxmlformats.org/package/2006/relationships',office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const files:Record<string,string>={
  '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>',
  '_rels/.rels':'<Relationships xmlns="'+rel+'"><Relationship Id="rId1" Type="'+office+'/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+office+'"><sheets>'+sheets.map(([name],i)=>'<sheet name="'+name+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>',
  'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+rel+'">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+office+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>',
 };
 sheets.forEach(([,rows],i)=>{files['xl/worksheets/sheet'+(i+1)+'.xml']=sheet(rows);});
 return zip(files);
}
// Portable, paginated PDF (standard built-in fonts; ASCII/WinAnsi).
// Export covers every metric and insight. XLSX/CSV retain exact daily values.
const ascii=(v:unknown)=>String(v??'').replace(/£/g,'GBP ').replace(/[–—]/g,'-').replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[^\x20-\x7e]/g,' ');
const pdfEscape=(v:unknown)=>ascii(v).replace(/([\\()])/g,'\\$1');
function wrap(value:unknown,width=88){
 const words=ascii(value).split(/\s+/),out:string[]=[];let line='';
 for(const raw of words){let word=raw;while(word.length>width){if(line){out.push(line);line='';}out.push(word.slice(0,width));word=word.slice(width);}if(line.length+word.length+1>width){out.push(line);line='';}line+=(line?' ':'')+word;}
 if(line)out.push(line);return out.length?out:[''];
}
export function pdf(report:Dashboard){
 const lines:[string,boolean][]=[];
 const add=(v:unknown,bold=false)=>wrap(v).forEach(line=>lines.push([line,bold]));
 add(report.label,true);dateRows(report).slice(2).forEach(row=>add(row.join(': ')));add('');
 add('METRICS',true);
 for(const m of report.metrics){
  add(m.label,true);add('State: '+m.state+' | Unit: '+m.unit+' | Scope: '+m.kind);
  add('Current: '+(m.current??'Unavailable')+' | Previous: '+(m.previous??'Unavailable')+' | Change: '+(m.absolute??'Unavailable')+' | Relative %: '+(m.percent??'Unavailable'));
  add(m.description);add('');
 }
 add('EVIDENCE-BASED ANALYSIS',true);for(const i of report.insights??[]){add(i.headline,true);add(i.detail);add('');}
 add('Exact daily data is available in the CSV/XLSX exports.');
 const pages:typeof lines[]=[];for(let i=0;i<lines.length;i+=47)pages.push(lines.slice(i,i+47));
 const objects:string[]=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
 const pageIds:number[]=[];
 for(let i=0;i<pages.length;i++){
  const stream=['0.07 0.07 0.09 rg 0 761 595 81 re f','0.80 0.68 0.41 rg','BT /F2 20 Tf 42 797 Td (NIGHTJAR INTELLIGENCE) Tj ET','BT /F1 9 Tf 42 777 Td (INTERNAL CONFIDENTIAL) Tj ET','0.12 0.12 0.14 rg',...pages[i].map(([line,bold],j)=>'BT /'+(bold?'F2':'F1')+' 10 Tf 42 '+(738-j*14)+' Td ('+pdfEscape(line)+') Tj ET'),'BT /F1 9 Tf 42 37 Td (Page '+(i+1)+' of '+pages.length+') Tj ET'].join('\n')+'\n';
  const pageId=objects.length+1,streamId=pageId+1;pageIds.push(pageId);
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+streamId+' 0 R >>','<< /Length '+encode.encode(stream).length+' >>\nstream\n'+stream+'endstream');
 }
 objects[1]='<< /Type /Pages /Count '+pageIds.length+' /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] >>';
 let output='%PDF-1.4\n',offsets=[0];
 for(let i=0;i<objects.length;i++){offsets.push(encode.encode(output).length);output+=(i+1)+' 0 obj\n'+objects[i]+'\nendobj\n';}
 const xrefOffset=encode.encode(output).length;
 output+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xrefOffset+'\n%%EOF\n';
 return encode.encode(output);
}
export function downloadReport(report:Dashboard,format:ReportFormat){
 const content=format==='csv'?csv(report):format==='json'?JSON.stringify(report,null,2):format==='pdf'?pdf(report):xlsx(report);
 const types={csv:'text/csv;charset=utf-8',json:'application/json',pdf:'application/pdf',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
 const blob=typeof content==='string'?new Blob([content],{type:types[format]}):new Blob([new Uint8Array(content)],{type:types[format]});
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='NightJar-'+report.department+'-'+report.period.end+'.'+format;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
