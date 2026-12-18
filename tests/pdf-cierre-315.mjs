import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
const read=p=>fs.readFileSync(p,'utf8');
const individual=read('js/app.js').match(/function estilosPdf\(\)\{\s*return `([\s\S]*?)`;/)[1];
const multiple=read('js/tdj-core-16.33.143.js').match(/const css=`(\s*@page[\s\S]*?)`;/)[1];
const source189=read('js/tdj-pdf-cierre-16.33.189.js');
const cierre188=read('js/tdj-pdf-cierre-16.33.188.js').match(/style.textContent=\s*`([\s\S]*?)`;/)[1];
const cierre189=source189.match(/const CSS=\s*`([\s\S]*?)`;/)[1];
assert.match(source189,/sec\.style\.breakBefore=i===0\?"page":"auto"/);
assert.match(source189,/sec\.style\.breakAfter="auto"/);
const table=(label,n)=>'<table><thead><tr><th>ENCABEZADO-'+label+'</th><th>VALOR</th></tr></thead><tbody>'+Array.from({length:n},(_,i)=>'<tr><td>'+label+'-'+String(i).padStart(3,'0')+'</td><td>$ 123.456</td></tr>').join('')+'</tbody><tfoot><tr><th>TOTAL-'+label+'</th><th>$ 987.654</th></tr></tfoot></table>';
const section=(label,n,classes='')=>'<section class="pdf-hoja '+classes+'"><div class="pdf-pagina"><article class="pdf-liquidacion pdf-resumen-final"><div class="pdf-marca"><div></div><div class="pdf-titulo">TITULO-'+label+'</div><div>Fecha</div></div><div class="pdf-bloque"><h2>DETALLE-'+label+'</h2>'+table(label,n)+'</div><div class="pdf-nota">FINAL-'+label+'</div></article></div></section>';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pdf-cierre-'));
const b=await chromium.launch({headless:true});
try{
 for(const [name,css,extra] of [['individual',individual,''],['multiple',multiple+cierre188+cierre189,'pdf-hoja-final-tdj-188 pdf-hoja-final-tdj-189'],['simple',multiple+cierre189,'pdf-resumen-simple-directo pdf-hoja-final-tdj-189']]){
  for(const counts of [[3,2,2],[12,3,2],[40,6,4],[110,7,80]]){
   const labels=['RESUMEN','PAGOS','TITULOS'];
   const html=section('OBLIGACION',4)+labels.map((label,i)=>section(label,counts[i],'pdf-hoja-final-resumen '+extra)).join('')+(name==='individual'?'<section class="pdf-hoja pdf-hoja-advertencias"><div class="pdf-pagina"><div class="pdf-alerta">AVISO-FINAL</div></div></section>':'');
   const page=await b.newPage();
   await page.setContent('<html><head><style>'+css+'</style></head><body><main class="pdf-soporte">'+html+'</main></body></html>');
   // Reproduce inline styles of the active TDJ popup enhancer.
   if(name!=='individual')await page.locator('.pdf-hoja-final-resumen').evaluateAll(sections=>sections.forEach((sec,i)=>{sec.style.breakBefore=i===0?'page':'auto';sec.style.pageBreakBefore=i===0?'always':'auto';sec.style.breakAfter='auto';sec.style.pageBreakAfter='auto';}));
   const file=path.join(tmp,name+'.pdf');
   await page.pdf({path:file,preferCSSPageSize:true,printBackground:true});await page.close();
   const raw=execFileSync('pdftotext',['-layout',file,'-'],{encoding:'utf8'});
   const pages=raw.split('\f').filter(t=>t.trim());const count=token=>raw.split(/\s+/).filter(x=>x===token).length;
   const starts=labels.map(label=>pages.findIndex(t=>t.includes('TITULO-'+label)));
   assert.equal(starts[0],1,'El cierre conserva el salto inicial');
   if(counts[0]===3){assert.deepEqual(starts,[1,1,1]);assert.equal(pages.length,2,'Detalle + un cierre compacto');}
   if(counts[0]===110)assert.ok(pages.length>2,'Cierre extenso debe continuar');
   for(const [i,label] of labels.entries()){
    assert.ok(starts[i]>=1);
    assert.ok(pages[starts[i]].includes(label+'-000'),'Título separado de su primera fila');
    for(let j=0;j<counts[i];j++)assert.equal(count(label+'-'+String(j).padStart(3,'0')),1);
    assert.equal(count('FINAL-'+label),1);assert.equal(count('TOTAL-'+label),1);
    if(counts[i]>=80)assert.ok(count('ENCABEZADO-'+label)>1);
   }
   if(name==='individual')assert.equal(count('AVISO-FINAL'),1);
   console.log(name,counts.join('/'),pages.length+' páginas; sin pérdida de filas.');
  }
 }
}finally{await b.close();fs.rmSync(tmp,{recursive:true,force:true});}
