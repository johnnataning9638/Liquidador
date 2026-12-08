import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=f=>fs.readFileSync(f,'utf8');
const app=read('js/app.js'), cierre=read('js/tdj-pdf-cierre-16.33.188.js'), core=read('js/tdj-core-16.33.143.js');
const extract=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const ctx=vm.createContext({escPdf:s=>String(s).replaceAll('<','&lt;'),esc:s=>String(s).replaceAll('<','&lt;'),fechaVisible:s=>s,hoyISO:()=>'',dinero:s=>String(s),moneyFmt:s=>String(s),clean:s=>String(s??'').trim(),dateText:s=>s,sectionPage:(_d,_t,b)=>b});
vm.runInContext(extract(app,'function resumenExcedentesPagosPdf(','function resumenFinalPdf(')+extract(cierre,'function pagosConsolidados(','function resumenTitulos('),ctx);
const d={concepto:'RENTA',anio:2026,periodo:1}, pago={recibo:'1234567890123',fecha:'2026-11-11',valor:1000,excedente:200};
const individual=ctx.resumenExcedentesPagosPdf({detalle:[{pago}],excedentesSoporte:[pago],excedente:200},d);
const multi=ctx.resumenPagos(null,[{clave:'1',datos:{CONCEPTO:'RENTA',AÑO:2026,PERÍODO:1},recibo:pago.recibo,fecha:pago.fecha,valorPago:1000,excedentePago:200},{clave:'2',datos:{CONCEPTO:'IVA',AÑO:2025,PERÍODO:3},recibo:'222',fecha:pago.fecha,valorPago:2000,excedentePago:0}]);
for(const html of [individual,multi,ctx.resumenPagos(null,[])]){
 assert.match(html,/>OBLIGACIÓN<\/th>/);assert.match(html,/>RECIBO DE PAGO<\/th>/);assert.doesNotMatch(html,/>PAGO \d+<\/td>/);
}
for(const html of [individual,multi]){assert.match(html,/RENTA 2026 · Período 1/);assert.match(html,/1234567890123/);assert.match(html,/>1000<\/td><td>200<\/td>/);}
assert.match(multi,/IVA 2025 · Período 3/);
assert.match(core,/obligacion:x\.obligacion/);
assert.match(core,/escPdf\(\[p\.obligacion/);
assert.match(core,/EXCEDENTES POR PAGO<\/h2><table><thead><tr><th[^>]*>OBLIGACIÓN<\/th><th>RECIBO DE PAGO/);
console.log('PDF 303: obligación, recibo, importes y ausencia de pagos correctos');
