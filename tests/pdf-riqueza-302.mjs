import assert from 'node:assert/strict';
import fs from 'node:fs';
import {conceptoDIAN,prepararImportacion} from '../js/importacion-web-pdf/modelo.js';
import {esFilaImpuestoGenerador,leerPDF} from '../js/importacion-web-pdf/pdf.js';
const concepto='Impuesto a la Riqueza y Complementario de Nor';
assert.equal(conceptoDIAN(concepto),'RIQUEZA');
for(const saldo of ['IMPUESTO A LA RIQUEZ','IMPUESTO A LA RIQUEZA']){
 assert.equal(esFilaImpuestoGenerador(saldo,concepto,'101'),true);
 assert.equal(esFilaImpuestoGenerador(saldo,'RENTA','101'),false);
 assert.equal(esFilaImpuestoGenerador(saldo,concepto,'111'),false);
}
assert.equal(esFilaImpuestoGenerador('INTERESES',concepto,'101'),false);
assert.equal(esFilaImpuestoGenerador('SANCION',concepto,'101'),false);
const cuotas=[{numero:1,fecha:'2015-05-20',impuesto:221232000},{numero:2,fecha:'2015-09-15',impuesto:221232000}];
const fuente={fuente:'PDF_1116',nit:'900123456',razonSocial:'PRUEBA',concepto,anio:2015,periodo:1,cuotas};
const pagos=[{fecha:'2015-10-01',valor:100000}];
const datos=prepararImportacion({pagos},fuente).datos;
assert.equal(datos.concepto,'RIQUEZA');
assert.deepEqual(datos.vencimientos,cuotas.map(c=>({...c,origenFecha:'PDF_1116'})));
assert.deepEqual(datos.pagos,pagos);
assert.equal(datos.vencimientos.reduce((a,c)=>a+c.impuesto,0),442464000);
assert.throws(()=>prepararImportacion({}, {...fuente,cuotas:[cuotas[0],cuotas[0]]}));
if(process.argv[2]){
 Uint8Array.prototype.toHex??=function(){return Buffer.from(this).toString('hex');};
 Math.sumPrecise??=values=>Array.from(values).reduce((a,b)=>a+b,0);
 const real=await leerPDF(new Blob([fs.readFileSync(process.argv[2])]));
 assert.equal(real.concepto,'RIQUEZA');assert.equal(real.anio,2015);assert.equal(real.periodo,'1');
 assert.deepEqual(real.cuotas,datos.vencimientos);
}
console.log('RIQUEZA 1116 OK');
