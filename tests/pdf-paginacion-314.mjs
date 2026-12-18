import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
const read=p=>fs.readFileSync(p,'utf8');
const individual=read('js/app.js').match(/function estilosPdf\(\)\{\s*return `([\s\S]*?)`;/)[1];
const multiple=read('js/tdj-core-16.33.143.js').match(/const css=`(\s*@page[\s\S]*?)`;/)[1];
const cierre188=read('js/tdj-pdf-cierre-16.33.188.js').match(/style.textContent=\s*`([\s\S]*?)`;/)[1];
const cierre189=read('js/tdj-pdf-cierre-16.33.189.js').match(/const CSS=\s*`([\s\S]*?)`;/)[1];
const table=(label,count)=>'<table><thead><tr><th>ENCABEZADO-'+label+'</th><th>VALOR</th></tr></thead><tbody>'+Array.from({length:count},(_,i)=>'<tr><td>'+label+'-'+String(i).padStart(3,'0')+'</td><td>$ 123.456</td></tr>').join('')+'</tbody><tfoot><tr><th>TOTAL-'+label+'</th><th>$ 987.654</th></tr></tfoot></table>';
const section=(label,classes='',article='')=>'<section class="pdf-hoja '+classes+'"><div class="pdf-pagina '+article+'"><article class="pdf-liquidacion"><div class="pdf-marca"><div></div><div class="pdf-titulo">DETALLE '+label+'</div><div>Fecha</div></div><div class="pdf-actualizacion-sancion"><h3>ACTUALIZACIÓN</h3>'+table(label,110)+'</div><div class="pdf-pago"><div class="pdf-pago-titulo">VALOR PAGO</div>'+table(label+'PAGO',4)+'</div><div class="pdf-nota">FINAL-'+label+'</div></article></div></section>';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'pdf-paginacion-'));
const browser=await chromium.launch({headless:true});
try{
 for(const [name,css,html,labels] of [
  ['individual',individual,section('DIAN')+section('RESUMEN','pdf-hoja-final-resumen'),['DIAN','RESUMEN']],
  ['multiple',multiple+cierre188+cierre189,section('TDJ','','pdf-detalle-dian')+section('CIERRE','pdf-hoja-final-resumen pdf-hoja-final-tdj-188 pdf-hoja-final-tdj-189'),['TDJ','CIERRE']]
 ]){
  const page=await browser.newPage();
  await page.setContent('<!doctype html><html><head><style>'+css+'</style></head><body><main class="pdf-soporte">'+html+'</main></body></html>');
  const pdf=path.join(tmp,name+'.pdf');
  await page.pdf({path:pdf,preferCSSPageSize:true,printBackground:true});
  const text=execFileSync('pdftotext',['-layout',pdf,'-'],{encoding:'utf8'});
  const count=token=>text.split(/\s+/).filter(x=>x===token).length;
  for(const label of labels){
   for(let i=0;i<110;i++)assert.equal(count(label+'-'+String(i).padStart(3,'0')),1,'Fila perdida o duplicada: '+label+' '+i);
   for(let i=0;i<4;i++)assert.equal(count(label+'PAGO-'+String(i).padStart(3,'0')),1,'Aplicación perdida: '+label+' '+i);
   assert.equal(count('FINAL-'+label),1);
   assert.equal(count('TOTAL-'+label),1);
   assert.ok(count('ENCABEZADO-'+label)>=2,'Encabezado no repetido: '+label);
  }
  await page.close();
  console.log(name+': todas las filas, aplicaciones, totales y notas conservados.');
 }
}finally{await browser.close();fs.rmSync(tmp,{recursive:true,force:true});}
